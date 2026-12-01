import type { Response } from 'express';

import {
  evaluateCatStopping,
  pickInitialCatQuestion,
  selectNextCatQuestion,
  updateAbility,
} from '../lib/catSelect';
import { parseContentFilters } from '../lib/contentFilters';
import { selectExamQuestions } from '../lib/examSelect';
import { explainExamAnswer } from '../lib/gemini';
import { mapQuestion } from '../lib/mappers';
import { isAnswered, scoreQuestionResponse } from '../lib/ngnScoring';
import { prisma } from '../lib/prisma';
import type { AuthenticatedRequest } from '../types/auth';

const DEFAULT_QUESTION_COUNT = 10;
const DEFAULT_DURATION_MIN = 20;
const MAX_QUESTION_COUNT = 75;
const MAX_DURATION_MIN = 180;
const DEFAULT_CAT_MIN = 5;
const DEFAULT_CAT_MAX = 10;
const DEFAULT_CAT_DURATION_MIN = 30;

function remainingSec(endsAt: Date, now = new Date()): number {
  return Math.max(0, Math.floor((endsAt.getTime() - now.getTime()) / 1000));
}

async function loadExamOr404(examId: string, userId: string) {
  return prisma.examSession.findFirst({
    where: { id: examId, userId },
    include: {
      items: {
        orderBy: { orderIndex: 'asc' },
        include: { question: true },
      },
    },
  });
}

/** Live exam payloads must not leak the key or authored rationale. */
function mapQuestionForExam(
  question: Parameters<typeof mapQuestion>[0],
  includeAnswerKey: boolean
) {
  const full = mapQuestion(question);
  if (includeAnswerKey) return full;
  const { correctIndex: _c, correctAnswer: _a, rationale: _r, ...blind } = full;
  return blind;
}

function serializeExam(
  exam: NonNullable<Awaited<ReturnType<typeof loadExamOr404>>>,
  opts?: { includeAnswerKey?: boolean }
) {
  const now = new Date();
  const expired = exam.status === 'in_progress' && now > exam.endsAt;
  const includeAnswerKey = Boolean(opts?.includeAnswerKey);
  return {
    id: exam.id,
    status: expired ? 'expired' : exam.status,
    mode: exam.mode,
    questionCount: exam.questionCount,
    durationSec: exam.durationSec,
    startedAt: exam.startedAt.toISOString(),
    endsAt: exam.endsAt.toISOString(),
    submittedAt: exam.submittedAt?.toISOString() ?? null,
    remainingSec: exam.status === 'in_progress' ? remainingSec(exam.endsAt, now) : 0,
    scoreCorrect: includeAnswerKey ? exam.scoreCorrect : null,
    scoreTotal: includeAnswerKey ? exam.scoreTotal : null,
    scorePoints: includeAnswerKey ? exam.scorePoints : null,
    abilityEstimate: includeAnswerKey ? exam.abilityEstimate : null,
    readinessLabel: includeAnswerKey ? exam.readinessLabel : exam.mode === 'cat' ? null : null,
    catMinItems: exam.catMinItems,
    catMaxItems: exam.catMaxItems,
    items: exam.items.map((item) => ({
      orderIndex: item.orderIndex,
      questionId: item.questionId,
      selectedIndex: item.selectedIndex,
      responseJson: item.responseJson,
      scoreFraction: includeAnswerKey ? item.scoreFraction : undefined,
      flagged: item.flagged,
      answeredAt: item.answeredAt?.toISOString() ?? null,
      correct: includeAnswerKey ? item.correct : undefined,
      aiExplanation: item.aiExplanation,
      question: mapQuestionForExam(item.question, includeAnswerKey),
    })),
    review: {
      unanswered: exam.items
        .filter(
          (i) =>
            !isAnswered({
              itemType: i.question.itemType,
              selectedIndex: i.selectedIndex,
              responseJson: i.responseJson,
            })
        )
        .map((i) => i.questionId),
      flagged: exam.items.filter((i) => i.flagged).map((i) => i.questionId),
    },
  };
}

