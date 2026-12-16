import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';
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
export const options = {
  scenarios: {
    customers: {
      executor: 'per-vu-iterations',
      vus: Number(__ENV.CUSTOMERS || 10),
      iterations: 1,
      maxDuration: '120s',
    },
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
  unexpected.add(![200, 201, 204, 409].includes(response.status));
  return response;
}
export default function () {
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
          if (raw.startsWith('0')) socket.send('40');
          else if (raw === '2') socket.send('3');
          else if (raw.startsWith('40') && !ticket) {
            const joined = request(
              'POST',
              '/queues/join',
              {
                serviceId: service.id,
                idempotencyKey: `${__ENV.RUN_ID || '00000000'}-0000-4000-8000-${String(__VU).padStart(12, '0')}`,
              },
              csrf,
            );
            check(joined, { 'join persisted': (r) => r.status === 201 });
            if (joined.status === 201) ticket = joined.json();
          } else if (raw.startsWith('42')) {
            const payload = JSON.parse(raw.slice(2));
            if (payload[0] === 'queue:updated') {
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
                  if (ownChanged) request('GET', '/tickets/current');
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
  connect(12000);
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
}
