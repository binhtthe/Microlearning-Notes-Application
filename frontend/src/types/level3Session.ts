// Level 3 Session Types
export type Level3QuestionType = 'scenario' | 'problem_solving' | 'design' | 'analysis' | 'comparison' | 'evaluation';

// Import and re-export types from the API service for consistency
import type {
  StartLevel3SessionRequest,
  StartLevel3SessionResponse,
  AtomForLevel3Review,
  Level3SessionProgress,
  Level3SessionSettings,
  Level3QuestionData,
  Level3QuestionResponse,
  Level3FeedbackData,
  SubmitLevel3ResponseRequest,
  GetLevel3QuestionRequest,
  GetLevel3QuestionResponse,
  EndLevel3SessionRequest,
  EndLevel3SessionResponse,
  EvaluationCriterion,
  CriterionScore,
  Level3PerformanceMetrics,
  RAGContextResult,
  AtomMasteryResult,
  ApiResponse
} from '@/services/level3ApiService';

export type {
  StartLevel3SessionRequest,
  StartLevel3SessionResponse,
  AtomForLevel3Review,
  Level3SessionProgress,
  Level3SessionSettings,
  Level3QuestionData,
  Level3QuestionResponse,
  Level3FeedbackData,
  SubmitLevel3ResponseRequest,
  GetLevel3QuestionRequest,
  GetLevel3QuestionResponse,
  EndLevel3SessionRequest,
  EndLevel3SessionResponse,
  EvaluationCriterion,
  CriterionScore,
  Level3PerformanceMetrics,
  RAGContextResult,
  AtomMasteryResult,
  ApiResponse
};

// UI-specific types
export interface Level3SessionHeaderProps {
  atomIndex?: number;
  totalAtoms?: number;
  currentAtom?: AtomForLevel3Review | null;
  onBackToReview?: () => void;
  onEndSession?: () => void;
  // Unified session props
  sessionId?: string;
  atomTitle?: string;
  isUnified?: boolean;
  onBackToUnified?: () => void;
}

export interface Level3QuestionDisplayProps {
  question: Level3QuestionResponse;
  currentAtom: AtomForLevel3Review | null;
  userResponse: string;
  onResponseChange: (response: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  showContentPreview: boolean;
  contentPreviewTimeLeft: number;
  canStartTyping: boolean;
  previewPhase: 'preview' | 'wait' | 'ready';
  config: {
    previewDurationSeconds: number;
    waitDurationSeconds: number;
    showProgressBar: boolean;
    allowSkipPreview: boolean;
    allowSkipWait: boolean;
  };
}

export interface Level3FeedbackDisplayProps {
  feedback: Level3FeedbackData;
  onNext: () => void;
  isLoading: boolean;
}

// Level 3 evaluation levels
export type Level3EvaluationLevel = 'mastery' | 'proficient' | 'developing' | 'emerging' | 'inadequate';

// Level 3 constants
export const LEVEL3_CONSTANTS = {
  MIN_WORDS: 100,
  RECOMMENDED_WORDS: 200,
  MAX_CHARACTERS: 2000,
  MIN_CHARACTERS: 50,
  PASSING_SCORE: 70,
  EXCELLENT_SCORE: 90,
  MASTERY_SCORE: 95,
  MAX_ATTEMPTS: 2,
  PREVIEW_DURATION: 8, // seconds
  WAIT_DURATION: 3 // seconds
};

// Helper functions for UI styling
export function getLevel3ScoreColor(score: number): string {
  if (score >= LEVEL3_CONSTANTS.MASTERY_SCORE) return 'text-yellow-600';
  if (score >= LEVEL3_CONSTANTS.EXCELLENT_SCORE) return 'text-purple-600';
  if (score >= LEVEL3_CONSTANTS.PASSING_SCORE) return 'text-blue-600';
  if (score >= 60) return 'text-green-600';
  return 'text-red-600';
}

export function getLevel3EvaluationLevelColor(level: Level3EvaluationLevel): string {
  switch (level) {
    case 'mastery':
      return 'bg-yellow-100 text-yellow-800 border-yellow-300';
    case 'proficient':
      return 'bg-purple-100 text-purple-800 border-purple-300';
    case 'developing':
      return 'bg-blue-100 text-blue-800 border-blue-300';
    case 'emerging':
      return 'bg-green-100 text-green-800 border-green-300';
    case 'inadequate':
      return 'bg-red-100 text-red-800 border-red-300';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-300';
  }
}

export function getLevel3QuestionTypeIcon(questionType: Level3QuestionType): string {
  switch (questionType) {
    case 'scenario':
      return 'briefcase';
    case 'problem_solving':
      return 'puzzle';
    case 'design':
      return 'palette';
    case 'analysis':
      return 'search';
    case 'comparison':
      return 'git-compare';
    case 'evaluation':
      return 'check-circle';
    default:
      return 'help-circle';
  }
}

export function getLevel3QuestionTypeDescription(questionType: Level3QuestionType): string {
  switch (questionType) {
    case 'scenario':
      return 'Apply knowledge to real-world situations';
    case 'problem_solving':
      return 'Solve complex problems using learned concepts';
    case 'design':
      return 'Create solutions or designs based on requirements';
    case 'analysis':
      return 'Analyze and break down complex information';
    case 'comparison':
      return 'Compare and contrast different approaches or concepts';
    case 'evaluation':
      return 'Evaluate and critique existing solutions or ideas';
    default:
      return 'Demonstrate mastery through application';
  }
}

// Validation function for Level 3 responses
export interface Level3ValidationResult {
  isValid: boolean;
  wordCount: number;
  characterCount: number;
  errors: string[];
  warnings: string[];
}

export function validateLevel3Response(response: string): Level3ValidationResult {
  const wordCount = response.trim().split(/\s+/).filter(word => word.length > 0).length;
  const characterCount = response.length;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (characterCount < LEVEL3_CONSTANTS.MIN_CHARACTERS) {
    errors.push(`Response too short (minimum ${LEVEL3_CONSTANTS.MIN_CHARACTERS} characters)`);
  }

  if (wordCount < LEVEL3_CONSTANTS.MIN_WORDS) {
    errors.push(`Response needs at least ${LEVEL3_CONSTANTS.MIN_WORDS} words`);
  }

  if (characterCount > LEVEL3_CONSTANTS.MAX_CHARACTERS) {
    errors.push(`Response too long (maximum ${LEVEL3_CONSTANTS.MAX_CHARACTERS} characters)`);
  }

  if (wordCount < LEVEL3_CONSTANTS.RECOMMENDED_WORDS && wordCount >= LEVEL3_CONSTANTS.MIN_WORDS) {
    warnings.push(`Consider expanding your response (recommended: ${LEVEL3_CONSTANTS.RECOMMENDED_WORDS}+ words)`);
  }

  return {
    isValid: errors.length === 0,
    wordCount,
    characterCount,
    errors,
    warnings
  };
}

// Default configuration for Level 3 content preview
export const DEFAULT_LEVEL3_CONTENT_PREVIEW_CONFIG = {
  previewDurationSeconds: LEVEL3_CONSTANTS.PREVIEW_DURATION,
  waitDurationSeconds: LEVEL3_CONSTANTS.WAIT_DURATION,
  showProgressBar: true,
  allowSkipPreview: false,
  allowSkipWait: false,
};
