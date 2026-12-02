import type { Difficulty, TopicCategory } from '@prisma/client';
import type { Response } from 'express';

import {
  applyResponse,
  createCatState,
  scoreCatAnswer,
  selectNextItem,
  type CatConfig,
  type CatDifficulty,
  type CatPoolItem,
  type CatState,
} from '../lib/catEngine';
import { mapCatSessionHistory, recordCatSessionHistory } from '../lib/catSessionHistory';
import { mapQuestion } from '../lib/mappers';
import { prisma } from '../lib/prisma';
import { toDbTopicCategory } from '../lib/topics';
import type { AuthenticatedRequest } from '../types/auth';

function toPool(rows: { id: string; difficulty: Difficulty; category: TopicCategory; format: string }[]): CatPoolItem[] {
  return rows.map((r) => ({
    id: r.id,
    difficulty: r.difficulty as CatDifficulty,
    category: r.category,
    format: r.format,
  }));
}

function stateFromSession(session: {
  theta: number;
  sem: number;
  itemsAdministered: number;
  prediction: string;
  stopReason: string | null;
  status: string;
  items: { questionId: string; correct: boolean | null; itemDifficulty: number }[];
}): CatState {
  const responses = session.items
    .filter((i) => i.correct != null)
    .map((i) => ({
      questionId: i.questionId,
      correct: Boolean(i.correct),
      b: i.itemDifficulty,
    }));
  return {
    theta: session.theta,
    sem: session.sem,
    administeredIds: session.items.map((i) => i.questionId),
    responses,
    stopped: session.status !== 'in_progress',
    stopReason: (session.stopReason as CatState['stopReason']) ?? 'in_progress',
    prediction: session.prediction as CatState['prediction'],
  };
}

function blindQuestion(q: Parameters<typeof mapQuestion>[0], reveal: boolean) {
  const full = mapQuestion(q);
  if (reveal) return full;
  const {
    correctIndex: _c,
    correctIndexes: _ci,
    rationale: _r,
    matrixGrid,
    clozeData,
    ...rest
  } = full;
  // Strip answer keys inside structured payloads for live CAT.
  let safeMatrix = matrixGrid;
  if (matrixGrid && typeof matrixGrid === 'object') {
    const g = matrixGrid as { rows?: string[]; columns?: string[]; correctCells?: unknown };
    safeMatrix = { rows: g.rows ?? [], columns: g.columns ?? [] };
  }
  let safeCloze = clozeData;
  if (clozeData && typeof clozeData === 'object') {
    const d = clozeData as { template?: string; blanks?: { options: string[]; correctIndex: number }[] };
    safeCloze = {
      template: d.template ?? '',
      blanks: (d.blanks ?? []).map((b) => ({ options: b.options })),
    };
  }
  return { ...rest, matrixGrid: safeMatrix ?? null, clozeData: safeCloze ?? null };
}

async function loadCat(sessionId: string, userId: string) {
  return prisma.catSession.findFirst({
    where: { id: sessionId, userId },
    include: {
      items: {
        orderBy: { orderIndex: 'asc' },
        include: { question: true },
      },
    },
  });
}

function serializeCat(
  session: NonNullable<Awaited<ReturnType<typeof loadCat>>>,
  currentQuestion: Parameters<typeof mapQuestion>[0] | null,
  opts?: { reveal?: boolean }
) {
  const reveal = Boolean(opts?.reveal);
  return {
    id: session.id,
    mode: 'cat' as const,
    status: session.status,
    theta: session.theta,
    sem: session.sem,
    itemsAdministered: session.itemsAdministered,
    correctCount: session.correctCount,
    minItems: session.minItems,
    maxItems: session.maxItems,
    passCut: session.passCut,
    prediction: session.prediction,
    stopReason: session.stopReason,
    currentQuestionId: session.currentQuestionId,
    currentQuestion: currentQuestion ? blindQuestion(currentQuestion, reveal) : null,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString() ?? null,
    history: reveal
      ? session.items.map((i) => ({
          orderIndex: i.orderIndex,
          questionId: i.questionId,
          correct: i.correct,
          thetaBefore: i.thetaBefore,
          thetaAfter: i.thetaAfter,
          itemDifficulty: i.itemDifficulty,
        }))
      : session.items.map((i) => ({
          orderIndex: i.orderIndex,
          questionId: i.questionId,
          answered: i.answeredAt != null,
        })),
  };
}

