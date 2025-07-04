import { API_URL } from '@/API/URIB';
import { getAuthHeaders } from '@/utils/auth';

// Types for the new unified review system
export interface AtomProgression {
  atomId: string;
  currentReviewLevel: number;
  progressionStatus: 'ReadyForReview' | 'NeedsRetry' | 'WaitingForRetry' | 'ReadyForNextLevel' | 'WaitingForPreviousLevel' | 'AllLevelsCompleted';
  nextAction: string;
  canProgress: boolean;
  level1Status: 'Active' | 'Completed' | 'Failed' | 'Locked' | 'GaveUp';
  level2Status: 'Active' | 'Completed' | 'Failed' | 'Locked' | 'GaveUp';
  level3Status: 'Active' | 'Completed' | 'Failed' | 'Locked' | 'GaveUp';
  reasonForLevel: string;
}

export interface UnifiedQuestionResponse {
  atomId: string;
  reviewLevel: number;
  hasQuestion: boolean;
  questionData?: unknown; // Level 1 question data
  level2Question?: unknown; // Level 2 question data
  level3Question?: unknown; // Level 3 question data
  message: string;
  nextAction: string;
}

export interface UnifiedSubmissionRequest {
  atomId: string;
  reviewLevel: number;
  userAnswer: string;
  responseTimeMs: number;
  usedHint: boolean;
}

export interface UnifiedSubmissionResponse {
  atomId: string;
  reviewLevel: number;
  isCorrect: boolean;
  score: number;
  feedback: string;
  explanation?: string;
  correctAnswer?: string;
  nextAction: string;
  nextReviewLevel: number;
  canProgressToNextLevel: boolean;
  progressionStatus: string;
  // Level 1 attempt tracking fields
  currentAttempt?: number;
  maxAttempts?: number;
  atomComplete?: boolean;
  passedLevel?: boolean;
  // Level 2 specific feedback data
  level2FeedbackData?: {
    semanticSimilarity: number;
    conceptCoverage: number;
    identifiedConcepts: string[];
    missingConcepts: string[];
    detailedFeedback: string;
    evaluationLevel: string;
    shouldUnlockLevel3: boolean;
    performance?: {
      averageScore: number;
      averageResponseTime: number;
      conceptMasteryRate: number;
      improvementTrend: string;
    };
  };
}

export interface NextAtomRecommendation {
  hasNextAtom: boolean;
  nextAtomId?: string;
  nextReviewLevel: number;
  message: string;
}

class UnifiedReviewService {
  private baseUrl = `${API_URL}/reviews/unified`;

  /**
   * Determines which level an atom should be reviewed at
   */
  async getAtomProgression(atomId: string): Promise<AtomProgression> {
    const response = await fetch(`${this.baseUrl}/atoms/${atomId}/progression`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to get atom progression: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Gets the next question for an atom, automatically routed to the correct level
   */
  async getNextQuestion(sessionId: string, atomId: string): Promise<UnifiedQuestionResponse> {
    // Extended timeout for Level 3 questions that use RAG processing
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 seconds timeout

    try {
      const response = await fetch(`${this.baseUrl}/sessions/${sessionId}/atoms/${atomId}/question`, {
        method: 'GET',
        headers: getAuthHeaders(),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 503) {
          throw new Error('The system is processing your request. This may take longer for complex content. Please try again in a moment.');
        }
        throw new Error(`Failed to get next question: ${response.statusText}`);
      }

      return response.json();
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Request timed out. The content may be complex and require more processing time. Please try again.');
      }

      throw error;
    }
  }

  /**
   * Gets the next question for an atom with specific question type preference (Level 1 only)
   */
  async getNextQuestionWithType(sessionId: string, atomId: string, questionType: string): Promise<UnifiedQuestionResponse> {
    const url = new URL(`${this.baseUrl}/sessions/${sessionId}/atoms/${atomId}/question`);
    url.searchParams.append('questionType', questionType);

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to get next question with type ${questionType}: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Submits a response for an atom, automatically routed to the correct level
   */
  async submitResponse(sessionId: string, request: UnifiedSubmissionRequest): Promise<UnifiedSubmissionResponse> {
    const response = await fetch(`${this.baseUrl}/sessions/${sessionId}/responses`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Failed to submit response: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Gets recommendation for the next atom to review
   */
  async getNextAtomRecommendation(sessionId: string, currentAtomId: string): Promise<NextAtomRecommendation> {
    const response = await fetch(`${this.baseUrl}/sessions/${sessionId}/next-atom?currentAtomId=${currentAtomId}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to get next atom recommendation: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Checks if an atom is ready for review at any level
   */
  async isAtomReadyForReview(atomId: string): Promise<boolean> {
    const response = await fetch(`${this.baseUrl}/atoms/${atomId}/ready`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to check atom readiness: ${response.statusText}`);
    }

    const result = await response.json();
    return result.isReady;
  }

  /**
   * Gets atoms with their appropriate review levels for session creation
   */
  async getAtomsWithLevels(userId: string, maxAtoms: number = 20): Promise<Array<{
    atomId: string;
    title: string;
    content: string;
    currentReviewLevel: number;
    progressionStatus: string;
    canProgress: boolean;
  }>> {
    const response = await fetch(`${this.baseUrl}/users/${userId}/atoms-with-levels?maxAtoms=${maxAtoms}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to get atoms with levels: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Starts a unified review session that handles mixed levels
   */
  async startUnifiedSession(userId: string, maxAtoms: number = 20): Promise<{
    sessionId: string;
    atoms: Array<{
      atomId: string;
      title: string;
      content: string;
      currentReviewLevel: number;
      progressionStatus: string;
    }>;
    totalAtoms: number;
    estimatedTimeMinutes: number;
  }> {
    const response = await fetch(`${this.baseUrl}/sessions`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        userId,
        maxAtoms,
        sessionType: 'unified_mixed_levels'
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to start unified session: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Retrieves an existing unified session by ID
   */
  async getUnifiedSession(sessionId: string): Promise<{
    sessionId: string;
    userId: string;
    sessionType: string;
    status: string;
    createdAt: string;
    sessionDate: string;
    totalAtoms: number;
    currentAtomIndex: number;
    completedAtoms: number;
    estimatedTimeMinutes: number;
    actualTimeMinutes: number;
    atoms: Array<{
      atomId: string;
      title: string;
      content: string;
      currentReviewLevel: number;
      progressionStatus: string;
    }>;
    settings: unknown;
    atomProgress: unknown;
  }> {
    const response = await fetch(`${this.baseUrl}/sessions/${sessionId}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to get unified session: ${response.statusText}`);
    }

    return response.json();
  }
}

export const unifiedReviewService = new UnifiedReviewService();
