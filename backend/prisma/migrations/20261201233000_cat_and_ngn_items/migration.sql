-- CreateEnum
CREATE TYPE "ExamMode" AS ENUM ('standard', 'cat');

-- CreateEnum
CREATE TYPE "ItemType" AS ENUM ('multiple_choice', 'sata', 'ordered_response', 'bow_tie', 'matrix', 'cloze');

-- AlterTable Question
ALTER TABLE "Question" ADD COLUMN "itemType" "ItemType" NOT NULL DEFAULT 'multiple_choice';
ALTER TABLE "Question" ADD COLUMN "correctAnswer" JSONB;
ALTER TABLE "Question" ALTER COLUMN "correctIndex" DROP NOT NULL;

-- AlterTable ExamSession
ALTER TABLE "ExamSession" ADD COLUMN "mode" "ExamMode" NOT NULL DEFAULT 'standard';
ALTER TABLE "ExamSession" ADD COLUMN "scorePoints" DOUBLE PRECISION;
ALTER TABLE "ExamSession" ADD COLUMN "abilityEstimate" DOUBLE PRECISION;
ALTER TABLE "ExamSession" ADD COLUMN "catMinItems" INTEGER;
ALTER TABLE "ExamSession" ADD COLUMN "catMaxItems" INTEGER;
ALTER TABLE "ExamSession" ADD COLUMN "readinessLabel" TEXT;

-- AlterTable ExamItem
ALTER TABLE "ExamItem" ADD COLUMN "responseJson" JSONB;
ALTER TABLE "ExamItem" ADD COLUMN "scoreFraction" DOUBLE PRECISION;

-- CreateIndex
CREATE INDEX "Question_itemType_difficulty_idx" ON "Question"("itemType", "difficulty");