export async function startCat(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const body = (req.body ?? {}) as {
    minItems?: number;
    maxItems?: number;
    categories?: string[];
    category?: string | string[];
  };

  const minItems = Math.min(40, Math.max(5, Number(body.minItems) || 15));
  const maxItems = Math.min(85, Math.max(minItems, Number(body.maxItems) || 50));

  const rawCats = [
    ...(Array.isArray(body.categories) ? body.categories : []),
    ...(body.category == null ? [] : Array.isArray(body.category) ? body.category : [body.category]),
  ];
  const categoryFilter: TopicCategory[] = [];
  for (const c of rawCats) {
    const db = toDbTopicCategory(String(c));
    if (!db) {
      res.status(400).json({ error: `Invalid category: ${c}` });
      return;
    }
    categoryFilter.push(db);
  }

  const where =
    categoryFilter.length > 0 ? { category: { in: categoryFilter } } : {};

  const rows = await prisma.question.findMany({
    where,
    select: { id: true, difficulty: true, category: true, format: true },
  });
  if (rows.length === 0) {
    res.status(503).json({ error: 'No questions available for CAT — run db:seed' });
    return;
  }

  const pool = toPool(rows);
  const config: CatConfig = { minItems, maxItems };
  const state = createCatState(config);
  const next = selectNextItem(pool, state, config);
  if (!next) {
    res.status(503).json({ error: 'Unable to select an initial CAT item' });
    return;
  }

  const firstQ = await prisma.question.findUnique({ where: { id: next.questionId } });
  if (!firstQ) {
    res.status(503).json({ error: 'Selected CAT item missing' });
    return;
  }

  const session = await prisma.catSession.create({
    data: {
      userId: req.auth.sub,
      minItems,
      maxItems,
      categoryFilter: categoryFilter,
      currentQuestionId: firstQ.id,
      items: {
        create: {
          questionId: firstQ.id,
          orderIndex: 0,
          itemDifficulty: next.b,
          thetaBefore: state.theta,
        },
      },
    },
    include: {
      items: { orderBy: { orderIndex: 'asc' }, include: { question: true } },
    },
  });

  res.status(201).json(serializeCat(session, firstQ, { reveal: false }));
}

export async function getCat(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const session = await loadCat(req.params.id, req.auth.sub);
  if (!session) {
    res.status(404).json({ error: 'CAT session not found' });
    return;
  }
  const current =
    session.currentQuestionId != null
      ? session.items.find((i) => i.questionId === session.currentQuestionId)?.question ??
        (await prisma.question.findUnique({ where: { id: session.currentQuestionId } }))
      : null;
  res.json(serializeCat(session, current, { reveal: session.status !== 'in_progress' }));
}

