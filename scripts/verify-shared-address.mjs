import { writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
const base = process.env.E2E_BASE_URL || 'http://localhost:8081';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname))
  throw Error('Local verification only');
const snapshotMs = Number(process.env.LOAD_SNAPSHOT_MS || 15000),
  ticketMs = Number(process.env.LOAD_TICKET_MS || 10000);
const records = [];
const running = new Set();
const timers = [];
let events = 0;
async function request(path) {
  const start = performance.now();
  try {
    const r = await fetch(base + '/api/v1' + path);
    await r.arrayBuffer();
    records.push({ status: r.status, ms: performance.now() - start });
  } catch {
    records.push({ status: 0, ms: performance.now() - start });
  }
}
function batch(path) {
  const p = Promise.all(Array.from({ length: 100 }, () => request(path)));
  running.add(p);
  void p.finally(() => running.delete(p));
}
console.log(
  'Starting 60-second shared-address read workload: 100 virtual foreground readers, ten event-driven refresh rounds.',
);
const started = Date.now();
batch('/snapshot');
batch('/tickets/current');
timers.push(setInterval(() => batch('/snapshot'), snapshotMs));
timers.push(setInterval(() => batch('/tickets/current'), ticketMs));
// The actual browser invalidates both queries on every global revision. This isolates its HTTP cost.
for (let i = 0; i < 10; i++)
  timers.push(
    setTimeout(
      () => {
        events++;
        batch('/snapshot');
        batch('/tickets/current');
      },
      1000 + i * 4500,
    ),
  );
await new Promise((resolve) => setTimeout(resolve, 59500));
for (const timer of timers) clearInterval(timer);
await Promise.all([...running]);
const durations = records.map((x) => x.ms).sort((a, b) => a - b);
const statuses = {};
for (const row of records) statuses[row.status] = (statuses[row.status] || 0) + 1;
const result = {
  recordedAt: new Date().toISOString(),
  scope:
    'Local HTTP request-mix measurement, not 100 real browser/device clients or a campus throughput guarantee. Private ticket reads are anonymous/null; inference-heavy active tickets need separate campus load acceptance.',
  base,
  clients: 100,
  eventRefreshRounds: events,
  snapshotPollMs: snapshotMs,
  ticketPollMs: ticketMs,
  elapsedMs: Date.now() - started,
  requests: records.length,
  statuses,
  medianMs: durations[Math.floor(durations.length * 0.5)],
  p95Ms: durations[Math.floor(durations.length * 0.95)],
  maxMs: durations.at(-1),
  globalLimitPerMinute: 3000,
};
mkdirSync('docs/testing', { recursive: true });
const output = process.env.LOAD_OUTPUT || 'docs/testing/shared-address-baseline.json';
writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
