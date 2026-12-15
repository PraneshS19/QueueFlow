import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const env = Object.fromEntries(
  readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .filter((x) => x.includes('='))
    .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
);
const origin = process.env.VERIFY_BASE_URL || 'http://localhost:8080';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname), 'Local verification only');
function client() {
  let cookie = '',
    csrf = '';
  return async (path, body) => {
    const response = await fetch(`${origin}/api/v1${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const setCookie = response.headers.getSetCookie();
    if (setCookie.length) cookie = setCookie.map((value) => value.split(';')[0]).join('; ');
    const value = await response.json();
    assert.ok(response.ok, `${path}: ${response.status} ${value?.error || ''}`);
    if (value?.token) csrf = value.token;
    if (value?.csrfToken) csrf = value.csrfToken;
    return value;
  };
}
function docker(...args) {
  const compose = ['compose'];
  if (process.env.VERIFY_COMPOSE_PROJECT) compose.push('-p', process.env.VERIFY_COMPOSE_PROJECT);
  if (process.env.VERIFY_COMPOSE_FILE)
    compose.push('-f', 'compose.yaml', '-f', process.env.VERIFY_COMPOSE_FILE);
  const result = spawnSync('docker', [...compose, ...args], {
    stdio: 'inherit',
    windowsHide: true,
  });
  assert.equal(result.status, 0);
}
async function ready() {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(`${origin}/api/v1/ready`);
      if (r.ok) return;
    } catch {
      /* restart in progress */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw Error('API readiness timeout.');
}
await ready();
const admin = client(),
  guest = client();
await admin('/auth/csrf');
await admin('/auth/login', { email: 'admin@queueflow.local', password: env.SEED_ADMIN_PASSWORD });
await admin('/staff/counters/counter-1/open', {});
await guest('/auth/csrf');
const ticket = await guest('/queues/join', {
  serviceId: 'admissions',
  idempotencyKey: randomUUID(),
});
assert.equal(ticket.status, 'WAITING');
docker('restart', 'api');
await ready();
assert.equal((await guest('/tickets/current')).id, ticket.id);
assert.equal((await admin('/auth/me')).role, 'ADMIN');
docker('restart', 'postgres');
await ready();
assert.equal((await guest('/tickets/current')).id, ticket.id);
docker('stop', 'ml');
try {
  const start = Date.now();
  const recovered = await guest('/tickets/current');
  assert.equal(recovered.estimateSource, 'baseline');
  assert.ok(Number.isFinite(recovered.estimateMinutes));
  assert.ok(Date.now() - start < 3000);
  console.info(
    'PASS: ticket + session survive API/PostgreSQL restarts; ML outage falls back within deadline.',
  );
} finally {
  docker('start', 'ml');
  await guest('/tickets/cancel', {});
}
