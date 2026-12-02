-- CreateTable: durable CAT session summaries for future readiness prediction
CREATE TABLE IF NOT EXISTS "CatSessionHistory" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "catSessionId" TEXT NOT NULL,
  "initialTheta" DOUBLE PRECISION NOT NULL,
  "finalTheta" DOUBLE PRECISION NOT NULL,
  "finalSem" DOUBLE PRECISION NOT NULL,
  "passCut" DOUBLE PRECISION NOT NULL,
  "itemsAdministered" INTEGER NOT NULL,
  "correctCount" INTEGER NOT NULL,
  "minItems" INTEGER NOT NULL,
  "maxItems" INTEGER NOT NULL,
  "prediction" "CatPrediction" NOT NULL,
  "stopReason" TEXT,
  "difficultyTrajectory" JSONB NOT NULL,
  "categoryFilter" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "startedAt" TIMESTAMP(3) NOT NULL,
  "endedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CatSessionHistory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CatSessionHistory_catSessionId_key" ON "CatSessionHistory"("catSessionId");
CREATE INDEX IF NOT EXISTS "CatSessionHistory_userId_endedAt_idx" ON "CatSessionHistory"("userId", "endedAt");
CREATE INDEX IF NOT EXISTS "CatSessionHistory_userId_prediction_endedAt_idx" ON "CatSessionHistory"("userId", "prediction", "endedAt");

DO $$ BEGIN
  ALTER TABLE "CatSessionHistory" ADD CONSTRAINT "CatSessionHistory_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "CatSessionHistory" ADD CONSTRAINT "CatSessionHistory_catSessionId_fkey"
    FOREIGN KEY ("catSessionId") REFERENCES "CatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
