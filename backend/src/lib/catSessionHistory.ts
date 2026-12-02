import type { CatPrediction, CatSession, CatItem, Prisma } from '@prisma/client';

import { prisma } from './prisma';

/** One step in the administered difficulty / ability path. */
export type CatDifficultyTrajectoryPoint = {
  orderIndex: number;
  questionId: string;
  /** 1PL b-parameter when the item was selected. */
  b: number;
  correct: boolean | null;
  thetaBefore: number;
  thetaAfter: number | null;
  /** Snapshot metadata for post-session weakness analysis. */
  category?: string | null;
  system?: string | null;
  format?: string | null;
};

export type CatSessionHistoryRecord = {
  id: string;
  userId: string;
  catSessionId: string;
  initialTheta: number;
  finalTheta: number;
  finalSem: number;
  passCut: number;
  itemsAdministered: number;
  correctCount: number;
  minItems: number;
  maxItems: number;
  prediction: CatPrediction;
  stopReason: string | null;
  difficultyTrajectory: CatDifficultyTrajectoryPoint[];
  categoryFilter: string[];
  startedAt: string;
  endedAt: string;
  createdAt: string;
};

type SessionWithItems = CatSession & {
  items: CatItem[];
};

type QuestionMeta = {
  category?: string | null;
  system?: string | null;
  format?: string | null;
};

export function buildDifficultyTrajectory(
  items: CatItem[],
  metaById: Map<string, QuestionMeta> = new Map()
): CatDifficultyTrajectoryPoint[] {
  return [...items]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .filter((i) => i.answeredAt != null)
    .map((i) => {
      const meta = metaById.get(i.questionId);
      return {
        orderIndex: i.orderIndex,
        questionId: i.questionId,
        b: i.itemDifficulty,
        correct: i.correct,
        thetaBefore: i.thetaBefore,
        thetaAfter: i.thetaAfter,
        category: meta?.category ?? null,
        system: meta?.system ?? null,
        format: meta?.format ?? null,
      };
    });
}

export function mapCatSessionHistory(row: {
  id: string;
  userId: string;
  catSessionId: string;
  initialTheta: number;
  finalTheta: number;
  finalSem: number;
  passCut: number;
  itemsAdministered: number;
  correctCount: number;
  minItems: number;
  maxItems: number;
  prediction: CatPrediction;
  stopReason: string | null;
  difficultyTrajectory: unknown;
  categoryFilter: string[];
  startedAt: Date;
  endedAt: Date;
  createdAt: Date;
}): CatSessionHistoryRecord {
  return {
    id: row.id,
    userId: row.userId,
    catSessionId: row.catSessionId,
    initialTheta: row.initialTheta,
    finalTheta: row.finalTheta,
    finalSem: row.finalSem,
    passCut: row.passCut,
    itemsAdministered: row.itemsAdministered,
    correctCount: row.correctCount,
    minItems: row.minItems,
    maxItems: row.maxItems,
    prediction: row.prediction,
    stopReason: row.stopReason,
    difficultyTrajectory: Array.isArray(row.difficultyTrajectory)
      ? (row.difficultyTrajectory as CatDifficultyTrajectoryPoint[])
      : [],
    categoryFilter: row.categoryFilter,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Persist a CAT session summary for future readiness modeling.
 * Idempotent on catSessionId (upsert).
 */
export async function recordCatSessionHistory(
  session: SessionWithItems
): Promise<CatSessionHistoryRecord> {
  const endedAt = session.endedAt ?? new Date();
  const questionIds = session.items.map((i) => i.questionId);
  const questions =
    questionIds.length === 0
      ? []
      : await prisma.question.findMany({
          where: { id: { in: questionIds } },
          select: { id: true, category: true, system: true, format: true },
        });
  const metaById = new Map(
    questions.map((q) => [
      q.id,
      {
        category: q.category,
        system: q.system,
        format: q.format,
      },
    ])
  );
  const trajectory = buildDifficultyTrajectory(session.items, metaById);
  const initialTheta =
    session.items.length > 0
      ? [...session.items].sort((a, b) => a.orderIndex - b.orderIndex)[0]?.thetaBefore ?? 0
      : 0;

  const data = {
    userId: session.userId,
    initialTheta,
    finalTheta: session.theta,
    finalSem: session.sem,
    passCut: session.passCut,
    itemsAdministered: session.itemsAdministered,
    correctCount: session.correctCount,
    minItems: session.minItems,
    maxItems: session.maxItems,
    prediction: session.prediction,
    stopReason: session.stopReason,
    difficultyTrajectory: trajectory as unknown as Prisma.InputJsonValue,
    categoryFilter: session.categoryFilter,
    startedAt: session.startedAt,
    endedAt,
  };

  const row = await prisma.catSessionHistory.upsert({
    where: { catSessionId: session.id },
    create: {
      catSessionId: session.id,
      ...data,
    },
    update: data,
  });

  return mapCatSessionHistory(row);
}
