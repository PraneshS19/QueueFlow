-- CreateTable
CREATE TABLE "Session" (
    "sid" VARCHAR NOT NULL,
    "sess" JSONB NOT NULL,
    "expire" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("sid")
);

-- CreateIndex
CREATE INDEX "Session_expire_idx" ON "Session"("expire");

CREATE UNIQUE INDEX "Token_one_active_per_counter" ON "Token" ("counterId") WHERE status IN ('CALLED','SERVING');
CREATE UNIQUE INDEX "Token_one_active_per_guest" ON "Token" ("guestId") WHERE status IN ('WAITING','CALLED','SERVING');
ALTER TABLE "Token" ADD CONSTRAINT "Token_sequence_positive" CHECK (sequence > 0);
ALTER TABLE "Service" ADD CONSTRAINT "Service_duration_positive" CHECK ("averageMinutes" > 0);
