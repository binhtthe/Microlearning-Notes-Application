// Unified Review Service - Mobile Implementation
// Migrated from web frontend with React Native compatibility

import { api } from './client';

// =============================================================================
// INTERFACES AND TYPES
// =============================================================================

export interface UnifiedSessionData {
  sessionId: string;
  atoms: Array<{
    atomId: string;
    title: string;
    content: string;
    currentReviewLevel: number;
    noteId?: string;
    noteTitle?: string;
    difficultyScore?: number;
    importanceScore?: number;
  }>;
  estimatedTimeMinutes: number;
}

export interface AtomWithLevels {
  atomId: string;
  title: string;
  content: string;
  currentReviewLevel: number;
  progressionStatus: string;
  canProgress: boolean;
  noteId?: string;
  noteTitle?: string;
  difficultyScore?: number;
  importanceScore?: number;
}

export interface AtomProgression {
  atomId: string;
  currentLevel: number;
  maxLevelReached: number;
  isCompleted: boolean;
  level1Passed: boolean;
  level2Passed: boolean;
  level3Passed: boolean;
  progressionStatus: string;
}

export interface ReviewResult {
  atomId: string;
  quality: number; // 1-5 scale (1=complete blackout, 5=perfect recall)
  responseTime: number; // in seconds
  wasCorrect: boolean;
}

export interface ReviewStats {
  totalAtoms: number;
  dueToday: number;
  overdue: number;
  reviewStreak: number;
  averageMastery: number;
}

export interface ReviewAtom {
  atomId: string;
  userId: string;
  title?: string;
  content: string;
  type?: string;
  importanceScore?: number;
  difficultyScore?: number;
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
  noteId?: string;
  noteTitle?: string;
  reviewLevel?: number;
}

export interface GetDueReviewsResponse {
  dueAtoms: ReviewAtom[];
  totalCount: number;
  reviewLimitReached: boolean;
  estimatedReviewTimeMinutes: number;
  level1Count: number;
  level2Count: number;
  level3Count: number;
  serverTimeUtc: string;
  userTimezone: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  timestamp?: string;
}

// Interfaces from unified review system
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
  question?: string;
  options?: string[];
  correctAnswer?: string;
  hints?: string[];
  pairs?: Array<{ term: string; description: string }>;
  front?: string;
  back?: string;
  noteParagraph?: string;
  keyConcepts?: string[];
  questionStyle?: string;
  scenario?: string;
  task?: string;
  constraints?: string[];
  expectedOutput?: string;
  evaluationCriteria?: EvaluationCriterion[];
  difficultyLevel?: string;
  estimatedTimeMinutes?: number;
  sampleAnswerOutline?: string;
  primaryQuestion?: string;
  aiThinking?: string;
  approachReasoning?: string;
  deepeningQuestions?: string[];
  successIndicators?: string;
  challengeLevel?: string;
  generatedAt: string;
  metadata: Record<string, unknown>;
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
  shouldRetry?: boolean;
  shouldProgress?: boolean;
  hasAchievedMastery?: boolean;
  strengths?: string[];
  areasForImprovement?: string[];
  nextSteps?: string[];
  conceptualUnderstanding?: number;
  appliedThinking?: number;
  depthAndQuality?: number;
  communication?: number;
  confidenceScore?: number;
  evaluationReasoning?: string;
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

// Request/Response interfaces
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
  additionalData?: Record<string, unknown>;
}

export interface GenerateQuestionRequest {
  atomId: string;
  level: number;
  questionType?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
}

// Helper function to get authentication token
function getAuthToken(): string {
  // In React Native, you might use AsyncStorage or SecureStore
  return 'test-token'; // Replace with actual token retrieval
}

/**
 * Unified Review Service Class - Mobile Implementation
 */
class UnifiedReviewService {
  private baseUrl = 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

  /**
   * Check if there's an existing session for today WITHOUT creating a new one
   */
  async checkForExistingSession(userId: string): Promise<{ hasSession: boolean; sessionData?: UnifiedSessionData; isPaused?: boolean }> {
    try {
      console.log('🔍 Checking for existing session:', userId);

      // In React Native, you might use AsyncStorage instead of localStorage
      const todayKey = `unified_session_${userId}_${new Date().toDateString()}`;
      let cachedSessionId: string | null = null;

      // For now, we'll skip localStorage check in mobile
      // You can implement AsyncStorage here if needed

      if (!cachedSessionId) {
        console.log('📭 No cached session found');
        return { hasSession: false };
      }

      // Validate the cached session
      const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${cachedSessionId}?userId=${encodeURIComponent(userId)}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`,
        }
      });

      if (response.ok) {
        const result = await response.json();

        if (result.success && result.data && result.data.sessionId) {
          const isSessionValid = !result.data.isSessionComplete ||
                                result.data.status === 'paused' ||
                                result.data.status === 'active';

          if (isSessionValid) {
            const isPaused = result.data.status === 'paused' || result.data.status === 'active';
            return {
              hasSession: true,
              sessionData: {
                sessionId: result.data.sessionId,
                atoms: result.data.currentAtom ? [result.data.currentAtom] : [],
                estimatedTimeMinutes: result.data.estimatedTimeMinutes || 0
              },
              isPaused
            };
          }
        }
      }

      return { hasSession: false };
    } catch (error) {
      console.error('❌ Error checking for existing session:', error);
      return { hasSession: false };
    }
  }

  /**
   * Start a unified review session
   */
  async startUnifiedSession(userId: string, maxAtoms: number = 20): Promise<UnifiedSessionData> {
    try {
      console.log('🚀 Starting unified session for user:', userId);

      if (!userId || userId.trim() === '') {
        throw new Error('Invalid user ID: cannot be empty');
      }

      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getAuthToken()}`,
      };

      const requestBody = {
        userId: userId.trim(),
        maxAtoms: maxAtoms || 15,
        settings: {
          showHints: true,
          useAIEvaluation: true,
          useRAGContext: true,
          enableDetailedFeedback: true,
          trackResponseTime: true
        }
      };

      const response = await fetch(`${this.baseUrl}/reviews/unified/sessions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to start session: ${response.statusText} - ${errorData.message || ''}`);
      }

