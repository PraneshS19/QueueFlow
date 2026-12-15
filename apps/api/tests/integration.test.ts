import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { app } from '../src/app.js';
import { db, pool } from '../src/lib/db.js';
import { counterAction, joinQueue, tokenAction } from '../src/modules/queues/service.js';
import { provisionAdmin } from '../src/jobs/provision-admin.js';
const scope = randomUUID();
const serviceId = `test-service-${scope}`;
const password = `Test-${randomUUID()}!`;
const email = `admin-${scope}@test.local`;
const staffEmail = `staff-${scope}@test.local`;
const orgId = `test-org-${scope}`;
let actor: { id: string; role: 'ADMIN'; organisationId: string };
let staffId = '';
beforeAll(async () => {
  await db.organisation.create({ data: { id: orgId, name: 'Isolated integration fixture' } });
  const passwordHash = await bcrypt.hash(password, 4);
  const user = await db.user.create({
    data: { email, name: 'Test Admin', role: 'ADMIN', passwordHash, organisationId: orgId },
  });
  actor = { id: user.id, role: 'ADMIN', organisationId: orgId };
  staffId = (
    await db.user.create({
      data: { email: staffEmail, name: 'Test Staff', passwordHash, organisationId: orgId },
    })
  ).id;
  await db.service.create({
    data: {
      id: serviceId,
      organisationId: orgId,
      name: 'Test service',
      description: 'Isolated disposable test fixture',
      prefix: 'T',
      averageMinutes: 5,
    },
  });
  for (const id of ['one', 'two'])
    await db.counter.create({ data: { id: `${scope}-${id}`, name: id, serviceId } });
});
afterAll(async () => {
  await db.prediction.deleteMany({ where: { token: { queue: { serviceId } } } });
  await db.token.deleteMany({ where: { queue: { serviceId } } });
  await db.queue.deleteMany({ where: { serviceId } });
  await db.counterSession.deleteMany({ where: { counter: { serviceId } } });
  await db.counter.deleteMany({ where: { serviceId } });
  await db.service.deleteMany({ where: { organisationId: orgId } });
  await db.$executeRaw`DELETE FROM "Session" WHERE sess->>'userId' IN (${actor?.id || ''},${staffId})`;
  await db.user.deleteMany({ where: { organisationId: orgId } });
  await db.organisation.deleteMany({ where: { id: orgId } });
  await db.$disconnect();
  await pool.end();
});
describe('real PostgreSQL queue and HTTP integration', () => {
  it('provisions an initial administrator without overwriting existing access', async () => {
    const input = {
      INITIAL_ADMIN_EMAIL: `bootstrap-${scope}@test.local`,
      INITIAL_ADMIN_NAME: 'Bootstrap administrator',
      INITIAL_ADMIN_PASSWORD: password,
      ORGANISATION_ID: orgId,
      ORGANISATION_NAME: 'Isolated integration fixture',
    };
    await provisionAdmin(input);
    const user = await db.user.findUniqueOrThrow({ where: { email: input.INITIAL_ADMIN_EMAIL } });
    expect(user.role).toBe('ADMIN');
    expect(await bcrypt.compare(password, user.passwordHash)).toBe(true);
    await expect(provisionAdmin(input)).rejects.toThrow('already exists');
  });
  it('blocks unauthorised operations and enforces CSRF', async () => {
    await request(app).get('/api/v1/admin/overview').expect(401);
    await request(app)
      .post('/api/v1/queues/join')
      .send({ serviceId, idempotencyKey: randomUUID() })
      .expect(403);
  });
  it('rotates sessions, persists login, rejects bad credentials and staff administration', async () => {
    const agent = request.agent(app);
    const csrf = (await agent.get('/api/v1/auth/csrf')).body.token as string;
    const before = (await agent.get('/api/v1/auth/csrf')).headers['set-cookie'];
    await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf)
      .send({ email, password: 'WrongPassword!1' })
      .expect(401);
    const login = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf)
      .send({ email, password })
      .expect(200);
    expect(login.headers['set-cookie']).not.toEqual(before);
    await agent
      .get('/api/v1/auth/me')
      .expect(200)
      .expect((res) => expect(res.body.role).toBe('ADMIN'));
    await agent
      .post('/api/v1/auth/logout')
      .set('X-CSRF-Token', login.body.csrfToken as string)
      .send({})
      .expect(200);
    expect((await agent.get('/api/v1/auth/me')).body).toBeNull();
    const staff = request.agent(app);
    const token = (await staff.get('/api/v1/auth/csrf')).body.token as string;
    await staff
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', token)
      .send({ email: staffEmail, password })
      .expect(200);
    await staff.get('/api/v1/admin/overview').expect(403);
  });
  it('rejects closed counters, generates 20 unique concurrent tickets and deduplicates joins', async () => {
    await expect(joinQueue(serviceId, randomUUID(), randomUUID())).rejects.toThrow('No counters');
    await counterAction(`${scope}-one`, 'open', actor);
    await counterAction(`${scope}-two`, 'open', actor);
    const keys = Array.from({ length: 20 }, () => ({ key: randomUUID(), guest: randomUUID() }));
    const results = await Promise.all(keys.map((x) => joinQueue(serviceId, x.key, x.guest)));
    expect(new Set(results.map((r) => r.id)).size).toBe(20);
    const numbers = await db.token.findMany({
      where: { queue: { serviceId } },
      select: { sequence: true },
    });
    expect(numbers.map((n) => n.sequence).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
    const repeat = await joinQueue(serviceId, keys[0]!.key, keys[0]!.guest);
    expect(repeat).toEqual(results[0]);
    await expect(joinQueue(serviceId, randomUUID(), keys[0]!.guest)).rejects.toThrow(
      'active ticket',
    );
  });
  it('serialises simultaneous counter calls and prevents invalid transitions', async () => {
    const [one, two] = [`${scope}-one`, `${scope}-two`];
    await Promise.all([
      counterAction(one, 'call-next', actor),
      counterAction(two, 'call-next', actor),
    ]);
    const active = await db.token.findMany({
      where: { queue: { serviceId }, status: 'CALLED' },
      orderBy: { sequence: 'asc' },
    });
    expect(active.map((t) => t.sequence)).toEqual([1, 2]);
    expect(new Set(active.map((t) => t.counterId)).size).toBe(2);
    await expect(counterAction(one, 'call-next', actor)).rejects.toThrow('Finish');
    await expect(counterAction(one, 'close', actor)).rejects.toThrow('Finish');
    await expect(tokenAction(active[0]!.id, 'complete', actor)).rejects.toThrow('no longer');
    await tokenAction(active[0]!.id, 'recall', actor);
    await tokenAction(active[0]!.id, 'start', actor);
    await tokenAction(active[0]!.id, 'complete', actor);
    await tokenAction(active[0]!.id, 'complete', actor);
    const complete = await db.token.findUniqueOrThrow({ where: { id: active[0]!.id } });
    expect(complete.completedAt!.getTime()).toBeGreaterThanOrEqual(complete.startedAt!.getTime());
  });
  it('authorises counter ownership on the server', async () => {
    await expect(
      counterAction(`${scope}-two`, 'call-next', {
        id: staffId,
        role: 'STAFF',
        organisationId: orgId,
      }),
    ).rejects.toThrow('another staff');
  });
  it('retains open services and counters with historical records', async () => {
    const agent = request.agent(app);
    const csrf = (await agent.get('/api/v1/auth/csrf')).body.token as string;
    const login = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf)
      .send({ email, password })
      .expect(200);
    const token = login.body.csrfToken as string;
    await agent
      .delete(`/api/v1/admin/services/${serviceId}`)
      .set('X-CSRF-Token', token)
      .expect(409);
    const completed = await db.token.findFirstOrThrow({
      where: { queue: { serviceId }, status: 'COMPLETED' },
    });
    await counterAction(completed.counterId!, 'close', actor);
    await agent
      .delete(`/api/v1/admin/counters/${completed.counterId}`)
      .set('X-CSRF-Token', token)
      .expect(409);
    expect(await db.counter.findUnique({ where: { id: completed.counterId! } })).not.toBeNull();
  });
  it('guest HTTP ticket survives a new request and cancellation is idempotent', async () => {
    const guest = request.agent(app);
    const csrf = (await guest.get('/api/v1/auth/csrf')).body.token as string;
    const key = randomUUID();
    const first = await guest
      .post('/api/v1/queues/join')
      .set('X-CSRF-Token', csrf)
      .send({ serviceId, idempotencyKey: key })
      .expect(201);
    const second = await guest
      .post('/api/v1/queues/join')
      .set('X-CSRF-Token', csrf)
      .send({ serviceId, idempotencyKey: key })
      .expect(201);
    expect(first.body.id).toBe(second.body.id);
    expect((await guest.get('/api/v1/tickets/current')).body.id).toBe(first.body.id);
    expect((await request(app).get('/api/v1/tickets/current')).body).toBeNull();
    await guest.post('/api/v1/tickets/cancel').set('X-CSRF-Token', csrf).send({}).expect(200);
    await guest.post('/api/v1/tickets/cancel').set('X-CSRF-Token', csrf).send({}).expect(200);
    expect((await guest.get('/api/v1/tickets/current')).body.status).toBe('CANCELLED');
  });
  it('paginates historical records across dates without exposing private credentials', async () => {
    const completed = await db.token.findFirstOrThrow({
      where: { queue: { serviceId }, status: 'COMPLETED' },
    });
    const oldQueue = await db.queue.create({
      data: { serviceId, day: '2026-01-01', sequence: completed.sequence },
    });
    await db.token.update({
      where: { id: completed.id },
      data: {
        queueId: oldQueue.id,
        joinedAt: new Date('2026-01-01T09:00:00Z'),
        calledAt: new Date('2026-01-01T09:05:00Z'),
        startedAt: new Date('2026-01-01T09:06:00Z'),
        completedAt: new Date('2026-01-01T09:10:00Z'),
      },
    });
    const agent = request.agent(app);
    const csrf = (await agent.get('/api/v1/auth/csrf')).body.token as string;
    await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf)
      .send({ email: staffEmail, password })
      .expect(200);
    const result = await agent
      .get(`/api/v1/staff/history?page=1&limit=1&search=${completed.number}`)
      .expect(200);
    expect(result.body.total).toBe(1);
    expect(result.body.tickets).toHaveLength(1);
    expect(result.body.tickets[0].joinedAt).toBe('2026-01-01T09:00:00.000Z');
    expect(result.body.tickets[0].accessHash).toBeUndefined();
    expect(result.body.tickets[0].guestId).toBeUndefined();
  });
  it('rejects malformed CSRF and rate-limits repeated login/join attempts', async () => {
    const agent = request.agent(app);
    const csrf = (await agent.get('/api/v1/auth/csrf')).body.token as string;
    await agent
      .post('/api/v1/queues/join')
      .set('X-CSRF-Token', 'é'.repeat(64))
      .send({ serviceId, idempotencyKey: randomUUID() })
      .expect(403);
    const loginStatuses: number[] = [];
    for (let i = 0; i < 16; i++)
      loginStatuses.push(
        (
          await agent
            .post('/api/v1/auth/login')
            .set('X-CSRF-Token', csrf)
            .send({ email: 'nonexistent@example.test', password: 'WrongPassword!12' })
        ).status,
      );
    expect(loginStatuses).toContain(429);
    const joinStatuses: number[] = [];
    for (let i = 0; i < 12; i++)
      joinStatuses.push(
        (
          await agent
            .post('/api/v1/queues/join')
            .set('X-CSRF-Token', csrf)
            .send({ serviceId: 'does-not-exist', idempotencyKey: randomUUID() })
        ).status,
      );
    expect(joinStatuses).toContain(429);
    // Another guest behind the same campus NAT keeps an independent join budget.
    const otherGuest = request.agent(app);
    const otherCsrf = (await otherGuest.get('/api/v1/auth/csrf')).body.token as string;
    await otherGuest
      .post('/api/v1/queues/join')
      .set('X-CSRF-Token', otherCsrf)
      .send({ serviceId: 'does-not-exist', idempotencyKey: randomUUID() })
      .expect(404);
  });
});