function choiceStringsForExplain(choices: unknown): string[] {
  if (Array.isArray(choices)) {
    return choices.filter((c): c is string => typeof c === 'string');
  }
  if (choices && typeof choices === 'object') {
    const obj = choices as Record<string, unknown>;
    if (Array.isArray(obj.actions) || Array.isArray(obj.condition) || Array.isArray(obj.parameters)) {
      return [
        ...((obj.actions as string[]) || []),
        ...((obj.condition as string[]) || []),
        ...((obj.parameters as string[]) || []),
      ];
    }
    if (Array.isArray(obj.rows)) return obj.rows as string[];
    if (Array.isArray(obj.blanks)) {
      return (obj.blanks as { options?: string[] }[]).flatMap((b) => b.options || []);
    }
  }
  return [];
}

export async function startExam(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const body = (req.body ?? {}) as {
    mode?: string;
    questionCount?: number;
    durationMinutes?: number;
    catMinItems?: number;
    catMaxItems?: number;
    categories?: string[];
    category?: string | string[];
    systems?: string[];
    system?: string | string[];
    difficulties?: string[];
    difficulty?: string | string[];
  };

  const mode = body.mode === 'cat' ? 'cat' : 'standard';
  const { where, error } = parseContentFilters(body as Record<string, unknown>);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const pool = await prisma.question.findMany({ where });
  if (pool.length === 0) {
    res.status(503).json({
      error: Object.keys(where).length
        ? 'No questions match the selected filters'
        : 'Question bank is empty — run db:seed',
    });
    return;
  }

  const now = new Date();

  if (mode === 'cat') {
    const catMinItems = Math.min(
      Math.max(3, Number(body.catMinItems) || DEFAULT_CAT_MIN),
      pool.length
    );
    const catMaxItems = Math.min(
      Math.max(catMinItems, Number(body.catMaxItems) || DEFAULT_CAT_MAX),
      Math.min(MAX_QUESTION_COUNT, pool.length)
    );
    const durationMinutes = Math.min(
      MAX_DURATION_MIN,
      Math.max(1, Number(body.durationMinutes) || DEFAULT_CAT_DURATION_MIN)
    );
    const durationSec = durationMinutes * 60;
    const first = pickInitialCatQuestion(pool);
    if (!first) {
      res.status(503).json({ error: 'Could not select an initial CAT question' });
      return;
    }

    const exam = await prisma.examSession.create({
      data: {
        userId: req.auth.sub,
        mode: 'cat',
        questionCount: 1,
        durationSec,
        startedAt: now,
        endsAt: new Date(now.getTime() + durationSec * 1000),
        abilityEstimate: 0,
        catMinItems,
        catMaxItems,
        items: {
          create: [{ questionId: first.id, orderIndex: 0 }],
        },
      },
      include: {
        items: { orderBy: { orderIndex: 'asc' }, include: { question: true } },
      },
    });

    res.status(201).json(serializeExam(exam, { includeAnswerKey: false }));
    return;
  }

  const questionCount = Math.min(
    MAX_QUESTION_COUNT,
    Math.max(1, Number(body.questionCount) || DEFAULT_QUESTION_COUNT)
  );
  const durationMinutes = Math.min(
    MAX_DURATION_MIN,
    Math.max(1, Number(body.durationMinutes) || DEFAULT_DURATION_MIN)
  );
  const durationSec = durationMinutes * 60;
  const selected = selectExamQuestions(pool, questionCount);

  const exam = await prisma.examSession.create({
    data: {
      userId: req.auth.sub,
      mode: 'standard',
      questionCount: selected.length,
      durationSec,
      startedAt: now,
      endsAt: new Date(now.getTime() + durationSec * 1000),
      items: {
        create: selected.map((q, orderIndex) => ({
          questionId: q.id,
          orderIndex,
        })),
      },
    },
    include: {
      items: { orderBy: { orderIndex: 'asc' }, include: { question: true } },
    },
  });

  res.status(201).json(serializeExam(exam, { includeAnswerKey: false }));
}

export async function getExam(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const exam = await loadExamOr404(req.params.id, req.auth.sub);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }
  res.json(serializeExam(exam, { includeAnswerKey: exam.submittedAt != null }));
}

