import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { resolve, dirname, delimiter } from 'node:path';
import { randomBytes } from 'node:crypto';

// A fresh source-only copy. Never touches the original application or its volumes.
const root = process.cwd();
const name = process.env.QF_CLEAN_INSTALL_NAME || 'clean-install';
if (!/^clean-install(?:-[a-z0-9]+)?$/.test(name)) throw Error('Invalid clean-install name.');
const databasePort = Number(process.env.QF_CLEAN_DATABASE_PORT || 55435);
const webPort = Number(process.env.QF_CLEAN_WEB_PORT || 8084);
if (
  ![databasePort, webPort].every(
    (port) => Number.isInteger(port) && port > 1024 && port <= 65535,
  ) ||
  databasePort === webPort
)
  throw Error('Provide two distinct unprivileged loopback ports.');
const target = resolve('.verification', name);
if (existsSync(target))
  throw Error('Clean-install target already exists; preserve it as evidence.');
const files = execFileSync('git', ['ls-files', '--cached', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);
for (const file of files) {
  if (/(^|\/)(node_modules|\.venv|dist|\.git|\.verification|\.demo|\.performance)(\/|$)/.test(file))
    continue;
  if (/(^|\/)\.env($|\.)/.test(file) && !file.endsWith('.example')) continue;
  if (/LOCAL_ACCESS|\.pem$|\.key$|\.dump$/.test(file)) continue;
  const destination = resolve(target, file);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(resolve(root, file), destination);
}
const secret = () => randomBytes(32).toString('base64url');
const password = secret();
const values = {
  DATABASE_URL: `postgresql://queueflow:${password}@localhost:${databasePort}/queueflow`,
  DIRECT_URL: `postgresql://queueflow:${password}@localhost:${databasePort}/queueflow`,
  POSTGRES_PASSWORD: password,
  SESSION_SECRET: secret(),
  ML_INTERNAL_KEY: secret(),
  SEED_ADMIN_PASSWORD: secret(),
  SEED_STAFF_PASSWORD: secret(),
  VITE_DATA_MODE: 'api',
  PORT: '4002',
  WEB_ORIGIN: 'http://127.0.0.1:5175',
  ML_URL: 'http://localhost:5002',
  COMPOSE_WEB_ORIGIN: `http://127.0.0.1:${webPort}`,
  COMPOSE_PROJECT_NAME: `queueflow-${name}`,
  COMPOSE_FILE: ['compose.yaml', 'compose.clean.yaml'].join(delimiter),
};
writeFileSync(
  resolve(target, '.env'),
  Object.entries(values)
    .map(([k, v]) => `${k}=${v}`)
    .join('\n') + '\n',
  { mode: 0o600 },
);
writeFileSync(
  resolve(target, 'compose.clean.yaml'),
  `services:\n  postgres:\n    ports: !override ['127.0.0.1:${databasePort}:5432']\n  web:\n    ports: !override ['127.0.0.1:${webPort}:80']\n`,
);
const results = [];
function run(label, executable, args) {
  const started = Date.now();
  const r = spawnSync(executable, args, {
    cwd: target,
    env: { ...process.env, ...values },
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
  });
  mkdirSync(resolve(root, `.verification/${name}-logs`), { recursive: true });
  writeFileSync(
    resolve(root, `.verification/${name}-logs/${label}.log`),
    (r.stdout || '') + (r.stderr || ''),
  );
  results.push({ step: label, exitCode: r.status, durationSeconds: (Date.now() - started) / 1000 });
  writeFileSync(
    resolve(root, `.verification/${name}-results.json`),
    JSON.stringify(results, null, 2) + '\n',
  );
  console.log(label, r.status);
  if (r.status !== 0)
    throw Error(`Clean installation failed at ${label}; inspect ignored local log.`);
}
const npm = resolve(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
run('npm-ci', process.execPath, [npm, 'ci']);
run('setup', process.execPath, [npm, 'run', 'setup']);
run('typecheck', process.execPath, [npm, 'run', 'typecheck']);
run('tests', process.execPath, [npm, 'test']);
run('production-build', process.execPath, [npm, 'run', 'build']);
run('docker-services', 'docker', ['compose', 'up', '--build', '-d', '--wait']);
run('readiness', process.execPath, [
  '--input-type=module',
  '-e',
  "for(const path of ['','/api/v1/health','/api/v1/ready','/api/v1/services']) { const r=await fetch(process.env.COMPOSE_WEB_ORIGIN+path);if(!r.ok)throw Error(path+' '+r.status); } console.log('SPA, API, database readiness and service reads passed.');",
]);
console.log('Source-only clean installation passed. Credentials and logs remain ignored.');
