// Level 2 Session Types
import type {
  StartLevel2SessionResponse,
  AtomForLevel2Review,
  Level2QuestionResponse,
  Level2PerformanceMetrics
} from '@/services/level2ApiService';

export interface Level2SessionState {
  // Session state
  sessionId: string | null;
  sessionData: StartLevel2SessionResponse | null;
  currentAtom: AtomForLevel2Review | null;
  isLoading: boolean;
  error: string | null;

  // Question state
  currentQuestion: Level2QuestionResponse | null;
  userAnswer: string;
  hasAnswered: boolean;
  feedback: Level2FeedbackData | null;
  questionStartTime: number;

  // Content preview state
  showContentPreview: boolean;
  contentPreviewTimeLeft: number;
  canStartTyping: boolean;
  previewPhase: 'showing' | 'waiting' | 'ready' | 'completed';

  // Progress state
  currentAttempt: number;
  maxAttempts: number;
  hasCorrectAnswer: boolean;
  sessionComplete: boolean;

  // UI state
  showFeedback: boolean;
  showNextButton: boolean;
  isSubmitting: boolean;

  // Failure choice state (like Level 1)
  showFailureChoice: boolean;
  currentAtomForChoice: AtomForLevel2Review | null;
}

export interface Level2FeedbackData {
  isCorrect: boolean;
  score: number;
  feedback: string;
  detailedFeedback: string;
  evaluationLevel: string;
  semanticSimilarity: number;
  conceptCoverage: number;
  identifiedConcepts: string[];
  missingConcepts: string[];
  nextAction: string;
  shouldUnlockLevel3: boolean;
  performance: Level2PerformanceMetrics;
}

// Re-export types from API service for convenience
export type {
  StartLevel2SessionRequest,
  StartLevel2SessionResponse,
  AtomForLevel2Review,
  Level2SessionProgress,
  Level2SessionSettings,
  SubmitLevel2ResponseRequest,
  SubmitLevel2ResponseResponse,
  Level2PerformanceMetrics,
  NextLevel2QuestionRequest,
  Level2QuestionResponse,
  ApiResponse
} from '@/services/level2ApiService';

// Content Preview Configuration
export interface ContentPreviewConfig {
  previewDurationSeconds: number;
  waitDurationSeconds: number;
  showProgressBar: boolean;
  allowSkipPreview: boolean;
  allowSkipWait: boolean;
}

export const DEFAULT_CONTENT_PREVIEW_CONFIG: ContentPreviewConfig = {
  previewDurationSeconds: 8,
  waitDurationSeconds: 3,
  showProgressBar: true,
  allowSkipPreview: false,
  allowSkipWait: false,
};

// Level 2 Specific Constants
export const LEVEL2_CONSTANTS = {
  MIN_WORDS: 0, // No minimum word requirement for Level 2
  MAX_CHARACTERS: 1000,
  RECOMMENDED_WORDS: 50, // Reduced recommended words
  PASSING_SCORE: 70,
  EXCELLENT_SCORE: 90,
  RESPONSE_TIME_WARNING_MS: 300000, // 5 minutes
};

// Level 2 Evaluation Levels
export type Level2EvaluationLevel = 
  | 'Excellent' 
  | 'Good' 
  | 'Satisfactory' 
  | 'Needs Improvement' 
  | 'Poor';

// Level 2 Next Actions
export type Level2NextAction = 
  | 'continue' 
  | 'retry' 
  | 'review_concepts' 
  | 'move_to_level3' 
  | 'schedule_review';

// UI Component Props
export interface Level2SessionContentProps {
  sessionId: string;
  atomId: string;
}

export interface Level2QuestionDisplayProps {
  question: Level2QuestionResponse;
  currentAtom?: AtomForLevel2Review | null;
  userAnswer?: string;
  onAnswerChange?: (answer: string) => void;
  onSubmit?: () => void;
  isSubmitting?: boolean;
  showContentPreview?: boolean;
  contentPreviewTimeLeft?: number;
  canStartTyping?: boolean;
  previewPhase?: 'showing' | 'waiting' | 'ready' | 'completed';
  config?: ContentPreviewConfig;