export async function submitAnswer(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const exam = await loadExamOr404(req.params.id, req.auth.sub);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }
  if (exam.status !== 'in_progress') {
    res.status(409).json({ error: 'Exam is not in progress' });
    return;
  }
  if (new Date() > exam.endsAt) {
    await prisma.examSession.update({
      where: { id: exam.id },
      data: { status: 'expired' },
    });
    res.status(409).json({ error: 'Exam time has expired' });
    return;
  }

  const body = (req.body ?? {}) as {
    questionId?: string;
    selectedIndex?: number;
    response?: unknown;
    responseJson?: unknown;
    flagged?: boolean;
  };
  if (!body.questionId) {
    res.status(400).json({ error: 'questionId is required' });
    return;
  }

  const item = exam.items.find((i) => i.questionId === body.questionId);
  if (!item) {
    res.status(404).json({ error: 'Question is not part of this exam' });
    return;
  }

  const itemType = item.question.itemType;
  const responsePayload = body.response ?? body.responseJson ?? null;

  if (itemType === 'multiple_choice') {
    if (typeof body.selectedIndex !== 'number') {
      res.status(400).json({ error: 'selectedIndex is required for multiple-choice items' });
      return;
    }
    if (body.selectedIndex < 0 || body.selectedIndex > 3) {
      res.status(400).json({ error: 'selectedIndex must be 0–3' });
      return;
    }
  } else if (!responsePayload || typeof responsePayload !== 'object') {
    res.status(400).json({ error: 'response is required for Next Gen items' });
    return;
  }

  const scored = scoreQuestionResponse({
    itemType,
    correctIndex: item.question.correctIndex,
    correctAnswer: item.question.correctAnswer,
    selectedIndex: typeof body.selectedIndex === 'number' ? body.selectedIndex : null,
    responseJson:
      itemType === 'multiple_choice'
        ? { type: 'multiple_choice', index: body.selectedIndex }
        : responsePayload,
  });

  const updated = await prisma.examItem.update({
    where: { id: item.id },
    data: {
      selectedIndex: itemType === 'multiple_choice' ? body.selectedIndex! : null,
      responseJson: scored.response,
      scoreFraction: scored.fraction,
      answeredAt: new Date(),
      correct: scored.correct,
      flagged: typeof body.flagged === 'boolean' ? body.flagged : item.flagged,
    },
    include: { question: true },
  });

  let catComplete = false;
  let refreshed = exam;

  if (exam.mode === 'cat') {
    const ability = updateAbility(
      exam.abilityEstimate ?? 0,
      item.question.difficulty,
      scored.fraction
    );

    const answeredItems = exam.items.map((i) =>
      i.id === item.id
        ? { ...i, scoreFraction: scored.fraction, answeredAt: new Date(), correct: scored.correct }
        : i
    );
    const answeredCount = answeredItems.filter((i) => i.answeredAt != null || i.id === item.id).length;
    const fractions = answeredItems
      .map((i) => (i.id === item.id ? scored.fraction : i.scoreFraction))
      .filter((f): f is number => typeof f === 'number');
    const meanFraction =
      fractions.length === 0 ? 0 : fractions.reduce((a, b) => a + b, 0) / fractions.length;

    const minItems = exam.catMinItems ?? DEFAULT_CAT_MIN;
    const maxItems = exam.catMaxItems ?? DEFAULT_CAT_MAX;
    const { stop, readiness } = evaluateCatStopping({
      answeredCount,
      minItems,
      maxItems,
      ability,
      meanFraction,
    });

    if (!stop) {
      const usedIds = new Set(exam.items.map((i) => i.questionId));
      const pool = await prisma.question.findMany();
      const nextQ = selectNextCatQuestion(pool, usedIds, ability);
      if (nextQ) {
        await prisma.examItem.create({
          data: {
            examSessionId: exam.id,
            questionId: nextQ.id,
            orderIndex: exam.items.length,
          },
        });
        await prisma.examSession.update({
          where: { id: exam.id },
          data: {
            abilityEstimate: ability,
            questionCount: exam.items.length + 1,
            readinessLabel: readiness,
          },
        });
      } else {
        catComplete = true;
        await prisma.examSession.update({
          where: { id: exam.id },
          data: { abilityEstimate: ability, readinessLabel: readiness },
        });
      }
    } else {
      catComplete = true;
      await prisma.examSession.update({
        where: { id: exam.id },
        data: { abilityEstimate: ability, readinessLabel: readiness },
      });
    }

    const reloaded = await loadExamOr404(exam.id, req.auth.sub);
    if (reloaded) refreshed = reloaded;
  }

  res.json({
    questionId: updated.questionId,
    selectedIndex: updated.selectedIndex,
    responseJson: updated.responseJson,
    flagged: updated.flagged,
    answeredAt: updated.answeredAt?.toISOString() ?? null,
    catComplete: exam.mode === 'cat' ? catComplete : undefined,
    exam: serializeExam(refreshed, { includeAnswerKey: false }),
  });
}

