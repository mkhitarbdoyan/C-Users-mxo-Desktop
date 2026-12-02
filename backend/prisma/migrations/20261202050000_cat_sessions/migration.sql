-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "ExamMode" AS ENUM ('fixed', 'cat');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "CatPrediction" AS ENUM ('pass', 'fail', 'indeterminate');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- AlterTable ExamSession
ALTER TABLE "ExamSession" ADD COLUMN IF NOT EXISTS "mode" "ExamMode" NOT NULL DEFAULT 'fixed';

-- CreateTable CatSession
CREATE TABLE IF NOT EXISTS "CatSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "status" "ExamStatus" NOT NULL DEFAULT 'in_progress',
  "theta" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "sem" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "passCut" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "minItems" INTEGER NOT NULL DEFAULT 15,
  "maxItems" INTEGER NOT NULL DEFAULT 50,
  "itemsAdministered" INTEGER NOT NULL DEFAULT 0,
  "correctCount" INTEGER NOT NULL DEFAULT 0,
  "prediction" "CatPrediction" NOT NULL DEFAULT 'indeterminate',
  "stopReason" TEXT,
  "categoryFilter" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "currentQuestionId" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CatSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable CatItem
CREATE TABLE IF NOT EXISTS "CatItem" (
  "id" TEXT NOT NULL,
  "catSessionId" TEXT NOT NULL,
  "questionId" TEXT NOT NULL,
  "orderIndex" INTEGER NOT NULL,
  "itemDifficulty" DOUBLE PRECISION NOT NULL,
  "thetaBefore" DOUBLE PRECISION NOT NULL,
  "thetaAfter" DOUBLE PRECISION,
  "selectedIndex" INTEGER,
  "responsePayload" JSONB,
  "correct" BOOLEAN,
  "answeredAt" TIMESTAMP(3),
  CONSTRAINT "CatItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CatSession_userId_startedAt_idx" ON "CatSession"("userId", "startedAt");
CREATE UNIQUE INDEX IF NOT EXISTS "CatItem_catSessionId_questionId_key" ON "CatItem"("catSessionId", "questionId");
CREATE INDEX IF NOT EXISTS "CatItem_catSessionId_orderIndex_idx" ON "CatItem"("catSessionId", "orderIndex");

DO $$ BEGIN
  ALTER TABLE "CatSession" ADD CONSTRAINT "CatSession_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "CatItem" ADD CONSTRAINT "CatItem_catSessionId_fkey"
    FOREIGN KEY ("catSessionId") REFERENCES "CatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "CatItem" ADD CONSTRAINT "CatItem_questionId_fkey"
    FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
