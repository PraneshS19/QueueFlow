import type { Gateway } from './gateway';
import { mockGateway } from '@/mocks/gateway';
export const isDemo = import.meta.env.VITE_DATA_MODE !== 'api';
if (import.meta.env.PROD && isDemo && import.meta.env.VITE_ALLOW_DEMO_BUILD !== 'true')
  throw Error('Production requires VITE_DATA_MODE=api. Explicitly opt in to a demo preview build.');
let csrf = '';
export async function request<T>(
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET',
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  if (method !== 'GET' && !csrf) {
    const response = await fetch('/api/v1/auth/csrf', { credentials: 'include' });
    const data = (await response.json()) as { token: string };
    csrf = data.token;
  }
  const response = await fetch(`/api/v1${path}`, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      ...extraHeaders,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = (await response.json()) as T & { error?: string; csrfToken?: string };
  if (!response.ok) throw Error(data.error || 'Something went wrong. Please try again.');
  if (data?.csrfToken) csrf = data.csrfToken;
  return data;
}
const httpGateway: Gateway = {
  history: (page, search) =>
    request(`/staff/history?page=${page}&limit=10&search=${encodeURIComponent(search)}`),
  archiveService: (id) => request(`/admin/services/${id}`, {}, 'DELETE'),
  deleteCounter: (id) => request(`/admin/counters/${id}`, {}, 'DELETE'),
  updateStaff: (id, value) => request(`/admin/staff/${id}`, value, 'PATCH'),
  snapshot: () => request('/snapshot'),
  currentTicket: () => request('/tickets/current'),
  join: (serviceId, idempotencyKey) => request('/queues/join', { serviceId, idempotencyKey }),
  cancel: () => request('/tickets/cancel', {}),
  me: () => request('/auth/me'),
  login: (email, password) => request('/auth/login', { email, password }),
  logout: async () => {
    await request('/auth/logout', {});
    csrf = '';
  },
  counter: (id, action) =>
    request(`/staff/counters/${id}/${action}`, {}, 'POST', {
      'Idempotency-Key': crypto.randomUUID(),
    }),
  token: (id, action) => request(`/staff/tokens/${id}/${action}`, {}),
  saveService: (service) => request(`/admin/services/${service.id}`, service, 'PUT'),
  saveCounter: (counter) => request(`/admin/counters/${counter.id}`, counter, 'PUT'),
  staff: () => request('/admin/staff'),
  saveStaff: (user) => request('/admin/staff', user),
  settings: () => request('/settings'),
  saveSettings: (settings) => request('/admin/settings', settings, 'PUT'),
};
export const api = isDemo ? mockGateway : httpGateway;