  // Unified session props
  atomData?: {
    atomId: string;
    title: string;
    content: string;
    currentReviewLevel: number;
    progressionStatus: string;
  };
  onSubmitResponse?: (userAnswer: string, responseTimeMs: number) => Promise<{
    isCorrect: boolean;
    score: number;
    feedback: string;
  }>;
  isLoading?: boolean;
  hasAnswered?: boolean;
  feedback?: {
    isCorrect: boolean;
    score: number;
    feedback: string;
    message?: string;
  };
  isUnified?: boolean;
}

export interface Level2FeedbackDisplayProps {
  feedback: Level2FeedbackData;
  onNext: () => void;
  isLoading: boolean;
}

// Level2ProgressSidebar removed - Level 2 now uses full width layout

export interface Level2SessionHeaderProps {
  atomIndex?: number;
  totalAtoms?: number;
  currentAtom?: AtomForLevel2Review | null;
  onBackToReview?: () => void;
  onEndSession?: () => void;
  // Unified session props
  sessionId?: string;
  atomTitle?: string;
  isUnified?: boolean;
  onBackToUnified?: () => void;
}

// Validation helpers
export interface Level2ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  wordCount: number;
  characterCount: number;
}

export function validateLevel2Response(answer: string): Level2ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  const wordCount = answer.trim().split(/\s+/).filter(word => word.length > 0).length;
  const characterCount = answer.length;

  // Required validations
  if (!answer.trim()) {
    errors.push('Response cannot be empty');
  }

  // Only check minimum words if MIN_WORDS > 0
  if (LEVEL2_CONSTANTS.MIN_WORDS > 0 && wordCount < LEVEL2_CONSTANTS.MIN_WORDS) {
    errors.push(`Response must be at least ${LEVEL2_CONSTANTS.MIN_WORDS} words (currently ${wordCount})`);
  }

  if (characterCount > LEVEL2_CONSTANTS.MAX_CHARACTERS) {
    errors.push(`Response must be less than ${LEVEL2_CONSTANTS.MAX_CHARACTERS} characters (currently ${characterCount})`);
  }

  // Warnings - only show if we have some content
  if (wordCount > 0 && wordCount < LEVEL2_CONSTANTS.RECOMMENDED_WORDS) {
    warnings.push(`Consider adding more detail. Recommended: ${LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ words`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    wordCount,
    characterCount
  };
}

// Helper functions for UI state management
export function createInitialLevel2State(): Level2SessionState {
  return {
    sessionId: null,
    sessionData: null,
    currentAtom: null,
    isLoading: false,
    error: null,
    currentQuestion: null,
    userAnswer: '',
    hasAnswered: false,
    feedback: null,
    questionStartTime: 0,
    showContentPreview: false,
    contentPreviewTimeLeft: 0,
    canStartTyping: false,
    previewPhase: 'showing',
    currentAttempt: 1,
    maxAttempts: 1, // Level 2 now uses single attempt per atom
    hasCorrectAnswer: false,
    sessionComplete: false,
    showFeedback: false,
    showNextButton: false,
    isSubmitting: false,
    showFailureChoice: false,
    currentAtomForChoice: null,
  };
}

export function getEvaluationLevelColor(level: Level2EvaluationLevel): string {
  switch (level) {
    case 'Excellent':
      return 'text-green-600 bg-green-50 border-green-200';
    case 'Good':
      return 'text-blue-600 bg-blue-50 border-blue-200';
    case 'Satisfactory':
      return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    case 'Needs Improvement':
      return 'text-orange-600 bg-orange-50 border-orange-200';
    case 'Poor':
      return 'text-red-600 bg-red-50 border-red-200';
    default:
      return 'text-gray-600 bg-gray-50 border-gray-200';
  }
}

export function getScoreColor(score: number): string {
  if (score >= LEVEL2_CONSTANTS.EXCELLENT_SCORE) {
    return 'text-green-600';
  } else if (score >= LEVEL2_CONSTANTS.PASSING_SCORE) {
    return 'text-blue-600';
  } else {
    return 'text-red-600';
  }
}
