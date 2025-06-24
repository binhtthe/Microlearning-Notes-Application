// Level 1 Session Types
export type QuestionType = 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'flashcard' | 'matching';

// Types matching the backend API response structure
export interface AtomForLevelReview {
  atomId: string;
  userId: string;
  title: string;
  content: string;
  type: string;
  currentLevel: number;
  maxLevel: number;
  attemptCount: number;
  maxAttempts: number;
  lastReviewDate?: string;
  // nextReviewDate removed - using priority-based system
  priority?: number;
}

export interface LevelQuestionData {
  level: number;
  atomId: string;
  question: string;
  questionType: string;
  options: string[];
  correctAnswer: string;
  guidance: string;
  hint: string;
  showHint: boolean;
  attemptNumber: number;
  maxAttempts: number;
  front?: string;
  back?: string;
  pairs?: Array<{ term: string; description: string }>;
}

// Backend API interfaces
export interface StartLevel1ReviewSessionRequest {
  userId: string;
  sessionType: string;
  maxAtoms: number;
  shuffleOrder: boolean;
  showHints: boolean;
  preferredQuestionTypes: string[];
  disabledQuestionTypes: string[];
  questionType?: string; // Specific question type for first question
}

export interface StartLevel1ReviewSessionResponse {
  sessionId: string;
  atomsToReview: AtomForLevelReview[];
  progress: {
    totalAtoms: number;
    completedAtoms: number;
    currentAtomIndex: number;
    sessionStartTime: string;
    estimatedTimeMinutes: number;
  };
  sessionSettings: {
    maxAtoms: number;
    shuffleOrder: boolean;
    showHints: boolean;
    preferredQuestionTypes: string[];
    disabledQuestionTypes: string[];
  };
}

export interface SubmitLevel1ResponseRequest {
  sessionId: string;
  atomId: string;
  questionId?: string;
  questionType?: string;
  userAnswer: string;
  selectedOption?: string;
  responseTimeMs: number;
  requestedHint?: boolean;
  isCorrect?: boolean;
  gaveUp?: boolean;
  skipAtom?: boolean;
  notes?: string;
}

export interface SubmitLevel1ResponseResponse {
  isCorrect: boolean;
  feedback: string;
  score: number;
  correctAnswer: string;
  explanation: string;
  nextAction: string;
  hasNextQuestion: boolean;
  nextAtomId?: string;
  retryQuestion?: LevelQuestionData; // New question for retry attempts
  hasRetryQuestion: boolean; // Whether a retry question is available
  performance: Level1PerformanceMetrics;
  nextReviewDate?: string;
  reviewInterval?: string;
  progress: Level1SessionProgress;
  remainingAttempts?: number; // New: remaining attempts for this atom
  showContinueChoice?: boolean; // New: whether to show continue/schedule choice
}

export interface Level1SessionProgress {
  currentAtomIndex: number;
  totalAtoms: number;
  completedAtoms: number;
  correctAnswers: number;
  totalAnswers: number;
  status?: string;
}

export interface Level1SessionSettings {
  showHints: boolean;
  allowQuestionRegeneration: boolean;
  avoidRepeatingQuestionTypes: boolean;
  preferredQuestionTypes: string[];
  disabledQuestionTypes: string[];
  maxAttemptsPerAtom: number;
  timeoutPerQuestionMs: number;
  autoProgressOnCorrect: boolean;
  showExplanations: boolean;
}

export interface Level1PerformanceMetrics {
  totalQuestions: number;
  correctAnswers: number;
  averageResponseTime: number;
}

export interface Level1ContinueChoiceRequest {
  sessionId: string;
  atomId: string;
  choice: string; // "continue_later" or "schedule_review"
  scheduledDate?: string; // ISO string, only used when choice is "schedule_review"
}

export interface Level1ContinueChoiceResponse {
  success: boolean;
  message: string;
  nextAction: string; // "continue_to_next", "scheduled", "error"
  // nextReviewDate removed - using priority-based system
  remainingAttempts?: number;
}

export interface EndLevel1SessionResponse {
  sessionId: string;
  finalProgress: Level1SessionProgress;
  finalMetrics: Level1PerformanceMetrics;
  sessionSummary: string;
  achievements?: string[];
  areasForImprovement?: string[];
  nextRecommendedSession: string;
  nextLevelReadiness?: string;
}

export interface Level1QuestionResponse {
  atomId: string;
  questionType: string;
  questionText: string;
  correctAnswer: string;
  options: string[];
  hint: string;
  guidance: string;
  explanation: string;
  front?: string;
  back?: string;
  pairs?: Array<{ term: string; description: string }>;
  attemptNumber: number;
  maxAttempts: number;
  generatedAt: string;
  generationSource: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp?: string;
}

// UI State interfaces
export interface Level1SessionState {
  // Session state
  sessionId: string | null;
  sessionData: StartLevel1ReviewSessionResponse | null;
  currentAtom: AtomForLevelReview | null;
  isLoading: boolean;
  error: string | null;

  // Question state
  selectedQuestionType: QuestionType | null;
  currentQuestion: LevelQuestionData | null;
  selectedAnswer: string;
  showFlashcardBack: boolean;
  showHint: boolean;
  hasAnswered: boolean;
  feedback: { isCorrect: boolean; message: string; explanation?: string } | null;
  questionStartTime: number;
  questionTypesLocked: boolean;

  // Progress state
  currentAttempt: number;
  maxAttempts: number;
  attemptedQuestionTypes: Set<QuestionType>;
  hasCorrectAnswer: boolean;

  // Continue choice state
  showContinueChoice: boolean;
  remainingAttempts: number | null;
  currentAtomForChoice: string | null;

  // Modal state
  showMaxAttemptsChoice: boolean;

  // Sidebar state
  sidebarWidth: number;
}

// Action types for state management
export type Level1SessionAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_SESSION_DATA'; payload: StartLevel1ReviewSessionResponse }
  | { type: 'SET_CURRENT_ATOM'; payload: AtomForLevelReview }
  | { type: 'SET_SELECTED_QUESTION_TYPE'; payload: QuestionType | null }
  | { type: 'SET_CURRENT_QUESTION'; payload: LevelQuestionData | null }
  | { type: 'SET_SELECTED_ANSWER'; payload: string }
  | { type: 'SET_SHOW_FLASHCARD_BACK'; payload: boolean }
  | { type: 'SET_SHOW_HINT'; payload: boolean }
  | { type: 'SET_HAS_ANSWERED'; payload: boolean }
  | { type: 'SET_FEEDBACK'; payload: { isCorrect: boolean; message: string; explanation?: string } | null }
  | { type: 'SET_QUESTION_START_TIME'; payload: number }
  | { type: 'SET_QUESTION_TYPES_LOCKED'; payload: boolean }
  | { type: 'SET_CURRENT_ATTEMPT'; payload: number }
  | { type: 'SET_ATTEMPTED_QUESTION_TYPES'; payload: Set<QuestionType> }
  | { type: 'SET_HAS_CORRECT_ANSWER'; payload: boolean }
  | { type: 'SET_SHOW_CONTINUE_CHOICE'; payload: boolean }
  | { type: 'SET_REMAINING_ATTEMPTS'; payload: number | null }
  | { type: 'SET_CURRENT_ATOM_FOR_CHOICE'; payload: string | null }
  | { type: 'SET_SHOW_MAX_ATTEMPTS_CHOICE'; payload: boolean }
  | { type: 'RESET_FOR_NEW_QUESTION' }
  | { type: 'RESET_FOR_NEW_ATOM' };
