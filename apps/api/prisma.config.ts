import { defineConfig } from 'prisma/config';
import { config } from 'dotenv';
config({ path: '../../.env', quiet: true });
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  datasource: {
    url:
      process.env.DIRECT_URL ||
      process.env.DATABASE_URL ||
      'postgresql://queueflow:queueflow@localhost:5432/queueflow',
  },
});
