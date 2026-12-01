import type { ItemType } from '@prisma/client';

export type SataAnswer = { type: 'sata'; indices: number[] };
export type OrderedAnswer = { type: 'ordered'; order: number[] };
export type BowTieAnswer = {
  type: 'bow_tie';
  actions: number[];
  condition: number;
  parameters: number[];
};
export type MatrixAnswer = { type: 'matrix'; cells: Record<string, number> };
export type ClozeAnswer = { type: 'cloze'; indices: number[] };
export type McqAnswer = { type: 'multiple_choice'; index: number };

export type NgnAnswer =
  | SataAnswer
  | OrderedAnswer
  | BowTieAnswer
  | MatrixAnswer
  | ClozeAnswer
  | McqAnswer;

export type ScoreResult = {
  fraction: number;
  correct: boolean;
  /** Normalized response stored on ExamItem.responseJson */
  response: NgnAnswer | { type: 'multiple_choice'; index: number };
};

function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

/** SATA: credit = (# hits − # false positives) / # correct keys, floored at 0. */
function scoreSata(correct: number[], selected: number[]): number {
  const key = new Set(correct);
  const picked = new Set(selected);
  if (key.size === 0) return picked.size === 0 ? 1 : 0;
  let hits = 0;
  let falsePositives = 0;
  for (const i of picked) {
    if (key.has(i)) hits += 1;
    else falsePositives += 1;
  }
  return clamp01((hits - falsePositives) / key.size);
}

/** Ordered response: fraction of positions that match the key order. */
function scoreOrdered(correctOrder: number[], selectedOrder: number[]): number {
  if (correctOrder.length === 0) return 0;
  const n = Math.min(correctOrder.length, selectedOrder.length);
  if (n === 0) return 0;
  let matches = 0;
  for (let i = 0; i < correctOrder.length; i += 1) {
    if (selectedOrder[i] === correctOrder[i]) matches += 1;
  }
  return clamp01(matches / correctOrder.length);
}

function scoreBowTie(key: BowTieAnswer, response: BowTieAnswer): number {
  const actionScore = scoreSata(key.actions, response.actions);
  const paramScore = scoreSata(key.parameters, response.parameters);
  const conditionScore = response.condition === key.condition ? 1 : 0;
  return clamp01((actionScore + paramScore + conditionScore) / 3);
}

function scoreMatrix(key: MatrixAnswer, response: MatrixAnswer): number {
  const rows = Object.keys(key.cells);
  if (rows.length === 0) return 0;
  let hits = 0;
  for (const row of rows) {
    if (Number(response.cells?.[row]) === Number(key.cells[row])) hits += 1;
  }
  return clamp01(hits / rows.length);
}

function scoreCloze(key: number[], selected: number[]): number {
  if (key.length === 0) return 0;
  let hits = 0;
  for (let i = 0; i < key.length; i += 1) {
    if (selected[i] === key[i]) hits += 1;
  }
  return clamp01(hits / key.length);
}

function parseKey(itemType: ItemType, correctIndex: number | null, correctAnswer: unknown): NgnAnswer | null {
  if (itemType === 'multiple_choice') {
    if (typeof correctIndex === 'number') {
      return { type: 'multiple_choice', index: correctIndex };
    }
    return null;
  }
  if (!correctAnswer || typeof correctAnswer !== 'object') return null;
  const raw = correctAnswer as Record<string, unknown>;
  switch (itemType) {
    case 'sata':
      return { type: 'sata', indices: asNumberArray(raw.indices) };
    case 'ordered_response':
      return { type: 'ordered', order: asNumberArray(raw.order) };
    case 'bow_tie':
      return {
        type: 'bow_tie',
        actions: asNumberArray(raw.actions),
        condition: typeof raw.condition === 'number' ? raw.condition : -1,
        parameters: asNumberArray(raw.parameters),
      };
    case 'matrix':
      return {
        type: 'matrix',
        cells:
          raw.cells && typeof raw.cells === 'object'
            ? (raw.cells as Record<string, number>)
            : {},
      };
    case 'cloze':
      return { type: 'cloze', indices: asNumberArray(raw.indices) };
    default:
      return null;
  }
}

