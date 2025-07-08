// Unified Review API Service - replaces individual level API services
// Embeds and consolidates logic from level1ApiService, level2ApiService, level3ApiService

export interface UnifiedSessionResponse {
  sessionId: string;
  status: string;
  currentAtom: UnifiedAtomProgress;
  currentQuestion: UnifiedQuestionData;
  metrics: UnifiedSessionMetrics;
  isSessionComplete: boolean;
  nextAction: string;
  messages: string[];
}

export interface UnifiedAtomProgress {
  atomId: string;
  title: string;
  content: string;
  noteId: string;
  startingLevel: number;
  currentLevel: number;
  maxLevelReached: number;
  isCompleted: boolean;
  level1Attempts: UnifiedAttempt[];
  level2Attempts: UnifiedAttempt[];
  level3Attempts: UnifiedAttempt[];
  currentQuestion: UnifiedQuestionData | null;
  level1Passed: boolean;
  level2Passed: boolean;
  level3Passed: boolean;
  finalScore: number;
  completionStatus: string;
}

export interface UnifiedQuestionData {
  questionId: string;
  atomId: string;
  level: number;
  questionType: string;
  // Level 1 fields
  question?: string;
  options?: string[];
  correctAnswer?: string;
  hints?: string[];
  // Level 2 fields
  noteParagraph?: string;
  keyConcepts?: string[];
  questionStyle?: string;
  // Level 3 fields
  scenario?: string;
  task?: string;
  constraints?: string[];
  expectedOutput?: string;
  evaluationCriteria?: EvaluationCriterion[];
  difficultyLevel?: string;
  estimatedTimeMinutes?: number;
  sampleAnswerOutline?: string;
  // Common metadata
  generatedAt: string;
  metadata: Record<string, any>;
}

export interface UnifiedAttempt {
  attemptId: string;
  attemptNumber: number;
  level: number;
  timestamp: string;
  questionType: string;
  userAnswer: string;
  isCorrect: boolean;
  score: number;
  responseTimeMs: number;
  evaluationResult: UnifiedEvaluationResult;
}

export interface UnifiedEvaluationResult {
  isCorrect: boolean;
  score: number;
  level: number;
  evaluationLevel: string;
  feedback: string;
  detailedFeedback?: string;
  explanation?: string;
  correctAnswer?: string;
  nextAction: string;
  reviewIntervalDays: number;
  // Level-specific fields
  shouldRetry?: boolean;
  shouldProgress?: boolean;
  hasAchievedMastery?: boolean;
  strengths?: string[];
  areasForImprovement?: string[];
  nextSteps?: string[];
}

export interface UnifiedSessionMetrics {
  totalAtoms: number;
  completedAtoms: number;
  atomsPassedLevel1: number;
  atomsPassedLevel2: number;
  atomsPassedLevel3: number;
  totalAttempts: number;
  totalCorrectAttempts: number;
  averageScore: number;
  sessionDurationMinutes: number;
  atomsAchievingMastery: number;
}

export interface EvaluationCriterion {
  criterion: string;
  description: string;
  maxPoints: number;
  weight: number;
}

export interface StartSessionRequest {
  maxAtoms?: number;
  settings?: {
    showHints?: boolean;
    useAIEvaluation?: boolean;
    useRAGContext?: boolean;
    enableDetailedFeedback?: boolean;
    trackResponseTime?: boolean;
    preferredQuestionTypes?: string[];
    disabledQuestionTypes?: string[];
    preferredDifficultyLevel?: string;
  };
}

export interface SubmitAnswerRequest {
  atomId: string;
  level: number;
  userAnswer: string;
  responseTimeMs: number;
  additionalData?: Record<string, any>;
}

class UnifiedReviewApiService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://pznin3bm69.execute-api.ap-southeast-1.amazonaws.com/dev';
  }

  /**
   * Start a new unified review session
   * Replaces individual level session creation
   */
  async startSession(userId: string, request: StartSessionRequest = {}): Promise<UnifiedSessionResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/reviews/sessions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId, // For testing - would use JWT in production
          'Authorization': `Bearer ${this.getAuthToken()}`, // Would use real JWT
        },
        body: JSON.stringify({
          maxAtoms: request.maxAtoms || 15,
          settings: {
            showHints: true,
            useAIEvaluation: true,
            useRAGContext: true,
            enableDetailedFeedback: true,
            trackResponseTime: true,
            ...request.settings
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to start session: ${response.statusText} - ${errorData.message || ''}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('Error starting unified session:', error);
      throw error;
    }
  }

  /**
   * Get current session state and next question
   * Replaces individual level session state retrieval
   */
  async getSessionState(sessionId: string): Promise<UnifiedSessionResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/reviews/sessions/${sessionId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'test-user', // For testing
          'Authorization': `Bearer ${this.getAuthToken()}`,
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to get session state: ${response.statusText} - ${errorData.message || ''}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('Error getting session state:', error);
      throw error;
    }
  }

  /**
   * Submit answer for current question
   * Handles all levels (1, 2, 3) in unified flow
   */
  async submitAnswer(sessionId: string, request: SubmitAnswerRequest): Promise<UnifiedSessionResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/reviews/sessions/${sessionId}/answer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'test-user', // For testing
          'Authorization': `Bearer ${this.getAuthToken()}`,
        },
        body: JSON.stringify(request)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to submit answer: ${response.statusText} - ${errorData.message || ''}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('Error submitting answer:', error);
      throw error;
    }
  }

  /**
   * End a unified session
   */
  async endSession(sessionId: string): Promise<UnifiedSessionResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/reviews/sessions/${sessionId}/end`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'test-user', // For testing
          'Authorization': `Bearer ${this.getAuthToken()}`,
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to end session: ${response.statusText} - ${errorData.message || ''}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('Error ending session:', error);
      throw error;
    }
  }

  /**
   * Get authentication token (placeholder for real implementation)
   */
  private getAuthToken(): string {
    // In real implementation, this would get the JWT token from auth context
    return 'test-token';
  }

  /**
   * Handle API errors with retry logic
   */
  private async handleApiError(error: any, retryCount: number = 0): Promise<never> {
    if (retryCount < 2 && (error.status === 429 || error.status >= 500)) {
      // Retry for rate limiting or server errors
      await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000));
      throw error; // Let the caller retry
    }
    throw error;
  }
}

// Export singleton instance
export const unifiedReviewApiService = new UnifiedReviewApiService();

// Export class for testing
export { UnifiedReviewApiService };
