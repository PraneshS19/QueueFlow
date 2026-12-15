import { readFile } from 'node:fs/promises';
import { db, pool } from '../lib/db.js';
const path = process.argv[2] || '../../services/ml/models/metadata.json';
const value = JSON.parse(await readFile(path, 'utf-8')) as {
  version: string;
  selected: string;
  source: string;
  metrics: Record<
    string,
    {
      validation: { mae: number; rmse: number; r2: number };
      test: { mae: number; rmse: number; r2: number };
    }
  >;
  eligible: boolean;
  operationally_validated: boolean;
};
if (!value.version || !value.metrics || !value.source) throw Error('Invalid metadata.');
await db.modelVersion.upsert({
  where: { version: value.version },
  create: {
    version: value.version,
    name: value.selected,
    source: value.source,
    metrics: value.metrics,
    active: value.eligible && value.operationally_validated && value.source === 'observed',
  },
  update: {
    name: value.selected,
    metrics: value.metrics,
    active: value.eligible && value.operationally_validated && value.source === 'observed',
  },
});
console.info('Evaluation registered; synthetic experiments remain inactive.');
await db.$disconnect();
await pool.end();
