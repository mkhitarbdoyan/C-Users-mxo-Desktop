import fs from 'node:fs';
import path from 'node:path';

import type { Difficulty, NursingSystem, QuestionFormat, TopicCategory } from '@prisma/client';

export type NgnBankQuestion = {
  id: string;
  system: NursingSystem;
  category: TopicCategory;
  format: QuestionFormat;
  stem: string;
  choices: string[];
  correctIndex: number;
  correctIndexes: number[];
  rationale: string;
  difficulty: Difficulty;
};

const BATCH_RE =
  /^(youtube-ngn|openrn|nurseslabs-inspired)-batch-\d+\.json$/;

function dataDir(): string | undefined {
  const dirCandidates = [
    path.join(__dirname, 'data'),
    path.join(process.cwd(), 'prisma', 'data'),
    path.join(process.cwd(), 'backend', 'prisma', 'data'),
  ];
  return dirCandidates.find((d) => fs.existsSync(d));
}

function sortBatchNames(a: string, b: string): number {
  const pa = a.split('-batch-')[0];
  const pb = b.split('-batch-')[0];
  if (pa !== pb) return pa.localeCompare(pb);
  const na = Number(a.match(/(\d+)\.json$/)?.[1] ?? 0);
  const nb = Number(b.match(/(\d+)\.json$/)?.[1] ?? 0);
  return na - nb;
}

/** Load generated JSON banks: youtube-ngn, openrn, nurseslabs-inspired. */
export function loadYoutubeNgnBank(): NgnBankQuestion[] {
  const dir = dataDir();
  if (!dir) return [];
  const files = fs.readdirSync(dir).filter((f) => BATCH_RE.test(f)).sort(sortBatchNames);
  const items: NgnBankQuestion[] = [];
  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as NgnBankQuestion[];
    items.push(...raw);
  }
  return items;
}
