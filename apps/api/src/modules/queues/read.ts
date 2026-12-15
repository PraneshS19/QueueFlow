import { estimateWait, type Snapshot, type Ticket, type Overview } from '@queueflow/contracts';
import { db } from '../../lib/db.js';
import { dayKey, hashCredential } from './service.js';
export async function snapshot(privileged = false, organisationId?: string): Promise<Snapshot> {
  const org = organisationId
    ? await db.organisation.findUnique({ where: { id: organisationId } })
    : await db.organisation.findFirst();
  if (!org) return { services: [], counters: [], tickets: [], overview: emptyOverview() };
  const today = dayKey(org.timezone);
  const services = await db.service.findMany({
    where: { organisationId: org.id, archived: false },
    include: {
      counters: true,
      queues: {
        include: {
          tokens: {
            where: privileged
              ? {
                  OR: [
                    { status: { in: ['WAITING', 'CALLED', 'SERVING'] } },
                    { queue: { day: today } },
                  ],
                }
              : {
                  OR: [
                    { status: { in: ['WAITING', 'CALLED', 'SERVING'] } },
                    { calledAt: { gte: new Date(Date.now() - 3600000) } },
                  ],
                },
            orderBy: [{ joinedAt: 'asc' }, { sequence: 'asc' }],
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
  const all = services
    .flatMap((s) =>
      s.queues.flatMap((q) => q.tokens.map((t) => ({ ...t, serviceId: s.id, day: q.day }))),
    )
    .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime() || a.sequence - b.sequence);
  const counters = services.flatMap((s) =>
    s.counters.map((c) => ({
      id: c.id,
      name: c.name,
      serviceId: c.serviceId,
      open: c.open,
      tokenId:
        all.find((t) => t.counterId === c.id && ['CALLED', 'SERVING'].includes(t.status))?.id ||
        null,
    })),
  );
  const mappedServices = services.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    prefix: s.prefix,
    averageMinutes: s.averageMinutes,
    paused: s.paused,
    waiting: all.filter((t) => t.serviceId === s.id && t.status === 'WAITING').length,
    activeCounters: s.counters.filter((c) => c.open).length,
  }));
  const tickets: Ticket[] = all.map((t) => {
    const s = mappedServices.find((s) => s.id === t.serviceId)!;
    const ahead = all
      .filter((x) => x.serviceId === s.id && x.status === 'WAITING')
      .findIndex((x) => x.id === t.id);
    return {
      id: t.id,
      number: t.number,
      serviceId: s.id,
      status: t.status,
      joinedAt: t.joinedAt.toISOString(),
      calledAt: t.calledAt?.toISOString() || null,
      startedAt: t.startedAt?.toISOString() || null,
      completedAt: t.completedAt?.toISOString() || null,
      counterId: t.counterId,
      position: t.status === 'WAITING' ? ahead + 1 : 0,
      estimateMinutes:
        t.status === 'WAITING'
          ? estimateWait(
              ahead,
              s.activeCounters,
              counters.filter((c) => c.serviceId === s.id && c.open && c.tokenId).length,
              s.averageMinutes,
            )
          : null,
    };
  });
  const todayTokens = privileged
    ? await db.token.findMany({
        where: { queue: { day: today, service: { organisationId: org.id } } },
      })
    : [];
  const waits = todayTokens
    .filter((t) => t.calledAt)
    .map((t) => (t.calledAt!.getTime() - t.joinedAt.getTime()) / 60000);
  const durations = todayTokens
    .filter((t) => t.completedAt && t.startedAt)
    .map((t) => (t.completedAt!.getTime() - t.startedAt!.getTime()) / 60000);
  const average = (values: number[]) =>
    values.length
      ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
      : null;
  const hours = new Map<string, { hour: string; arrivals: number; completed: number }>();
  const hour = (date: Date) =>
    new Intl.DateTimeFormat('en-GB', {
      timeZone: org.timezone,
      hour: '2-digit',
      hour12: false,
    }).format(date) + ':00';
  for (const t of todayTokens) {
    const key = hour(t.joinedAt);
    const row = hours.get(key) || { hour: key, arrivals: 0, completed: 0 };
    row.arrivals++;
    hours.set(key, row);
    if (t.completedAt) {
      const completedHour = hour(t.completedAt);
      const completed = hours.get(completedHour) || {
        hour: completedHour,
        arrivals: 0,
        completed: 0,
      };
      completed.completed++;
      hours.set(completedHour, completed);
    }
  }
  const overview: Overview = privileged
    ? {
        total: todayTokens.length,
        waiting: all.filter((t) => t.status === 'WAITING').length,
        completed: todayTokens.filter((t) => t.status === 'COMPLETED').length,
        missed: todayTokens.filter((t) => t.status === 'NO_SHOW').length,
        cancelled: todayTokens.filter((t) => t.status === 'CANCELLED').length,
        averageWait: average(waits),
        averageService: average(durations),
        hourly: [...hours.values()].sort((a, b) => a.hour.localeCompare(b.hour)),
      }
    : emptyOverview();
  const recentlyCalled = tickets
    .filter((t) => t.calledAt && !['CALLED', 'SERVING', 'WAITING'].includes(t.status))
    .sort((a, b) => Date.parse(b.calledAt!) - Date.parse(a.calledAt!))
    .slice(0, 6);
  return {
    services: mappedServices,
    counters,
    tickets: privileged
      ? tickets
      : tickets.filter(
          (t) =>
            ['CALLED', 'SERVING'].includes(t.status) ||
            recentlyCalled.some((x) => x.id === t.id) ||
            tickets
              .filter((x) => x.serviceId === t.serviceId && x.status === 'WAITING')
              .slice(0, 6)
              .some((x) => x.id === t.id),
        ),
    overview,
  };
}
function emptyOverview(): Overview {
  return {
    total: 0,
    waiting: 0,
    completed: 0,
    missed: 0,
    cancelled: 0,
    averageWait: null,
    averageService: null,
    hourly: [],
  };
}
export async function currentTicket(id?: string, credential?: string): Promise<Ticket | null> {
  if (!id || !credential) return null;
  const token = await db.token.findUnique({
    where: { id },
    include: { queue: { include: { service: { include: { counters: true } } } } },
  });
  if (!token || token.accessHash !== hashCredential(credential)) return null;
  const waiters = await db.token.findMany({
    where: { queue: { serviceId: token.queue.serviceId }, status: 'WAITING' },
    orderBy: [{ joinedAt: 'asc' }, { sequence: 'asc' }],
    select: { id: true },
  });
  const position = token.status === 'WAITING' ? waiters.findIndex((t) => t.id === id) + 1 : 0;
  const service = token.queue.service;
  const active = service.counters.filter((c) => c.open);
  const busy = await db.token.count({
    where: { counterId: { in: active.map((c) => c.id) }, status: { in: ['CALLED', 'SERVING'] } },
  });
  return {
    id: token.id,
    number: token.number,
    serviceId: service.id,
    status: token.status,
    joinedAt: token.joinedAt.toISOString(),
    calledAt: token.calledAt?.toISOString() || null,
    startedAt: token.startedAt?.toISOString() || null,
    completedAt: token.completedAt?.toISOString() || null,
    counterId: token.counterId,
    position,
    estimateMinutes:
      token.status === 'WAITING'
        ? estimateWait(Math.max(0, position - 1), active.length, busy, service.averageMinutes)
        : null,
  };
}
