/**
 * Simplified 1PL (Rasch) CAT engine inspired by NCLEX adaptive testing.
 *
 * - Ability θ starts at 0 (medium).
 * - Item difficulty b mapped from easy/medium/hard.
 * - P(correct) = 1 / (1 + exp(-(θ − b)))
 * - After each response, update θ via Newton–Raphson MLE (bounded).
 * - Next item ≈ unused item whose b is closest to θ (max information region).
 * - Stop when SEM is small enough and θ is clearly above/below the pass cut,
 *   after minItems and before maxItems (practice-scale limits).
 *
 * Not a claim of NCSBN/NCLEX algorithm parity — practice scaffolding only.
 */

export type CatDifficulty = 'easy' | 'medium' | 'hard';

export type CatPoolItem = {
  id: string;
  difficulty: CatDifficulty;
  category?: string;
  format?: string;
};

export type CatConfig = {
  /** Prior / starting ability. */
  initialTheta?: number;
  /** Pass line on the logit scale (default 0 ≈ medium). */
  passCut?: number;
  minItems?: number;
  maxItems?: number;
  /** Stop when SEM ≤ this and decisive vs passCut. */
  semThreshold?: number;
  /** Require |θ − passCut| / SEM ≥ this for pass/fail call. */
  confidenceZ?: number;
};

export type CatState = {
  theta: number;
  sem: number;
  administeredIds: string[];
  responses: { questionId: string; correct: boolean; b: number }[];
  stopped: boolean;
  stopReason: 'in_progress' | 'max_items' | 'confidence' | 'empty_pool';
  prediction: 'pass' | 'fail' | 'indeterminate';
};

export type CatSelection = {
  questionId: string;
  b: number;
  targetDifficulty: CatDifficulty;
} | null;

const DIFF_TO_B: Record<CatDifficulty, number> = {
  easy: -1.0,
  medium: 0.0,
  hard: 1.0,
};

export function difficultyToB(d: CatDifficulty): number {
  return DIFF_TO_B[d] ?? 0;
}

export function bToNearestDifficulty(b: number): CatDifficulty {
  if (b < -0.5) return 'easy';
  if (b > 0.5) return 'hard';
  return 'medium';
}

export function probabilityCorrect(theta: number, b: number): number {
  const x = theta - b;
  // numerically stable logistic
  if (x >= 0) {
    const e = Math.exp(-x);
    return 1 / (1 + e);
  }
  const e = Math.exp(x);
  return e / (1 + e);
}

export function createCatState(config: CatConfig = {}): CatState {
  return {
    theta: config.initialTheta ?? 0,
    sem: 1.0,
    administeredIds: [],
    responses: [],
    stopped: false,
    stopReason: 'in_progress',
    prediction: 'indeterminate',
  };
}

/** Fisher information for 1PL at (θ, b). */
function information(theta: number, b: number): number {
  const p = probabilityCorrect(theta, b);
  return p * (1 - p);
}

/**
 * One Newton step toward MLE of θ given dichotomous responses.
 * Falls back gracefully with few items.
 */
export function estimateTheta(
  responses: { correct: boolean; b: number }[],
  startTheta = 0
): { theta: number; sem: number } {
  if (responses.length === 0) {
    return { theta: startTheta, sem: 1.0 };
  }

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
    theta -= delta;
    // bound ability for practice stability
    if (theta > 3) theta = 3;
    if (theta < -3) theta = -3;
    if (Math.abs(delta) < 1e-4) break;
  }

  let info = 0;
  for (const r of responses) {
    info += information(theta, r.b);
  }
  const sem = info > 1e-6 ? 1 / Math.sqrt(info) : 1.0;
  return { theta, sem };
}

