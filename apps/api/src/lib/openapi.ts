import { z } from 'zod';
import { joinSchema, loginSchema, serviceSchema } from '@queueflow/contracts';
const response = {
  description:
    'Successful response. Resource endpoints return the entity directly; mutations return {ok:true}; paginated endpoints return {data,page,limit,total,pages}.',
  content: { 'application/json': { schema: {} } },
};
const paths: Record<string, Record<string, unknown>> = {};
function route(method: string, path: string, summary: string, privileged = false, body?: string) {
  const parameters: unknown[] = [...path.matchAll(/\{([^}]+)\}/g)].map((m) => ({
    name: m[1],
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));
  if (method !== 'get')
    parameters.push({
      name: 'X-CSRF-Token',
      in: 'header',
      required: true,
      schema: { type: 'string' },
      description: 'Obtain from GET /auth/csrf; rotated after login/logout.',
    });
  paths[path] ??= {};
  paths[path][method] = {
    summary,
    ...(privileged ? { security: [{ cookieAuth: [] }] } : {}),
    ...(parameters.length ? { parameters } : {}),
    ...(body
      ? {
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: `#/components/schemas/${body}` } } },
          },
        }
      : {}),
    responses: {
      '200': response,
      ...(path === '/queues/join' ? { '201': response } : {}),
      '400': { description: 'Invalid input' },
      '401': { description: 'Sign-in required' },
      '403': { description: 'Role, ownership, origin or CSRF denied' },
      '409': { description: 'State conflict or duplicate record' },
      '429': { description: 'Rate limit exceeded' },
      '500': { description: 'Unexpected error; no internal details exposed' },
    },
  };
}
route('get', '/health', 'Liveness');
route('get', '/ready', 'PostgreSQL readiness');
route('get', '/openapi.json', 'This API contract');
route('get', '/settings', 'Public organisation name and timezone');
route('get', '/services', 'Available services');
route('get', '/services/{id}/status', 'Service availability and queue capacity');
route('get', '/snapshot', 'Public display state, or authorised staff snapshot when signed in');
route('get', '/auth/csrf', 'Establish anonymous session and CSRF token');
route('get', '/auth/me', 'Current signed-in user or null');
route('post', '/auth/login', 'Rotate session and sign in', false, 'Login');
route('post', '/auth/logout', 'Destroy privileged session and preserve guest ticket');
route('post', '/queues/join', 'Atomic idempotent guest join', false, 'Join');
route('get', '/tickets/current', 'Private guest ticket recovered using HTTP-only session');
route('post', '/tickets/cancel', 'Cancel current waiting ticket');
route(
  'get',
  '/staff/history',
  'Paginated historical tickets (page, limit, search), including archived services',
  true,
);
route('get', '/staff/counters', 'Staff counters', true);
for (const action of ['open', 'close', 'call-next'])
  route(
    'post',
    `/staff/counters/{id}/${action}`,
    `${action} counter (ownership enforced; call-next accepts optional UUID Idempotency-Key header)`,
    true,
  );
for (const action of ['recall', 'start', 'complete', 'no-show'])
  route('post', `/staff/tokens/{id}/${action}`, `${action} token`, true);
for (const name of [
  'overview',
  'analytics',
  'predictions',
  'model-performance',
  'tokens',
  'staff',
  'services',
  'counters',
])
  route(
    'get',
    `/admin/${name}`,
    `Administrator ${name}${name === 'tokens' ? ' (page, limit<=100, status, serviceId filters)' : name === 'analytics' ? ' (days=1..90)' : ''}`,
    true,
  );
route('put', '/admin/services/{id}', 'Create or update service', true, 'ServiceInput');
route('delete', '/admin/services/{id}', 'Archive inactive service; preserve history', true);
route('put', '/admin/counters/{id}', 'Create or edit a closed counter', true);
route('delete', '/admin/counters/{id}', 'Remove unused counter', true);
route('post', '/admin/staff', 'Create staff or administrator (12+ character password)', true);
route(
  'patch',
  '/admin/staff/{id}',
  'Edit name/role or deactivate access; self-demotion blocked',
  true,
);
route('put', '/admin/settings', 'Update organisation name and IANA timezone', true);
export const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'QueueFlow API',
    version: '1.0.0',
    description:
      'Single-organisation modular queue API. PostgreSQL is authoritative. Public Socket.IO events carry only revision and serviceId; clients resynchronise through REST. No customer PII is collected.',
  },
  servers: [{ url: '/api/v1' }],
  paths,
  components: {
    securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'qf.sid' } },
    schemas: {
      Join: z.toJSONSchema(joinSchema),
      Login: z.toJSONSchema(loginSchema),
      ServiceInput: z.toJSONSchema(serviceSchema),
    },
  },
};
