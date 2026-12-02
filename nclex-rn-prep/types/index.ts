/** Nursing topic area for sample content. */
export type NursingSystem =
  | 'med-surg'
  | 'pharmacology'
  | 'maternity'
  | 'psychiatric'
  | 'fundamentals';

/** Clinical topic tags for Learn guides and question filters. */
export type TopicCategory =
  | 'cardiac'
  | 'respiratory'
  | 'neuro'
  | 'pharmacology'
  | 'maternity'
  | 'psychiatric'
  | 'fundamentals'
  | 'endocrine'
  | 'eye'
  | 'renal'
  | 'peds'
  | 'ethics';

export type Difficulty = 'easy' | 'medium' | 'hard';

/** Practice item format (traditional + NGN-style scaffolding). */
export type QuestionFormat =
  | 'standard'
  | 'sata'
  | 'ordered'
  | 'bowtie'
  | 'trend'
  | 'matrix'
  | 'cloze';

/** Matrix/grid NGN: select correct cells across rows × columns. */
export type MatrixGrid = {
  rows: string[];
  columns: string[];
  /** Pairs of [rowIndex, columnIndex] that are correct. */
  correctCells: [number, number][];
};

/** One cloze blank with drop-down options. */
export type ClozeBlank = {
  options: string[];
  correctIndex: number;
};

/** Cloze/drop-down NGN: template with {{0}}, {{1}}, … blanks. */
export type ClozeData = {
  template: string;
  blanks: ClozeBlank[];
};

export type Question = {
  id: string;
  system: NursingSystem;
  category?: TopicCategory;
  format?: QuestionFormat;
  difficulty?: Difficulty;
  stem: string;
  /** Four or more options depending on format (may be empty for matrix/cloze). */
  choices: string[];
  /** Primary/single correct index for standard items. */
  correctIndex: number;
  /** SATA / ordered / bow-tie correct indices (ordered = sequence). */
  correctIndexes?: number[];
  /** Present when format is matrix. */
  matrixGrid?: MatrixGrid | null;
  /** Present when format is cloze. */
  clozeData?: ClozeData | null;
  rationale: string;
  /** Optional clinical image (shown mid-exam; key still blinded). */
  imageUrl?: string | null;
};

export type Flashcard = {
  id: string;
  system: NursingSystem;
  front: string;
  back: string;
};

export type Attempt = {
  id: string;
  questionId: string;
  selectedIndex: number;
  correct: boolean;
  answeredAt: string; // ISO timestamp
};

export type SessionSummary = {
  id: string;
  startedAt: string;
  endedAt: string;
  attemptCount: number;
  correctCount: number;
  /** Per-item outcomes retained for post-session weakness analysis. */
  results?: Array<{ questionId: string; correct: boolean }>;
};

export type ProgressState = {
  attempts: Attempt[];
  sessions: SessionSummary[];
};

export type ProgressStats = {
  questionsAnswered: number;
  correctCount: number;
  accuracyPercent: number | null;
  recentSessions: SessionSummary[];
};

/** Local study profile — persisted via UserProfileRepository (per auth user). */
export type UserProfile = {
  name: string;
  email: string | null;
  /** Free-text goal or target exam date (e.g. "Pass by June 2027"). */
  studyGoal: string | null;
  preferredCategories: NursingSystem[];
  updatedAt: string; // ISO timestamp
};

/** Writable profile fields (updatedAt is set by the repository/context). */
export type UserProfileInput = {
  name: string;
  email?: string | null;
  studyGoal?: string | null;
  preferredCategories: NursingSystem[];
};

export type {
  CatDifficultyTrajectoryPoint,
  CatPrediction,
  CatSessionHistoryRecord,
} from './catHistory';

export type AuthProviderId = 'email' | 'google';

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  provider: AuthProviderId;
};

export type AuthSession = {
  token: string;
  user: AuthUser;
  createdAt: string;
};

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
};

export type LoginInput = {
  email: string;
  password: string;
};
