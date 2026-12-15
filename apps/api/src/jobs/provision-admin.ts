import { pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { db, pool } from '../lib/db.js';

const schema = z.object({
  INITIAL_ADMIN_EMAIL: z.email().transform((email) => email.toLowerCase()),
  INITIAL_ADMIN_NAME: z.string().min(2).max(80),
  INITIAL_ADMIN_PASSWORD: z
    .string()
    .min(16)
    .refine((value) => Buffer.byteLength(value) <= 72),
  ORGANISATION_ID: z.string().min(1).max(80).default('college'),
  ORGANISATION_NAME: z.string().min(2).max(100),
  ORGANISATION_TIMEZONE: z
    .string()
    .default('Asia/Kolkata')
    .refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }),
});

export async function provisionAdmin(environment: Record<string, unknown>) {
  const value = schema.parse(environment);
  if (await db.user.findUnique({ where: { email: value.INITIAL_ADMIN_EMAIL } }))
    throw Error('Administrator email already exists; no existing access was changed.');
  const passwordHash = await bcrypt.hash(value.INITIAL_ADMIN_PASSWORD, 12);
  await db.$transaction(async (tx) => {
    await tx.organisation.upsert({
      where: { id: value.ORGANISATION_ID },
      update: {},
      create: {
        id: value.ORGANISATION_ID,
        name: value.ORGANISATION_NAME,
        timezone: value.ORGANISATION_TIMEZONE,
      },
    });
    await tx.user.create({
      data: {
        organisationId: value.ORGANISATION_ID,
        name: value.INITIAL_ADMIN_NAME,
        email: value.INITIAL_ADMIN_EMAIL,
        passwordHash,
        role: 'ADMIN',
      },
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await provisionAdmin(process.env);
    console.info(
      'Initial administrator provisioned. Remove bootstrap password from the environment.',
    );
  } catch (error) {
    console.error(
      error instanceof z.ZodError
        ? 'Invalid bootstrap environment; check documented fields.'
        : 'Provisioning failed; existing accounts were not overwritten.',
    );
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
    await pool.end();
  }
}
