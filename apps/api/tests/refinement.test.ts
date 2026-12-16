import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { app } from '../src/app.js';
import { db, pool } from '../src/lib/db.js';
import { reportingWindow } from '../src/lib/reporting.js';
import { analytics } from '../src/modules/analytics/service.js';
import { snapshot, currentTicket } from '../src/modules/queues/read.js';
import { counterAction, joinQueue, tokenAction } from '../src/modules/queues/service.js';
import { forecast, predictTicket } from '../src/modules/predictions/service.js';
import { apiSchemas } from '../src/lib/api-schemas.js';

const orgId = `audit-${randomUUID()}`;
const serviceId = `${orgId}-service`;
const password = `Audit-${randomUUID()}!`;
const actors: { id: string; role: 'STAFF'; organisationId: string }[] = [];
const administrators: { id: string; email: string }[] = [];
const counters = [`${orgId}-desk-one`, `${orgId}-desk-two`];
let queueId = '';
beforeAll(async () => {
  await db.organisation.create({
    data: { id: orgId, name: 'Disposable refinement audit', timezone: 'America/New_York' },
  });
  const passwordHash = await bcrypt.hash(password, 4);
  for (let index = 0; index < 2; index++) {
    const staff = await db.user.create({
      data: {
        organisationId: orgId,
        name: `Audit staff ${index}`,
        email: `${orgId}-staff-${index}@test.local`,
        passwordHash,
        role: 'STAFF',
      },
    });
    actors.push({ id: staff.id, role: 'STAFF', organisationId: orgId });
    const admin = await db.user.create({
      data: {
        organisationId: orgId,
        name: `Audit admin ${index}`,
        email: `${orgId}-admin-${index}@test.local`,
        passwordHash,
        role: 'ADMIN',
      },
    });
    administrators.push(admin);
  }
  await db.service.create({
    data: {
      id: serviceId,
      organisationId: orgId,
      name: 'Audit service',
      description: 'Isolated audit records',
      prefix: 'QA',
    },
  });
  for (const id of counters) await db.counter.create({ data: { id, name: id, serviceId } });
  queueId = (await db.queue.create({ data: { serviceId, day: '2000-01-01', sequence: 100 } })).id;
});
afterAll(async () => {
  vi.restoreAllMocks();
  await db.token.deleteMany({ where: { queue: { service: { organisationId: orgId } } } });
  await db.counterSession.deleteMany({ where: { counter: { serviceId } } });
  await db.counter.deleteMany({ where: { serviceId } });
  await db.queue.deleteMany({ where: { serviceId } });
  await db.service.deleteMany({ where: { organisationId: orgId } });
  for (const administrator of administrators)
    await db.$executeRaw`DELETE FROM "Session" WHERE sess->>'userId'=${administrator.id}`;
  await db.user.deleteMany({ where: { organisationId: orgId } });
  await db.organisation.delete({ where: { id: orgId } });
  await db.$disconnect();
  await pool.end();
});

