import { randomUUID, createHash } from 'node:crypto';
import bcrypt from 'bcrypt';
import { db, pool } from '../apps/api/src/lib/db.js';
const target = new URL(process.env.DATABASE_URL!);
if (
  process.env.QUEUEFLOW_DEMO !== '1' ||
  process.env.NODE_ENV === 'production' ||
  target.pathname !== '/queueflow_demo' ||
  !['localhost', '127.0.0.1'].includes(target.hostname) ||
  target.port !== '55433'
)
  throw Error('Refusing to seed outside the dedicated local demo database');
const org = 'fictional-college-demo';
try {
  await db.$transaction(
    async (tx) => {
      await tx.token.deleteMany({ where: { queue: { service: { organisationId: org } } } });
      await tx.counterSession.deleteMany({
        where: { counter: { service: { organisationId: org } } },
      });
      await tx.counter.deleteMany({ where: { service: { organisationId: org } } });
      await tx.queue.deleteMany({ where: { service: { organisationId: org } } });
      await tx.service.deleteMany({ where: { organisationId: org } });
      await tx.user.deleteMany({ where: { organisationId: org } });
      await tx.organisation.deleteMany({ where: { id: org } });
      await tx.session.deleteMany({});
    },
    { timeout: 30000 },
  );
  await db.organisation.create({
    data: { id: org, name: 'Willowbrook College · Fictional demo', timezone: 'Asia/Kolkata' },
  });
  const staff = [];
  for (const [i, name] of [
    'Alex Morgan',
    'Sam Taylor',
    'Jordan Reed',
    'Riley Chen',
    'Casey Park',
    'Avery Stone',
    'Morgan Ellis',
    'Jamie Rivers',
    'Taylor Brooks',
    'Quinn Lane',
    'Robin Hayes',
    'Drew Kelly',
  ].entries()) {
    const user = await db.user.create({
      data: {
        id: `demo-user-${i}`,
        organisationId: org,
        name,
        email:
          i === 0
            ? 'admin@queueflow.local'
            : i === 1
              ? 'staff@queueflow.local'
              : `demo.staff${i}@example.invalid`,
        role: i === 0 ? 'ADMIN' : 'STAFF',
        passwordHash: await bcrypt.hash(
          i === 0 ? process.env.SEED_ADMIN_PASSWORD! : process.env.SEED_STAFF_PASSWORD!,
          12,
        ),
      },
    });
    staff.push(user);
  }
  const names = [
    'Admissions',
    'Fee payments',
    'Document verification',
    'Certificate collection',
    'General enquiries',
  ];
  const prefixes = ['A', 'F', 'D', 'C', 'G'];
  const now = Date.now();
  let count = 0;
  for (let s = 0; s < 5; s++) {
    const id = `demo-service-${s}`;
    await db.service.create({
      data: {
        id,
        organisationId: org,
        name: names[s]!,
        description: 'Fictional college service for repeatable product demonstrations.',
        prefix: prefixes[s]!,
        averageMinutes: [6, 4, 5, 3, 3][s],
      },
    });
    const desks = [];
    for (let c = 0; c < 2; c++) {
      const counter = await db.counter.create({
        data: {
          id: `demo-counter-${s}-${c}`,
          serviceId: id,
          name: `${names[s]} · Desk ${c + 1}`,
          open: c === 0,
          ownerId: c === 0 ? staff[2 + 2 * s]!.id : null,
        },
      });
      desks.push(counter);
    }
    let highWater = 0;
    for (let day = 35; day >= 0; day--) {
      const dayDate = new Date(now - day * 86400000);
      const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(dayDate);
      const queue = await db.queue.create({ data: { serviceId: id, day: key, sequence: 0 } });
      const total = day === 0 ? (s === 1 ? 1 : 6) : 12 + ((day * 7 + s * 11) % 24);
      let lastFinished = new Date(`${key}T09:00:00+05:30`).getTime();
      const arrivals = Array.from({ length: total }, (_, n) => {
        // Deterministic morning/lunch peaks, sorted before assigning FIFO sequence.
        const hour = [9, 10, 10, 11, 13, 13, 14, 15][n % 8]!;
        return hour * 60 + ((n * 7) % 60);
      }).sort((a, b) => a - b);
      for (let n = 0; n < total; n++) {
        const joined =
          day === 0
            ? new Date(now - (total - n) * 120000)
            : new Date(
                `${key}T${String(Math.floor(arrivals[n]! / 60)).padStart(2, '0')}:${String(arrivals[n]! % 60).padStart(2, '0')}:00+05:30`,
              );
        const wait = 2 + ((n * 3 + s) % 24);
        const called = new Date(Math.max(joined.getTime() + wait * 60000, lastFinished));
        const started = new Date(called.getTime() + 30000);
        const completed = new Date(started.getTime() + (3 + s + (n % 4)) * 60000);
        const status =
          day === 0
            ? n === 0
              ? 'SERVING'
              : n === 1
                ? 'CALLED'
                : 'WAITING'
            : n % 13 === 0
              ? 'CANCELLED'
              : n % 17 === 0
                ? 'NO_SHOW'
                : 'COMPLETED';
        if (day > 0 && status !== 'CANCELLED')
          lastFinished = status === 'NO_SHOW' ? called.getTime() + 60000 : completed.getTime();
        const token = await db.token.create({
          data: {
            queueId: queue.id,
            sequence: highWater + n + 1,
            number: `${prefixes[s]}-${String(highWater + n + 1).padStart(3, '0')}`,
            guestId: randomUUID(),
            idempotencyKey: randomUUID(),
            accessHash: createHash('sha256').update(randomUUID()).digest('hex'),
            status,
            joinedAt: joined,
            calledAt: ['SERVING', 'CALLED', 'COMPLETED', 'NO_SHOW'].includes(status)
              ? day === 0
                ? new Date(now - 60000)
                : called
              : null,
            startedAt: ['SERVING', 'COMPLETED'].includes(status)
              ? day === 0
                ? new Date(now - 30000)
                : started
              : null,
            completedAt: status === 'COMPLETED' ? completed : null,
            cancelledAt: status === 'CANCELLED' ? called : null,
            noShowAt: status === 'NO_SHOW' ? new Date(called.getTime() + 60000) : null,
            counterId:
              status === 'SERVING' || status === 'COMPLETED' || status === 'NO_SHOW'
                ? desks[0]!.id
                : status === 'CALLED'
                  ? desks[1]!.id
                  : null,
          },
        });
        await db.tokenEvent.create({
          data: { tokenId: token.id, kind: 'JOINED', createdAt: joined },
        });
        if (status !== 'WAITING')
          await db.tokenEvent.create({
            data: {
              tokenId: token.id,
              kind: status,
              createdAt: status === 'COMPLETED' ? completed : called,
            },
          });
        count++;
      }
      if (day > 0)
        await db.counterSession.create({
          data: {
            counterId: desks[0]!.id,
            userId: staff[2 + 2 * s]!.id,
            openedAt: new Date(`${key}T09:00:00+05:30`),
            closedAt: new Date(lastFinished),
          },
        });
      highWater += total;
      await db.queue.update({ where: { id: queue.id }, data: { sequence: highWater } });
    }
    await db.counter.update({
      where: { id: desks[1]!.id },
      data: { open: true, ownerId: staff[3 + 2 * s]!.id },
    });
    for (const desk of desks)
      await db.counterSession.create({
        data: {
          counterId: desk.id,
          userId: staff[2 + 2 * s + desks.indexOf(desk)]!.id,
          openedAt: new Date(now - 3600000),
        },
      });
    await db.counter.create({
      data: {
        id: `demo-counter-${s}-walkthrough`,
        serviceId: id,
        name: `${names[s]} · Walkthrough desk`,
      },
    });
  }
  console.log(
    `Generated ${count} clearly fictional historical/current tickets across five services. No operational data accessed.`,
  );
} finally {
  await db.$disconnect();
  await pool.end();
}
