-- AlterEnum: add Next Gen matrix + cloze formats
ALTER TYPE "QuestionFormat" ADD VALUE IF NOT EXISTS 'matrix';
ALTER TYPE "QuestionFormat" ADD VALUE IF NOT EXISTS 'cloze';

-- AlterTable: structured payloads for matrix grids and cloze blanks
ALTER TABLE "Question" ADD COLUMN IF NOT EXISTS "matrixGrid" JSONB;
ALTER TABLE "Question" ADD COLUMN IF NOT EXISTS "clozeData" JSONB;
