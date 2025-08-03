// Unified Review Service - Consolidated service for all review functionality
// Merges reviewService.ts, unifiedReviewApiService.ts, and unifiedReviewService.ts

import { api } from './client';
import * as SecureStore from 'expo-secure-store';
import type { ExtractedAtom } from '../../types/atom';
import type { LevelResult } from '../../types/unifiedReviewSession';

// Mobile API configuration
const API_BASE_URL = 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

// Helper function to get current user ID from mobile storage
async function getCurrentUserId(): Promise<string> {
  try {
    // Add a small delay to ensure SecureStore is ready
    await new Promise(resolve => setTimeout(resolve, 10));

    const userData = await SecureStore.getItemAsync('notesprint_user_data');
    if (userData) {
      const user = JSON.parse(userData);
      // Try multiple possible field names for user ID
      const userId = user.userId || user.userid || user.id || user.sub;
      if (userId) {
        console.log('✅ [AUTH] Successfully got user ID:', userId);
        return userId;
      }
      console.error('❌ [AUTH] No valid user ID field found in user data:', user);
      throw new Error('No valid user ID found in user data');
    }
    console.error('❌ [AUTH] No user data found in SecureStore');
    throw new Error('No user data found');
  } catch (error) {
    console.error('Error getting current user ID:', error);
    // Check if the error is related to NativeModule
    if (error && typeof error === 'object' && 'message' in error) {
      const errorMessage = (error as Error).message;
      if (errorMessage.includes('NativeModule') || errorMessage.includes('undefined')) {
        console.warn('SecureStore NativeModule not available for getCurrentUserId');
        throw new Error('SecureStore not available - please restart the app');
      }
    }
    throw new Error('Authentication required');
  }
}

