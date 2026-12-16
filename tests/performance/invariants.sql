WITH skipped AS (
  SELECT called.id
  FROM "Token" called
  JOIN "Queue" cq ON cq.id = called."queueId"
  WHERE called."calledAt" IS NOT NULL AND EXISTS (
    SELECT 1
    FROM "Token" earlier
    JOIN "Queue" eq ON eq.id = earlier."queueId"
    WHERE eq."serviceId" = cq."serviceId"
      AND (earlier."joinedAt", eq.day, earlier.sequence) < (called."joinedAt", cq.day, called.sequence)
      AND earlier."joinedAt" <= called."calledAt"
      AND (earlier."calledAt" IS NULL OR earlier."calledAt" > called."calledAt")
      AND (earlier."cancelledAt" IS NULL OR earlier."cancelledAt" > called."calledAt")
  )
), duplicate_desks AS (
  SELECT "counterId" FROM "Token"
  WHERE "counterId" IS NOT NULL AND status IN ('CALLED', 'SERVING')
  GROUP BY "counterId" HAVING count(*) > 1
), duplicate_guests AS (
  SELECT "guestId" FROM "Token"
  WHERE "guestId" IS NOT NULL AND status IN ('WAITING', 'CALLED', 'SERVING')
  GROUP BY "guestId" HAVING count(*) > 1
), duplicate_numbers AS (
  SELECT q."serviceId", t.number
  FROM "Token" t JOIN "Queue" q ON q.id = t."queueId"
  GROUP BY q."serviceId", t.number HAVING count(*) > 1
), duplicate_calls AS (
  SELECT "tokenId" FROM "TokenEvent" WHERE kind = 'CALLED'
  GROUP BY "tokenId" HAVING count(*) > 1
), desk_sessions AS (
  SELECT "openedAt", lag(coalesce("closedAt", 'infinity')) OVER (
    PARTITION BY "counterId" ORDER BY "openedAt", id
  ) AS previous_end
  FROM "CounterSession"
)
SELECT json_build_object(
  'tickets', (SELECT count(*) FROM "Token"),
  'calls', (SELECT count(*) FROM "Token" WHERE "calledAt" IS NOT NULL),
  'fifoViolations', (SELECT count(*) FROM skipped),
  'duplicateActiveDesks', (SELECT count(*) FROM duplicate_desks),
  'duplicateActiveGuests', (SELECT count(*) FROM duplicate_guests),
  'duplicateDisplayNumbers', (SELECT count(*) FROM duplicate_numbers),
  'duplicateCalls', (SELECT count(*) FROM duplicate_calls),
  'overlappingDeskSessions', (SELECT count(*) FROM desk_sessions WHERE "openedAt" < previous_end),
  'activeSyntheticModels', (SELECT count(*) FROM "ModelVersion" WHERE source='synthetic' AND active)
);