export async function setFlag(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const exam = await loadExamOr404(req.params.id, req.auth.sub);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }
  if (exam.status !== 'in_progress') {
    res.status(409).json({ error: 'Exam is not in progress' });
    return;
  }

  const body = (req.body ?? {}) as { questionId?: string; flagged?: boolean };
  if (!body.questionId || typeof body.flagged !== 'boolean') {
    res.status(400).json({ error: 'questionId and flagged are required' });
    return;
  }
  const item = exam.items.find((i) => i.questionId === body.questionId);
  if (!item) {
    res.status(404).json({ error: 'Question is not part of this exam' });
    return;
  }

  const updated = await prisma.examItem.update({
    where: { id: item.id },
    data: { flagged: body.flagged },
  });
  res.json({ questionId: updated.questionId, flagged: updated.flagged });
}

export async function explainAnswer(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const exam = await loadExamOr404(req.params.id, req.auth.sub);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }

  const body = (req.body ?? {}) as { questionId?: string };
  if (!body.questionId) {
    res.status(400).json({ error: 'questionId is required' });
    return;
  }
  const item = exam.items.find((i) => i.questionId === body.questionId);
  if (!item) {
    res.status(404).json({ error: 'Question is not part of this exam' });
    return;
  }
  if (
    !isAnswered({
      itemType: item.question.itemType,
      selectedIndex: item.selectedIndex,
      responseJson: item.responseJson,
    })
  ) {
    res.status(400).json({ error: 'Answer the question before requesting an explanation' });
    return;
  }

  if (item.aiExplanation) {
    res.json({
      questionId: item.questionId,
      explanation: item.aiExplanation,
      source: 'cached',
    });
    return;
  }

  const choices = choiceStringsForExplain(item.question.choices);
  const selectedIndex =
    typeof item.selectedIndex === 'number'
      ? item.selectedIndex
      : 0;
  const correctIndex =
    typeof item.question.correctIndex === 'number' ? item.question.correctIndex : 0;

  const { explanation, source, imageUrl } = await explainExamAnswer({
    stem: item.question.stem,
    choices: choices.length ? choices : ['(see item options)'],
    correctIndex,
    selectedIndex,
    rationale: item.question.rationale,
    imageUrl: item.question.imageUrl,
    revealAnswerKey: false,
  });

  await prisma.examItem.update({
    where: { id: item.id },
    data: { aiExplanation: explanation },
  });

  res.json({
    questionId: item.questionId,
    explanation,
    source,
    imageUrl,
  });
}

