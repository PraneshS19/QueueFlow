CREATE INDEX "Token_calledAt_idx" ON "Token"("calledAt");
CREATE INDEX "Token_completedAt_idx" ON "Token"("completedAt");
CREATE INDEX "CounterSession_openedAt_closedAt_idx" ON "CounterSession"("openedAt", "closedAt");
