import { apiRequest } from '@/lib/api/client';
import type { CatSessionHistoryRecord } from '@/types/catHistory';
import type { Question } from '@/types';

export type CatSessionView = {
  id: string;
  mode: 'cat';
  status: string;
  theta: number;
  sem: number;
  itemsAdministered: number;
  correctCount: number;
  minItems: number;
  maxItems: number;
  passCut: number;
  prediction: 'pass' | 'fail' | 'indeterminate';
  stopReason: string | null;
  currentQuestionId: string | null;
  currentQuestion: (Question & { difficulty?: string }) | null;
  startedAt: string;
  endedAt: string | null;
  lastAnswer?: {
    questionId: string;
    correct: boolean;
    theta: number;
    sem: number;
  };
  /** Present when the session has ended (CatSessionHistoryRecord). */
  history?: CatSessionHistoryRecord;
};

export function startCat(input?: {
  minItems?: number;
  maxItems?: number;
  categories?: string[];
}) {
  return apiRequest<CatSessionView>('/api/cat/start', {
    method: 'POST',
    body: input ?? {},
  });
}

export function getCat(sessionId: string) {
  return apiRequest<CatSessionView>(`/api/cat/${sessionId}`);
}

export function answerCat(
  sessionId: string,
  body: {
    questionId: string;
    selectedIndex?: number | null;
    selectedIndexes?: number[] | null;
    selectedCells?: [number, number][] | null;
    blankSelections?: number[] | null;
  }
) {
  return apiRequest<CatSessionView & { history?: CatSessionHistoryRecord }>(
    `/api/cat/${sessionId}/answers`,
    {
      method: 'POST',
      body,
    }
  );
}

export function endCat(sessionId: string) {
  return apiRequest<CatSessionView & { history?: CatSessionHistoryRecord }>(
    `/api/cat/${sessionId}/end`,
    {
      method: 'POST',
      body: {},
    }
  );
}

/** Explicit idempotent write of a finished CAT session into history. */
export function writeCatSessionHistory(sessionId: string) {
  return apiRequest<CatSessionHistoryRecord>(`/api/cat/${sessionId}/history`, {
    method: 'POST',
    body: {},
  });
}

export function listCatSessionHistory(limit = 20) {
  return apiRequest<{ items: CatSessionHistoryRecord[] }>(
    `/api/cat/history?limit=${encodeURIComponent(String(limit))}`
  );
}