function parseResponse(
  itemType: ItemType,
  selectedIndex: number | null | undefined,
  responseJson: unknown
): NgnAnswer | null {
  if (itemType === 'multiple_choice') {
    if (typeof selectedIndex === 'number') {
      return { type: 'multiple_choice', index: selectedIndex };
    }
    if (responseJson && typeof responseJson === 'object') {
      const idx = (responseJson as { index?: unknown }).index;
      if (typeof idx === 'number') return { type: 'multiple_choice', index: idx };
    }
    return null;
  }
  if (!responseJson || typeof responseJson !== 'object') return null;
  const raw = responseJson as Record<string, unknown>;
  switch (itemType) {
    case 'sata':
      return { type: 'sata', indices: asNumberArray(raw.indices) };
    case 'ordered_response':
      return { type: 'ordered', order: asNumberArray(raw.order) };
    case 'bow_tie':
      return {
        type: 'bow_tie',
        actions: asNumberArray(raw.actions),
        condition: typeof raw.condition === 'number' ? raw.condition : -1,
        parameters: asNumberArray(raw.parameters),
      };
    case 'matrix':
      return {
        type: 'matrix',
        cells:
          raw.cells && typeof raw.cells === 'object'
            ? (raw.cells as Record<string, number>)
            : {},
      };
    case 'cloze':
      return { type: 'cloze', indices: asNumberArray(raw.indices) };
    default:
      return null;
  }
}

/**
 * Score a learner response against the question key.
 * Returns a 0–1 fraction (partial credit for NGN) and a boolean "fully correct".
 */
export function scoreQuestionResponse(input: {
  itemType: ItemType;
  correctIndex: number | null;
  correctAnswer: unknown;
  selectedIndex?: number | null;
  responseJson?: unknown;
}): ScoreResult {
  const key = parseKey(input.itemType, input.correctIndex, input.correctAnswer);
  const response = parseResponse(input.itemType, input.selectedIndex, input.responseJson);

  if (!key || !response) {
    return {
      fraction: 0,
      correct: false,
      response: response ?? { type: 'multiple_choice', index: -1 },
    };
  }

  let fraction = 0;
  if (key.type === 'multiple_choice' && response.type === 'multiple_choice') {
    fraction = key.index === response.index ? 1 : 0;
  } else if (key.type === 'sata' && response.type === 'sata') {
    fraction = scoreSata(key.indices, response.indices);
  } else if (key.type === 'ordered' && response.type === 'ordered') {
    fraction = scoreOrdered(key.order, response.order);
  } else if (key.type === 'bow_tie' && response.type === 'bow_tie') {
    fraction = scoreBowTie(key, response);
  } else if (key.type === 'matrix' && response.type === 'matrix') {
    fraction = scoreMatrix(key, response);
  } else if (key.type === 'cloze' && response.type === 'cloze') {
    fraction = scoreCloze(key.indices, response.indices);
  }

  return {
    fraction,
    correct: fraction >= 0.999,
    response,
  };
}

export function isAnswered(input: {
  itemType: ItemType;
  selectedIndex: number | null;
  responseJson: unknown;
}): boolean {
  if (input.itemType === 'multiple_choice') {
    return input.selectedIndex !== null && input.selectedIndex !== undefined;
  }
  if (!input.responseJson || typeof input.responseJson !== 'object') return false;
  const raw = input.responseJson as Record<string, unknown>;
  switch (input.itemType) {
    case 'sata':
      return asNumberArray(raw.indices).length > 0;
    case 'ordered_response':
      return asNumberArray(raw.order).length > 0;
    case 'bow_tie':
      return (
        typeof raw.condition === 'number' &&
        (asNumberArray(raw.actions).length > 0 || asNumberArray(raw.parameters).length > 0)
      );
    case 'matrix':
      return Boolean(raw.cells && typeof raw.cells === 'object' && Object.keys(raw.cells as object).length > 0);
    case 'cloze':
      return asNumberArray(raw.indices).length > 0;
    default:
      return false;
  }
}
