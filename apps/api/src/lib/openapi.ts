import { z } from 'zod';
import { joinSchema, loginSchema, serviceSchema } from '@queueflow/contracts';
import { apiSchemas, responseNames } from './api-schemas.js';
const response = {
  description:
    'Successful response. Resources are returned directly. Staff history uses {tickets,services,page,pages,total}; admin token pagination uses {data,page,limit,total,pages}. All queue/session responses use Cache-Control: no-store.',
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
  if (method === 'get' && ['/staff/history', '/admin/tokens', '/admin/analytics'].includes(path)) {
    const queries =
      path === '/admin/analytics'
        ? ['days']
        : path === '/staff/history'
          ? ['page', 'limit', 'search']
          : ['page', 'limit', 'status', 'serviceId'];
    for (const name of queries)
      parameters.push({
        name,
        in: 'query',
        required: false,
        schema: ['page', 'limit', 'days'].includes(name)
          ? {
              type: 'integer',
              minimum: 1,
              ...(name === 'limit'
                ? { maximum: path === '/staff/history' ? 100 : 100 }
                : name === 'days'
                  ? { maximum: 90 }
                  : {}),
            }
          : { type: 'string' },
      });
  }
  if (path.endsWith('/call-next'))
    parameters.push({
      name: 'Idempotency-Key',
      in: 'header',
      required: false,
      schema: { type: 'string', format: 'uuid' },
      description: 'Reuse the same key when retrying this call, including after completion.',
    });
  paths[path] ??= {};
  const name =
    method === 'get'
      ? responseNames[path]
      : path === '/queues/join'
        ? 'Ticket'
        : path === '/auth/login'
          ? 'LoginResult'
          : path === '/auth/logout'
            ? 'LogoutResult'
            : 'Ok';
  const resourceSchema = name ? { $ref: `#/components/schemas/${name}` } : undefined;
  const success = resourceSchema
    ? {
        ...response,
        content: {
          'application/json': {
            schema:
              path === '/auth/me' ? { anyOf: [resourceSchema, { type: 'null' }] } : resourceSchema,
          },
        },
      }
    : response;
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
      ...(path === '/queues/join' || (path === '/admin/staff' && method === 'post')
        ? { '201': success }
        : { '200': success }),
      '400': { description: 'Invalid input' },
      '401': { description: 'Sign-in required' },
      '403': { description: 'Role, ownership, origin or CSRF denied' },
      '404': { description: 'Resource not found' },
      '409': { description: 'State conflict or duplicate record' },
      '429': { description: 'Rate limit exceeded' },
      '500': { description: 'Unexpected error; no internal details exposed' },
      ...(path === '/ready'
        ? { '503': { description: 'Database unavailable; do not route traffic' } }
        : {}),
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
route('put', '/admin/counters/{id}', 'Create or edit a closed counter', true, 'CounterInput');
route('delete', '/admin/counters/{id}', 'Remove unused counter', true);
route(
  'post',
  '/admin/staff',
  'Create staff or administrator (12+ characters; max 72 UTF-8 bytes)',
  true,
  'StaffInput',
);
route(
  'patch',
  '/admin/staff/{id}',
  'Edit name/role or deactivate access; self-demotion and last-admin removal blocked; close owned desks first',
  true,
  'StaffUpdate',
);
route('put', '/admin/settings', 'Update organisation name and IANA timezone', true, 'Settings');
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
      ...Object.fromEntries(
        Object.entries(apiSchemas).map(([name, schema]) => [name, z.toJSONSchema(schema)]),
      ),
    },
  },
};
