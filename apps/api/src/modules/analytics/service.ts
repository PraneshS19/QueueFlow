import { db } from '../../lib/db.js';
export async function analytics(organisationId: string, days: number) {
  const since = new Date(Date.now() - days * 86400000);
  const org = await db.organisation.findUniqueOrThrow({ where: { id: organisationId } });
  const tokens = await db.token.findMany({
    where: { queue: { service: { organisationId } }, joinedAt: { gte: since } },
    include: {
      predictions: { orderBy: { createdAt: 'asc' }, take: 1 },
      counter: true,
      queue: { include: { service: true } },
    },
    orderBy: { joinedAt: 'asc' },
  });
  const daily = new Map<
    string,
    { date: string; arrivals: number; completed: number; wait: number[] }
  >();
  const heat = new Map<string, { weekday: number; hour: number; arrivals: number }>();
  const comparisons: { number: string; predicted: number; actual: number; source: string }[] = [];
  for (const t of tokens) {
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone }).format(t.joinedAt);
    const day = daily.get(date) || { date, arrivals: 0, completed: 0, wait: [] };
    day.arrivals++;
    if (t.status === 'COMPLETED') day.completed++;
    if (t.calledAt) day.wait.push((t.calledAt.getTime() - t.joinedAt.getTime()) / 60000);
    daily.set(date, day);
    const hour =
      Number(
        new Intl.DateTimeFormat('en-GB', {
          timeZone: org.timezone,
          hour: '2-digit',
          hour12: false,
        }).format(t.joinedAt),
      ) % 24;
    const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(
      new Intl.DateTimeFormat('en-US', { timeZone: org.timezone, weekday: 'short' }).format(
        t.joinedAt,
      ),
    );
    const key = `${weekday}-${hour}`;
    const interval = heat.get(key) || { weekday, hour, arrivals: 0 };
    interval.arrivals++;
    heat.set(key, interval);
    const p = t.predictions[0];
    if (p?.minutes !== null && p?.minutes !== undefined && t.calledAt)
      comparisons.push({
        number: t.number,
        predicted: p.minutes,
        actual: Math.round((t.calledAt.getTime() - t.joinedAt.getTime()) / 6000) / 10,
        source: p.source,
      });
  }
  const sessions = await db.counterSession.findMany({
    where: { counter: { service: { organisationId } }, openedAt: { gte: since } },
    include: { counter: true },
  });
  const utilisation = new Map<
    string,
    { counter: string; openMinutes: number; busyMinutes: number }
  >();
  for (const s of sessions) {
    const row = utilisation.get(s.counterId) || {
      counter: s.counter.name,
      openMinutes: 0,
      busyMinutes: 0,
    };
    row.openMinutes +=
      (Math.min(Date.now(), s.closedAt?.getTime() || Date.now()) - s.openedAt.getTime()) / 60000;
    utilisation.set(s.counterId, row);
  }
  for (const t of tokens) {
    if (!t.counterId || !t.startedAt || !t.completedAt) continue;
    const row = utilisation.get(t.counterId);
    if (row) row.busyMinutes += (t.completedAt.getTime() - t.startedAt.getTime()) / 60000;
  }
  return {
    days,
    total: tokens.length,
    daily: [...daily.values()].map((row) => ({
      ...row,
      averageWait: row.wait.length ? row.wait.reduce((a, b) => a + b, 0) / row.wait.length : null,
      wait: undefined,
    })),
    heatmap: [...heat.values()],
    comparisons: comparisons.slice(-50),
    utilisation: [...utilisation.values()].map((row) => ({
      ...row,
      percent: row.openMinutes ? Math.min(100, (row.busyMinutes / row.openMinutes) * 100) : 0,
    })),
    distribution: [...new Set(tokens.map((t) => t.queue.serviceId))].map((id) => ({
      service: tokens.find((t) => t.queue.serviceId === id)!.queue.service.name,
      count: tokens.filter((t) => t.queue.serviceId === id).length,
    })),
  };
}
