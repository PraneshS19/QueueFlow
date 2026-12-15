import { db } from './db.js';

/** Calendar-day boundaries are resolved by PostgreSQL so DST and IANA zones agree with reports. */
export async function reportingWindow(timezone: string, days = 1, now = new Date()) {
  // Return Unix milliseconds to avoid session-specific raw timestamp decoding.
  const [window] = await db.$queryRaw<{ startMs: number; endMs: number }[]>`
    WITH local_day AS (
      SELECT (${now.toISOString()}::timestamptz AT TIME ZONE ${timezone})::date AS day
    )
    SELECT (EXTRACT(EPOCH FROM ((day - (${days}::int - 1))::timestamp AT TIME ZONE ${timezone})) * 1000)::float8 AS "startMs",
           (EXTRACT(EPOCH FROM ((day + 1)::timestamp AT TIME ZONE ${timezone})) * 1000)::float8 AS "endMs"
    FROM local_day`;
  return { start: new Date(window!.startMs), end: new Date(window!.endMs) };
}

export function overlapMinutes(start: Date, end: Date, from: Date, to: Date) {
  return (
    Math.max(0, Math.min(end.getTime(), to.getTime()) - Math.max(start.getTime(), from.getTime())) /
    60000
  );
}
