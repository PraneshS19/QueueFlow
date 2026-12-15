import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@prisma/client';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { db, pool } from '../lib/db.js';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';
declare module 'express-session' {
  interface SessionData {
    userId?: string;
    csrf?: string;
    guestId?: string;
    ticketId?: string;
    ticketCredential?: string;
  }
}
declare module 'express-serve-static-core' {
  interface Request {
    actor?: { id: string; name: string; email: string; role: Role; organisationId: string };
  }
}
const PgStore = connectPgSimple(session);
export const sessionMiddleware = session({
  name: 'qf.sid',
  secret: env.SESSION_SECRET,
  store: new PgStore({ pool, tableName: 'Session', createTableIfMissing: false }),
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  },
});
export function csrfToken(req: Request) {
  req.session.guestId ||= randomUUID();
  return (req.session.csrf ||= randomBytes(32).toString('hex'));
}
export const allowedOrigins = [
  env.WEB_ORIGIN,
  ...(new URL(env.WEB_ORIGIN).hostname === 'localhost'
    ? [env.WEB_ORIGIN.replace('localhost', '127.0.0.1')]
    : []),
  ...(env.NODE_ENV !== 'production' ? ['http://127.0.0.1:5173', 'http://localhost:5173'] : []),
];
export function csrfProtection(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const value = req.get('X-CSRF-Token');
  const expected = req.session.csrf;
  if (
    !value ||
    !expected ||
    !/^[a-f0-9]{64}$/.test(value) ||
    value.length !== expected.length ||
    !timingSafeEqual(Buffer.from(value), Buffer.from(expected))
  )
    return next(new AppError(403, 'Security token expired. Reload and try again.'));
  const origin = req.get('Origin');
  if (origin && !allowedOrigins.includes(origin))
    return next(new AppError(403, 'Request origin is not allowed.'));
  next();
}
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  if (!req.session.userId) return next(new AppError(401, 'Please sign in to continue.'));
  const user = await db.user.findUnique({ where: { id: req.session.userId } });
  if (!user?.active) return next(new AppError(401, 'Your account is unavailable.'));
  req.actor = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    organisationId: user.organisationId,
  };
  next();
}
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.actor?.role !== 'ADMIN') return next(new AppError(403, 'Administrator access required.'));
  next();
}
export const saveSession = (req: Request) =>
  new Promise<void>((resolve, reject) =>
    req.session.save((error) => (error ? reject(error) : resolve())),
  );
export const regenerateSession = (req: Request) =>
  new Promise<void>((resolve, reject) =>
    req.session.regenerate((error) => (error ? reject(error) : resolve())),
  );
