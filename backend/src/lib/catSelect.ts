import type { Difficulty, Question } from '@prisma/client';

const DIFFICULTY_VALUE: Record<Difficulty, number> = {
  easy: -1,
  medium: 0,
  hard: 1,
};

export function difficultyValue(d: Difficulty): number {
  return DIFFICULTY_VALUE[d];
}

/** Update a simple ability estimate after an item (correct → up, incorrect → down). */
export function updateAbility(
  current: number,
  difficulty: Difficulty,
  fraction: number
): number {
  const target = difficultyValue(difficulty);
  const residual = fraction - 0.5; // >0 if better than chance
  // Step toward harder when doing well on hard items, etc.
  return current + residual * (1 + Math.abs(target) * 0.25) + (fraction >= 0.999 ? target * 0.15 : -0.1);
}

/**
 * Pick the next unused question whose difficulty best matches the ability estimate.
 * Prefers unused systems when possible.
 */
export function selectNextCatQuestion(
  pool: Question[],
  usedIds: Set<string>,
  ability: number
): Question | null {
  const unused = pool.filter((q) => !usedIds.has(q.id));
  if (unused.length === 0) return null;

  const targetDifficulty: Difficulty =
    ability > 0.6 ? 'hard' : ability < -0.4 ? 'easy' : 'medium';

  const preferred = unused.filter((q) => q.difficulty === targetDifficulty);
  const candidates = preferred.length > 0 ? preferred : unused;

  // Prefer systems not yet seen heavily — light shuffle by id + ability distance.
  const scored = candidates
    .map((q) => ({
      q,
      distance: Math.abs(difficultyValue(q.difficulty) - ability),
    }))
    .sort((a, b) => a.distance - b.distance || a.q.id.localeCompare(b.q.id));

  return scored[0]?.q ?? null;
}

export type ReadinessLabel = 'on_track' | 'borderline' | 'needs_improvement';

/**
 * Decide whether CAT should stop and what readiness label to assign.
 * Uses min/max item counts and ability confidence (simplified).
 */
export function evaluateCatStopping(input: {
  answeredCount: number;
  minItems: number;
  maxItems: number;
  ability: number;
  meanFraction: number;
}): { stop: boolean; readiness: ReadinessLabel } {
  const { answeredCount, minItems, maxItems, ability, meanFraction } = input;

  let readiness: ReadinessLabel = 'borderline';
  if (ability >= 0.55 && meanFraction >= 0.7) readiness = 'on_track';
  else if (ability <= -0.35 || meanFraction < 0.45) readiness = 'needs_improvement';

  if (answeredCount >= maxItems) {
    return { stop: true, readiness };
  }
  if (answeredCount >= minItems) {
    // Confident pass / fail bands
    if (ability >= 0.85 && meanFraction >= 0.75) return { stop: true, readiness: 'on_track' };
    if (ability <= -0.7 || meanFraction <= 0.35) {
      return { stop: true, readiness: 'needs_improvement' };
    }
  }
  return { stop: false, readiness };
}

export function pickInitialCatQuestion(pool: Question[]): Question | null {
  if (pool.length === 0) return null;
  const medium = pool.filter((q) => q.difficulty === 'medium');
  const bucket = medium.length > 0 ? medium : pool;
  return bucket[Math.floor(Math.random() * bucket.length)] ?? null;
}
