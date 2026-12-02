#!/usr/bin/env node
/**
 * Offline CAT practice prototype against the JSON question bank (no DB required).
 * Simulates a learner who answers correctly when P(correct) > 0.55 given true ability.
 *
 * Usage: node backend/scripts/cat-practice-demo.mjs [--ability 0.4] [--min 15] [--max 40]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const DATA = path.join(ROOT, 'backend/prisma/data');

// Load compiled-free TS via tsx register if available; else inline minimal engine copy.
const require = createRequire(import.meta.url);

async function loadEngine() {
  try {
    // Prefer tsx runtime path
    const { register } = await import('tsx/esm/api');
    register();
    return import(pathToFileURL(path.join(ROOT, 'backend/src/lib/catEngine.ts')).href);
  } catch {
    // Fallback: dynamic import through tsx CLI is expected; inline minimal re-export fail message
    throw new Error('Run with: npx tsx backend/scripts/cat-practice-demo.mjs');
  }
}

function loadPool() {
  const files = fs
    .readdirSync(DATA)
    .filter((f) => /^(youtube-ngn|openrn|nurseslabs-inspired)-batch-\d+\.json$/.test(f));
  const pool = [];
  for (const f of files) {
    const arr = JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
    for (const q of arr) {
      pool.push({
        id: q.id,
        difficulty: q.difficulty || 'medium',
        category: q.category,
        format: q.format,
      });
    }
  }
  return pool;
}

function argNum(name, fallback) {
  const i = process.argv.indexOf(name);
  if (i >= 0 && process.argv[i + 1]) return Number(process.argv[i + 1]);
  return fallback;
}

const trueAbility = argNum('--ability', 0.35);
const minItems = argNum('--min', 15);
const maxItems = argNum('--max', 40);

const pool = loadPool();
console.log(`CAT demo pool size: ${pool.length}`);

const engine = await import(
  pathToFileURL(path.join(ROOT, 'backend/scripts/cat-engine-standalone.mjs')).href
).catch(() => null);

if (!engine) {
  // Write a tiny standalone for demo if missing — use inline
}

const {
  createCatState,
  selectNextItem,
  applyResponse,
  probabilityCorrect,
} = await (async () => {
  // Inline duplicate of essential API to keep demo zero-deps:
  const DIFF = { easy: -1, medium: 0, hard: 1 };
  const difficultyToB = (d) => DIFF[d] ?? 0;
  const probabilityCorrect = (theta, b) => {
    const x = theta - b;
    if (x >= 0) return 1 / (1 + Math.exp(-x));
    const e = Math.exp(x);
    return e / (1 + e);
  };
  const information = (theta, b) => {
    const p = probabilityCorrect(theta, b);
    return p * (1 - p);
  };
  function estimateTheta(responses, startTheta = 0) {
    if (!responses.length) return { theta: startTheta, sem: 1 };
    let theta = startTheta;
    for (let iter = 0; iter < 20; iter++) {
      let first = 0;
      let second = 0;
      for (const r of responses) {
        const p = probabilityCorrect(theta, r.b);
        first += (r.correct ? 1 : 0) - p;
        second -= p * (1 - p);
      }
      if (Math.abs(second) < 1e-8) break;
      const delta = first / second;
      theta = Math.max(-3, Math.min(3, theta - delta));
      if (Math.abs(delta) < 1e-4) break;
    }
    let info = 0;
    for (const r of responses) info += information(theta, r.b);
    return { theta, sem: info > 1e-6 ? 1 / Math.sqrt(info) : 1 };
  }
  return {
    probabilityCorrect,
    createCatState: (config = {}) => ({
      theta: config.initialTheta ?? 0,
      sem: 1,
      administeredIds: [],
      responses: [],
      stopped: false,
      stopReason: 'in_progress',
      prediction: 'indeterminate',
    }),
    selectNextItem: (pool, state) => {
      const used = new Set(state.administeredIds);
      const available = pool.filter((p) => !used.has(p.id));
      if (!available.length) return null;
      let best = null;
      let bestScore = Infinity;
      for (const item of available) {
        const b = difficultyToB(item.difficulty);
        const score = Math.abs(b - state.theta) - 0.001 * information(state.theta, b);
        if (score < bestScore) {
          bestScore = score;
          best = item;
        }
      }
      if (!best) return null;
      const b = difficultyToB(best.difficulty);
      return { questionId: best.id, b, targetDifficulty: best.difficulty };
    },
    applyResponse: (state, pool, questionId, correct, config = {}) => {
      const minItems = config.minItems ?? 15;
      const maxItems = config.maxItems ?? 50;
      const semThreshold = config.semThreshold ?? 0.45;
      const confidenceZ = config.confidenceZ ?? 1.645;
      const passCut = config.passCut ?? 0;
      const item = pool.find((p) => p.id === questionId);
      const b = item ? difficultyToB(item.difficulty) : 0;
      const responses = [...state.responses, { questionId, correct, b }];
      const administeredIds = [...state.administeredIds, questionId];
      const { theta, sem } = estimateTheta(responses, state.theta);
      const n = responses.length;
      let stopped = false;
      let stopReason = 'in_progress';
      let prediction = 'indeterminate';
      const remaining = pool.filter((p) => !administeredIds.includes(p.id)).length;
      if (remaining === 0) {
        stopped = true;
        stopReason = 'empty_pool';
      } else if (n >= maxItems) {
        stopped = true;
        stopReason = 'max_items';
      } else if (n >= minItems && sem <= semThreshold) {
        const z = (theta - passCut) / Math.max(sem, 1e-6);
        if (z >= confidenceZ) {
          stopped = true;
          stopReason = 'confidence';
          prediction = 'pass';
        } else if (z <= -confidenceZ) {
          stopped = true;
          stopReason = 'confidence';
          prediction = 'fail';
        }
      }
      if (stopped && prediction === 'indeterminate') prediction = theta >= passCut ? 'pass' : 'fail';
      return { theta, sem, administeredIds, responses, stopped, stopReason, prediction };
    },
  };
})();

const config = { minItems, maxItems };
let state = createCatState(config);
const log = [];

while (!state.stopped) {
  const next = selectNextItem(pool, state, config);
  if (!next) {
    state = { ...state, stopped: true, stopReason: 'empty_pool' };
    break;
  }
  const p = probabilityCorrect(trueAbility, next.b);
  const correct = Math.random() < p;
  state = applyResponse(state, pool, next.questionId, correct, config);
  log.push({
    n: state.responses.length,
    id: next.questionId,
    b: next.b,
    correct,
    theta: Number(state.theta.toFixed(3)),
    sem: Number(state.sem.toFixed(3)),
  });
}

console.log(
  JSON.stringify(
    {
      trueAbility,
      items: log.length,
      finalTheta: Number(state.theta.toFixed(3)),
      finalSem: Number(state.sem.toFixed(3)),
      prediction: state.prediction,
      stopReason: state.stopReason,
      correctRate: log.filter((x) => x.correct).length / Math.max(1, log.length),
      trace: log.slice(0, 8).concat(log.length > 8 ? [{ truncated: log.length - 8 }] : []),
    },
    null,
    2
  )
);