export function selectNextItem(
  pool: CatPoolItem[],
  state: CatState,
  config: CatConfig = {}
): CatSelection {
  const used = new Set(state.administeredIds);
  const available = pool.filter((p) => !used.has(p.id));
  if (available.length === 0) return null;

  // Prefer items near current θ; slight jitter avoids always picking same id order.
  let best: CatPoolItem | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const item of available) {
    const b = difficultyToB(item.difficulty);
    const distance = Math.abs(b - state.theta);
    // Prefer higher information when distances tie (closer to θ is higher info).
    const score = distance - 0.001 * information(state.theta, b);
    if (score < bestScore) {
      bestScore = score;
      best = item;
    }
  }
  if (!best) return null;
  const b = difficultyToB(best.difficulty);
  return {
    questionId: best.id,
    b,
    targetDifficulty: bToNearestDifficulty(state.theta),
  };
}

export function applyResponse(
  state: CatState,
  pool: CatPoolItem[],
  questionId: string,
  correct: boolean,
  config: CatConfig = {}
): CatState {
  const minItems = config.minItems ?? 15;
  const maxItems = config.maxItems ?? 50;
  const semThreshold = config.semThreshold ?? 0.45;
  const confidenceZ = config.confidenceZ ?? 1.645; // ~90% one-sided-ish band
  const passCut = config.passCut ?? 0;

  const item = pool.find((p) => p.id === questionId);
  const b = item ? difficultyToB(item.difficulty) : 0;

  const responses = [...state.responses, { questionId, correct, b }];
  const administeredIds = [...state.administeredIds, questionId];
  const { theta, sem } = estimateTheta(responses, state.theta);

  const n = responses.length;
  let stopped = false;
  let stopReason: CatState['stopReason'] = 'in_progress';
  let prediction: CatState['prediction'] = 'indeterminate';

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

  if (stopped && prediction === 'indeterminate') {
    prediction = theta >= passCut ? 'pass' : 'fail';
  }

  return {
    theta,
    sem,
    administeredIds,
    responses,
    stopped,
    stopReason,
    prediction,
  };
}

/** Score helper for CAT answer payloads across formats. */
export function scoreCatAnswer(
  question: {
    format?: string | null;
    correctIndex: number;
    correctIndexes?: number[] | null;
    matrixGrid?: unknown;
    clozeData?: unknown;
  },
  body: {
    selectedIndex?: number | null;
    selectedIndexes?: number[] | null;
    selectedCells?: [number, number][] | null;
    blankSelections?: number[] | null;
  }
): boolean {
  const format = question.format ?? 'standard';

  if (format === 'matrix') {
    const grid = question.matrixGrid as
      | { correctCells?: [number, number][] }
      | null
      | undefined;
    const correct = grid?.correctCells ?? [];
    const selected = body.selectedCells ?? [];
    if (correct.length === 0) return false;
    const key = (c: [number, number]) => `${c[0]}:${c[1]}`;
    const a = new Set(correct.map(key));
    const b = new Set(selected.map(key));
    if (a.size !== b.size) return false;
    for (const k of a) if (!b.has(k)) return false;
    return true;
  }

  if (format === 'cloze') {
    const data = question.clozeData as
      | { blanks?: { correctIndex: number }[] }
      | null
      | undefined;
    const blanks = data?.blanks ?? [];
    const selected = body.blankSelections ?? [];
    if (blanks.length === 0 || selected.length !== blanks.length) return false;
    return blanks.every((bl, i) => selected[i] === bl.correctIndex);
  }

  const indexes =
    question.correctIndexes && question.correctIndexes.length > 0
      ? question.correctIndexes
      : [question.correctIndex];

  if (format === 'sata' || format === 'bowtie' || format === 'ordered') {
    const selected = body.selectedIndexes ?? (body.selectedIndex != null ? [body.selectedIndex] : []);
    if (format === 'ordered') {
      return (
        selected.length === indexes.length && selected.every((v, i) => v === indexes[i])
      );
    }
    const a = [...indexes].sort((x, y) => x - y);
    const b = [...selected].sort((x, y) => x - y);
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }

  return body.selectedIndex === question.correctIndex;
}
