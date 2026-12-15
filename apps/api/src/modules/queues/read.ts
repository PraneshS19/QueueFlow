import { estimateWait, type Snapshot, type Ticket, type Overview } from '@queueflow/contracts';
import { db } from '../../lib/db.js';
import { hashCredential } from './service.js';
import { reportingWindow } from '../../lib/reporting.js';
export async function snapshot(
  privileged = false,
  organisationId?: string,
  now = new Date(),
): Promise<Snapshot> {
  const org = organisationId
    ? await db.organisation.findUnique({ where: { id: organisationId } })
    : await db.organisation.findFirst();
  if (!org) return { services: [], counters: [], tickets: [], overview: emptyOverview() };
  const window = privileged ? await reportingWindow(org.timezone, 1, now) : null;
  const todayActivity = window
    ? [
        { joinedAt: { gte: window.start, lt: window.end } },
        { calledAt: { gte: window.start, lt: window.end } },
        { completedAt: { gte: window.start, lt: window.end } },
        { cancelledAt: { gte: window.start, lt: window.end } },
        { noShowAt: { gte: window.start, lt: window.end } },
      ]
    : [];
  const services = await db.service.findMany({
    where: { organisationId: org.id, archived: false },
    include: {
      counters: true,
      queues: {
        include: {
          tokens: {
            where: privileged
              ? {
                  OR: [{ status: { in: ['WAITING', 'CALLED', 'SERVING'] } }, ...todayActivity],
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
  const activeByCounter = new Map(
    all
      .filter((t) => t.counterId && ['CALLED', 'SERVING'].includes(t.status))
      .map((t) => [t.counterId, t.id]),
  );
  const positions = new Map<string, number>();
  const waitingByService = new Map<string, number>();
  const publicIds = new Set<string>();
  for (const token of all) {
    if (token.status === 'WAITING') {
      const position = (waitingByService.get(token.serviceId) || 0) + 1;
      waitingByService.set(token.serviceId, position);
      positions.set(token.id, position);
      if (position <= 6) publicIds.add(token.id);
    } else if (['CALLED', 'SERVING'].includes(token.status)) publicIds.add(token.id);
  }
  const counters = services.flatMap((s) =>
    s.counters.map((c) => ({
      id: c.id,
      name: c.name,
      serviceId: c.serviceId,
      open: c.open,
      ...(privileged ? { ownerId: c.ownerId } : {}),
      tokenId: activeByCounter.get(c.id) || null,
    })),
  );
  const mappedServices = services.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    prefix: s.prefix,
    averageMinutes: s.averageMinutes,
    paused: s.paused,
    waiting: waitingByService.get(s.id) || 0,
    activeCounters: s.counters.filter((c) => c.open).length,
  }));
  const serviceMap = new Map(mappedServices.map((s) => [s.id, s]));
  const busyByService = new Map<string, number>();
  for (const c of counters)
    if (c.open && c.tokenId)
      busyByService.set(c.serviceId, (busyByService.get(c.serviceId) || 0) + 1);
  const tickets: Ticket[] = all.map((t) => {
    const s = serviceMap.get(t.serviceId)!;
    const ahead = (positions.get(t.id) || 1) - 1;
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
          ? estimateWait(ahead, s.activeCounters, busyByService.get(s.id) || 0, s.averageMinutes)
          : null,
    };
  });
  const todayTokens = privileged
    ? await db.token.findMany({
        where: {
          OR: todayActivity,
          queue: { service: { organisationId: org.id } },
        },
      })
    : [];
  const isToday = (date: Date | null) =>
    !!date && !!window && date >= window.start && date < window.end;
  const waits = todayTokens
    .filter((t) => isToday(t.calledAt))
    .map((t) => (t.calledAt!.getTime() - t.joinedAt.getTime()) / 60000);
  const durations = todayTokens
    .filter((t) => isToday(t.completedAt) && t.startedAt)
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
    if (isToday(t.joinedAt)) {
      const key = hour(t.joinedAt);
      const row = hours.get(key) || { hour: key, arrivals: 0, completed: 0 };
      row.arrivals++;
      hours.set(key, row);
    }
    if (isToday(t.completedAt)) {
      const completedHour = hour(t.completedAt!);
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
        total: todayTokens.filter((t) => isToday(t.joinedAt)).length,
        waiting: all.filter((t) => t.status === 'WAITING').length,
        completed: todayTokens.filter((t) => isToday(t.completedAt)).length,
        missed: todayTokens.filter((t) => isToday(t.noShowAt)).length,
        cancelled: todayTokens.filter((t) => isToday(t.cancelledAt)).length,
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
      : tickets.filter((t) => publicIds.has(t.id) || recentlyCalled.some((x) => x.id === t.id)),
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
    include: {
      queue: { include: { service: { include: { counters: true } } } },
      _count: { select: { events: { where: { kind: 'RECALLED' } } } },
    },
  });
  if (!token || token.accessHash !== hashCredential(credential)) return null;
  const position =
    token.status === 'WAITING'
      ? 1 +
        (await db.token.count({
          where: {
            queue: { serviceId: token.queue.serviceId },
            status: 'WAITING',
            OR: [
              { joinedAt: { lt: token.joinedAt } },
              { joinedAt: token.joinedAt, sequence: { lt: token.sequence } },
            ],
          },
        }))
      : 0;
  const service = token.queue.service;
  const active = service.counters.filter((c) => c.open);
  const busy = await db.token.count({
    where: { counterId: { in: active.map((c) => c.id) }, status: { in: ['CALLED', 'SERVING'] } },
  });
  return {
    id: token.id,
    recallCount: token._count.events,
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