describe('independent refinement audit', () => {
  it('prevents browser and reverse-proxy caching of session and ticket state', async () => {
    const response = await request(app)
      .get('/api/v1/tickets/current')
      .expect(200)
      .expect('Cache-Control', 'no-store');
    expect(response.headers.etag).toBeUndefined();
    await request(app).get('/api/v1/auth/me').expect('Cache-Control', 'no-store');
  });
  it('returns an explicit unavailable readiness state during a database outage', async () => {
    const query = vi
      .spyOn(db, '$queryRaw')
      .mockRejectedValueOnce(new Error('Database unavailable'));
    try {
      await request(app).get('/api/v1/ready').expect(503).expect({ status: 'unavailable' });
    } finally {
      query.mockRestore();
    }
    await request(app).get('/api/v1/ready').expect(200);
  });
  it('resolves 23/25-hour DST days and calendar date ranges correctly', async () => {
    const spring = await reportingWindow('America/New_York', 1, new Date('2026-03-08T16:00:00Z'));
    expect((spring.end.getTime() - spring.start.getTime()) / 3600000).toBe(23);
    const autumn = await reportingWindow('America/New_York', 1, new Date('2026-11-01T16:00:00Z'));
    expect((autumn.end.getTime() - autumn.start.getTime()) / 3600000).toBe(25);
    expect(
      (await reportingWindow('UTC', 1, new Date('2026-12-15T08:00:00Z'))).start.toISOString(),
    ).toBe('2026-12-15T00:00:00.000Z');
    expect(
      (
        await reportingWindow('Asia/Kolkata', 1, new Date('2026-12-15T08:00:00Z'))
      ).start.toISOString(),
    ).toBe('2026-12-14T18:30:00.000Z');
  });
  it('reconciles analytics with DB records and clips long-running sessions at the date boundary', async () => {
    const now = new Date('2026-03-09T16:00:00Z');
    const from = new Date('2026-03-09T04:00:00Z');
    await db.counterSession.create({
      data: {
        counterId: counters[0]!,
        userId: actors[0]!.id,
        openedAt: new Date('2026-03-08T20:00:00Z'),
        closedAt: new Date('2026-03-09T05:00:00Z'),
      },
    });
    await db.token.create({
      data: {
        queueId,
        sequence: 1,
        number: 'QA-old',
        accessHash: randomUUID(),
        guestId: randomUUID(),
        idempotencyKey: randomUUID(),
        status: 'COMPLETED',
        counterId: counters[0],
        joinedAt: new Date('2026-03-08T22:00:00Z'),
        calledAt: new Date('2026-03-09T03:30:00Z'),
        startedAt: new Date('2026-03-09T03:30:00Z'),
        completedAt: new Date('2026-03-09T04:30:00Z'),
      },
    });
    await db.token.create({
      data: {
        queueId,
        sequence: 2,
        number: 'QA-new',
        accessHash: randomUUID(),
        guestId: randomUUID(),
        idempotencyKey: randomUUID(),
        status: 'CANCELLED',
        joinedAt: new Date('2026-03-09T10:00:00Z'),
        cancelledAt: new Date('2026-03-09T10:05:00Z'),
      },
    });
    const result = await analytics(orgId, 1, now);
    const count = await db.token.count({
      where: { queue: { serviceId }, joinedAt: { gte: from, lte: now } },
    });
    expect(result.total).toBe(count);
    expect(result.total).toBe(1);
    expect(apiSchemas.Analytics.safeParse(result).success).toBe(true);
    expect(result.daily).toHaveLength(1);
    expect(result.distribution[0]?.count).toBe(count);
    expect(result.utilisation[0]).toMatchObject({ openMinutes: 60, busyMinutes: 30, percent: 50 });
    // The carried-over completion belongs to today's events, but yesterday's arrival cohort.
    expect(result.daily[0]?.completed).toBe(0);
    const overview = (await snapshot(true, orgId, now)).overview;
    expect(overview.total).toBe(1);
    expect(overview.completed).toBe(1);
  });
  it('excludes unfinished local days from forecast observations', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'insufficient_data', forecast: [] }), {
        status: 200,
      }),
    );
    try {
      await forecast(orgId, new Date('2026-03-09T16:00:00Z'));
      const observations = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string).observations as {
        date: string;
        hour: number;
        arrivals: number;
      }[];
      expect(observations).toHaveLength(24);
      expect(new Set(observations.map((row) => row.date))).toEqual(new Set(['2026-03-08']));
      expect(observations.reduce((sum, row) => sum + row.arrivals, 0)).toBe(1);
    } finally {
      fetchMock.mockRestore();
    }
  });
  it('preserves numbering and FIFO with simultaneous customers and two distinct staff owners', async () => {
    await Promise.all(actors.map((actor, index) => counterAction(counters[index]!, 'open', actor)));
    const keys = Array.from({ length: 12 }, () => ({ guest: randomUUID(), key: randomUUID() }));
    const joined = await Promise.all(
      keys.map((value) => joinQueue(serviceId, value.key, value.guest)),
    );
    const tokens = await db.token.findMany({
      where: { id: { in: joined.map((value) => value.id) } },
      orderBy: { sequence: 'asc' },
    });
    expect(tokens.map((token) => token.sequence)).toEqual(
      Array.from({ length: 12 }, (_, index) => 101 + index),
    );
    await Promise.all(
      actors.map((actor, index) =>
        counterAction(counters[index]!, 'call-next', actor, randomUUID()),
      ),
    );
    const called = await db.token.findMany({
      where: { queue: { serviceId }, status: 'CALLED' },
      orderBy: { sequence: 'asc' },
    });
    expect(called.map((token) => token.sequence)).toEqual([101, 102]);
    const first = called[0]!;
    const owner = actors[counters.indexOf(first.counterId!)]!;
    const privateCredentials = joined.find((value) => value.id === first.id)!;
    await tokenAction(first.id, 'recall', owner);
    await tokenAction(first.id, 'recall', owner);
    expect(await currentTicket(first.id, privateCredentials.credential)).toMatchObject({
      status: 'CALLED',
      recallCount: 2,
    });
    expect(
      (await snapshot(false, orgId)).tickets.find((value) => value.id === first.id)?.recallCount,
    ).toBeUndefined();
    await expect(counterAction(counters[0]!, 'close', actors[0]!)).rejects.toThrow('Finish');
    await expect(
      tokenAction(called[0]!.id, 'start', actors[called[0]!.counterId === counters[0] ? 1 : 0]!),
    ).rejects.toThrow('another staff');
    for (const ticket of called) {
      const owner = actors[counters.indexOf(ticket.counterId!)]!;
      await tokenAction(ticket.id, 'no-show', owner);
    }
    const third = joined.find((value) => value.id === tokens[2]!.id)!;
    const privateTicket = await currentTicket(third.id, third.credential);
    expect(privateTicket?.position).toBe(1);
    const publicView = await snapshot(false, orgId);
    expect(apiSchemas.Snapshot.safeParse(publicView).success).toBe(true);
    expect(publicView.counters.every((counter) => counter.ownerId === undefined)).toBe(true);
    expect(publicView.tickets.filter((ticket) => ticket.status === 'WAITING')).toHaveLength(6);
  });
  it('rejects observed inference without a registered active version', async () => {
    const token = await db.token.findFirstOrThrow({
      where: { queue: { serviceId }, status: 'WAITING' },
    });
    const ticket = {
      id: token.id,
      number: token.number,
      serviceId,
      status: 'WAITING' as const,
      joinedAt: token.joinedAt.toISOString(),
      calledAt: null,
      startedAt: null,
      completedAt: null,
      counterId: null,
      position: 1,
      estimateMinutes: 3,
    };
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const version = `observed-test-${token.id}`;
    try {
      const inactive = await predictTicket(ticket);
      expect(inactive).toMatchObject({ estimateMinutes: 3, estimateSource: 'baseline' });
      expect(fetchMock).not.toHaveBeenCalled();

      await db.modelVersion.create({
        data: {
          version,
          name: 'Observed test fixture',
          source: 'observed',
          active: true,
          metrics: {},
        },
      });
      for (const returnedVersion of [undefined, 'unregistered-audit-version', version]) {
        fetchMock.mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              minutes: 0.1,
              source: 'observed',
              version: returnedVersion,
            }),
          ),
        );
        expect(await predictTicket(ticket)).toMatchObject(
          returnedVersion === version
            ? { estimateMinutes: 0.1, estimateSource: 'ml' }
            : { estimateMinutes: 3, estimateSource: 'baseline' },
        );
      }
      expect(fetchMock).toHaveBeenCalledTimes(3);
    } finally {
      fetchMock.mockRestore();
      await db.modelVersion.deleteMany({ where: { version } });
    }
  });
  it('prevents concurrent administrator deactivation from orphaning the organisation', async () => {
    await Promise.all(
      actors.map((actor, index) => counterAction(counters[index]!, 'close', actor)),
    );
    const agents = [request.agent(app), request.agent(app)];
    const tokens: string[] = [];
    for (let index = 0; index < 2; index++) {
      const csrf = (await agents[index]!.get('/api/v1/auth/csrf')).body.token as string;
      const login = await agents[index]!.post('/api/v1/auth/login')
        .set('X-CSRF-Token', csrf)
        .send({ email: administrators[index]!.email, password })
        .expect(200);
      tokens.push(login.body.csrfToken as string);
    }
    const results = await Promise.all(
      agents.map((agent, index) =>
        agent
          .patch(`/api/v1/admin/staff/${administrators[1 - index]!.id}`)
          .set('X-CSRF-Token', tokens[index]!)
          .send({ active: false }),
      ),
    );
    expect(results.filter((result) => result.status === 200)).toHaveLength(1);
    expect(results.some((result) => [403, 409].includes(result.status))).toBe(true);
    expect(
      await db.user.count({ where: { organisationId: orgId, role: 'ADMIN', active: true } }),
    ).toBe(1);
  });
});
