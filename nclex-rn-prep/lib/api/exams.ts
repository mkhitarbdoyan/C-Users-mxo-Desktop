import { apiRequest } from '@/lib/api/client';
import type { ExamMode, ExamQuestion, ReadinessLabel } from '@/types';

export type ExamItemView = {
  orderIndex: number;
  questionId: string;
  selectedIndex: number | null;
  responseJson?: unknown;
  scoreFraction?: number;
  flagged: boolean;
  answeredAt: string | null;
  aiExplanation: string | null;
  correct?: boolean;
  question: ExamQuestion;
};

export type ExamSessionView = {
  id: string;
  status: string;
  mode: ExamMode;
  questionCount: number;
  durationSec: number;
  startedAt: string;
  endsAt: string;
  submittedAt: string | null;
  remainingSec: number;
  scoreCorrect: number | null;
  scoreTotal: number | null;
  scorePoints?: number | null;
  abilityEstimate?: number | null;
  readinessLabel?: ReadinessLabel | null;
  catMinItems?: number | null;
  catMaxItems?: number | null;
  items: ExamItemView[];
  review: { unanswered: string[]; flagged: string[] };
};

export type ExamReport = {
  examId: string;
  status: string;
  mode: ExamMode;
  submittedAt: string;
  scoreCorrect: number;
  scoreTotal: number;
  scorePoints?: number;
  percent: number;
  abilityEstimate?: number | null;
  readinessLabel?: ReadinessLabel | null;
  unansweredCount: number;
  flaggedCount: number;
  bySystem: Record<string, { correct: number; total: number; points?: number }>;
  items: Array<
    ExamItemView & {
      correctIndex?: number | null;
      correctAnswer?: unknown;
      correct: boolean;
    }
  >;
};

export function startExam(input?: {
  mode?: ExamMode;
  questionCount?: number;
  durationMinutes?: number;
  catMinItems?: number;
  catMaxItems?: number;
  categories?: string[];
  systems?: string[];
  difficulties?: string[];
}) {
  return apiRequest<ExamSessionView>('/api/exams/start', {
    method: 'POST',
    body: input ?? {},
  });
}

export function getExam(examId: string) {
  return apiRequest<ExamSessionView>(`/api/exams/${examId}`);
}

export function submitExamAnswer(
  examId: string,
  body: {
    questionId: string;
    selectedIndex?: number;
    response?: unknown;
    flagged?: boolean;
  }
) {
  return apiRequest<{
    questionId: string;
    selectedIndex: number | null;
    responseJson?: unknown;
    flagged: boolean;
    catComplete?: boolean;
    exam?: ExamSessionView;
  }>(`/api/exams/${examId}/answers`, { method: 'POST', body });
}

export function setExamFlag(examId: string, body: { questionId: string; flagged: boolean }) {
  return apiRequest<{ questionId: string; flagged: boolean }>(`/api/exams/${examId}/flag`, {
    method: 'POST',
    body,
  });
}

export function explainExamAnswer(examId: string, questionId: string) {
  return apiRequest<{
    questionId: string;
    explanation: string;
    source: string;
    imageUrl: string | null;
  }>(`/api/exams/${examId}/explain`, { method: 'POST', body: { questionId } });
}

export function endExam(examId: string) {
  return apiRequest<ExamReport>(`/api/exams/${examId}/end`, { method: 'POST', body: {} });
}
