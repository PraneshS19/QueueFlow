import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
const action = process.argv[2] || 'start';
if (!['setup', 'start', 'reset'].includes(action)) throw Error('Expected setup, start or reset');
mkdirSync('.demo', { recursive: true });
const envPath = resolve('.demo/.env');
if (!existsSync(envPath)) {
  const secret = () => randomBytes(32).toString('base64url');
  const password = secret();
  writeFileSync(
    envPath,
    `QUEUEFLOW_DEMO=1\nNODE_ENV=development\nPOSTGRES_PASSWORD=${password}\nDATABASE_URL=postgresql://queueflow:${password}@localhost:55433/queueflow_demo\nDIRECT_URL=postgresql://queueflow:${password}@localhost:55433/queueflow_demo\nSESSION_SECRET=${secret()}\nML_INTERNAL_KEY=${secret()}\nSEED_ADMIN_PASSWORD=${secret()}\nSEED_STAFF_PASSWORD=${secret()}\n`,
    { mode: 0o600 },
  );
}
const demoEnv = Object.fromEntries(
  readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .filter((x) => x.includes('='))
    .map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
);
function run(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, {
    stdio: 'inherit',
    windowsHide: true,
    env: { ...process.env, ...demoEnv },
    ...options,
  });
  if (r.status !== 0) throw Error(`${cmd} failed (${r.status})`);
}
const compose = [
  'compose',
  '-p',
  'queueflow-demo',
  '--env-file',
  envPath,
  '-f',
  'compose.yaml',
  '-f',
  'compose.demo.yaml',
];
run('docker', [...compose, 'up', '--build', '-d', '--wait']);
if (action !== 'start') {
  const tsx = resolve('node_modules/tsx/dist/cli.mjs');
  run(process.execPath, [tsx, 'scripts/seed-demo.ts']);
  run(
    process.execPath,
    [tsx, 'src/jobs/register-model.ts', resolve('services/ml/models/metadata.json')],
    { cwd: resolve('apps/api') },
  );
  writeFileSync(
    '.demo/ACCESS.md',
    `# Fictional demonstration only\n\nApp: http://127.0.0.1:8082\n\nAdmin: admin@queueflow.local\nPassword: ${demoEnv.SEED_ADMIN_PASSWORD}\n\nStaff: staff@queueflow.local\nPassword: ${demoEnv.SEED_STAFF_PASSWORD}\n\nNever publish these generated credentials.\n`,
    { mode: 0o600 },
  );
}
console.log(
  'Isolated fictional demo ready at http://127.0.0.1:8082. Local credentials: .demo/ACCESS.md',
);
