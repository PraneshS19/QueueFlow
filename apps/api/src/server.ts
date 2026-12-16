import { createServer } from 'node:http';
import type { IncomingMessage } from 'node:http';
import type { Session, SessionData } from 'express-session';
import { Server } from 'socket.io';
import type { QueueSocketEvent, ServerEvents } from '@queueflow/contracts';
import { app } from './app.js';
import { env } from './config/env.js';
import { db, pool } from './lib/db.js';
import { allowedOrigins, sessionMiddleware } from './middleware/security.js';
import { hashCredential, makeRevision } from './modules/queues/service.js';
import { invalidatePublicSnapshot, publicSnapshot } from './modules/queues/read.js';
const server = createServer(app);
const io = new Server<Record<string, never>, ServerEvents>(server, {
  cors: { origin: allowedOrigins, credentials: true },
  allowRequest: (req, done) =>
    done(null, !req.headers.origin || allowedOrigins.includes(req.headers.origin)),
  connectionStateRecovery: { maxDisconnectionDuration: 120000, skipMiddlewares: false },
});
io.engine.use(sessionMiddleware);
io.on('connection', async (socket) => {
  const viewClient = socket.handshake.auth?.queueView === true;
  void socket.leave(viewClient ? 'public-queues' : 'queue-views');
  void socket.join(viewClient ? 'queue-views' : 'public-queues');
  const req = socket.request as IncomingMessage & { session?: Session & Partial<SessionData> };
  try {
    const rooms: string[] = [];
    const user = req.session?.userId
      ? await db.user.findUnique({ where: { id: req.session.userId } })
      : null;
    const org = user?.active
      ? await db.organisation.findUnique({ where: { id: user.organisationId } })
      : await db.organisation.findFirst();
    if (org) {
      const services = await db.service.findMany({
        where: { organisationId: org.id, archived: false },
        select: { id: true },
      });
      rooms.push(...services.map((service) => `service:${service.id}`));
    }
    const { ticketId, ticketCredential } = req.session || {};
    const ticket =
      ticketId && ticketCredential
        ? await db.token.findFirst({
            where: { id: ticketId, accessHash: hashCredential(ticketCredential) },
            select: { id: true },
          })
        : null;
    if (ticket) rooms.push(`ticket:${ticket.id}`);
    if (user?.active) {
      rooms.push(`staff:${user.organisationId}`);
      const counters = await db.counter.findMany({
        where: {
          service: { organisationId: user.organisationId },
          ...(user.role === 'ADMIN' ? {} : { ownerId: user.id }),
        },
        select: { id: true },
      });
      rooms.push(...counters.map((counter) => `counter:${counter.id}`));
    }
    if (socket.connected) await socket.join(rooms);
  } catch {
    /* Public invalidation and HTTP recovery remain available during transient DB outages. */
  }
});
const changedServices = new Set<string>();
let firstChangeAt = 0;
let flushing = false;
let flushTimer: ReturnType<typeof setTimeout> | undefined;
function scheduleQueueView() {
  if (flushTimer || flushing) return;
  flushTimer = setTimeout(() => void flushQueueView(), 850);
  flushTimer.unref();
}
async function flushQueueView() {
  flushTimer = undefined;
  flushing = true;
  const serviceIds = [...changedServices];
  changedServices.clear();
  const publishedAt = firstChangeAt;
  firstChangeAt = 0;
  try {
    const view = await publicSnapshot();
    io.to('queue-views').emit('queue:view', { serviceIds, publishedAt, snapshot: view });
  } catch {
    // Clients can refresh via their ordinary HTTP recovery path.
    io.to('queue-views').emit('queue:view', { serviceIds, publishedAt });
  } finally {
    flushing = false;
    if (changedServices.size) scheduleQueueView();
  }
}
app.set('publish', (serviceId: string, event: QueueSocketEvent) => {
  invalidatePublicSnapshot();
  const message = { serviceId, revision: makeRevision(), publishedAt: Date.now() };
  io.to('public-queues').emit('queue:updated', message);
  if (event !== 'queue:updated') io.to('public-queues').emit(event, message);
  if (io.sockets.adapter.rooms.has('queue-views')) {
    firstChangeAt ||= message.publishedAt;
    changedServices.add(serviceId);
    scheduleQueueView();
  }
});
server.listen(env.PORT, '0.0.0.0', () => console.info(`QueueFlow API listening on ${env.PORT}`));
const shutdown = () => {
  io.close();
  server.close(() => {
    void db
      .$disconnect()
      .then(() => pool.end())
      .then(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
