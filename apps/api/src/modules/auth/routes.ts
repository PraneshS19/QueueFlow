import { Router } from 'express';
import bcrypt from 'bcrypt';
import { rateLimit } from 'express-rate-limit';
import { loginSchema } from '@queueflow/contracts';
import { db } from '../../lib/db.js';
import { AppError } from '../../lib/errors.js';
import { csrfToken, regenerateSession, saveSession } from '../../middleware/security.js';
export const authRouter = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please try again later.' },
});
authRouter.get('/csrf', async (req, res) => {
  const token = csrfToken(req);
  await saveSession(req);
  res.json({ token });
});
authRouter.get('/me', async (req, res) => {
  const user = req.session.userId
    ? await db.user.findUnique({ where: { id: req.session.userId } })
    : null;
  res.json(
    user?.active ? { id: user.id, name: user.name, email: user.email, role: user.role } : null,
  );
});
authRouter.post('/login', loginLimiter, async (req, res) => {
  const value = loginSchema.parse(req.body);
  const user = await db.user.findUnique({ where: { email: value.email.toLowerCase() } });
  const dummyHash = '$2b$12$KIXvLQctfA9MgKTGmqXY0e9fhvL2Gi.U7Nj.MV9GME6fV3ZBjB1J2';
  const valid = await bcrypt.compare(value.password, user?.passwordHash || dummyHash);
  if (!user?.active || !valid) throw new AppError(401, 'Incorrect email or password.');
  const { guestId, ticketId, ticketCredential } = req.session;
  await regenerateSession(req);
  Object.assign(req.session, { userId: user.id, guestId, ticketId, ticketCredential });
  const csrf = csrfToken(req);
  await saveSession(req);
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role, csrfToken: csrf });
});
authRouter.post('/logout', async (req, res) => {
  const { guestId, ticketId, ticketCredential } = req.session;
  await regenerateSession(req);
  Object.assign(req.session, { guestId, ticketId, ticketCredential });
  const csrf = csrfToken(req);
  await saveSession(req);
  res.json({ ok: true, csrfToken: csrf });
});
