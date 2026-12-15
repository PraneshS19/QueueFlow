import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { db, pool } from '../lib/db.js';
const rows = await db.token.findMany({
  where: { calledAt: { not: null } },
  include: { predictions: { orderBy: { createdAt: 'asc' }, take: 1 } },
});
const features = [
  'ahead',
  'active_counters',
  'busy_counters',
  'average_minutes',
  'recent_minutes',
  'service',
  'hour',
  'weekday',
  'arrival_rate',
  'workload',
];
const exported = rows
  .filter((t) => t.predictions[0] && t.predictions[0].createdAt <= t.calledAt!)
  .map((t) => {
    const value = t.predictions[0]!.features as Record<string, unknown>;
    return [
      'observed',
      t.joinedAt.toISOString(),
      t.calledAt!.toISOString(),
      ...features.map((key) => value[key]),
      (t.calledAt!.getTime() - t.joinedAt.getTime()) / 60000,
    ];
  });
const csv = [['source', 'joined_at', 'called_at', ...features, 'wait_minutes'], ...exported]
  .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','))
  .join('\n');
const destination = process.argv[2] || '../../services/ml/data/raw/observed.csv';
await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, csv);
console.info(
  `Exported ${exported.length} deidentified observations, without customer credentials.`,
);
await db.$disconnect();
await pool.end();