      const data = await response.json();
      const sessionResponse = data.data;

      console.log('✅ Unified session started:', sessionResponse.sessionId);

      const atoms = sessionResponse.currentAtom ? [{
        atomId: sessionResponse.currentAtom.atomId,
        title: sessionResponse.currentAtom.title,
        content: sessionResponse.currentAtom.content,
        currentReviewLevel: sessionResponse.currentAtom.currentLevel,
        noteId: sessionResponse.currentAtom.noteId,
        noteTitle: sessionResponse.currentAtom.noteTitle,
        difficultyScore: sessionResponse.currentAtom.difficultyScore,
        importanceScore: sessionResponse.currentAtom.importanceScore
      }] : [];

      return {
        sessionId: sessionResponse.sessionId,
        atoms,
        estimatedTimeMinutes: sessionResponse.currentQuestion?.estimatedTimeMinutes || 15
      };
    } catch (error) {
      console.error('❌ Error starting unified session:', error);
      throw error;
    }
  }

  /**
   * Get current session state and next question
   */
  async getSessionState(sessionId: string, userId: string): Promise<UnifiedSessionResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${sessionId}?userId=${encodeURIComponent(userId)}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`,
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
   */
  async submitAnswer(sessionId: string, request: SubmitAnswerRequest, userId: string): Promise<UnifiedSessionResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${sessionId}/answers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          userId: userId,
          ...request
        })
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
   * Generate a question for the current atom in the session
   */
  async generateQuestion(sessionId: string, request: GenerateQuestionRequest, userId: string): Promise<UnifiedSessionResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${sessionId}/questions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          userId: userId,
          ...request
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to generate question: ${response.statusText} - ${errorData.message || ''}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('Error generating question:', error);
      throw error;
    }
  }

  /**
   * End a unified session
   */
  async endSession(sessionId: string, userId: string): Promise<UnifiedSessionResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${sessionId}/end`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          userId: userId
        })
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
   * Get today's review atoms without creating a session (read-only)
   */
  async getTodayReviewAtoms(userId: string, maxAtoms: number = 15): Promise<GetDueReviewsResponse | null> {
    try {
      const response = await fetch(`${this.baseUrl}/reviews/today?userId=${encodeURIComponent(userId)}&maxAtoms=${maxAtoms}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`,
        }
      });

      if (!response.ok) {
        console.error('❌ Failed to fetch today\'s atoms:', response.status, response.statusText);
        return null;
      }

      const result = await response.json();

      if (result.success && result.data) {
        return result.data;
      } else {
        console.warn('❌ Invalid response format for today\'s atoms:', result);
        return null;
      }
    } catch (error) {
      console.error('❌ Error fetching today\'s review atoms:', error);
      return null;
    }
  }

  /**
   * Get atoms with their progression levels (READ-ONLY version)
   */
  async getAtomsWithLevels(userId: string, maxAtoms: number = 20): Promise<AtomWithLevels[]> {
    try {
      const todayAtoms = await this.getTodayReviewAtoms(userId, maxAtoms);

      if (!todayAtoms || !todayAtoms.dueAtoms || todayAtoms.dueAtoms.length === 0) {
        return [];
      }

      const atomsWithLevels: AtomWithLevels[] = todayAtoms.dueAtoms.map((atom: ReviewAtom) => ({
        atomId: atom.atomId,
        title: atom.title || 'Untitled Atom',
        content: atom.content || '',
        currentReviewLevel: atom.reviewLevel || 1,
        progressionStatus: 'ReadyForReview',
        canProgress: true,
        noteId: atom.noteId,
        noteTitle: atom.noteTitle,
        difficultyScore: atom.difficultyScore,
        importanceScore: atom.importanceScore
      }));

      return atomsWithLevels;
    } catch (error) {
      console.error('❌ Error getting atoms with levels:', error);
      return [];
    }
  }
}

// Export singleton instance
export const unifiedReviewService = new UnifiedReviewService();

// Export class for testing
export { UnifiedReviewService };

// Export the service as reviewService for backward compatibility
export const reviewService = unifiedReviewService;