import { z } from 'zod';
import type { Ticket } from '@queueflow/contracts';
import { env } from '../../config/env.js';
import { db } from '../../lib/db.js';
export async function predictTicket(ticket: Ticket, persist = false): Promise<Ticket> {
  if (ticket.status !== 'WAITING') return ticket;
  const operationalModel = await db.modelVersion.findFirst({
    where: { active: true, source: 'observed' },
    select: { id: true },
  });
  // Repeated reads already have the capacity estimate. Always capture the
  // original training features on join, even when the local baseline is used.
  if (!operationalModel && !persist) return { ...ticket, estimateSource: 'baseline' };
  const now = new Date();
  const token = await db.token.findUnique({
    where: { id: ticket.id },
    include: {
      queue: { include: { service: { include: { organisation: true, counters: true } } } },
    },
  });
  if (!token) return ticket;
  const service = token.queue.service;
  const active = service.counters.filter((c) => c.open);
  const busy = await db.token.findMany({
    where: { counterId: { in: active.map((c) => c.id) }, status: { in: ['CALLED', 'SERVING'] } },
  });
  const recent = await db.token.findMany({
    where: {
      queue: { serviceId: service.id },
      completedAt: { not: null },
      startedAt: { not: null },
    },
    orderBy: { completedAt: 'desc' },
    take: 20,
  });
  const durations = recent.map((t) => (t.completedAt!.getTime() - t.startedAt!.getTime()) / 60000);
  const average = durations.length
    ? durations.reduce((a, b) => a + b, 0) / durations.length
    : service.averageMinutes;
  const localHour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: service.organisation.timezone,
      hour: '2-digit',
      hour12: false,
    }).format(now),
  );
  const weekdayLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: service.organisation.timezone,
    weekday: 'short',
  }).format(now);
  const features = {
    ahead: Math.max(0, ticket.position - 1),
    active_counters: active.length,
    busy_counters: busy.length,
    average_minutes: service.averageMinutes,
    recent_minutes: Math.max(0.01, Math.min(240, average)),
    service: service.id,
    hour: localHour % 24,
    weekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(weekdayLabel),
    arrival_rate:
      (await db.token.count({
        where: {
          queue: { serviceId: service.id },
          joinedAt: { gte: new Date(now.getTime() - 30 * 60000) },
        },
      })) / 30,
    workload: busy.reduce(
      (sum, t) =>
        sum +
        Math.max(
          0,
          service.averageMinutes -
            (now.getTime() - (t.startedAt || t.calledAt || now).getTime()) / 60000,
        ),
      0,
    ),
  };
  let minutes = ticket.estimateMinutes;
  let source = 'baseline';
  let modelVersionId: string | undefined;
  try {
    if (operationalModel) {
      const response = await fetch(`${env.ML_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Internal-Key': env.ML_INTERNAL_KEY },
        body: JSON.stringify(features),
        signal: AbortSignal.timeout(800),
      });
      if (response.ok) {
        const value = z
          .object({
            minutes: z.number().min(0).max(1440).nullable(),
            source: z.string(),
            version: z.string().nullable().optional(),
          })
          .parse(await response.json());
        if (['baseline', 'unavailable'].includes(value.source)) {
          minutes = value.minutes;
          source = value.source;
        } else if (value.source === 'observed' && value.version && value.minutes !== null) {
          const version = await db.modelVersion.findUnique({ where: { version: value.version } });
          if (version?.active && version.source === 'observed') {
            modelVersionId = version.id;
            minutes = value.minutes;
            source = 'observed';
          }
        }
      }
    }
  } catch {
    /* Keep local baseline on timeout, schema failure or inference outage. */
  }
  if (persist)
    await db.prediction.create({
      data: { tokenId: ticket.id, source, minutes, features, modelVersionId },
    });
  return {
    ...ticket,
    estimateMinutes: minutes,
    estimateSource: source === 'observed' ? 'ml' : 'baseline',
  };
}
export async function forecast(organisationId: string, now = new Date()) {
  const rows = await db.$queryRaw<
    { date: string; hour: number; arrivals: number }[]
  >`SELECT (t."joinedAt" AT TIME ZONE o.timezone)::date::text AS date,
      EXTRACT(HOUR FROM t."joinedAt" AT TIME ZONE o.timezone)::int AS hour, COUNT(*)::int AS arrivals
    FROM "Token" t JOIN "Queue" q ON q.id=t."queueId"
    JOIN "Service" s ON s.id=q."serviceId" JOIN "Organisation" o ON o.id=s."organisationId"
    WHERE s."organisationId"=${organisationId}
      AND t."joinedAt" >= ((((${now.toISOString()}::timestamptz AT TIME ZONE o.timezone)::date - 90)::timestamp) AT TIME ZONE o.timezone)
      AND t."joinedAt" < (((${now.toISOString()}::timestamptz AT TIME ZONE o.timezone)::date::timestamp) AT TIME ZONE o.timezone)
    GROUP BY 1,2 ORDER BY 1,2`;
  if (!rows.length) return { status: 'insufficient_data', forecast: [] };
  const observedDates = [...new Set(rows.map((r) => r.date))];
  const observations = observedDates.flatMap((date) =>
    Array.from({ length: 24 }, (_, i) => ({
      date,
      hour: i,
      arrivals: rows.find((r) => r.date === date && r.hour === i)?.arrivals || 0,
    })),
  );
  try {
    const response = await fetch(`${env.ML_URL}/forecast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Key': env.ML_INTERNAL_KEY },
      body: JSON.stringify({ observations }),
      signal: AbortSignal.timeout(1000),
    });
    if (response.ok)
      return z
        .object({
          status: z.enum(['ready', 'insufficient_data', 'unavailable']),
          forecast: z
            .array(
              z.object({
                weekday: z.number().int().min(0).max(6),
                hour: z.number().int().min(0).max(23),
                arrivals: z.number().min(0).max(100000),
              }),
            )
            .max(168),
        })
        .parse(await response.json());
  } catch {
    /* Forecast can be unavailable without affecting queues. */
  }
  return { status: 'unavailable', forecast: [] };
}
