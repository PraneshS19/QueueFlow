import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import { z, ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { joinSchema } from '@queueflow/contracts';
import { env } from './config/env.js';
import { db } from './lib/db.js';
import { AppError } from './lib/errors.js';
import { openapi } from './lib/openapi.js';
import { historyPage } from './modules/queues/history.js';
import {
  allowedOrigins,
  authenticate,
  csrfProtection,
  csrfToken,
  sessionMiddleware,
  saveSession,
} from './middleware/security.js';
import { authRouter } from './modules/auth/routes.js';
import { adminRouter } from './modules/admin/routes.js';
import { predictTicket } from './modules/predictions/service.js';
import {
  snapshot,
  currentTicket,
  publicSnapshot,
  invalidatePublicSnapshot,
} from './modules/queues/read.js';
import { cancelTicket, counterAction, joinQueue, tokenAction } from './modules/queues/service.js';
export const app = express();
app.disable('x-powered-by');
app.disable('etag');
app.set('trust proxy', env.TRUST_PROXY);
app.use(helmet());
app.use(
  cors({
    origin: (origin, done) => done(null, !origin || allowedOrigins.includes(origin)),
    credentials: true,
  }),
);
app.use(
  pinoHttp({
    redact: [
      'req.headers.cookie',
      'req.headers.authorization',
      'req.headers.x-csrf-token',
      'res.headers.set-cookie',
    ],
    autoLogging: env.NODE_ENV === 'production',
    serializers: {
      req: (request) => ({ id: request.id, method: request.method, url: request.url }),
      res: (response) => ({ statusCode: response.statusCode }),
    },
  }),
);
app.use(express.json({ limit: '32kb' }));
app.use('/api', (_req, res, next) => {
  // Session and queue state must never be reused by browser/CDN caches.
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/v1/openapi.json', (_req, res) => res.json(openapi));
app.get('/api/v1/ready', async (_req, res) => {
  try {
    await db.$queryRaw`SELECT 1`;
    res.json({ status: 'ready' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});
app.use(
  '/api',
  rateLimit({
    windowMs: 60000,
    // Campus networks commonly put many clients behind one public IP.
    limit: 3000,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down.' },
  }),
);
app.use(sessionMiddleware);
app.use(
  '/api',
  rateLimit({
    windowMs: 60000,
    limit: 300,
    skip: (req) => !req.session.userId && !req.session.guestId,
    keyGenerator: (req) =>
      req.session.userId
        ? `user:${req.session.userId}`
        : req.session.guestId
          ? `guest:${req.session.guestId}`
          : `ip:${ipKeyGenerator(req.ip || '127.0.0.1')}`,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down.' },
  }),
);
app.use(csrfProtection);
app.set('publish', invalidatePublicSnapshot);
app.use('/api/v1/auth', authRouter);
app.get('/api/v1/settings', async (_req, res) => {
  const settings = await db.organisation.findFirst({ select: { name: true, timezone: true } });
  res.json(settings || { name: 'Service centre', timezone: 'UTC' });
});
app.get('/api/v1/services', async (_req, res) => res.json((await publicSnapshot()).services));
app.get('/api/v1/services/:id/status', async (req, res) => {
  const s = (await publicSnapshot()).services.find((s) => s.id === req.params.id);
  if (!s) throw new AppError(404, 'Service not found.');
  res.json(s);
});
app.get('/api/v1/snapshot', async (req, res) => {
  const user = req.session.userId
    ? await db.user.findUnique({ where: { id: req.session.userId } })
    : null;
  res.json(user?.active ? await snapshot(true, user.organisationId) : await publicSnapshot());
});
app.get('/api/v1/tickets/current', async (req, res) => {
  const ticket = await currentTicket(req.session.ticketId, req.session.ticketCredential);
  res.json(ticket ? await predictTicket(ticket) : null);
});
const joinLimiter = rateLimit({
  windowMs: 60000,
  limit: 10,
  keyGenerator: (req) =>
    req.session.guestId
      ? `guest:${req.session.guestId}`
      : `ip:${ipKeyGenerator(req.ip || '127.0.0.1')}`,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Please wait a moment before joining again.' },
});
app.post('/api/v1/queues/join', joinLimiter, async (req, res) => {
  const value = joinSchema.parse(req.body);
  csrfToken(req);
  const result = await joinQueue(value.serviceId, value.idempotencyKey, req.session.guestId!);
  if (result.credential) {
    req.session.ticketId = result.id;
    req.session.ticketCredential = result.credential;
  } else if (req.session.ticketId !== result.id)
    throw new AppError(409, 'Ticket recovery requires the original browser session.');
  await saveSession(req);
  req.app.get('publish')(value.serviceId, 'token:created');
  const ticket = await currentTicket(req.session.ticketId, req.session.ticketCredential);
  res.status(201).json(ticket ? await predictTicket(ticket, true) : null);
});
app.post('/api/v1/tickets/cancel', async (req, res) => {
  if (!req.session.ticketId || !req.session.ticketCredential)
    throw new AppError(404, 'No current ticket.');
  const serviceId = await cancelTicket(req.session.ticketId, req.session.ticketCredential);
  req.app.get('publish')(serviceId, 'token:cancelled');
  res.json({ ok: true });
});
app.use('/api/v1/staff', authenticate);
app.get('/api/v1/staff/history', async (req, res) =>
  res.json(
    await historyPage(
      req.actor!.organisationId,
      z.coerce.number().int().min(1).default(1).parse(req.query.page),
      z.coerce.number().int().min(1).max(100).default(10).parse(req.query.limit),
      z.string().max(80).default('').parse(req.query.search),
    ),
  ),
);
app.get('/api/v1/staff/counters', async (req, res) =>
  res.json((await snapshot(true, req.actor!.organisationId)).counters),
);
app.post('/api/v1/staff/counters/:id/:action', async (req, res) => {
  const action = z.enum(['open', 'close', 'call-next']).parse(req.params.action);
  const key = req.get('Idempotency-Key');
  if (key) z.uuid().parse(key);
  const serviceId = await counterAction(String(req.params.id), action, req.actor!, key);
  req.app.get('publish')(serviceId, action === 'call-next' ? 'token:called' : 'counter:updated');
  res.json({ ok: true });
});
app.post('/api/v1/staff/tokens/:id/:action', async (req, res) => {
  const action = z.enum(['recall', 'start', 'complete', 'no-show']).parse(req.params.action);
  const serviceId = await tokenAction(String(req.params.id), action, req.actor!);
  const events = {
    recall: 'token:recalled',
    start: 'token:serving',
    complete: 'token:completed',
    'no-show': 'token:missed',
  } as const;
  req.app.get('publish')(serviceId, events[action]);
  res.json({ ok: true });
});
app.use('/api/v1/admin', authenticate, adminRouter);
app.use((_req, _res, next) => next(new AppError(404, 'Endpoint not found.')));
const errors: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) return next(error);
  if (
    error &&
    typeof error === 'object' &&
    'status' in error &&
    (error.status === 400 || error.status === 413)
  )
    return void res
      .status(error.status)
      .json({ error: error.status === 413 ? 'Request is too large.' : 'Invalid JSON request.' });
  if (error instanceof ZodError)
    return void res.status(400).json({
      error: 'Please check the submitted values.',
      details: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  if (error instanceof AppError)
    return void res.status(error.status).json({ error: error.message });
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
    return void res.status(409).json({ error: 'A record with these details already exists.' });
  req.log.error({ err: error }, 'Request failed');
  res.status(500).json({ error: 'An unexpected error occurred. Please try again.' });
};
app.use(errors);
