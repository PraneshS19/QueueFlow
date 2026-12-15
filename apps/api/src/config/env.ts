import { z } from 'zod';
export const env = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z.string().startsWith('postgresql://'),
    SESSION_SECRET: z.string().min(32),
    WEB_ORIGIN: z.url().default('http://localhost:5173'),
    COOKIE_SECURE: z.enum(['true', 'false']).optional(),
    ML_URL: z.url().default('http://localhost:5000'),
    ML_INTERNAL_KEY: z.string().min(24),
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  })
  .parse(process.env);
