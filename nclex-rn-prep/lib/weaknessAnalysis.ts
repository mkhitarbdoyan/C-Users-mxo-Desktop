import {
  CLIENT_NEED_LABELS,
  CLIENT_NEEDS,
  resolveClientNeed,
  type ClientNeed,
} from '@/constants/clientNeeds';
import { TOPIC_CATEGORY_LABELS } from '@/constants/topics';
import { formatLabel } from '@/lib/questionAnswer';
import type {
  NursingSystem,
  Question,
  QuestionFormat,
  TopicCategory,
} from '@/types';

export type SessionAnswerRow = {
  questionId: string;
  correct: boolean;
  /** Optional metadata when the local bank lookup misses (e.g. CAT history). */
  category?: TopicCategory | string | null;
  system?: NursingSystem | string | null;
  format?: QuestionFormat | string | null;
};

export type WeaknessBucket = {
  key: string;
  label: string;
  attempted: number;
  correct: number;
  missed: number;
  /** 0–100 accuracy for this bucket. */
  accuracyPercent: number;
  /** Higher = weaker (miss rate weighted by volume). */
  weaknessScore: number;
  highlighted: boolean;
};

export type SuggestedQuestion = {
  id: string;
  stem: string;
  format: QuestionFormat;
  category?: TopicCategory;
  system: NursingSystem;
  reason: string;
};

export type WeaknessReport = {
  sessionLabel: string;
  source: 'practice' | 'cat' | 'exam';
  total: number;
  correct: number;
  accuracyPercent: number;
  byClientNeed: WeaknessBucket[];
  byFormat: WeaknessBucket[];
  byTopic: WeaknessBucket[];
  weakestClientNeeds: string[];
  weakestTopics: string[];
  weakestFormats: string[];
  suggested: SuggestedQuestion[];
  headline: string;
};

function accuracy(correct: number, attempted: number): number {
  if (attempted === 0) return 100;
  return Math.round((correct / attempted) * 100);
}

/** Miss-rate × sqrt(attempts) so sparse single misses don't dominate. */
function weaknessScore(missed: number, attempted: number): number {
  if (attempted === 0) return 0;
  const missRate = missed / attempted;
  return missRate * Math.sqrt(attempted);
}

function toBuckets(
  counts: Map<string, { label: string; attempted: number; correct: number }>
): WeaknessBucket[] {
  const rows: WeaknessBucket[] = [...counts.entries()].map(([key, v]) => {
    const missed = v.attempted - v.correct;
    return {
      key,
      label: v.label,
      attempted: v.attempted,
      correct: v.correct,
      missed,
      accuracyPercent: accuracy(v.correct, v.attempted),
      weaknessScore: weaknessScore(missed, v.attempted),
      highlighted: false,
    };
  });
  rows.sort((a, b) => b.weaknessScore - a.weaknessScore || b.missed - a.missed);
  const highlightCount = Math.min(2, rows.filter((r) => r.missed > 0).length || 0);
  rows.forEach((r, i) => {
    r.highlighted = i < highlightCount && r.missed > 0;
  });
  return rows;
}

function bump(
  map: Map<string, { label: string; attempted: number; correct: number }>,
  key: string,
  label: string,
  correct: boolean
) {
  const cur = map.get(key) ?? { label, attempted: 0, correct: 0 };
  cur.attempted += 1;
  if (correct) cur.correct += 1;
  map.set(key, cur);
}

function lookupQuestion(
  bank: Question[],
  id: string
): Question | undefined {
  return bank.find((q) => q.id === id);
}

