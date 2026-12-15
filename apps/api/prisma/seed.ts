import bcrypt from 'bcrypt';
import { db, pool } from '../src/lib/db.js';
const orgId = 'college';
async function seed() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const staffPassword = process.env.SEED_STAFF_PASSWORD;
  if (!adminPassword || !staffPassword || adminPassword.length < 12 || staffPassword.length < 12)
    throw Error('Set SEED_ADMIN_PASSWORD and SEED_STAFF_PASSWORD (12+ characters).');
  await db.organisation.upsert({
    where: { id: orgId },
    create: { id: orgId, name: 'Greenfield College' },
    update: {},
  });
  for (const [email, name, role, password] of [
    ['admin@queueflow.local', 'Alex Morgan', 'ADMIN', adminPassword],
    ['staff@queueflow.local', 'Sam Taylor', 'STAFF', staffPassword],
  ] as const) {
    await db.user.upsert({
      where: { email },
      create: {
        organisationId: orgId,
        email,
        name,
        role,
        passwordHash: await bcrypt.hash(password, 12),
      },
      update: {},
    });
  }
  const services = [
    [
      'admissions',
      'Admissions',
      'Your next chapter starts here. Applications, eligibility & enrolment.',
      'A',
      6,
    ],
    ['fees', 'Fee payments', 'Tuition fees, payment receipts & scholarship enquiries.', 'F', 4],
    [
      'documents',
      'Document verification',
      'Get your academic documents checked and verified.',
      'D',
      5,
    ],
    [
      'certificates',
      'Certificate collection',
      'Collect transcripts, certificates & official letters.',
      'C',
      3,
    ],
    ['enquiries', 'General enquiries', 'A little guidance, whenever you need it.', 'G', 3],
  ] as const;
  for (const [i, [id, name, description, prefix, averageMinutes]] of services.entries()) {
    await db.service.upsert({
      where: { id },
      create: { id, organisationId: orgId, name, description, prefix, averageMinutes },
      update: {},
    });
    await db.counter.upsert({
      where: { id: `counter-${i + 1}` },
      create: {
        id: `counter-${i + 1}`,
        name: `Counter ${String(i + 1).padStart(2, '0')}`,
        serviceId: id,
      },
      update: {},
    });
  }
  console.info(
    'Development organisation, services, closed counters and two users seeded. No operational tickets fabricated.',
  );
}
seed().finally(async () => {
  await db.$disconnect();
  await pool.end();
});
