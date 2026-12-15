import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { serviceSchema } from '@queueflow/contracts';
import { db } from '../../lib/db.js';
import { AppError } from '../../lib/errors.js';
import { requireAdmin } from '../../middleware/security.js';
import { forecast } from '../predictions/service.js';
import { analytics } from '../analytics/service.js';
import { snapshot } from '../queues/read.js';
export const adminRouter = Router();
adminRouter.use(requireAdmin);
adminRouter.get('/overview', async (req, res) =>
  res.json((await snapshot(true, req.actor!.organisationId)).overview),
);
adminRouter.get('/analytics', async (req, res) =>
  res.json(
    await analytics(
      req.actor!.organisationId,
      z.coerce.number().int().min(1).max(90).default(7).parse(req.query.days),
    ),
  ),
);
adminRouter.get('/services', async (req, res) =>
  res.json(
    await db.service.findMany({
      where: { organisationId: req.actor!.organisationId, archived: false },
    }),
  ),
);
adminRouter.get('/tokens', async (req, res) => {
  const page = z.coerce.number().int().min(1).default(1).parse(req.query.page);
  const limit = z.coerce.number().int().min(1).max(100).default(25).parse(req.query.limit);
  const status = z
    .enum(['WAITING', 'CALLED', 'SERVING', 'COMPLETED', 'CANCELLED', 'NO_SHOW'])
    .optional()
    .parse(req.query.status);
  const serviceId = z.string().optional().parse(req.query.serviceId);
  const where = {
    queue: {
      service: { organisationId: req.actor!.organisationId },
      ...(serviceId ? { serviceId } : {}),
    },
    ...(status ? { status } : {}),
  };
  const [total, rows] = await Promise.all([
    db.token.count({ where }),
    db.token.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { joinedAt: 'desc' },
      select: {
        id: true,
        number: true,
        status: true,
        joinedAt: true,
        calledAt: true,
        startedAt: true,
        completedAt: true,
        counterId: true,
        queue: { select: { serviceId: true, day: true } },
      },
    }),
  ]);
  res.json({ data: rows, page, limit, total, pages: Math.ceil(total / limit) });
});
adminRouter.put('/services/:id', async (req, res) => {
  const input = serviceSchema.parse(req.body);
  const id = String(req.params.id);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Organisation" WHERE id=${req.actor!.organisationId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Service" WHERE id=${id} FOR UPDATE`;
    const existing = await tx.service.findUnique({ where: { id } });
    if (existing && existing.organisationId !== req.actor!.organisationId)
      throw new AppError(403, 'Service access denied.');
    if (existing?.archived) throw new AppError(409, 'Archived services cannot be edited.');
    await tx.service.upsert({
      where: { id },
      create: { id, ...input, organisationId: req.actor!.organisationId },
      update: input,
    });
  });
  req.app.get('publish')(id, 'queue:updated');
  res.json({ ok: true });
});
adminRouter.delete('/services/:id', async (req, res) => {
  const id = String(req.params.id);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Service" WHERE id=${id} FOR UPDATE`;
    const service = await tx.service.findFirst({
      where: { id, organisationId: req.actor!.organisationId },
    });
    if (!service) throw new AppError(404, 'Service not found.');
    if (await tx.counter.count({ where: { serviceId: id, open: true } }))
      throw new AppError(409, 'Close this service’s counters before archiving.');
    if (
      await tx.token.count({
        where: { queue: { serviceId: id }, status: { in: ['WAITING', 'CALLED', 'SERVING'] } },
      })
    )
      throw new AppError(409, 'Finish or cancel active tickets before archiving.');
    await tx.service.update({ where: { id }, data: { archived: true, paused: true } });
  });
  req.app.get('publish')(id, 'queue:updated');
  res.json({ ok: true });
});
adminRouter.get('/counters', async (req, res) =>
  res.json(
    await db.counter.findMany({
      where: { service: { organisationId: req.actor!.organisationId } },
    }),
  ),
);
adminRouter.put('/counters/:id', async (req, res) => {
  const value = z
    .object({ name: z.string().min(2).max(80), serviceId: z.string().min(1) })
    .parse(req.body);
  const service = await db.service.findFirst({
    where: { id: value.serviceId, organisationId: req.actor!.organisationId, archived: false },
  });
  if (!service) throw new AppError(404, 'Service not found.');
  const id = String(req.params.id);
  await db.$transaction(async (tx) => {
    const preview = await tx.counter.findUnique({ where: { id } });
    for (const serviceId of [
      ...new Set([value.serviceId, ...(preview ? [preview.serviceId] : [])]),
    ].sort())
      await tx.$queryRaw`SELECT id FROM "Service" WHERE id=${serviceId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Counter" WHERE id=${id} FOR UPDATE`;
    const existing = await tx.counter.findUnique({ where: { id }, include: { service: true } });
    const target = await tx.service.findFirst({
      where: { id: value.serviceId, organisationId: req.actor!.organisationId, archived: false },
    });
    if (!target) throw new AppError(404, 'Service not found.');
    if (existing && existing.serviceId !== preview?.serviceId)
      throw new AppError(409, 'Counter configuration changed. Reload and retry.');
    if (existing) {
      if (existing.service.organisationId !== req.actor!.organisationId)
        throw new AppError(403, 'Counter access denied.');
      if (
        existing.open ||
        (await tx.token.count({ where: { counterId: id, status: { in: ['CALLED', 'SERVING'] } } }))
      )
        throw new AppError(409, 'Close the counter before changing its configuration.');
    }
    await tx.counter.upsert({ where: { id }, create: { id, ...value }, update: value });
  });
  req.app.get('publish')(service.id, 'counter:updated');
  res.json({ ok: true });
});
adminRouter.delete('/counters/:id', async (req, res) => {
  const id = String(req.params.id);
  const preview = await db.counter.findFirst({
    where: { id, service: { organisationId: req.actor!.organisationId } },
  });
  if (!preview) throw new AppError(404, 'Counter not found.');
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Service" WHERE id=${preview.serviceId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Counter" WHERE id=${id} FOR UPDATE`;
    const counter = await tx.counter.findUnique({ where: { id } });
    if (!counter) throw new AppError(404, 'Counter not found.');
    if (counter.serviceId !== preview.serviceId)
      throw new AppError(409, 'Counter configuration changed. Reload and retry.');
    if (counter.open) throw new AppError(409, 'Close this counter first.');
    if (
      (await tx.token.count({ where: { counterId: id } })) ||
      (await tx.counterSession.count({ where: { counterId: id } }))
    )
      throw new AppError(409, 'This counter has historical records and must be retained.');
    await tx.counter.delete({ where: { id } });
  });
  req.app.get('publish')(preview.serviceId, 'counter:updated');
  res.json({ ok: true });
});
adminRouter.get('/staff', async (req, res) =>
  res.json(
    await db.user.findMany({
      where: { organisationId: req.actor!.organisationId, active: true },
      select: { id: true, name: true, email: true, role: true },
      orderBy: { name: 'asc' },
    }),
  ),
);
adminRouter.post('/staff', async (req, res) => {
  const value = z
    .object({
      name: z.string().min(2).max(80),
      email: z.email(),
      password: z
        .string()
        .min(12)
        .refine(
          (value) => Buffer.byteLength(value, 'utf8') <= 72,
          'Password must be at most 72 UTF-8 bytes.',
        ),
      role: z.enum(['STAFF', 'ADMIN']),
    })
    .parse(req.body);
  await db.user.create({
    data: {
      organisationId: req.actor!.organisationId,
      name: value.name,
      email: value.email.toLowerCase(),
      passwordHash: await bcrypt.hash(value.password, 12),
      role: value.role,
    },
  });
  res.status(201).json({ ok: true });
});
adminRouter.patch('/staff/:id', async (req, res) => {
  const value = z
    .object({
      name: z.string().min(2).max(80).optional(),
      role: z.enum(['STAFF', 'ADMIN']).optional(),
      active: z.boolean().optional(),
    })
    .parse(req.body);
  const id = String(req.params.id);
  if (id === req.actor!.id && (value.active === false || value.role === 'STAFF'))
    throw new AppError(409, 'You cannot remove your own administrator access.');
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Organisation" WHERE id=${req.actor!.organisationId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${id} FOR UPDATE`;
    const actor = await tx.user.findUnique({ where: { id: req.actor!.id } });
    if (!actor?.active || actor.role !== 'ADMIN')
      throw new AppError(403, 'Administrator access is no longer available.');
    const target = await tx.user.findFirst({
      where: { id, organisationId: req.actor!.organisationId },
    });
    if (!target) throw new AppError(404, 'Team member not found.');
    if (
      target.active &&
      target.role === 'ADMIN' &&
      (value.active === false || value.role === 'STAFF') &&
      !(await tx.user.count({
        where: {
          organisationId: target.organisationId,
          active: true,
          role: 'ADMIN',
          id: { not: id },
        },
      }))
    )
      throw new AppError(409, 'At least one active administrator must remain.');
    if (value.active === false && (await tx.counter.count({ where: { ownerId: id, open: true } })))
      throw new AppError(
        409,
        'Close this team member’s counters before deactivating their account.',
      );
    await tx.user.update({ where: { id }, data: value });
  });
  res.json({ ok: true });
});
adminRouter.put('/settings', async (req, res) => {
  const value = z
    .object({
      name: z.string().min(2).max(80),
      timezone: z.string().refine((value) => {
        try {
          new Intl.DateTimeFormat('en', { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }, 'Invalid timezone'),
    })
    .parse(req.body);
  await db.organisation.update({ where: { id: req.actor!.organisationId }, data: value });
  res.json({ ok: true });
});
adminRouter.get('/predictions', async (req, res) => {
  const observations = await db.token.count({
    where: {
      queue: { service: { organisationId: req.actor!.organisationId } },
    },
  });
  res.json({
    observations,
    ...(await forecast(req.actor!.organisationId)),
  });
});
adminRouter.get('/model-performance', async (_req, res) =>
  res.json(await db.modelVersion.findMany({ orderBy: { createdAt: 'desc' } })),
);
