import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
const values = Object.fromEntries(
  readFileSync('.performance/.env', 'utf8')
    .split(/\r?\n/)
    .filter((x) => x.includes('='))
    .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
);
const base = 'http://127.0.0.1:8083';
function client() {
  let cookie = '';
  let csrf = '';
  return async (path, data) => {
    if (data) {
      if (!csrf) {
        const t = await fetch(base + '/api/v1/auth/csrf', { headers: { Cookie: cookie } });
        const set = t.headers.getSetCookie();
        if (set.length) cookie = set.map((x) => x.split(';')[0]).join('; ');
        csrf = (await t.json()).token;
      }
      const r = await fetch(base + '/api/v1' + path, {
        method: 'POST',
        headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify(data),
      });
      const next = r.headers.getSetCookie();
      if (next.length) cookie = next.map((x) => x.split(';')[0]).join('; ');
      const payload = await r
        .clone()
        .json()
        .catch(() => null);
      if (payload?.csrfToken) csrf = payload.csrfToken;
      return r;
    }
    return fetch(base + '/api/v1' + path, { headers: { Cookie: cookie } });
  };
}
const request = client();
let r = await request('/auth/login', {
  email: 'admin@queueflow.local',
  password: values.SEED_ADMIN_PASSWORD,
});
if (!r.ok) throw Error('Isolated performance sign-in failed');
if (process.argv[2] === 'setup') {
  const snapshot = await request('/snapshot');
  if (!snapshot.ok) throw Error('Counter setup snapshot failed');
  const state = await snapshot.json();
  for (let i = 1; i <= 5; i++) {
    if (state.counters.find((desk) => desk.id === 'counter-' + i)?.open) continue;
    r = await request('/staff/counters/counter-' + i + '/open', {});
    if (!r.ok) throw Error('Counter setup failed');
  }
  console.log('Five isolated benchmark desks opened.');
} else {
  const until = Date.now() + Number(process.env.LOAD_WORKER_DURATION_MS || 28000);
  const stats = { calls: 0, completions: 0, empty: 0, errors: 0 };
  while (Date.now() < until) {
    const snapshot = await request('/snapshot');
    if (snapshot.ok) {
      const state = await snapshot.json();
      await Promise.all(
        state.counters.map(async (desk) => {
          if (!desk.open) return;
          const ticket = state.tickets.find((t) => t.id === desk.tokenId);
          if (ticket) {
            if (ticket.status === 'CALLED')
              await request('/staff/tokens/' + ticket.id + '/start', {});
            const done = await request('/staff/tokens/' + ticket.id + '/complete', {});
            if (done.ok) stats.completions++;
            else stats.errors++;
          }
          const called = await request('/staff/counters/' + desk.id + '/call-next', {});
          if (called.ok) stats.calls++;
          else if (called.status === 409) stats.empty++;
          else stats.errors++;
        }),
      );
    }
    await delay(Number(process.env.LOAD_WORKER_INTERVAL_MS || 1500));
  }
  writeFileSync(
    `.performance/staff-${process.env.CUSTOMERS || 'latest'}.json`,
    JSON.stringify(stats),
  );
  console.log(JSON.stringify(stats));
}
