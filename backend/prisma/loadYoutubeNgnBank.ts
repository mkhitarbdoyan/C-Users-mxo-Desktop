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

/** Load all youtube-ngn-batch-*.json files from prisma/data. */
export function loadYoutubeNgnBank(): NgnBankQuestion[] {
  const dirCandidates = [
    path.join(__dirname, 'data'),
    path.join(process.cwd(), 'prisma', 'data'),
    path.join(process.cwd(), 'backend', 'prisma', 'data'),
  ];
  const dir = dirCandidates.find((d) => fs.existsSync(d));
  if (!dir) return [];
  const files = fs
    .readdirSync(dir)
    .filter((f) => /^youtube-ngn-batch-\d+\.json$/.test(f))
    .sort((a, b) => {
      const na = Number(a.match(/\d+/)?.[0] ?? 0);
      const nb = Number(b.match(/\d+/)?.[0] ?? 0);
      return na - nb;
    });
  const items: NgnBankQuestion[] = [];
  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as NgnBankQuestion[];
    items.push(...raw);
  }
  return items;
}