export async function endExam(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const exam = await loadExamOr404(req.params.id, req.auth.sub);
  if (!exam) {
    res.status(404).json({ error: 'Exam not found' });
    return;
  }
  if (exam.status === 'submitted') {
    res.json(buildReport(exam));
    return;
  }

  let scorePoints = 0;
  let scoreCorrect = 0;

  await Promise.all(
    exam.items.map(async (item) => {
      if (
        !isAnswered({
          itemType: item.question.itemType,
          selectedIndex: item.selectedIndex,
          responseJson: item.responseJson,
        })
      ) {
        await prisma.examItem.update({
          where: { id: item.id },
          data: { correct: false, scoreFraction: 0 },
        });
        return;
      }
      const scored = scoreQuestionResponse({
        itemType: item.question.itemType,
        correctIndex: item.question.correctIndex,
        correctAnswer: item.question.correctAnswer,
        selectedIndex: item.selectedIndex,
        responseJson: item.responseJson,
      });
      scorePoints += scored.fraction;
      if (scored.correct) scoreCorrect += 1;
      await prisma.examItem.update({
        where: { id: item.id },
        data: {
          correct: scored.correct,
          scoreFraction: scored.fraction,
          responseJson: scored.response,
        },
      });
    })
  );

  const scoreTotal = exam.items.length;
  const percent = scoreTotal === 0 ? 0 : Math.round((scorePoints / scoreTotal) * 100);

  let readinessLabel = exam.readinessLabel;
  if (exam.mode === 'cat' && !readinessLabel) {
    const meanFraction = scoreTotal === 0 ? 0 : scorePoints / scoreTotal;
    readinessLabel = evaluateCatStopping({
      answeredCount: scoreTotal,
      minItems: exam.catMinItems ?? DEFAULT_CAT_MIN,
      maxItems: exam.catMaxItems ?? DEFAULT_CAT_MAX,
      ability: exam.abilityEstimate ?? 0,
      meanFraction,
    }).readiness;
  }

  const updated = await prisma.examSession.update({
    where: { id: exam.id },
    data: {
      status: new Date() > exam.endsAt ? 'expired' : 'submitted',
      submittedAt: new Date(),
      scoreCorrect,
      scoreTotal,
      scorePoints,
      readinessLabel,
    },
    include: {
      items: { orderBy: { orderIndex: 'asc' }, include: { question: true } },
    },
  });

  res.json(buildReport(updated, percent));
}

function buildReport(
  exam: NonNullable<Awaited<ReturnType<typeof loadExamOr404>>>,
  percentOverride?: number
) {
  const scoreTotal = exam.scoreTotal ?? exam.items.length;
  const scoreCorrect = exam.scoreCorrect ?? exam.items.filter((i) => i.correct).length;
  const scorePoints =
    exam.scorePoints ??
    exam.items.reduce((sum, i) => sum + (typeof i.scoreFraction === 'number' ? i.scoreFraction : 0), 0);
  const percent =
    percentOverride ??
    (scoreTotal === 0 ? 0 : Math.round((scorePoints / scoreTotal) * 100));

  const bySystem: Record<string, { correct: number; total: number; points: number }> = {};
  for (const item of exam.items) {
    const system = mapQuestion(item.question).system;
    const bucket = bySystem[system] ?? { correct: 0, total: 0, points: 0 };
    bucket.total += 1;
    const frac =
      typeof item.scoreFraction === 'number'
        ? item.scoreFraction
        : item.correct
          ? 1
          : 0;
    bucket.points += frac;
    if (frac >= 0.999) bucket.correct += 1;
    bySystem[system] = bucket;
  }

  return {
    examId: exam.id,
    status: exam.status,
    mode: exam.mode,
    submittedAt: exam.submittedAt?.toISOString() ?? new Date().toISOString(),
    scoreCorrect,
    scoreTotal,
    scorePoints,
    percent,
    abilityEstimate: exam.abilityEstimate,
    readinessLabel: exam.readinessLabel,
    unansweredCount: exam.items.filter(
      (i) =>
        !isAnswered({
          itemType: i.question.itemType,
          selectedIndex: i.selectedIndex,
          responseJson: i.responseJson,
        })
    ).length,
    flaggedCount: exam.items.filter((i) => i.flagged).length,
    bySystem,
    items: exam.items.map((item) => ({
      orderIndex: item.orderIndex,
      questionId: item.questionId,
      selectedIndex: item.selectedIndex,
      responseJson: item.responseJson,
      scoreFraction: item.scoreFraction,
      correctIndex: item.question.correctIndex,
      correctAnswer: item.question.correctAnswer,
      correct: item.correct,
      flagged: item.flagged,
      aiExplanation: item.aiExplanation,
      question: mapQuestion(item.question),
    })),
  };
}