export async function answerCat(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const session = await loadCat(req.params.id, req.auth.sub);
  if (!session) {
    res.status(404).json({ error: 'CAT session not found' });
    return;
  }
  if (session.status !== 'in_progress') {
    res.status(409).json({ error: 'CAT session is not in progress' });
    return;
  }
  if (!session.currentQuestionId) {
    res.status(409).json({ error: 'No current CAT item' });
    return;
  }

  const body = (req.body ?? {}) as {
    questionId?: string;
    selectedIndex?: number | null;
    selectedIndexes?: number[] | null;
    selectedCells?: [number, number][] | null;
    blankSelections?: number[] | null;
  };

  const questionId = body.questionId ?? session.currentQuestionId;
  if (questionId !== session.currentQuestionId) {
    res.status(400).json({ error: 'questionId does not match the current CAT item' });
    return;
  }

  const liveItem = session.items.find((i) => i.questionId === questionId);
  if (!liveItem) {
    res.status(404).json({ error: 'Current CAT item not found' });
    return;
  }
  if (liveItem.answeredAt) {
    res.status(409).json({ error: 'Current CAT item already answered' });
    return;
  }

  const correct = scoreCatAnswer(liveItem.question, body);

  const poolRows = await prisma.question.findMany({
    where:
      session.categoryFilter.length > 0
        ? { category: { in: session.categoryFilter as TopicCategory[] } }
        : {},
    select: { id: true, difficulty: true, category: true, format: true },
  });
  const pool = toPool(poolRows);
  const config: CatConfig = {
    minItems: session.minItems,
    maxItems: session.maxItems,
    passCut: session.passCut,
  };

  const prior = stateFromSession(session);
  // Remove unanswered current stub from administered for engine bookkeeping:
  // stateFromSession includes unanswered current id — strip trailing unanswered.
  const answeredOnly: CatState = {
    ...prior,
    administeredIds: prior.responses.map((r) => r.questionId),
    responses: prior.responses,
  };

  const nextState = applyResponse(answeredOnly, pool, questionId, correct, config);

  await prisma.catItem.update({
    where: { id: liveItem.id },
    data: {
      selectedIndex: body.selectedIndex ?? null,
      responsePayload: {
        selectedIndexes: body.selectedIndexes ?? null,
        selectedCells: body.selectedCells ?? null,
        blankSelections: body.blankSelections ?? null,
      },
      correct,
      answeredAt: new Date(),
      thetaAfter: nextState.theta,
    },
  });

  let currentQuestionId: string | null = null;
  let nextQuestion = null as Awaited<ReturnType<typeof prisma.question.findUnique>>;

  if (!nextState.stopped) {
    const selection = selectNextItem(pool, nextState, config);
    if (selection) {
      currentQuestionId = selection.questionId;
      nextQuestion = await prisma.question.findUnique({ where: { id: selection.questionId } });
      await prisma.catItem.create({
        data: {
          catSessionId: session.id,
          questionId: selection.questionId,
          orderIndex: session.items.length,
          itemDifficulty: selection.b,
          thetaBefore: nextState.theta,
        },
      });
    } else {
      nextState.stopped = true;
      nextState.stopReason = 'empty_pool';
      nextState.prediction = nextState.theta >= session.passCut ? 'pass' : 'fail';
    }
  }

  const updated = await prisma.catSession.update({
    where: { id: session.id },
    data: {
      theta: nextState.theta,
      sem: nextState.sem,
      itemsAdministered: nextState.responses.length,
      correctCount: nextState.responses.filter((r) => r.correct).length,
      prediction: nextState.prediction,
      stopReason: nextState.stopped ? nextState.stopReason : null,
      status: nextState.stopped ? 'submitted' : 'in_progress',
      endedAt: nextState.stopped ? new Date() : null,
      currentQuestionId,
    },
    include: {
      items: { orderBy: { orderIndex: 'asc' }, include: { question: true } },
    },
  });

  let history = null;
  if (nextState.stopped) {
    history = await recordCatSessionHistory(updated);
  }

  res.json({
    ...serializeCat(updated, nextQuestion, { reveal: nextState.stopped }),
    lastAnswer: {
      questionId,
      correct,
      theta: nextState.theta,
      sem: nextState.sem,
    },
    history,
  });
}

export async function endCat(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const session = await loadCat(req.params.id, req.auth.sub);
  if (!session) {
    res.status(404).json({ error: 'CAT session not found' });
    return;
  }

  if (session.status === 'in_progress') {
    const prediction = session.theta >= session.passCut ? 'pass' : 'fail';
    const updated = await prisma.catSession.update({
      where: { id: session.id },
      data: {
        status: 'submitted',
        endedAt: new Date(),
        stopReason: session.stopReason ?? 'ended_by_user',
        prediction,
        currentQuestionId: null,
      },
      include: {
        items: { orderBy: { orderIndex: 'asc' }, include: { question: true } },
      },
    });
    const history = await recordCatSessionHistory(updated);
    res.json({ ...serializeCat(updated, null, { reveal: true }), history });
    return;
  }

  const history = await recordCatSessionHistory(session);
  res.json({ ...serializeCat(session, null, { reveal: true }), history });
}

/**
 * Explicit write of a finished CAT session into CatSessionHistory
 * (idempotent). Prefer automatic write on end/auto-stop; this exists for
 * retries / backfill of the readiness data-collection layer.
 */
export async function writeCatSessionHistory(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const session = await loadCat(req.params.id, req.auth.sub);
  if (!session) {
    res.status(404).json({ error: 'CAT session not found' });
    return;
  }
  if (session.status === 'in_progress') {
    res.status(409).json({ error: 'CAT session must be ended before recording history' });
    return;
  }

  const history = await recordCatSessionHistory(session);
  res.status(201).json(history);
}

export async function listCatSessionHistory(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const rows = await prisma.catSessionHistory.findMany({
    where: { userId: req.auth.sub },
    orderBy: { endedAt: 'desc' },
    take: limit,
  });
  res.json({ items: rows.map(mapCatSessionHistory) });
}
