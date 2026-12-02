import type { Question } from '@/types';

import batch1 from './bank/nurseslabs-inspired-batch-1.json';
import batch2 from './bank/nurseslabs-inspired-batch-2.json';
import batch3 from './bank/nurseslabs-inspired-batch-3.json';
import batch4 from './bank/nurseslabs-inspired-batch-4.json';

/** Original Nurseslabs-topic-inspired offline bank (no verbatim Nurseslabs copy). */
export const NURSESLABS_INSPIRED_BANK: Question[] = [
  ...(batch1 as Question[]),
  ...(batch2 as Question[]),
  ...(batch3 as Question[]),
  ...(batch4 as Question[]),
];
