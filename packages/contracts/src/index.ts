import { z } from 'zod';
export const tokenStatus = z.enum([
  'WAITING',
  'CALLED',
  'SERVING',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
]);
export type TokenStatus = z.infer<typeof tokenStatus>;
export type Role = 'STAFF' | 'ADMIN';
export interface Service {
  id: string;
  name: string;
  description: string;
  prefix: string;
  averageMinutes: number;
  waiting: number;
  activeCounters: number;
  paused: boolean;
}
export interface Ticket {
  id: string;
  number: string;
  serviceId: string;
  status: TokenStatus;
  joinedAt: string;
  calledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  counterId: string | null;
  position: number;
  estimateMinutes: number | null;
  recallCount?: number;
  estimateSource?: 'baseline' | 'ml';
}
export interface Counter {
  id: string;
  name: string;
  serviceId: string;
  open: boolean;
  tokenId: string | null;
  ownerId?: string | null;
}
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}
export interface Overview {
  total: number;
  waiting: number;
  completed: number;
  missed: number;
  cancelled: number;
  averageWait: number | null;
  averageService: number | null;
  hourly: { hour: string; arrivals: number; completed: number }[];
}
export interface Snapshot {
  services: Service[];
  counters: Counter[];
  tickets: Ticket[];
  overview: Overview;
}
export interface QueueEvent {
  revision: string;
  /** Epoch milliseconds at server publication, for delivery-latency instrumentation. */
  publishedAt?: number;
  serviceId: string;
}
export type QueueSocketEvent =
  | 'queue:updated'
  | 'queue:paused'
  | 'queue:resumed'
  | 'token:created'
  | 'token:called'
  | 'token:recalled'
  | 'token:serving'
  | 'token:completed'
  | 'token:cancelled'
  | 'token:missed'
  | 'counter:updated'
  | 'prediction:updated';
export interface QueueViewEvent {
  serviceIds: string[];
  publishedAt: number;
  snapshot?: Snapshot;
}
export type ServerEvents = { [event in QueueSocketEvent]: (payload: QueueEvent) => void } & {
  'queue:view': (payload: QueueViewEvent) => void;
};
export interface HistoryPage {
  tickets: Ticket[];
  services: Pick<Service, 'id' | 'name'>[];
  total: number;
  page: number;
  pages: number;
}
export const joinSchema = z.object({ serviceId: z.string().min(1), idempotencyKey: z.uuid() });
export const loginSchema = z.object({ email: z.email(), password: z.string().min(8).max(128) });
export const serviceSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(240),
  prefix: z.string().regex(/^[A-Z]{1,3}$/),
  averageMinutes: z.number().min(1).max(120),
  paused: z.boolean().default(false),
});
export function estimateWait(
  ahead: number,
  active: number,
  busy: number,
  averageMinutes: number,
): number | null {
  if (active <= 0) return null;
  return Math.max(0, Math.ceil(((ahead + busy * 0.5) / active) * averageMinutes));
}
export const transitions: Record<TokenStatus, TokenStatus[]> = {
  WAITING: ['CALLED', 'CANCELLED'],
  CALLED: ['SERVING', 'NO_SHOW'],
  SERVING: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};
export function canTransition(from: TokenStatus, to: TokenStatus) {
  return transitions[from].includes(to);
}
