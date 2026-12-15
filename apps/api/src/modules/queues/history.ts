import type { Prisma } from '@prisma/client';
import type { HistoryPage } from '@queueflow/contracts';
import { db } from '../../lib/db.js';
export async function historyPage(
  organisationId: string,
  page: number,
  limit: number,
  search: string,
): Promise<HistoryPage> {
  const where: Prisma.TokenWhereInput = {
    queue: { service: { organisationId } },
    status: { in: ['COMPLETED', 'CANCELLED', 'NO_SHOW'] },
    ...(search
      ? {
          OR: [
            { number: { contains: search, mode: 'insensitive' } },
            { queue: { service: { name: { contains: search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };
  const [total, rows, services] = await Promise.all([
    db.token.count({ where }),
    db.token.findMany({
      where,
      orderBy: { joinedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { queue: { select: { serviceId: true } } },
    }),
    db.service.findMany({ where: { organisationId }, select: { id: true, name: true } }),
  ]);
  return {
    total,
    page,
    pages: Math.ceil(total / limit),
    services,
    tickets: rows.map((t) => ({
      id: t.id,
      number: t.number,
      serviceId: t.queue.serviceId,
      status: t.status,
      joinedAt: t.joinedAt.toISOString(),
      calledAt: t.calledAt?.toISOString() || null,
      startedAt: t.startedAt?.toISOString() || null,
      completedAt: t.completedAt?.toISOString() || null,
      counterId: t.counterId,
      position: 0,
      estimateMinutes: null,
    })),
  };
}
