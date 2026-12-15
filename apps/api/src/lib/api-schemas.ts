import { z } from 'zod';
import { serviceSchema, tokenStatus } from '@queueflow/contracts';
const date = z.iso.datetime();
const nullableDate = date.nullable();
const count = z.number().int().nonnegative();
const user = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  role: z.enum(['STAFF', 'ADMIN']),
});
const settings = z.object({ name: z.string(), timezone: z.string() });
const counter = z.object({
  id: z.string(),
  name: z.string(),
  serviceId: z.string(),
  open: z.boolean(),
  tokenId: z.string().nullable(),
  ownerId: z.string().nullable().optional().describe('Present only in authenticated snapshots.'),
});
const service = serviceSchema.extend({ id: z.string(), waiting: count, activeCounters: count });
const ticket = z.object({
  id: z.string(),
  number: z.string(),
  serviceId: z.string(),
  status: tokenStatus,
  joinedAt: date,
  calledAt: nullableDate,
  startedAt: nullableDate,
  completedAt: nullableDate,
  counterId: z.string().nullable(),
  position: count,
  estimateMinutes: z.number().nonnegative().nullable(),
  recallCount: count.optional(),
  estimateSource: z.enum(['baseline', 'ml']).optional(),
});
const overview = z.object({
  total: count,
  waiting: count,
  completed: count,
  missed: count,
  cancelled: count,
  averageWait: z.number().nullable(),
  averageService: z.number().nullable(),
  hourly: z.array(z.object({ hour: z.string(), arrivals: count, completed: count })),
});
const history = z.object({
  tickets: z.array(ticket),
  services: z.array(z.object({ id: z.string(), name: z.string() })),
  total: count,
  page: count,
  pages: count,
});
const analytics = z.object({
  days: count,
  timezone: z.string(),
  from: date,
  to: date,
  total: count,
  daily: z.array(
    z.object({
      date: z.iso.date(),
      arrivals: count,
      completed: count,
      averageWait: z.number().nullable(),
    }),
  ),
  heatmap: z.array(z.object({ weekday: count.max(6), hour: count.max(23), arrivals: count })),
  comparisons: z.array(
    z.object({ number: z.string(), predicted: z.number(), actual: z.number(), source: z.string() }),
  ),
  utilisation: z.array(
    z.object({
      counter: z.string(),
      openMinutes: z.number(),
      busyMinutes: z.number(),
      percent: z.number().min(0).max(100),
    }),
  ),
  distribution: z.array(z.object({ service: z.string(), count })),
});
const score = z.object({ mae: z.number(), rmse: z.number(), r2: z.number() });
const model = z.object({
  id: z.string(),
  name: z.string(),
  version: z.string(),
  source: z.string(),
  active: z.boolean(),
  createdAt: date,
  metrics: z.record(z.string(), z.object({ validation: score, test: score })),
});
const adminToken = ticket
  .omit({ serviceId: true, position: true, estimateMinutes: true, estimateSource: true })
  .extend({ queue: z.object({ serviceId: z.string(), day: z.string() }) });
export const apiSchemas = {
  Health: z.object({ status: z.literal('ok') }),
  Ready: z.object({ status: z.literal('ready') }),
  Service: service,
  LogoutResult: z.object({ ok: z.literal(true), csrfToken: z.string() }),
  User: user,
  LoginResult: user.extend({ csrfToken: z.string() }),
  Settings: settings,
  Csrf: z.object({ token: z.string().length(64) }),
  Ok: z.object({ ok: z.literal(true) }),
  Ticket: ticket,
  CurrentTicket: ticket.nullable(),
  Services: z.array(service),
  Counters: z.array(counter),
  Overview: overview,
  Snapshot: z.object({
    services: z.array(service),
    counters: z.array(counter),
    tickets: z.array(ticket),
    overview,
  }),
  HistoryPage: history,
  StaffList: z.array(user),
  ModelList: z.array(model),
  Analytics: analytics,
  AdminServices: z.array(
    serviceSchema.extend({
      id: z.string(),
      organisationId: z.string(),
      archived: z.boolean(),
      createdAt: date,
    }),
  ),
  AdminCounters: z.array(
    counter.omit({ tokenId: true }).extend({ ownerId: z.string().nullable(), createdAt: date }),
  ),
  TokenPage: z.object({
    data: z.array(adminToken),
    page: count,
    limit: count,
    total: count,
    pages: count,
  }),
  Forecast: z.object({
    observations: count,
    status: z.enum(['ready', 'insufficient_data', 'unavailable']),
    forecast: z.array(
      z.object({ weekday: count.max(6), hour: count.max(23), arrivals: z.number().nonnegative() }),
    ),
  }),
  CounterInput: z.object({ name: z.string().min(2).max(80), serviceId: z.string().min(1) }),
  StaffInput: z.object({
    name: z.string().min(2).max(80),
    email: z.email(),
    password: z.string().min(12).describe('Maximum 72 UTF-8 bytes.'),
    role: z.enum(['STAFF', 'ADMIN']),
  }),
  StaffUpdate: z.object({
    name: z.string().min(2).max(80).optional(),
    role: z.enum(['STAFF', 'ADMIN']).optional(),
    active: z.boolean().optional(),
  }),
};
export const responseNames: Record<string, string> = {
  '/health': 'Health',
  '/ready': 'Ready',
  '/services/{id}/status': 'Service',
  '/settings': 'Settings',
  '/services': 'Services',
  '/snapshot': 'Snapshot',
  '/auth/csrf': 'Csrf',
  '/auth/me': 'User',
  '/tickets/current': 'CurrentTicket',
  '/staff/history': 'HistoryPage',
  '/staff/counters': 'Counters',
  '/admin/overview': 'Overview',
  '/admin/analytics': 'Analytics',
  '/admin/predictions': 'Forecast',
  '/admin/model-performance': 'ModelList',
  '/admin/tokens': 'TokenPage',
  '/admin/staff': 'StaffList',
  '/admin/services': 'AdminServices',
  '/admin/counters': 'AdminCounters',
};
