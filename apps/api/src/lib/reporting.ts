import { db } from './db.js';

/** Calendar-day boundaries are resolved by PostgreSQL so DST and IANA zones agree with reports. */
export async function reportingWindow(timezone: string, days = 1, now = new Date()) {
  const [window] = await db.$queryRaw<{ start: Date; end: Date }[]>`
    SELECT ((((${now}::timestamptz AT TIME ZONE ${timezone})::date - (${days}::int - 1))::timestamp) AT TIME ZONE ${timezone}) AS start,
           ((((${now}::timestamptz AT TIME ZONE ${timezone})::date + 1)::timestamp) AT TIME ZONE ${timezone}) AS end`;
  return window!;
}

export function overlapMinutes(start: Date, end: Date, from: Date, to: Date) {
  return (
    Math.max(0, Math.min(end.getTime(), to.getTime()) - Math.max(start.getTime(), from.getTime())) /
    60000
  );
}
