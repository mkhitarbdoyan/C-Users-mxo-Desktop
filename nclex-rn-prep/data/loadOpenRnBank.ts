import type { Question } from '@/types';

import batch1 from './bank/openrn-batch-1.json';
import batch2 from './bank/openrn-batch-2.json';
import batch3 from './bank/openrn-batch-3.json';

/** Open RN–adapted offline bank (CC BY-NC attributed originals). */
export const OPENRN_BANK: Question[] = [
  ...(batch1 as Question[]),
  ...(batch2 as Question[]),
  ...(batch3 as Question[]),
];
