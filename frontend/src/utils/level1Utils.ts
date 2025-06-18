// Level 1 Review Session Utility Functions

// Question type definitions
export type QuestionType = 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'flashcard' | 'matching';

export interface QuestionTypeOption {
  id: QuestionType;
  name: string;
  description: string;
  icon: string;
  color: string;
}

// Question type options with consistent design
export const questionTypeOptions: QuestionTypeOption[] = [
  {
    id: 'multiple_choice',
    name: 'Multiple Choice',
    description: 'Select the best answer from four options',
    icon: 'CheckCircle',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'true_false',
    name: 'True/False',
    description: 'Determine if the statement is correct',
    icon: 'Target',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'fill_in_blank',
    name: 'Fill in Blank',
    description: 'Complete the sentence with the right word',
    icon: 'MessageSquare',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'flashcard',
    name: 'Flashcard',
    description: 'Test your memory with card review',
    icon: 'Brain',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'matching',
    name: 'Matching',
    description: 'Connect related terms and definitions',
    icon: 'Star',
    color: 'bg-[var(--primary)]'
  }
];

// Error message formatting utility
export const formatErrorMessage = (error: unknown): string => {
  const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
  
  if (errorMessage.includes('500')) {
    return '⚠️ Server error occurred. Please try again in a moment.';
  } else if (errorMessage.includes('network') || errorMessage.includes('fetch')) {
    return '🌐 Network error. Please check your connection and try again.';
  } else {
    return `❌ Error: ${errorMessage}`;
  }
};

// Success message formatting
export const formatSuccessMessage = (isCorrect: boolean, attempt: number, maxAttempts: number): string => {
  if (isCorrect) {
    return attempt === 1 
      ? '🎯 Perfect! You got it right on the first try!'
      : `✅ Great! You got it right on attempt ${attempt}!`;
  } else {
    const attemptsLeft = maxAttempts - attempt;
    return attemptsLeft > 0
      ? `❌ Not quite right. You have ${attemptsLeft} attempt(s) left. Try again!`
      : '❌ Maximum attempts reached. This atom will be reviewed later.';
  }
};

// Feedback message formatting for flashcards
export const formatFlashcardMessage = (remembered: boolean, attempt: number, maxAttempts: number): string => {
  if (remembered) {
    return '🎯 Great job! You remembered correctly!';
  } else {
    const attemptsLeft = maxAttempts - attempt;
    return attemptsLeft > 0
      ? `💭 Don't worry! You have ${attemptsLeft} attempt(s) left. Try a different question type!`
      : '💭 No worries! This concept will come back for review later.';
  }
};

// Auto-clear timeout constants
export const AUTO_CLEAR_TIMEOUT = 5000; // 5 seconds
export const FEEDBACK_DISPLAY_TIMEOUT = 3000; // 3 seconds for feedback

// Notification utilities
export const getNotificationStyle = (message: string): string => {
  if (message.includes('✅') || message.includes('🎉') || message.includes('🎯')) {
    return 'bg-green-50 border-green-400 text-green-800';
  } else if (message.includes('⚠️')) {
    return 'bg-yellow-50 border-yellow-400 text-yellow-800';
  } else {
    return 'bg-red-50 border-red-400 text-red-800';
  }
};

// Validation utilities
export const validateQuestionType = (questionType: string): boolean => {
  const validTypes = questionTypeOptions.map(option => option.id);
  return validTypes.includes(questionType as QuestionType);
};

export const validateSessionData = (sessionData: unknown): boolean => {
  return !!(sessionData &&
         typeof sessionData === 'object' &&
         sessionData !== null &&
         'sessionId' in sessionData &&
         'atomsToReview' in sessionData &&
         Array.isArray((sessionData as Record<string, unknown>).atomsToReview));
};

// Progress calculation utilities
export const calculateAccuracy = (correct: number, total: number): number => {
  return total > 0 ? Math.round((correct / total) * 100) : 0;
};

export const getProgressColor = (accuracy: number): string => {
  if (accuracy >= 80) return 'text-green-600';
  if (accuracy >= 60) return 'text-yellow-600';
  return 'text-red-600';
};

// Session analytics utilities
export const calculateSessionStats = (responses: Array<{
  isCorrect: boolean;
  responseTime?: number;
}>): {
  totalQuestions: number;
  correctAnswers: number;
  averageTime: number;
  accuracy: number;
} => {
  const totalQuestions = responses.length;
  const correctAnswers = responses.filter(r => r.isCorrect).length;
  const totalTime = responses.reduce((sum, r) => sum + (r.responseTime || 0), 0);
  const averageTime = totalQuestions > 0 ? totalTime / totalQuestions : 0;
  const accuracy = calculateAccuracy(correctAnswers, totalQuestions);
  
  return {
    totalQuestions,
    correctAnswers,
    averageTime,
    accuracy
  };
};

// Retry logic utilities
export const shouldAllowRetry = (currentAttempt: number, maxAttempts: number): boolean => {
  return currentAttempt < maxAttempts;
};

export const getRetryMessage = (currentAttempt: number, maxAttempts: number): string => {
  const attemptsLeft = maxAttempts - currentAttempt;
  if (attemptsLeft > 1) {
    return `You have ${attemptsLeft} attempts left. Try a different question type!`;
  } else if (attemptsLeft === 1) {
    return 'This is your last attempt. Choose carefully!';
  } else {
    return 'No more attempts available for this atom.';
  }
};

// Performance tracking utilities
export const calculateResponseTime = (startTime: number): number => {
  return Date.now() - startTime;
};

export const formatResponseTime = (timeMs: number): string => {
  const seconds = Math.round(timeMs / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};

// Local storage utilities for session persistence
export const saveSessionState = (sessionId: string, state: Record<string, unknown>): void => {
  try {
    localStorage.setItem(`level1-session-${sessionId}`, JSON.stringify(state));
  } catch (error) {
    console.warn('Failed to save session state:', error);
  }
};

export const loadSessionState = (sessionId: string): Record<string, unknown> | null => {
  try {
    const saved = localStorage.getItem(`level1-session-${sessionId}`);
    return saved ? JSON.parse(saved) : null;
  } catch (error) {
    console.warn('Failed to load session state:', error);
    return null;
  }
};

export const clearSessionState = (sessionId: string): void => {
  try {
    localStorage.removeItem(`level1-session-${sessionId}`);
  } catch (error) {
    console.warn('Failed to clear session state:', error);
  }
};

// Debug utilities for development
export const logSessionEvent = (event: string, data?: Record<string, unknown>): void => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`[Level1Session] ${event}:`, data);
  }
};

export const logQuestionGeneration = (questionType: QuestionType, atomId: string): void => {
  logSessionEvent('Question Generated', { questionType, atomId, timestamp: new Date().toISOString() });
};

export const logUserResponse = (response: {
  isCorrect: boolean;
  responseTime?: number;
  questionType?: string;
}): void => {
  logSessionEvent('User Response', {
    isCorrect: response.isCorrect,
    responseTime: response.responseTime,
    questionType: response.questionType,
    timestamp: new Date().toISOString()
  });
};
