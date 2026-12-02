#!/usr/bin/env node
/** Lightweight assertions for the CAT engine (no test runner required). */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const result = spawnSync(
  'npx',
  ['tsx', '-e', `
import assert from 'node:assert/strict';
import {
  applyResponse,
  createCatState,
  difficultyToB,
  estimateTheta,
  probabilityCorrect,
  scoreCatAnswer,
  selectNextItem,
} from './backend/src/lib/catEngine.ts';

assert.ok(probabilityCorrect(0, 0) > 0.49 && probabilityCorrect(0, 0) < 0.51);
assert.ok(probabilityCorrect(2, 0) > 0.8);
assert.equal(difficultyToB('easy'), -1);
assert.equal(difficultyToB('hard'), 1);

const pool = [
  { id: 'e1', difficulty: 'easy' },
  { id: 'm1', difficulty: 'medium' },
  { id: 'h1', difficulty: 'hard' },
  { id: 'e2', difficulty: 'easy' },
  { id: 'm2', difficulty: 'medium' },
  { id: 'h2', difficulty: 'hard' },
];

let state = createCatState({ minItems: 6, maxItems: 12, semThreshold: 0.9, confidenceZ: 1.0 });
assert.equal(state.theta, 0);
let next = selectNextItem(pool, state);
assert.ok(next);
assert.equal(next.b, 0); // medium closest to θ=0

// Strong performer: many correct hard/medium → pass tendency
for (let i = 0; i < 10 && !state.stopped; i++) {
  next = selectNextItem(pool, state, { minItems: 6, maxItems: 12 });
  if (!next) break;
  state = applyResponse(state, pool, next.questionId, true, {
    minItems: 6,
    maxItems: 12,
    semThreshold: 0.9,
    confidenceZ: 1.0,
  });
}
assert.ok(state.theta > 0);
assert.ok(['pass', 'indeterminate'].includes(state.prediction) || state.stopped);

const est = estimateTheta([
  { correct: true, b: 0 },
  { correct: true, b: 1 },
  { correct: false, b: 1 },
]);
assert.ok(Number.isFinite(est.theta));
assert.ok(est.sem > 0);

assert.equal(
  scoreCatAnswer({ format: 'standard', correctIndex: 2, correctIndexes: [2] }, { selectedIndex: 2 }),
  true
);
assert.equal(
  scoreCatAnswer(
    { format: 'sata', correctIndex: 0, correctIndexes: [0, 2] },
    { selectedIndexes: [2, 0] }
  ),
  true
);
assert.equal(
  scoreCatAnswer(
    { format: 'matrix', correctIndex: 0, matrixGrid: { correctCells: [[0, 1], [1, 0]] } },
    { selectedCells: [[1, 0], [0, 1]] }
  ),
  true
);
assert.equal(
  scoreCatAnswer(
    { format: 'cloze', correctIndex: 0, clozeData: { blanks: [{ correctIndex: 1 }, { correctIndex: 0 }] } },
    { blankSelections: [1, 0] }
  ),
  true
);

console.log('cat-engine.selftest: PASS');
`],
  { cwd: root, encoding: 'utf8' }
);

if (result.status !== 0) {
  console.error(result.stdout);
  console.error(result.stderr);
  process.exit(result.status ?? 1);
}
console.log(result.stdout.trim());
