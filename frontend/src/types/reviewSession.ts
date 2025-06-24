export type ReviewLevel = 1 | 2 | 3;

export interface AtomReviewState {
  atomId: string;
  currentLevel: ReviewLevel;
  level1Status: 'locked' | 'active' | 'completed' | 'failed';
  level2Status: 'locked' | 'active' | 'completed' | 'failed';
  level3Status: 'locked' | 'active' | 'completed' | 'failed';
  level1Score?: number;
  level2Score?: number;
  level3Score?: number;
  attempts: {
    level1: number;
    level2: number;
    level3: number;
  };
  startTime?: string;
  completionTime?: string;
}

export interface ReviewSessionState {
  sessionId: string;
  userId: string;
  atoms: AtomReviewState[];
  currentAtomIndex: number;
  sessionStartTime: string;
  sessionStatus: 'explanation' | 'atom-preview' | 'level-1' | 'level-2' | 'level-3' | 'self-evaluation' | 'completed';
  totalAtoms: number;
  completedAtoms: number;
}

export interface LevelResult {
  level: ReviewLevel;
  score: number;
  timeSpent: number;
  attempts: number;
  passed: boolean;
  gaveUp: boolean;
}

export interface SelfEvaluationData {
  overallConfidence: number; // 1-5 scale
  feelingOfMastery: number; // 1-5 scale
  wantsEarlierReview: boolean;
  notes?: string;
}

export interface AtomReviewResult {
  atomId: string;
  levelResults: LevelResult[];
  selfEvaluation?: SelfEvaluationData;
  finalStatus: 'mastered' | 'needs-review' | 'failed';
  // nextReviewDate removed - using priority-based system
}

export interface ReviewSessionResult {
  sessionId: string;
  atomResults: AtomReviewResult[];
  sessionDuration: number;
  totalScore: number;
  completionRate: number;
}

// Level-specific interfaces
export interface Level1FlashcardData {
  question: string;
  answer: string;
  showAnswer: boolean;
}

export interface Level2ExpressionData {
  prompt: string;
  userResponse: string;
  expectedKeywords: string[];
  aiEvaluation?: {
    score: number;
    feedback: string;
    missingConcepts: string[];
  };
}

export interface Level3ApplicationData {
  scenario: string;
  question: string;
  userResponse: string;
  rubric: {
    criteria: string;
    maxPoints: number;
  }[];
  aiEvaluation?: {
    score: number;
    feedback: string;
    criteriaScores: number[];
  };
}

// API request/response types
export interface StartReviewSessionRequest {
  userId: string;
  atomIds: string[];
  sessionType?: 'regular' | 'quick' | 'intensive';
}

export interface StartReviewSessionResponse {
  sessionId: string;
  atoms: AtomReviewState[];
  estimatedTimeMinutes: number;
}

export interface SubmitLevelResultRequest {
  sessionId: string;
  atomId: string;
  level: ReviewLevel;
  result: LevelResult;
}

export interface SubmitLevelResultResponse {
  success: boolean;
  nextLevel?: ReviewLevel;
  atomCompleted: boolean;
  nextAtomId?: string;
  sessionCompleted: boolean;
}

export interface SubmitSelfEvaluationRequest {
  sessionId: string;
  atomId: string;
  evaluation: SelfEvaluationData;
}

export interface CompleteReviewSessionRequest {
  sessionId: string;
  sessionResult: ReviewSessionResult;
}
