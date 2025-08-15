// Unified Review Session Types

// Question types for Level 1 (Recognition)
export type QuestionType =
  | 'multiple_choice'
  | 'true_false'
  | 'fill_in_blank'
  | 'flashcard'
  | 'matching';

export interface QuestionTypeOption {
  id: QuestionType;
  name: string;
  description: string;
  icon: string;
  color: string;
}

export interface LevelResult {
  level: number; // 1, 2, or 3
  score: number; // 0-100 percentage
  timeSpent: number; // in seconds
  passed: boolean;
  gaveUp: boolean;
  attempts?: number;
  feedback?: string;
}

export interface AtomReviewResult {
  atomId: string;
  completed: boolean;
  finalScore: number;
  timeSpent: number;
  levelResults: LevelResult[];
}

export interface SelfEvaluationData {
  understanding: number; // 1-5 scale
  difficulty: number; // 1-5 scale
  confidence: number; // 1-5 scale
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
  text?: string; // Alternative field name for question text
  options?: string[];
  correctAnswer?: string;
  hints?: string[];
  hint?: string; // Single hint for Level 1
  guidance?: string; // Level 1 guidance text

  // Level 1 specific (flashcard)
  front?: string;
  back?: string;

  // Level 1 specific (matching)
  pairs?: Array<{ term: string; description: string }>;

  // Level 2 specific
  noteParagraph?: string;
  keyConcepts?: string[];

  // Level 3 specific
  scenario?: string;
  Scenario?: string; // Backend sometimes returns uppercase
  task?: string;
  constraints?: string[];
  expectedOutput?: string;
  evaluationCriteria?: Array<{
    criterion: string;
    description: string;
    maxPoints: number;
    weight: number;
  }>;

  // Enhanced Level 3 fields (from ultra-intelligent system)
  primaryQuestion?: string;        // Main question text from AI
  aiThinking?: string;            // AI's reasoning process
  approachReasoning?: string;     // Why this approach was chosen
  deepeningQuestions?: string[];  // Follow-up questions for deeper learning
  successIndicators?: string;     // What makes a good answer
  challengeLevel?: string;        // Why this question is challenging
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

// Unified Session State for all levels
export interface UnifiedSessionState {
  // Session identification
  sessionId: string | null;
  userId: string;

  // Current atom and question
  currentAtom: {
    title?: string;
    atomId?: string;
    content?: string;
    currentLevel?: number;
    questionSwapCount?: number; // Level 3 difficulty swap count
  } | null; // Will be typed based on unified atom interface
  currentQuestion: ReviewQuestion | null;

  // Level 1 specific state
  selectedQuestionType: QuestionType | null;
  questionTypesLocked: boolean;
  showFlashcardBack: boolean;
  isWaitingForQuestionTypeSelection: boolean; // New: indicates Level 1 is waiting for user selection

  // Common question state
  selectedAnswer: string;
  userAnswer: string;
  hasAnswered: boolean;
  showHint: boolean;

  // Attempt tracking
  currentAttempt: number;
  maxAttempts: number;
  attemptedQuestionTypes: Set<QuestionType>;
  hasCorrectAnswer: boolean;

  // Feedback and results
  feedback: {
    isCorrect: boolean;
    message: string;
    explanation?: string;
    score?: number;
    evaluationLevel?: string;
    // Level 3 enhanced feedback fields
    correctAspects?: string[];
    incorrectAspects?: string[];
    missingAspects?: string[];
    improvements?: string[];
    // Evaluation metadata
    evaluationMetadata?: EvaluationMetadata;
  } | null;

  // Session progress
  isLoading: boolean;
  isSubmitting: boolean;
  error: string | null;

  // Timing
  questionStartTime: number;
  responseStartTime: number | null;

  // UI state
  showContinueChoice: boolean;
  remainingAttempts: number | null;
  currentAtomForChoice: string | null;
  showMaxAttemptsChoice: boolean;
}

// API Request/Response types for Level 1 question generation
export interface GenerateLevel1QuestionRequest {
  userId: string;
  questionType: QuestionType;
}

export interface UnifiedSessionResponse {
  sessionId: string;
  status: string;
  currentAtom?: {
    title?: string;
    atomId?: string;
    content?: string;
    currentLevel?: number;
    questionSwapCount?: number; // Level 3 difficulty swap count
  } | null;
  currentQuestion?: ReviewQuestion;
  metrics?: unknown;
  isSessionComplete: boolean;
  nextAction: string; // "select_question_type", "next_question", "session_complete"
  messages: string[];
  // Session type and note ID for navigation
  sessionType?: string;
  noteId?: string;
}

// Evaluation metadata interface for Level 3 evaluations
export interface EvaluationMetadata {
  questionId?: string;
  evaluationTime?: string;
  textSimilarity?: number;
  penaltyApplied?: boolean;
  evaluationMethod?: string;
  modelVersion?: string;
  additionalData?: Record<string, unknown>;
}

// Enhanced evaluation result interface for Level 3
export interface Level3EvaluationResult {
  isCorrect: boolean;
  score: number;
  feedback: string;
  detailedFeedback: string;
  correctAspects: string[];
  incorrectAspects: string[];
  missingAspects: string[];
  improvements: string[];
  evaluationMetadata?: EvaluationMetadata;
  // Additional Level 3 fields
  conceptualUnderstanding?: number;
  appliedThinking?: number;
  depthAndQuality?: number;
  communication?: number;
  knowledgeGaps?: string[];
  teacherComment?: string;
  studyRecommendations?: string[];
  conceptsToReview?: string[];
  practiceActivities?: string[];
  evaluationReasoning?: string;
}

// API Error response interface
export interface ApiErrorResponse {
  success: boolean;
  message: string;
  error?: string;
  timestamp: string;
}
