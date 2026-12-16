import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { Trend, Counter, Rate } from 'k6/metrics';
const base = __ENV.BASE_URL || 'http://host.docker.internal:8083';
if (!/^http:\/\/(host\.docker\.internal|127\.0\.0\.1|localhost):8083$/.test(base))
  throw Error('Only the isolated local performance stack is allowed');
const delivery = new Trend('socket_delivery_ms', true),
  events = new Counter('socket_events'),
  reconnects = new Counter('socket_reconnections'),
  clockSkew = new Counter('negative_clock_samples'),
  unexpected = new Rate('unexpected_error_rate');
const rateLimits = new Counter('rate_limited_requests');
const serverErrors = new Counter('server_error_requests');
const conflicts = new Counter('conflict_responses');
const passiveDelivery = new Trend('passive_socket_delivery_ms', true);
const refreshed = new Trend('ticket_event_to_http_refresh_ms', true);
const pushedViews = new Counter('pushed_public_views');
const profiled = __ENV.PROFILE === '1';
const soak = __ENV.SOAK === '1';
const vus = Number(__ENV.CUSTOMERS || 10);
const endpointTrends = {
  '/snapshot': new Trend('snapshot_ms', true),
  '/auth/csrf': new Trend('csrf_ms', true),
  '/tickets/current': new Trend('current_ticket_ms', true),
  '/tickets/cancel': new Trend('cancel_ms', true),
  '/queues/join': new Trend('join_ms', true),
};
export const options = {
  scenarios: {
    customers: soak
      ? {
          executor: 'constant-vus',
          vus,
          duration: '15m',
          gracefulStop: '60s',
          startTime: '1s',
        }
      : {
          executor: 'per-vu-iterations',
          vus,
          iterations: 1,
          maxDuration: '120s',
          ...(profiled ? { startTime: '1s' } : {}),
        },
    ...(profiled
      ? {
          observer: {
            executor: 'per-vu-iterations',
            vus: 1,
            iterations: 1,
            exec: 'observe',
            maxDuration: soak ? '16m' : '125s',
          },
        }
      : {}),
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(95)', 'p(99)'],
  thresholds: {
    checks: ['rate==1'],
    negative_clock_samples: ['count==0'],
    unexpected_error_rate: ['rate==0'],
  },
};
function request(method, path, body, csrf) {
  const response = http.request(
    method,
    base + '/api/v1' + path,
    body ? JSON.stringify(body) : null,
    {
      headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) },
      tags: { endpoint: path.replace(/\/[0-9a-f-]{20,}/g, '/:id') },
    },
  );
  if (response.status === 429) rateLimits.add(1);
  if (response.status >= 500) serverErrors.add(1);
  if (response.status === 409) conflicts.add(1);
  if (profiled) endpointTrends[path]?.add(response.timings.duration);
  unexpected.add(![200, 201, 204, 409].includes(response.status));
  return response;
}
export function observe() {
  ws.connect(
    base.replace('http:', 'ws:') + '/socket.io/?EIO=4&transport=websocket',
    {},
    (socket) => {
      socket.on('message', (raw) => {
        if (raw.startsWith('0')) socket.send('40{"queueView":true}');
        else if (raw === '2') socket.send('3');
        else if (raw.startsWith('42')) {
          const [kind, event] = JSON.parse(raw.slice(2));
          if (
            ['queue:updated', 'queue:view'].includes(kind) &&
            typeof event.publishedAt === 'number'
          )
            passiveDelivery.add(Date.now() - event.publishedAt);
        }
      });
      socket.setTimeout(() => socket.close(), soak ? 900000 : 41000);
    },
  );
}
export default function () {
  const iteration = exec.vu.iterationInScenario;
  // Stagger arrivals during the separate steady workload.
  if (soak && iteration === 0) sleep((__VU - 1) * (55 / vus));
  const settings = request('GET', '/snapshot');
  check(settings, { 'snapshot returns 200': (r) => r.status === 200 });
  if (settings.status !== 200) return;
  const services = settings.json('services');
  if (!services?.length) throw Error('Performance fixture services missing');
  const service = services[(__VU - 1) % services.length];
  const csrfResponse = request('GET', '/auth/csrf');
  if (csrfResponse.status !== 200) return;
  const csrf = csrfResponse.json('token');
  let ticket;

  function connect(duration) {
    const cookie = Object.entries(http.cookieJar().cookiesForURL(base))
      .map(([name, values]) => name + '=' + values[0])
      .join('; ');
    const response = ws.connect(
      base.replace('http:', 'ws:') + '/socket.io/?EIO=4&transport=websocket',
      { headers: { Cookie: cookie } },
      (socket) => {
        let scheduled = false;
        let ownChanged = false;
        socket.on('message', (raw) => {
          if (raw.startsWith('0')) socket.send('40{"queueView":true}');
          else if (raw === '2') socket.send('3');
          else if (raw.startsWith('40') && !ticket) {
            const joined = request(
              'POST',
              '/queues/join',
              {
                serviceId: service.id,
                idempotencyKey: `${__ENV.RUN_ID || '00000000'}-${iteration.toString(16).padStart(4, '0')}-4000-8000-${String(__VU).padStart(12, '0')}`,
              },
              csrf,
            );
            check(joined, { 'join persisted': (r) => r.status === 201 });
            if (joined.status === 201) ticket = joined.json();
          } else if (raw.startsWith('42')) {
            const payload = JSON.parse(raw.slice(2));
            if (payload[0] === 'queue:view') {
              const view = payload[1];
              const elapsed = Date.now() - view.publishedAt;
              if (elapsed >= 0) delivery.add(elapsed);
              else clockSkew.add(1);
              events.add(1);
              if (view.snapshot) pushedViews.add(1);
              else request('GET', '/snapshot');
              if (ticket && view.serviceIds.includes(ticket.serviceId)) {
                request('GET', '/tickets/current');
                refreshed.add(Date.now() - view.publishedAt);
              }
            } else if (payload[0] === 'queue:updated') {
              events.add(1);
              if (typeof payload[1].publishedAt === 'number') {
                const elapsed = Date.now() - payload[1].publishedAt;
                if (elapsed >= 0) delivery.add(elapsed);
                else clockSkew.add(1);
              }
              ownChanged ||= payload[1].serviceId === ticket?.serviceId;
              if (!scheduled) {
                scheduled = true;
                socket.setTimeout(() => {
                  request('GET', '/snapshot');
                  if (ownChanged) {
                    request('GET', '/tickets/current');
                    refreshed.add(Date.now() - payload[1].publishedAt);
                  }
                  ownChanged = false;
                  scheduled = false;
                }, 200);
              }
            }
          }
        });
        socket.setInterval(() => {
          request('GET', '/tickets/current');
        }, 60000);
        socket.setTimeout(() => {
          if (ticket && __VU % 3 === 0) request('POST', '/tickets/cancel', {}, csrf);
        }, 5000);
        socket.setTimeout(() => socket.close(), duration);
      },
    );
    check(response, { 'WebSocket upgrade succeeds': (r) => r && r.status === 101 });
  }
  connect(soak ? 62000 : 12000);
  sleep(0.2);
  reconnects.add(1);
  connect(8000);
  if (ticket) {
    const current = request('GET', '/tickets/current');
    check(current, {
      'private ticket survives reconnect': (r) => r.status === 200 && r.json('id') === ticket.id,
    });
    request('POST', '/tickets/cancel', {}, csrf);
  }
  if (soak) sleep(2 + (__VU % 11));
}
