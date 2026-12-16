import { createServer } from 'node:http';
import type { IncomingMessage } from 'node:http';
import type { Session, SessionData } from 'express-session';
import { Server } from 'socket.io';
import type { QueueSocketEvent, ServerEvents } from '@queueflow/contracts';
import { app } from './app.js';
import { env } from './config/env.js';
import { db, pool } from './lib/db.js';
import { allowedOrigins, sessionMiddleware } from './middleware/security.js';
import { makeRevision } from './modules/queues/service.js';
import { currentTicket } from './modules/queues/read.js';
const server = createServer(app);
const io = new Server<Record<string, never>, ServerEvents>(server, {
  cors: { origin: allowedOrigins, credentials: true },
  allowRequest: (req, done) =>
    done(null, !req.headers.origin || allowedOrigins.includes(req.headers.origin)),
  connectionStateRecovery: { maxDisconnectionDuration: 120000, skipMiddlewares: false },
});
io.engine.use(sessionMiddleware);
io.on('connection', async (socket) => {
  void socket.join('public-queues');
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
    const ticket = await currentTicket(req.session?.ticketId, req.session?.ticketCredential);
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
app.set('publish', (serviceId: string, event: QueueSocketEvent) => {
  const message = { serviceId, revision: makeRevision(), publishedAt: Date.now() };
  io.to('public-queues').emit('queue:updated', message);
  if (event !== 'queue:updated') io.to('public-queues').emit(event, message);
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
