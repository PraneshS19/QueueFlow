import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
const executable = resolve(
  'services/ml/.venv',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
);
function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit', windowsHide: true });
  if (result.status !== 0) throw Error(`Command failed: ${command}`);
}
const task = process.argv[2] || 'serve';
if (['setup', 'prepare'].includes(task)) {
  if (!existsSync(executable))
    run(process.platform === 'win32' ? 'python' : 'python3', ['-m', 'venv', 'services/ml/.venv']);
  run(executable, ['-m', 'pip', 'install', '-r', 'services/ml/requirements.lock.txt']);
}
if (task === 'setup') process.exit(0);
if (!existsSync(executable)) throw Error('ML environment missing. Run npm run setup:ml.');
if (task === 'prepare') {
  run(executable, ['services/ml/training/simulate.py', '--days', '60']);
  run(executable, ['services/ml/training/train.py']);
  run(executable, ['services/ml/evaluation/forecast.py']);
  run(process.execPath, [
    'node_modules/tsx/dist/cli.mjs',
    '--env-file=.env',
    'apps/api/src/jobs/register-model.ts',
    'services/ml/models/metadata.json',
  ]);
} else if (task === 'test') run(executable, ['-m', 'pytest', 'services/ml/tests', '-q']);
else if (task === 'serve') run(executable, ['services/ml/scripts/serve.py']);
else throw Error('Unknown ML task.');
