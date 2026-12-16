// Optional ESM preload for the isolated benchmark API. Never logs SQL or parameters.
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import pg from 'pg';
import { MemoryStore } from 'express-rate-limit';

const { Client, Pool } = pg;

const delay = monitorEventLoopDelay({ resolution: 10 });
delay.enable();
const pools = new Set();
const samples = new Map();
function record(name, start) {
  if (!samples.has(name)) samples.set(name, []);
  samples.get(name).push(performance.now() - start);
}
function instrument(prototype, method, category) {
  const original = prototype[method];
  prototype[method] = function (...args) {
    const start = performance.now();
    const name = category.call(this, args[0]);
    const last = args.length - 1;
    if (typeof args[last] === 'function') {
      const callback = args[last];
      args[last] = function (...values) {
        record(name, start);
        return callback.apply(this, values);
      };
      return original.apply(this, args);
    }
    const result = original.apply(this, args);
    if (typeof result?.then === 'function')
      void result.then(
        () => record(name, start),
        () => record(name, start),
      );
    return result;
  };
}
instrument(Client.prototype, 'query', (query) => {
  const sql = typeof query === 'string' ? query : query?.text || '';
  if (sql.includes('"Session"')) return 'sql.session.' + (sql.trim().match(/^\w+/)?.[0] || 'other');
  if (/FOR UPDATE|pg_advisory_xact_lock/.test(sql)) return 'sql.lock';
  if (/^\s*(BEGIN|COMMIT|ROLLBACK)/i.test(sql)) return 'sql.transaction';
  return 'sql.other';
});
instrument(Pool.prototype, 'connect', function () {
  pools.add(this);
  return 'pool.acquire';
});
instrument(MemoryStore.prototype, 'increment', () => 'limiter.increment');

const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, ...args) => {
  const path = new URL(typeof url === 'string' ? url : url.url || url.href).pathname;
  if (path !== '/predict' && path !== '/forecast') return originalFetch(url, ...args);
  const start = performance.now();
  try {
    return await originalFetch(url, ...args);
  } finally {
    record('ml' + path, start);
  }
};

let peakWaiting = 0;
let peakBusy = 0;
setInterval(() => {
  for (const pool of pools) {
    peakWaiting = Math.max(peakWaiting, pool.waitingCount);
    peakBusy = Math.max(peakBusy, pool.totalCount - pool.idleCount);
  }
}, 20).unref();

setInterval(() => {
  const timings = {};
  for (const [name, list] of samples) {
    list.sort((a, b) => a - b);
    timings[name] = {
      count: list.length,
      totalMs: list.reduce((a, b) => a + b, 0),
      p95Ms: list[Math.ceil(list.length * 0.95) - 1],
    };
  }
  console.info(
    JSON.stringify({
      benchmarkProfile: true,
      timings,
      peakWaiting,
      peakBusy,
      eventLoopP95Ms: delay.percentile(95) / 1e6,
      eventLoopMaxMs: delay.max / 1e6,
      rssBytes: process.memoryUsage.rss(),
    }),
  );
  samples.clear();
  peakWaiting = 0;
  peakBusy = 0;
  delay.reset();
}, 5000).unref();
