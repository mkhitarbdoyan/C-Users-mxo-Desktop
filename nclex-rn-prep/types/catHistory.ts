/** Pass/fail label stored for future readiness modeling. */
export type CatPrediction = 'pass' | 'fail' | 'indeterminate';

/** One administered step in a CAT difficulty / ability trajectory. */
export type CatDifficultyTrajectoryPoint = {
  orderIndex: number;
  questionId: string;
  /** 1PL b-parameter when the item was selected. */
  b: number;
  correct: boolean | null;
  thetaBefore: number;
  thetaAfter: number | null;
  /** Snapshots for weakness analysis when the offline bank misses an id. */
  category?: string | null;
  system?: string | null;
  format?: string | null;
};

/**
 * Durable CAT session summary (data-collection layer for a future readiness predictor).
 * No regression model / readiness % yet — storage + types only.
 */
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
