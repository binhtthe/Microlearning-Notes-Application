// Review Session Types

export interface LevelResult {
  score: number; // 0-100 percentage
  timeSpent: number; // in seconds
  passed: boolean;
  gaveUp: boolean;
  attempts?: number;
  feedback?: string;
}

export interface ReviewSessionState {
  sessionId: string;
  userId: string;
  atomId: string;
  currentLevel: number;
  maxLevel: number;
  isComplete: boolean;
  results: {
    level1?: LevelResult;
    level2?: LevelResult;
    level3?: LevelResult;
  };
  startTime: string;
  endTime?: string;
}

export interface SessionProgress {
  currentAtomIndex: number;
  totalAtoms: number;
  completedAtoms: number;
  averageScore: number;
  totalTimeSpent: number;
}

export interface ReviewQuestion {
  questionId: string;
  atomId: string;
  level: number;
  questionType: string;
  question?: string;
  options?: string[];
  correctAnswer?: string;
  hints?: string[];
  // Level 2 specific
  noteParagraph?: string;
  keyConcepts?: string[];
  // Level 3 specific
  scenario?: string;
  task?: string;
  constraints?: string[];
  expectedOutput?: string;
  evaluationCriteria?: Array<{
    criterion: string;
    description: string;
    maxPoints: number;
    weight: number;
  }>;
}

export interface ReviewAnswer {
  questionId: string;
  atomId: string;
  level: number;
  userAnswer: string;
  responseTimeMs: number;
  isCorrect?: boolean;
  score?: number;
  feedback?: string;
}