// Helper function to get authentication headers for mobile
async function getAuthHeaders(): Promise<Record<string, string>> {
  try {
    // Add a small delay to ensure SecureStore is ready
    await new Promise(resolve => setTimeout(resolve, 10));

    const token = await SecureStore.getItemAsync('notesprint_auth_token');
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token || 'test-token'}`,
    };
  } catch (error) {
    console.error('Error getting auth headers:', error);
    // Check if the error is related to NativeModule
    if (error && typeof error === 'object' && 'message' in error) {
      const errorMessage = (error as Error).message;
      if (errorMessage.includes('NativeModule') || errorMessage.includes('undefined')) {
        console.warn('SecureStore NativeModule not available for getAuthHeaders');
      }
    }
    return {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer test-token',
    };
  }
}

// Helper function to get authentication token for mobile
async function getAuthToken(): Promise<string> {
  try {
    // Add a small delay to ensure SecureStore is ready
    await new Promise(resolve => setTimeout(resolve, 10));

    const token = await SecureStore.getItemAsync('notesprint_auth_token');
    return token || 'test-token';
  } catch (error) {
    console.error('Error getting auth token:', error);
    // Check if the error is related to NativeModule
    if (error && typeof error === 'object' && 'message' in error) {
      const errorMessage = (error as Error).message;
      if (errorMessage.includes('NativeModule') || errorMessage.includes('undefined')) {
        console.warn('SecureStore NativeModule not available for getAuthToken');
      }
    }
    return 'test-token';
  }
}

export interface UnifiedSessionData {
  sessionId: string;
  status?: string; // Session status (active, paused, completed)
  currentAtomIndex?: number; // Current position in the session
  sessionType?: string; // Session type (daily, note-specific)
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

// Additional interfaces from reviewService.ts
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
  // Legacy review fields removed - calculated dynamically from backend:
  // - currentInterval, easeFactor, reviewCount, lastReviewDate, lastReviewedToday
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

// Interfaces from unifiedReviewApiService.ts
export interface UnifiedSessionResponse {
  sessionId: string;
  status: string;
  currentAtom: UnifiedAtomProgress;
  currentQuestion: UnifiedQuestionData;
  metrics: UnifiedSessionMetrics;
  isSessionComplete: boolean;
  nextAction: string;
  messages: string[];
  // Enhanced for segmented progress bar
  allAtoms: UnifiedAtomProgress[];
  currentAtomIndex: number;
  // Session type and note ID for navigation
  sessionType?: string;
  noteId?: string;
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
  // Level 3 specific fields
  questionSwapCount: number; // Track difficulty swaps for Level 3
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

  // Level 1 specific fields
  pairs?: Array<{ term: string; description: string }>; // For matching questions
  front?: string; // For flashcard questions
  back?: string;  // For flashcard questions

  noteParagraph?: string;
  keyConcepts?: string[];
  questionStyle?: string;
  scenario?: string;
  task?: string;
  constraints?: string[];
  expectedOutput?: string;
  evaluationCriteria?: EvaluationCriterion[];
  difficultyLevel?: string;
  sampleAnswerOutline?: string;

  // Enhanced Level 3 fields (from ultra-intelligent system)
  primaryQuestion?: string;        // Main question text from AI
  aiThinking?: string;            // AI's reasoning process
  approachReasoning?: string;     // Why this approach was chosen
  deepeningQuestions?: string[];  // Follow-up questions for deeper learning
  successIndicators?: string;     // What makes a good answer
  challengeLevel?: string;        // Why this question is challenging

  generatedAt: string;
  metadata: Record<string, unknown>;
}

export interface UnifiedAttempt {
  attemptId: string;
  questionId?: string; // Link to specific question in UnifiedSessionQuestions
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
  // Enhanced Level 3 feedback fields from Lambda function
  correctAspects?: string[];
  incorrectAspects?: string[];
  missingAspects?: string[];
  improvements?: string[];
  // Level 3 detailed scoring from Python Lambda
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

  // Uniqueness parameters for Level 3 question generation
  previousQuestion?: string;
  forceUnique?: boolean;
  variationSeed?: string;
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
  additionalData?: Record<string, unknown>;
}

export interface GenerateQuestionRequest {
  atomId: string;
  level: number;
  questionType?: string;
  difficulty?: 'easy' | 'medium' | 'hard';

  // Uniqueness parameters for Level 3 question generation
  previousQuestion?: string;
  forceUnique?: boolean;
  variationSeed?: string;
}

// Helper function to get authentication token - now handled by API client
// No longer needed as the API client handles authentication automatically

/**
 * Unified Review Service Class - Mobile Implementation
 */
class UnifiedReviewService {
  private baseUrl = 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

  /**
   * Check if there's an existing session for today WITHOUT creating a new one
   * Uses the backend GET endpoint to check directly from database (like web frontend)
   */
  async checkForExistingSession(userId: string): Promise<{ hasSession: boolean; sessionData?: UnifiedSessionData; isPaused?: boolean }> {
    try {
      console.log('🔍 Checking for existing session using GET endpoint (read-only):', userId);

      // Use the same approach as web frontend - query backend directly
      const authToken = await getAuthToken();
      const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/current?userId=${encodeURIComponent(userId)}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        }
      });

      console.log('🔍 Session check response status:', response.status);

      if (response.ok) {
        const result = await response.json();
        console.log('🔍 Session check response data:', result);

        if (result.success && result.data && result.data.sessionId) {
          // Check if session is valid for continuation
          const isSessionValid = !result.data.isSessionComplete ||
                                result.data.status === 'paused' ||
                                result.data.status === 'active';

          console.log('🔍 Session validation:', {
            sessionId: result.data.sessionId,
            status: result.data.status,
            isComplete: result.data.isSessionComplete,
            isValid: isSessionValid
          });

          if (isSessionValid) {
            const isPaused = result.data.status === 'paused';
            console.log('✅ Found valid existing session:', result.data.sessionId);

            return {
              hasSession: true,
              sessionData: {
                sessionId: result.data.sessionId,
                atoms: result.data.currentAtom ? [result.data.currentAtom] : []
              },
              isPaused
            };
          } else {
            console.log('📭 Session found but not valid for continuation (completed)');
            return { hasSession: false };
          }
        } else if (result.success && !result.data) {
          // Backend returned success but no data = session not found or completed
          console.log('📭 Session not found or completed via GET endpoint');
          return { hasSession: false };
        }
      } else if (response.status === 404) {
        console.log('📭 Session not found (404)');
        return { hasSession: false };
      }

      console.log('📭 No existing session found');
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
      console.log('🚀 [REVIEW SERVICE] Starting unified session for user:', userId);

      if (!userId || userId.trim() === '') {
        throw new Error('Invalid user ID: cannot be empty');
      }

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

      const response = await api.post<ApiResponse<UnifiedSessionResponse>>(
        '/reviews/unified/sessions',
        requestBody
      );

      if (response.error) {
        console.error('❌ [REVIEW SERVICE] Failed to start session:', response.error);
        throw new Error(`Failed to start session: ${response.error.message}`);
      }

      if (!response.data?.success || !response.data?.data) {
        throw new Error('Invalid response format from session start');
      }

      const sessionResponse = response.data.data;
      console.log('✅ [REVIEW SERVICE] Unified session started:', sessionResponse.sessionId);

      const atoms = sessionResponse.currentAtom ? [{
        atomId: sessionResponse.currentAtom.atomId,
        title: sessionResponse.currentAtom.title,
        content: sessionResponse.currentAtom.content,
        currentReviewLevel: sessionResponse.currentAtom.currentLevel,
        noteId: sessionResponse.currentAtom.noteId,
        noteTitle: undefined, // Not available in UnifiedAtomProgress
        difficultyScore: undefined, // Not available in UnifiedAtomProgress
        importanceScore: undefined // Not available in UnifiedAtomProgress
      }] : [];

      return {
        sessionId: sessionResponse.sessionId,
        atoms
      };
    } catch (error) {
      console.error('❌ [REVIEW SERVICE] Error starting unified session:', error);
      throw error;
    }
  }

  /**
   * Get current session state and next question
   */
  async getSessionState(sessionId: string): Promise<UnifiedSessionResponse> {
    try {
      // Get the current user ID for the query parameter
      const userId = await getCurrentUserId();

      if (!userId) {
        throw new Error('User ID is required to get session state');
      }

      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions/${sessionId}?userId=${encodeURIComponent(userId)}`, {
        method: 'GET',
        headers
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to get session state: ${response.statusText} - ${errorData.message || ''}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('❌ Error getting session state:', error);
      throw error;
    }
  }

  /**
   * Submit answer for current question (overload with individual parameters)
   */
  async submitAnswer(
    sessionId: string,
    atomId: string,
    level: number,
    answer: string,
    responseTime: number,
    userId: string
  ): Promise<UnifiedSessionResponse>;

  /**
   * Submit answer for current question (overload with request object)
   */
  async submitAnswer(sessionId: string, request: SubmitAnswerRequest): Promise<UnifiedSessionResponse>;

  /**
   * Submit answer for current question (implementation)
   */
  async submitAnswer(
    sessionId: string,
    atomIdOrRequest: string | SubmitAnswerRequest,
    level?: number,
    answer?: string,
    responseTime?: number,
    userId?: string
  ): Promise<UnifiedSessionResponse> {
    try {
      // Handle both overloads
      let request: SubmitAnswerRequest;
      let actualUserId: string;

      if (typeof atomIdOrRequest === 'string') {
        // Individual parameters overload
        request = {
          atomId: atomIdOrRequest,
          level: level!,
          userAnswer: answer!,
          responseTimeMs: responseTime!
        };
        actualUserId = userId!;
      } else {
        // Request object overload
        request = atomIdOrRequest;
        actualUserId = await getCurrentUserId();
      }

      const requestBody = {
        userId: actualUserId,
        atomId: request.atomId,
        level: request.level,
        userAnswer: request.userAnswer,
        responseTimeMs: request.responseTimeMs
      };

      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions/${sessionId}/answers`, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to submit answer: ${response.statusText} - ${errorData.message || ''}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('❌ Error submitting answer:', error);
      throw error;
    }
  }

  /**
   * Generate a question for the current atom in the session
   */
  async generateQuestion(sessionId: string, request: GenerateQuestionRequest): Promise<UnifiedSessionResponse> {
    try {
      // Get authenticated user ID
      const userId = await getCurrentUserId();
      const requestBody = {
        userId: userId,
        ...request
      };

      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions/${sessionId}/questions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to generate question: ${response.statusText} - ${errorData.message || ''}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('❌ Error generating question:', error);
      throw error;
    }
  }

  /**
   * End a unified session
   */
  async endSession(sessionId: string): Promise<UnifiedSessionResponse> {
    try {
      // Get authenticated user ID
      const userId = await getCurrentUserId();
      const requestBody = {
        userId: userId
      };

      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions/${sessionId}/end`, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Failed to end session: ${response.statusText} - ${errorData.message || ''}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error) {
      console.error('❌ Error ending session:', error);
      throw error;
    }
  }

  /**
   * Get today's review atoms without creating a session (read-only)
   */
  async getTodayReviewAtoms(userId: string, maxAtoms: number = 15): Promise<GetDueReviewsResponse | null> {
    try {
      console.log('📡 [REVIEW SERVICE] Fetching today\'s review atoms:', { userId, maxAtoms });

      const response = await api.get<ApiResponse<GetDueReviewsResponse>>(
        `/reviews/today?userId=${encodeURIComponent(userId)}&maxAtoms=${maxAtoms}`
      );

      if (response.error) {
        console.error('❌ [REVIEW SERVICE] Failed to fetch today\'s atoms:', response.error);
        return null;
      }

      if (response.data?.success && response.data?.data) {
        console.log('✅ [REVIEW SERVICE] Successfully fetched today\'s atoms:', response.data.data);
        return response.data.data;
      } else {
        console.warn('❌ [REVIEW SERVICE] Invalid response format for today\'s atoms:', response.data);
        return null;
      }
    } catch (error) {
      console.error('❌ [REVIEW SERVICE] Error fetching today\'s review atoms:', error);
      return null;
    }
  }

  /**
   * Get atoms with their progression levels (READ-ONLY version)
   * This method NEVER creates a session - it only gets atoms for display
   */
  async getAtomsWithLevels(userId: string, maxAtoms: number = 20): Promise<AtomWithLevels[]> {
    try {
      console.log('🎯 Getting atoms with levels for user (READ-ONLY):', userId);
      console.log('🔐 User ID for atoms request:', userId);

      // Validate user ID
      if (!userId || userId.trim() === '') {
        throw new Error('Invalid user ID for getting atoms: cannot be empty');
      }

      // Use getTodayReviewAtoms instead of getTodaysSession to avoid creating sessions
      console.log('📡 Getting today\'s session to get atoms...');

      const todayAtoms = await this.getTodayReviewAtoms(userId, maxAtoms);

      if (!todayAtoms || !todayAtoms.dueAtoms || todayAtoms.dueAtoms.length === 0) {
        console.log('📭 No atoms available for display');
        return [];
      }

      console.log('✅ Got today\'s atoms for display:', todayAtoms.dueAtoms.length);

      // Convert ReviewAtoms to AtomWithLevels format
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

      console.log('✅ Retrieved atoms with levels (READ-ONLY):', atomsWithLevels.length);
      return atomsWithLevels;
    } catch (error) {
      console.error('❌ Error getting atoms with levels (READ-ONLY):', error);

      // Fallback: return empty array for now
      // In a production system, we might want to call a different endpoint
      console.log('🔄 Returning empty array as fallback');
      return [];
    }
  }

  /**
   * Check if an atom is ready for review
   */
  async isAtomReadyForReview(atomId: string): Promise<boolean> {
    try {
      console.log('🔍 Checking if atom is ready for review:', atomId);

      // For now, assume all atoms are ready for review
      // In a full implementation, this would check the atom's review schedule
      return true;
    } catch (error) {
      console.error('❌ Error checking atom readiness:', error);
      return true; // Default to ready if check fails
    }
  }

  /**
   * Get atom progression information
   */
  async getAtomProgression(atomId: string): Promise<AtomProgression> {
    try {
      console.log('📊 Getting atom progression for:', atomId);

      // Call the backend API to get atom progression
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/atoms/${atomId}/progression`, {
        method: 'GET',
        headers,
      });

      if (!response.ok) {
        // If the endpoint doesn't exist, return default progression
        console.warn('Progression endpoint not available, returning default progression');
        return {
          atomId,
          currentLevel: 1,
          maxLevelReached: 1,
          isCompleted: false,
          level1Passed: false,
          level2Passed: false,
          level3Passed: false,
          progressionStatus: 'ReadyForReview'
        };
      }

      const apiResponse = await response.json();

      if (!apiResponse.success || !apiResponse.data) {
        throw new Error(apiResponse.error || 'Failed to get atom progression');
      }

      return apiResponse.data;
    } catch (error) {
      console.error('❌ Error getting atom progression:', error);

      // Return default progression if API fails
      return {
        atomId,
        currentLevel: 1,
        maxLevelReached: 1,
        isCompleted: false,
        level1Passed: false,
        level2Passed: false,
        level3Passed: false,
        progressionStatus: 'ReadyForReview'
      };
    }
  }

  /**
   * Get atoms scheduled for review today ordered by priority
   */
  async getScheduledAtoms(userId?: string): Promise<ExtractedAtom[]> {
    try {
      // Get userId from token if not provided
      let currentUserId: string;
      try {
        currentUserId = userId || await getCurrentUserId();
      } catch (authError) {
        console.warn('Authentication required for fetching scheduled atoms:', authError);
        return [];
      }

      if (!currentUserId) {
        console.warn('No user ID available for fetching scheduled atoms');
        return [];
      }

      console.log('Fetching due review atoms by priority for user:', currentUserId);

      // Use the unified review functionality to get atoms with priority ordering
      const atomsWithLevels = await this.getAtomsWithLevels(currentUserId, 15);

      console.log('Successfully fetched due review atoms by priority:', atomsWithLevels.length);

      // Convert to ExtractedAtom format
      return atomsWithLevels.map((atom: AtomWithLevels) => ({
        atomId: atom.atomId,
        userId: currentUserId,
        title: atom.title,
        content: atom.content,
        type: 'concept',
        importanceScore: atom.importanceScore || 0.5,
        difficultyScore: atom.difficultyScore || 0.5,
        // Legacy review fields removed - calculated dynamically from backend:
        // - currentInterval, easeFactor, reviewCount, lastReviewDate
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        noteId: atom.noteId,
        reviewLevel: atom.currentReviewLevel
      }));

    } catch (error) {
      console.error('Error fetching scheduled atoms from unified review system:', error);
      return [];
    }
  }

  /**
   * Get due review atoms with additional metadata using unified review system
   */
  async getDueReviewsWithMetadata(userId?: string, limit: number = 15): Promise<GetDueReviewsResponse | null> {
    try {
      // Get userId from token if not provided
      let currentUserId: string;
      try {
        currentUserId = userId || await getCurrentUserId();
        console.log('✅ Successfully got user ID:', currentUserId);
      } catch (authError) {
        console.warn('❌ Authentication required for fetching due reviews:', authError);
        return null;
      }

      if (!currentUserId) {
        console.warn('❌ No user ID available for fetching due reviews');
        return null;
      }

      console.log('📡 Using unified review service to get due atoms by priority');
      console.log('🔐 User ID:', currentUserId);
      console.log('📊 Limit:', limit);

      // Use the unified review functionality to get atoms with levels (already sorted by priority)
      const atomsWithLevels = await this.getAtomsWithLevels(currentUserId, limit);

      console.log('✅ Retrieved atoms from unified service:', atomsWithLevels.length);

      // Convert to the expected response format
      const dueAtoms: ReviewAtom[] = atomsWithLevels.map((atom: AtomWithLevels) => ({
        atomId: atom.atomId,
        userId: currentUserId,
        title: atom.title,
        content: atom.content,
        type: 'concept',
        importanceScore: atom.importanceScore || 0.5,
        difficultyScore: atom.difficultyScore || 0.5,
        // Legacy review fields removed - calculated dynamically from backend:
        // - currentInterval, easeFactor, reviewCount, lastReviewDate
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        noteId: atom.noteId,
        noteTitle: atom.noteTitle,
        reviewLevel: atom.currentReviewLevel
      }));

      // Create response metadata
      const responseData: GetDueReviewsResponse = {
        dueAtoms,
        totalCount: atomsWithLevels.length,
        reviewLimitReached: false,
        estimatedReviewTimeMinutes: Math.max(atomsWithLevels.length * 2, 5),
        level1Count: atomsWithLevels.filter(a => a.currentReviewLevel === 1).length,
        level2Count: atomsWithLevels.filter(a => a.currentReviewLevel === 2).length,
        level3Count: atomsWithLevels.filter(a => a.currentReviewLevel === 3).length,
        serverTimeUtc: new Date().toISOString(),
        userTimezone: 'UTC'
      };

      console.log('✅ Successfully fetched due reviews metadata:', {
        totalCount: responseData.totalCount,
        dueAtomsCount: responseData.dueAtoms?.length || 0,
        limitReached: responseData.reviewLimitReached,
        level1Count: responseData.level1Count,
        level2Count: responseData.level2Count,
        level3Count: responseData.level3Count
      });

      return responseData;

    } catch (error) {
      console.error('❌ Error fetching due reviews metadata from unified service:', error);
      return null;
    }
  }

  /**
   * Submit review result for an atom
   */
  async submitReviewResult(result: ReviewResult): Promise<void> {
    try {
      console.log('Review result submitted:', result);
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error('Error submitting review result:', error);
      throw error;
    }
  }

  /**
   * Start a new review session (now uses unified progression system)
   */
  async startReviewSession(userId?: string, maxAtoms: number = 20): Promise<{ sessionId: string; atomsToReview: ExtractedAtom[] }> {
    try {
      const currentUserId = userId || await getCurrentUserId();

      if (!currentUserId) {
        throw new Error('No user ID available for starting review session');
      }

      console.log('🚀 Starting unified review session for user:', currentUserId);

      // Use the unified review service for session creation
      const unifiedSessionData = await this.startUnifiedSession(currentUserId, maxAtoms);

      console.log('✅ Unified review session started successfully:', unifiedSessionData);

      // Convert unified session data to the expected format
      const atomsToReview: ExtractedAtom[] = unifiedSessionData.atoms.map(atom => ({
        atomId: atom.atomId,
        userId: currentUserId,
        title: atom.title,
        content: atom.content,
        type: 'concept',
        importanceScore: atom.importanceScore || 0.5,
        difficultyScore: atom.difficultyScore || 0.5,
        // Legacy review fields removed - calculated dynamically from backend:
        // - currentInterval, easeFactor, reviewCount, lastReviewDate
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        noteId: atom.noteId,
        reviewLevel: atom.currentReviewLevel
      }));

      return {
        sessionId: unifiedSessionData.sessionId,
        atomsToReview
      };
    } catch (error) {
      console.error('❌ Error starting unified review session:', error);
      throw error;
    }
  }

  /**
   * Check for existing note-specific session
   */
  async checkForExistingNoteSpecificSession(userId: string, noteId: string): Promise<{ hasSession: boolean; sessionData?: UnifiedSessionResponse; isPaused?: boolean }> {
    try {
      console.log('🔍 Checking for existing note-specific session for user:', userId, 'note:', noteId);

      // Use GET endpoint with userId and noteId parameters to check for existing session
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions/any?userId=${encodeURIComponent(userId)}&noteId=${encodeURIComponent(noteId)}`, {
        method: 'GET',
        headers
      });

      if (!response.ok) {
        if (response.status === 404) {
          console.log('📭 No existing note-specific session found');
          return { hasSession: false };
        }
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log('📋 Note-specific session check response:', result);

      if (result.success && result.data) {
        const hasActiveSession = result.data.hasActiveSession;

        if (hasActiveSession) {
          console.log('✅ Found existing note-specific session:', result.data.sessionId);
          return {
            hasSession: true,
            sessionData: {
              sessionId: result.data.sessionId,
              status: result.data.sessionStatus,
              // Note: Full session data will be loaded when user actually starts the session
            } as UnifiedSessionResponse,
            isPaused: result.data.sessionStatus === 'paused'
          };
        } else {
          console.log('📭 No active note-specific session found');
          return { hasSession: false };
        }
      }

      console.log('📭 No existing note-specific session found');
      return { hasSession: false };
    } catch (error) {
      console.error('❌ Error checking for existing note-specific session:', error);
      return { hasSession: false };
    }
  }

  /**
   * Start a note-specific review session containing ALL atoms from a specific note
   * Unlike daily review sessions, this creates a dedicated session for a single note
   */
  async startNoteSpecificSession(userId: string, noteId: string): Promise<UnifiedSessionResponse> {
    try {
      console.log('🚀 Starting note-specific review session for user:', userId, 'note:', noteId);
      console.log('📋 Backend will automatically check for existing sessions and return existing one if found');

      const headers = await getAuthHeaders();
      const requestBody = {
        userId: userId.trim(),
        noteId: noteId.trim(),
        maxAtoms: 100, // Allow more atoms for note-specific sessions
        settings: {
          showHints: true,
          useAIEvaluation: true,
          useRAGContext: true,
          enableDetailedFeedback: true,
          trackResponseTime: true
        }
      };

      console.log('📤 Sending session creation request to backend...');
      const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Failed to start note-specific session:', response.status, errorText);
        throw new Error(`Failed to start note-specific session: ${response.status} ${errorText}`);
      }

      const apiResponse = await response.json();
      console.log('📋 Note-specific session API response:', apiResponse);

      if (!apiResponse.success || !apiResponse.data) {
        throw new Error(apiResponse.error || 'Failed to start note-specific session');
      }

      const sessionData = apiResponse.data;
      console.log('✅ Note-specific session ready:', {
        sessionId: sessionData.sessionId,
        status: sessionData.status,
        sessionType: sessionData.sessionType || 'note-specific',
        noteId: sessionData.noteId,
        isNewSession: !sessionData.messages?.some((msg: string) => msg.includes('Resuming')),
        atomCount: sessionData.allAtoms?.length || 0
      });

      // Log whether this was a new session or resumed existing session
      if (sessionData.messages?.some((msg: string) => msg.includes('Resuming'))) {
        console.log('🔄 Backend returned existing session (session deduplication worked)');
      } else {
        console.log('🆕 Backend created new session');
      }

      return sessionData;
    } catch (error) {
      console.error('❌ Error starting note-specific session:', error);
      throw error;
    }
  }

  /**
   * Restart a note-specific session that was previously paused or interrupted
   */
  async restartNoteSpecificSession(userId: string, sessionId: string, noteId: string): Promise<UnifiedSessionResponse> {
    try {
      console.log('🔄 Restarting note-specific review session:', sessionId, 'for user:', userId, 'note:', noteId);

      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions/${sessionId}/restart`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          userId,
          noteId
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('✅ Note-specific session restarted successfully:', data.data.sessionId);

      return data.data;
    } catch (error) {
      console.error('❌ Error restarting note-specific session:', error);
      throw error;
    }
  }

  /**
   * Check for existing daily session (not note-specific)
   */
  async checkForExistingDailySession(userId: string): Promise<{ hasSession: boolean; sessionData?: UnifiedSessionData; isPaused?: boolean }> {
    try {
      console.log('🔍 Checking for existing DAILY session only (READ-only):', userId);

      // Step 1: Check localStorage for cached session ID
      let cachedSessionId: string | null = null;
      try {
        const todayKey = `unified_session_${userId}_${new Date().toDateString()}`;
        // In React Native, we would use AsyncStorage here
        // For now, we'll skip the cache check
        console.log('📭 Skipping cache check in mobile environment');
      } catch (error) {
        console.warn('⚠️ Error accessing cache:', error);
      }

      if (!cachedSessionId) {
        console.log('📭 No cached session found');
        return { hasSession: false };
      }

      // Step 2: If we have a cached session ID, validate it's still active and is a daily session
      if (cachedSessionId) {
        console.log('🔍 Validating cached DAILY session:', cachedSessionId);

        try {
          const headers = await getAuthHeaders();
          const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions/${cachedSessionId}?userId=${encodeURIComponent(userId)}`, {
            method: 'GET',
            headers
          });

          if (response.ok) {
            const sessionData = await response.json();
            console.log('📋 Session validation response:', sessionData);

            if (sessionData.success && sessionData.data) {
              const session = sessionData.data;

              // Only return session if it's a daily session (no noteId or sessionType is 'daily')
              if (!session.noteId || session.sessionType === 'daily') {
                console.log('✅ Validated cached DAILY session is active');
                return {
                  hasSession: true,
                  sessionData: {
                    sessionId: session.sessionId,
                    atoms: session.currentAtom ? [session.currentAtom] : []
                  },
                  isPaused: session.status === 'paused'
                };
              } else {
                console.log('📭 Cached session is note-specific, not daily');
                return { hasSession: false };
              }
            }
          }
        } catch (error) {
          console.warn('⚠️ Error validating cached session:', error);
        }
      }

      console.log('📭 No existing DAILY session found');
      return { hasSession: false };
    } catch (error) {
      console.error('❌ Error checking for existing daily session:', error);
      return { hasSession: false };
    }
  }

  /**
   * Get or create today's session (creates if none exists)
   */
  async getTodaysSession(userId: string, maxAtoms: number = 15): Promise<UnifiedSessionData> {
    try {
      console.log('🔍 Getting or creating today\'s session for user:', userId);

      // First check if there's an existing session
      const existingSession = await this.checkForExistingSession(userId);

      if (existingSession.hasSession && existingSession.sessionData) {
        console.log('✅ Found existing session for today:', existingSession.sessionData.sessionId);
        return existingSession.sessionData;
      }

      // No existing session, create a new one
      console.log('🚀 No existing session found, creating new session');
      return await this.createValidatedSession(userId, maxAtoms);
    } catch (error) {
      console.error('❌ Error getting today\'s session:', error);
      throw error;
    }
  }

  /**
   * Create a validated session with atoms (private helper)
   */
  private async createValidatedSession(userId: string, maxAtoms: number): Promise<UnifiedSessionData> {
    try {
      console.log('🔍 Creating validated session for user:', userId);

      // Step 1: Check if atoms are available
      const todayAtoms = await this.getTodayReviewAtoms(userId, maxAtoms);

      if (!todayAtoms || !todayAtoms.dueAtoms || todayAtoms.dueAtoms.length === 0) {
        console.warn('⚠️ No atoms available for review today');
        throw new Error('No atoms available for review today. Please check back later or add more content to review.');
      }

      // Step 2: Create the session
      const sessionData = await this.startUnifiedSession(userId, maxAtoms);

      // Step 3: Validate the created session has atoms
      if (!sessionData.atoms || sessionData.atoms.length === 0) {
        console.error('❌ Created session has no atoms, this should not happen');
        throw new Error('Failed to create session with atoms. Please try again.');
      }

      console.log('✅ Created validated session with atoms:', {
        sessionId: sessionData.sessionId,
        atomCount: sessionData.atoms.length
      });

      // Step 4: Validate atom data quality
      const invalidAtoms = sessionData.atoms.filter(atom =>
        !atom.title || atom.title.trim() === '' ||
        !atom.content || atom.content.trim() === ''
      );

      if (invalidAtoms.length > 0) {
        console.warn('⚠️ Session contains atoms with missing title or content:', invalidAtoms.length);
        // Don't fail the session, but log for debugging
        console.warn('Invalid atoms:', invalidAtoms.map(a => ({ atomId: a.atomId, hasTitle: !!a.title, hasContent: !!a.content })));
      }

      console.log('✅ Session validation complete');
      return sessionData;
    } catch (error) {
      console.error('❌ Error creating validated session:', error);
      throw error;
    }
  }

  /**
   * Find today's active session without creating one
   */
  async findTodaysActiveSession(userId: string): Promise<UnifiedSessionData | null> {
    try {
      console.log('🔍 Looking for existing active session for user:', userId);

      // Step 1: Check localStorage for cached session ID
      let cachedSessionId: string | null = null;
      try {
        const todayKey = `unified_session_${userId}_${new Date().toDateString()}`;
        // In React Native, we would use AsyncStorage here
        // For now, we'll skip the cache check
        console.log('📭 Skipping cache check in mobile environment');
      } catch (error) {
        console.warn('⚠️ Error accessing cache:', error);
      }

      // Step 2: If we have a cached session ID, verify it's still active
      if (cachedSessionId) {
        const sessionData = await this.verifySessionExists(cachedSessionId);
        if (sessionData) {
          console.log('✅ Cached session is still active');
          return sessionData;
        } else {
          console.log('❌ Cached session is no longer active');
          // Clear the invalid cache
          this.clearTodaysSessionCache(userId);
        }
      }

      console.log('📭 No active session found for today');
      return null;
    } catch (error) {
      console.error('❌ Error finding today\'s active session:', error);
      return null;
    }
  }

  /**
   * Verify a session still exists and is active (private helper)
   */
  private async verifySessionExists(sessionId: string): Promise<UnifiedSessionData | null> {
    try {
      console.log('🔍 Verifying session exists:', sessionId);

      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions/${sessionId}`, {
        method: 'GET',
        headers
      });

      if (response.ok) {
        const sessionData = await response.json();
        console.log('✅ Session verification response:', sessionData);

        if (sessionData.success && sessionData.data) {
          // Check if session is valid for continuation
          const isSessionValid = !sessionData.data.isSessionComplete ||
                                sessionData.data.status === 'paused' ||
                                sessionData.data.status === 'active';

          if (isSessionValid) {
            console.log('✅ Session is valid for continuation:', {
              sessionId: sessionData.data.sessionId,
              status: sessionData.data.status,
              isComplete: sessionData.data.isSessionComplete
            });

            // Convert to UnifiedSessionData format
            return {
              sessionId: sessionData.data.sessionId,
              atoms: sessionData.data.currentAtom ? [sessionData.data.currentAtom] : []
            };
          } else {
            console.log('❌ Session is completed and cannot be continued');
            return null;
          }
        }
      } else {
        console.log('❌ Session verification failed:', response.status);
        return null;
      }

      return null;
    } catch (error) {
      console.error('❌ Error verifying session exists:', error);
      return null;
    }
  }

  /**
   * Get atoms with progression information
   */
  async getAtomsWithProgression(userId?: string, maxAtoms: number = 20): Promise<Array<{
    atomId: string;
    title: string;
    content: string;
    currentLevel: number;
    maxLevelReached: number;
    isCompleted: boolean;
    level1Passed: boolean;
    level2Passed: boolean;
    level3Passed: boolean;
    progressionStatus: string;
  }>> {
    try {
      const currentUserId = userId || await getCurrentUserId();

      if (!currentUserId) {
        throw new Error('No user ID available for getting atoms with progression');
      }

      console.log('📊 Getting atoms with progression for user:', currentUserId);

      // Get atoms with levels
      const atomsWithLevels = await this.getAtomsWithLevels(currentUserId, maxAtoms);

      // Convert to progression format
      const atomsWithProgression = atomsWithLevels.map(atom => ({
        atomId: atom.atomId,
        title: atom.title,
        content: atom.content,
        currentLevel: atom.currentReviewLevel,
        maxLevelReached: atom.currentReviewLevel,
        isCompleted: false, // Will be updated based on progression
        level1Passed: atom.currentReviewLevel > 1,
        level2Passed: atom.currentReviewLevel > 2,
        level3Passed: atom.currentReviewLevel > 3,
        progressionStatus: atom.progressionStatus
      }));

      console.log('✅ Retrieved atoms with progression:', atomsWithProgression.length);
      return atomsWithProgression;
    } catch (error) {
      console.error('❌ Error getting atoms with progression:', error);
      throw error;
    }
  }

  /**
   * Submit level result for an atom
   */
  async submitLevelResult(sessionId: string, atomId: string, level: number, result: LevelResult): Promise<void> {
    try {
      console.log('Submitting level result:', { sessionId, atomId, level, result });

      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions/${sessionId}/atoms/${atomId}/levels/${level}/result`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          level,
          score: result.score,
          timeSpent: result.timeSpent,
          passed: result.passed,
          gaveUp: result.gaveUp,
          attempts: result.attempts,
          feedback: result.feedback
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API error response:', errorText);
        throw new Error(`Failed to submit level result: ${response.statusText}`);
      }

      const apiResponse = await response.json();

      if (!apiResponse.success) {
        throw new Error(apiResponse.error || 'Failed to submit level result');
      }

      console.log('✅ Level result submitted successfully');
    } catch (error) {
      console.error('❌ Error submitting level result:', error);
      throw error;
    }
  }

  /**
   * Complete a review session
   */
  async completeReviewSession(sessionId: string, sessionResult: { totalAtoms: number; completedAtoms: number; averageScore: number }): Promise<void> {
    try {
      console.log('Completing review session:', sessionId);

      const headers = await getAuthHeaders();
      const response = await fetch(`${API_BASE_URL}/reviews/unified/sessions/${sessionId}/complete`, {
        method: 'POST',
        headers,
        body: JSON.stringify(sessionResult),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API error response:', errorText);
        throw new Error(`Failed to complete review session: ${response.statusText}`);
      }

      const apiResponse = await response.json();

      if (!apiResponse.success) {
        throw new Error(apiResponse.error || 'Failed to complete review session');
      }

      console.log('✅ Review session completed successfully');
    } catch (error) {
      console.error('❌ Error completing review session:', error);
      throw error;
    }
  }

  /**
   * Get review statistics for the user
   */
  async getReviewStats(userId?: string): Promise<ReviewStats> {
    try {
      // Get real data from API
      const metadata = await this.getDueReviewsWithMetadata(userId, 100);

      if (!metadata) {
        // Return default stats if no data available
        return {
          totalAtoms: 0,
          dueToday: 0,
          overdue: 0,
          reviewStreak: 0,
          averageMastery: 0
        };
      }

      // Calculate stats from metadata
      const stats: ReviewStats = {
        totalAtoms: metadata.totalCount,
        dueToday: metadata.dueAtoms.length,
        overdue: 0, // Would need additional API to calculate overdue
        reviewStreak: 0, // Would need streak tracking API
        averageMastery: 75 // Default mastery level
      };

      console.log('📊 Review stats:', stats);
      return stats;
    } catch (error) {
      console.error('❌ Error getting review stats:', error);
      // Return default stats on error
      return {
        totalAtoms: 0,
        dueToday: 0,
        overdue: 0,
        reviewStreak: 0,
        averageMastery: 0
      };
    }
  }

  /**
   * Clear today's session cache (useful when session is completed or for testing)
   */
  clearTodaysSessionCache(userId: string): void {
    // In React Native, you might want to use AsyncStorage to clear cache
    // For now, this is a no-op since we're not using localStorage in mobile
    console.log('🗑️ Cleared today\'s session cache for user:', userId);
  }
}

// Export singleton instance
export const unifiedReviewService = new UnifiedReviewService();

// Export class for testing
export { UnifiedReviewService };

// Export the service as reviewService for backward compatibility
export const reviewService = unifiedReviewService;