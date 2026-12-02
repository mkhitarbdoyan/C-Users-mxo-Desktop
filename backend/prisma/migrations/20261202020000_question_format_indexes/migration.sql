-- CreateEnum
CREATE TYPE "QuestionFormat" AS ENUM ('standard', 'sata', 'ordered', 'bowtie', 'trend');

-- AlterTable
ALTER TABLE "Question" ADD COLUMN IF NOT EXISTS "format" "QuestionFormat" NOT NULL DEFAULT 'standard';
ALTER TABLE "Question" ADD COLUMN IF NOT EXISTS "correctIndexes" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

CREATE INDEX IF NOT EXISTS "Question_format_idx" ON "Question"("format");
