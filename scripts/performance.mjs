import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const action = process.argv[2] || 'run';
if (!['setup', 'run'].includes(action)) throw Error('Expected setup or run');
mkdirSync('.performance', { recursive: true });
mkdirSync('.verification', { recursive: true });
if (!existsSync('.performance/.env')) {
  if (action !== 'setup') throw Error('Run npm run performance:setup first');
  const secret = () => randomBytes(32).toString('base64url');
  const password = secret();
  writeFileSync(
    '.performance/.env',
    `NODE_ENV=development\nPOSTGRES_PASSWORD=${password}\nDATABASE_URL=postgresql://queueflow:${password}@localhost:55434/queueflow_performance\nDIRECT_URL=postgresql://queueflow:${password}@localhost:55434/queueflow_performance\nSESSION_SECRET=${secret()}\nML_INTERNAL_KEY=${secret()}\nSEED_ADMIN_PASSWORD=${secret()}\nSEED_STAFF_PASSWORD=${secret()}\n`,
    { mode: 0o600 },
  );
}
const values = Object.fromEntries(
  readFileSync('.performance/.env', 'utf8')
    .split(/\r?\n/)
    .filter((x) => x.includes('='))
    .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
);
const target = new URL(values.DATABASE_URL);
if (
  target.hostname !== 'localhost' ||
  target.port !== '55434' ||
  target.pathname !== '/queueflow_performance' ||
  values.NODE_ENV !== 'development'
)
  throw Error('Dedicated loopback performance database required');
function run(command, args, options = {}) {
  const r = spawnSync(command, args, {
    stdio: 'inherit',
    windowsHide: true,
    env: { ...process.env, ...values },
    ...options,
  });
  if (r.status !== 0)
    throw Error(`${command} failed (${r.status}); inspect load evidence, never suppress failures`);
}
if (action === 'setup') {
  run('docker', [
    'compose',
    '-p',
    'queueflow-performance',
    '--env-file',
    '.performance/.env',
    '-f',
    'compose.yaml',
    '-f',
    'compose.performance.yaml',
    'up',
    '--build',
    '-d',
    '--wait',
  ]);
  run(process.execPath, [
    resolve('node_modules/tsx/dist/cli.mjs'),
    resolve('apps/api/prisma/seed.ts'),
  ]);
  run(process.execPath, ['tests/performance/staff.mjs', 'setup']);
} else {
  run(process.platform === 'win32' ? 'python' : 'python3', ['tests/performance/run.py']);
}
