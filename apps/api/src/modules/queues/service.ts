import { createHash, createHmac, randomUUID } from 'node:crypto';
import type { Prisma, TokenStatus } from '@prisma/client';
import { canTransition } from '@queueflow/contracts';
import { env } from '../../config/env.js';
import { db } from '../../lib/db.js';
import { AppError } from '../../lib/errors.js';
export const hashCredential = (value: string) => createHash('sha256').update(value).digest('hex');
export function dayKey(timezone: string, date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
async function lockService(tx: Prisma.TransactionClient, id: string) {
  const [service] = await tx.$queryRaw<
    {
      id: string;
      organisationId: string;
      timezone: string;
      prefix: string;
      archived: boolean;
      paused: boolean;
    }[]
  >`SELECT s.id, s."organisationId", o.timezone, s.prefix, s.archived, s.paused
      FROM "Service" s JOIN "Organisation" o ON o.id=s."organisationId"
      WHERE s.id=${id} FOR UPDATE OF s`;
  if (!service || service.archived) throw new AppError(404, 'Service not found.');
  return service;
}
// Requests for the same service would otherwise hold pool slots while all
// waiting for one row lock. PostgreSQL still locks and validates each join.
const pendingJoins = new Map<string, Promise<void>>();
export async function joinQueue(serviceId: string, idempotencyKey: string, guestId: string) {
  const queuedAt = performance.now();
  const previous = pendingJoins.get(serviceId) ?? Promise.resolve();
  const result = previous.then(() => {
    if (performance.now() - queuedAt > 10000)
      throw new AppError(503, 'The queue is busy. Please try again.');
    return allocateTicket(serviceId, idempotencyKey, guestId);
  });
  const tail = result.then(
    () => undefined,
    () => undefined,
  );
  pendingJoins.set(serviceId, tail);
  void tail.then(() => {
    if (pendingJoins.get(serviceId) === tail) pendingJoins.delete(serviceId);
  });
  return result;
}

async function allocateTicket(serviceId: string, idempotencyKey: string, guestId: string) {
  const credential = createHmac('sha256', env.SESSION_SECRET)
    .update(`${guestId}:${idempotencyKey}`)
    .digest('base64url');
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${guestId}))::text`;
      const service = await lockService(tx, serviceId);
      const existing = await tx.token.findUnique({ where: { idempotencyKey } });
      if (existing) {
        if (existing.guestId !== guestId) throw new AppError(409, 'Request key is already used.');
        const queue = await tx.queue.findUniqueOrThrow({ where: { id: existing.queueId } });
        if (queue.serviceId !== serviceId)
          throw new AppError(409, 'Request key belongs to another service.');
        return { id: existing.id, credential };
      }
      const [availability] = await tx.$queryRaw<
        { active: boolean; open: boolean; sequence: number }[]
      >`SELECT
        EXISTS(SELECT 1 FROM "Token" WHERE "guestId"=${guestId}
          AND status IN ('WAITING', 'CALLED', 'SERVING')) AS active,
        EXISTS(SELECT 1 FROM "Counter" WHERE "serviceId"=${serviceId} AND open) AS open,
        COALESCE((SELECT max(sequence) FROM "Queue" WHERE "serviceId"=${serviceId}), 0) AS sequence`;
      if (availability!.active) throw new AppError(409, 'You already have an active ticket.');
      if (service.paused)
        throw new AppError(409, 'This service is paused. Your existing place is preserved.');
      if (!availability!.open) throw new AppError(409, 'No counters are open for this service.');
      const day = dayKey(service.timezone);
      const nextSequence = availability!.sequence + 1;
      const queue = await tx.queue.upsert({
        where: { serviceId_day: { serviceId, day } },
        create: { serviceId, day, sequence: nextSequence },
        update: { sequence: nextSequence },
      });
      const token = await tx.token.create({
        data: {
          queueId: queue.id,
          sequence: queue.sequence,
          number: `${service.prefix}-${String(queue.sequence).padStart(3, '0')}`,
          accessHash: hashCredential(credential),
          guestId,
          idempotencyKey,
          joinedAt: new Date(),
          events: { create: { kind: 'CREATED' } },
        },
      });
      return { id: token.id, credential };
    },
    { timeout: 10000, maxWait: 10000 },
  );
}
type Actor = { id: string; role: 'STAFF' | 'ADMIN'; organisationId: string };
async function lockActor(tx: Prisma.TransactionClient, actor: Actor) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id=${actor.id} FOR UPDATE`;
  const user = await tx.user.findUnique({ where: { id: actor.id } });
  if (!user?.active || user.role !== actor.role || user.organisationId !== actor.organisationId)
    throw new AppError(403, 'Your access changed. Sign in again.');
}
function ownsCounter(counter: { ownerId: string | null }, actor: Actor) {
  if (actor.role !== 'ADMIN' && counter.ownerId !== actor.id)
    throw new AppError(403, 'This counter is assigned to another staff member.');
}
export async function counterAction(
  id: string,
  action: 'open' | 'close' | 'call-next',
  actor: Actor,
  requestKey?: string,
) {
  return db.$transaction(
    async (tx) => {
      await lockActor(tx, actor);
      const preview = await tx.counter.findUnique({ where: { id } });
      if (!preview) throw new AppError(404, 'Counter not found.');
      const service = await lockService(tx, preview.serviceId);
      if (service.organisationId !== actor.organisationId)
        throw new AppError(403, 'Counter access denied.');
      await tx.$queryRaw`SELECT id FROM "Counter" WHERE id=${id} FOR UPDATE`;
      const counter = await tx.counter.findUniqueOrThrow({ where: { id } });
      if (counter.serviceId !== service.id)
        throw new AppError(409, 'Counter configuration changed. Reload and retry.');
      const active = await tx.token.findFirst({
        where: { counterId: id, status: { in: ['CALLED', 'SERVING'] } },
      });
      if (action === 'open') {
        if (counter.open) {
          ownsCounter(counter, actor);
          return service.id;
        }
        if (active) throw new AppError(409, 'Finish the active customer first.');
        await tx.counter.update({ where: { id }, data: { open: true, ownerId: actor.id } });
        await tx.counterSession.create({ data: { counterId: id, userId: actor.id } });
        return service.id;
      }
      ownsCounter(counter, actor);
      if (action === 'close') {
        if (active)
          throw new AppError(409, 'Finish the current customer before closing your counter.');
        await tx.counter.update({ where: { id }, data: { open: false, ownerId: null } });
        await tx.counterSession.updateMany({
          where: { counterId: id, closedAt: null },
          data: { closedAt: new Date() },
        });
        return service.id;
      }
      if (
        requestKey &&
        (await tx.tokenEvent.findFirst({
          where: { kind: `CALL:${requestKey}`, token: { counterId: id } },
        }))
      )
        return service.id;
      if (!counter.open) throw new AppError(409, 'Open this counter first.');
      if (service.paused) throw new AppError(409, 'This service is paused.');
      if (active) {
        if (
          requestKey &&
          (await tx.tokenEvent.findFirst({
            where: { tokenId: active.id, kind: `CALL:${requestKey}` },
          }))
        )
          return service.id;
        throw new AppError(409, 'Finish the current customer first.');
      }
      const rows = await tx.$queryRaw<
        { id: string }[]
      >`SELECT t.id FROM "Token" t JOIN "Queue" q ON q.id=t."queueId" WHERE q."serviceId"=${service.id} AND t.status='WAITING' ORDER BY t."joinedAt",q.day,t.sequence FOR UPDATE OF t SKIP LOCKED LIMIT 1`;
      const next = rows[0];
      if (!next) throw new AppError(409, 'The queue is empty.');
      await tx.token.update({
        where: { id: next.id },
        data: {
          status: 'CALLED',
          calledAt: new Date(),
          counterId: id,
          events: {
            create: [
              { kind: 'CALLED', actorId: actor.id },
              ...(requestKey ? [{ kind: `CALL:${requestKey}`, actorId: actor.id }] : []),
            ],
          },
        },
      });
      return service.id;
    },
    { timeout: 10000, maxWait: 10000 },
  );
}
export async function tokenAction(
  id: string,
  action: 'recall' | 'start' | 'complete' | 'no-show',
  actor: Actor,
) {
  return db.$transaction(async (tx) => {
    await lockActor(tx, actor);
    const preview = await tx.token.findUnique({ where: { id }, include: { queue: true } });
    if (!preview) throw new AppError(404, 'Ticket not found.');
    const service = await lockService(tx, preview.queue.serviceId);
    if (service.organisationId !== actor.organisationId)
      throw new AppError(403, 'Ticket access denied.');
    await tx.$queryRaw`SELECT id FROM "Token" WHERE id=${id} FOR UPDATE`;
    const token = await tx.token.findUniqueOrThrow({ where: { id } });
    if (!token.counterId) throw new AppError(409, 'This ticket has not been called.');
    const counter = await tx.counter.findUniqueOrThrow({ where: { id: token.counterId } });
    ownsCounter(counter, actor);
    if (action === 'recall') {
      if (token.status !== 'CALLED')
        throw new AppError(409, 'Only called tickets can be recalled.');
      await tx.tokenEvent.create({ data: { tokenId: id, kind: 'RECALLED', actorId: actor.id } });
      return service.id;
    }
    const next: TokenStatus =
      action === 'start' ? 'SERVING' : action === 'complete' ? 'COMPLETED' : 'NO_SHOW';
    if (token.status === next) return service.id;
    if (!canTransition(token.status, next))
      throw new AppError(409, 'That action is no longer available. Refresh the queue.');
    await tx.token.update({
      where: { id },
      data: {
        status: next,
        ...(next === 'SERVING'
          ? { startedAt: new Date() }
          : next === 'COMPLETED'
            ? { completedAt: new Date() }
            : { noShowAt: new Date() }),
        events: { create: { kind: next, actorId: actor.id } },
      },
    });
    return service.id;
  });
}
export async function cancelTicket(id: string, credential: string) {
  return db.$transaction(async (tx) => {
    const preview = await tx.token.findUnique({ where: { id }, include: { queue: true } });
    if (!preview || preview.accessHash !== hashCredential(credential))
      throw new AppError(404, 'Ticket not found.');
    await lockService(tx, preview.queue.serviceId);
    const token = await tx.token.findUniqueOrThrow({ where: { id } });
    if (token.status === 'CANCELLED') return preview.queue.serviceId;
    if (token.status !== 'WAITING')
      throw new AppError(409, 'Only waiting tickets can be cancelled.');
    await tx.token.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        events: { create: { kind: 'CANCELLED' } },
      },
    });
    return preview.queue.serviceId;
  });
}
export const makeRevision = () => randomUUID();
