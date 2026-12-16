-- Read-only plans for the hot query shapes. Use only the isolated fixture.
-- Plain text plans contain index and relation names, not ticket records.
EXPLAIN (ANALYZE, BUFFERS)
SELECT t.id
FROM "Token" t JOIN "Queue" q ON q.id=t."queueId"
WHERE q."serviceId"='admissions' AND t.status='WAITING'
ORDER BY t."joinedAt", q.day, t.sequence LIMIT 1;

EXPLAIN (ANALYZE, BUFFERS)
SELECT COUNT(*)
FROM "Token" t JOIN "Queue" q ON q.id=t."queueId"
WHERE q."serviceId"='admissions' AND t.status='WAITING'
  AND (t."joinedAt", t.sequence) < (now(), 2147483647);

EXPLAIN (ANALYZE, BUFFERS)
SELECT t."joinedAt", t."calledAt", t.status
FROM "Token" t JOIN "Queue" q ON q.id=t."queueId"
WHERE q."serviceId"='admissions'
  AND (t.status IN ('WAITING','CALLED','SERVING') OR t."calledAt" >= now() - interval '1 hour');