export function analyzeSessionWeakness(input: {
  answers: SessionAnswerRow[];
  bank: Question[];
  source: WeaknessReport['source'];
  sessionLabel?: string;
  /** How many suggested follow-up items to return. */
  suggestCount?: number;
}): WeaknessReport {
  const { answers, bank, source } = input;
  const suggestCount = input.suggestCount ?? 8;
  const clientMap = new Map<string, { label: string; attempted: number; correct: number }>();
  const formatMap = new Map<string, { label: string; attempted: number; correct: number }>();
  const topicMap = new Map<string, { label: string; attempted: number; correct: number }>();

  // Seed client-need buckets so empty areas still appear.
  for (const need of CLIENT_NEEDS) {
    clientMap.set(need, { label: CLIENT_NEED_LABELS[need], attempted: 0, correct: 0 });
  }

  const seenIds = new Set<string>();
  const missTopicKeys = new Set<string>();
  const missFormatKeys = new Set<string>();
  const missNeedKeys = new Set<ClientNeed>();

  for (const row of answers) {
    const q = lookupQuestion(bank, row.questionId);
    const category = (row.category ?? q?.category ?? null) as TopicCategory | null;
    const system = (row.system ?? q?.system ?? 'fundamentals') as NursingSystem | string;
    const format = (row.format ?? q?.format ?? 'standard') as QuestionFormat;
    const need = resolveClientNeed({ category, system });

    bump(clientMap, need, CLIENT_NEED_LABELS[need], row.correct);
    bump(formatMap, format, formatLabel(format), row.correct);

    const topicKey = category ?? String(system);
    const topicLabel =
      category && TOPIC_CATEGORY_LABELS[category]
        ? TOPIC_CATEGORY_LABELS[category]
        : String(system);
    bump(topicMap, topicKey, topicLabel, row.correct);

    seenIds.add(row.questionId);
    if (!row.correct) {
      missTopicKeys.add(topicKey);
      missFormatKeys.add(format);
      missNeedKeys.add(need);
    }
  }

  const byClientNeed = toBuckets(clientMap).filter((b) => b.attempted > 0 || true);
  // Keep all four client needs visible, but sort attempted ones first via weaknessScore.
  const byFormat = toBuckets(formatMap);
  const byTopic = toBuckets(topicMap);

  const total = answers.length;
  const correct = answers.filter((a) => a.correct).length;
  const accuracyPercent = accuracy(correct, total);

  const weakestClientNeeds = byClientNeed
    .filter((b) => b.highlighted)
    .map((b) => b.label);
  const weakestTopics = byTopic.filter((b) => b.highlighted).map((b) => b.label);
  const weakestFormats = byFormat.filter((b) => b.highlighted).map((b) => b.label);

  const suggested = suggestGapQuestions({
    bank,
    seenIds,
    missTopicKeys,
    missFormatKeys,
    missNeedKeys,
    limit: suggestCount,
  });

  const headline =
    total === 0
      ? 'No scored answers in this session.'
      : weakestTopics.length || weakestClientNeeds.length
        ? `Focus next on ${[...weakestTopics, ...weakestClientNeeds].slice(0, 2).join(' and ')}.`
        : accuracyPercent >= 80
          ? 'Strong session — keep mixing formats to stay sharp.'
          : 'Review missed items, then drill the suggested set below.';

  return {
    sessionLabel: input.sessionLabel ?? (source === 'cat' ? 'CAT session' : 'Practice session'),
    source,
    total,
    correct,
    accuracyPercent,
    byClientNeed,
    byFormat,
    byTopic,
    weakestClientNeeds,
    weakestTopics,
    weakestFormats,
    suggested,
    headline,
  };
}

function suggestGapQuestions(input: {
  bank: Question[];
  seenIds: Set<string>;
  missTopicKeys: Set<string>;
  missFormatKeys: Set<string>;
  missNeedKeys: Set<ClientNeed>;
  limit: number;
}): SuggestedQuestion[] {
  const scored = input.bank
    .filter((q) => !input.seenIds.has(q.id))
    .map((q) => {
      const format = q.format ?? 'standard';
      const topicKey = q.category ?? q.system;
      const need = resolveClientNeed({ category: q.category, system: q.system });
      let score = 0;
      const reasons: string[] = [];
      if (q.category && input.missTopicKeys.has(q.category)) {
        score += 3;
        reasons.push(TOPIC_CATEGORY_LABELS[q.category] ?? q.category);
      } else if (input.missTopicKeys.has(q.system)) {
        score += 2;
        reasons.push(q.system);
      }
      if (input.missFormatKeys.has(format)) {
        score += 2;
        reasons.push(formatLabel(format));
      }
      if (input.missNeedKeys.has(need)) {
        score += 1;
        reasons.push(CLIENT_NEED_LABELS[need]);
      }
      return { q, score, reason: reasons[0] ? `Targets ${reasons[0]}` : 'Mixed review' };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);

  // Stable-ish variety: take top matches.
  return scored.slice(0, input.limit).map(({ q, reason }) => ({
    id: q.id,
    stem: q.stem,
    format: q.format ?? 'standard',
    category: q.category,
    system: q.system,
    reason,
  }));
}

/** Persist/load the latest report so the summary screen can reopen it. */
const LAST_REPORT_KEY = '@nclex_rn_prep/last_weakness_report_v1';

export async function saveWeaknessReport(
  report: WeaknessReport,
  storage: { setItem: (k: string, v: string) => Promise<void> }
): Promise<void> {
  await storage.setItem(LAST_REPORT_KEY, JSON.stringify(report));
}

export async function loadWeaknessReport(
  storage: { getItem: (k: string) => Promise<string | null> }
): Promise<WeaknessReport | null> {
  try {
    const raw = await storage.getItem(LAST_REPORT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WeaknessReport;
  } catch {
    return null;
  }
}

export { LAST_REPORT_KEY };
