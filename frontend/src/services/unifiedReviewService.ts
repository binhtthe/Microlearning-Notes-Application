// Unified Review Service - Consolidated service for all review functionality
// Merges reviewService.ts, unifiedReviewApiService.ts, and unifiedReviewService.ts

import { getCurrentUserId, getAuthHeaders } from '@/utils/auth';
import { API_URL } from '@/API/URIB';
import { ExtractedAtom } from '../types/atom';
import { LevelResult } from '../types/unifiedReviewSession';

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
  currentInterval?: number;
  easeFactor?: number;
  reviewCount?: number;
  lastReviewDate?: string;
  lastReviewedToday?: string;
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

  // Enhanced Level 3 fields (from ultra-intelligent system)
  primaryQuestion?: string;        // Main question text from AI
  aiThinking?: string;            // AI's reasoning process
  approachReasoning?: string;     // Why this approach was chosen
  deepeningQuestions?: string[];  // Follow-up questions for deeper learning
  successIndicators?: string;     // What makes a good answer
  challengeLevel?: string;        // Why this question is challenging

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
  shouldRetry?: boolean;
  shouldProgress?: boolean;
  hasAchievedMastery?: boolean;
  strengths?: string[];
  areasForImprovement?: string[];
  nextSteps?: string[];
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
  additionalData?: Record<string, any>;
}

export interface GenerateQuestionRequest {
  atomId: string;
  level: number;
  questionType?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
}

// Helper function to convert ReviewAtom to ExtractedAtom
function convertReviewAtomToExtractedAtom(reviewAtom: ReviewAtom): ExtractedAtom {
  return {
    atomId: reviewAtom.atomId,
    userId: reviewAtom.userId,
    title: reviewAtom.title || reviewAtom.content?.substring(0, 50) + '...' || 'Untitled Atom',
    content: reviewAtom.content || '',
    type: reviewAtom.type || 'concept',
    importanceScore: reviewAtom.importanceScore || 0.5,
    difficultyScore: reviewAtom.difficultyScore || 0.5,
    currentInterval: reviewAtom.currentInterval || 1,
    easeFactor: reviewAtom.easeFactor || 2.5,
    reviewCount: reviewAtom.reviewCount || 0,
    lastReviewDate: reviewAtom.lastReviewDate,
    tags: reviewAtom.tags || [],
    createdAt: reviewAtom.createdAt || new Date().toISOString(),
    updatedAt: reviewAtom.updatedAt || new Date().toISOString(),
    noteId: reviewAtom.noteId,
    reviewLevel: reviewAtom.reviewLevel || 1
  };
}

// Helper function to get authentication token
function getAuthToken(): string {
  return localStorage.getItem('token') || 'test-token';
}

class UnifiedReviewService {
  /**
   * Check if there's an existing session for today without creating a new one
   * Used for button logic to determine whether to show "Start" or "Continue"
   */
  async checkForExistingSession(userId: string): Promise<{ hasSession: boolean; sessionData?: UnifiedSessionData; isPaused?: boolean }> {
    try {
      console.log('🔍 Checking for existing session for user:', userId);

      const existingSession = await this.findTodaysActiveSession(userId);

      if (existingSession) {
        // Check if session is paused by looking at the session status or other indicators
        const isPaused = existingSession.atoms?.some(atom =>
          // A session is considered "in progress" if it has attempts but isn't completed
          (atom.level1Attempts.length > 0 || atom.level2Attempts.length > 0 || atom.level3Attempts.length > 0) &&
          !atom.isCompleted
        ) || false;

        console.log('✅ Found existing session:', {
          sessionId: existingSession.sessionId,
          isPaused,
          atomsWithProgress: existingSession.atoms?.filter(a =>
            a.level1Attempts.length > 0 || a.level2Attempts.length > 0 || a.level3Attempts.length > 0
          ).length || 0
        });

        return {
          hasSession: true,
          sessionData: existingSession,
          isPaused
        };
      }

      console.log('📭 No existing session found');
      return { hasSession: false };

    } catch (error) {
      console.error('❌ Error checking for existing session:', error);
      return { hasSession: false };
    }
  }

  /**
   * Get today's active session for a user, or create one if none exists
   * This ensures only one session per day per user
   * Includes validation to ensure session atoms match expected atoms
   */
  async getTodaysSession(userId: string, maxAtoms: number = 5): Promise<UnifiedSessionData> {
    try {
      console.log('🔍 Getting or creating today\'s session for user:', userId);

      // First, try to find an existing active session for today
      const existingSession = await this.findTodaysActiveSession(userId);

      if (existingSession) {
        console.log('✅ Found existing session for today:', existingSession.sessionId);

        // Validate existing session has atoms
        if (!existingSession.atoms || existingSession.atoms.length === 0) {
          console.warn('⚠️ Existing session has no atoms, will create new session');
          // Clear the invalid session from cache
          this.clearTodaysSessionCache(userId);
          return await this.createValidatedSession(userId, maxAtoms);
        }

        return existingSession;
      }

      // No existing session found, create a new one with validation
      console.log('📝 No existing session found, creating new session for today');
      return await this.createValidatedSession(userId, maxAtoms);

    } catch (error) {
      console.error('❌ Error getting today\'s session:', error);
      throw error;
    }
  }

  /**
   * Create a new session with validation to ensure atoms are available
   */
  private async createValidatedSession(userId: string, maxAtoms: number): Promise<UnifiedSessionData> {
    try {
      console.log('🔍 Creating validated session for user:', userId);

      // Step 1: Get today's available atoms first to validate we have atoms to review
      const todayAtoms = await this.getTodayReviewAtoms(userId, maxAtoms);

      if (!todayAtoms || !todayAtoms.dueAtoms || todayAtoms.dueAtoms.length === 0) {
        console.warn('⚠️ No atoms available for review today');
        throw new Error('No atoms available for review today. Please check back later or add more content to review.');
      }

      console.log('✅ Validated atoms available for session:', todayAtoms.dueAtoms.length);

      // Step 2: Create the session
      const sessionData = await this.startUnifiedSession(userId, maxAtoms);

      // Step 3: Validate the created session has atoms
      if (!sessionData.atoms || sessionData.atoms.length === 0) {
        console.error('❌ Created session has no atoms, this should not happen');
        throw new Error('Failed to create session with atoms. Please try again.');
      }

      // Step 4: Log validation info for debugging
      console.log('🔍 Session validation:', {
        expectedAtoms: todayAtoms.dueAtoms.length,
        sessionAtoms: sessionData.atoms.length,
        sessionId: sessionData.sessionId
      });

      // Step 5: Validate that session atoms are reasonable (not empty content)
      const invalidAtoms = sessionData.atoms.filter(atom =>
        !atom.title || atom.title.trim() === '' ||
        !atom.content || atom.content.trim() === ''
      );

      if (invalidAtoms.length > 0) {
        console.warn('⚠️ Session contains atoms with missing title or content:', invalidAtoms.length);
        // Don't fail the session, but log for debugging
      }

      console.log('✅ Session validation passed');
      return sessionData;

    } catch (error) {
      console.error('❌ Error creating validated session:', error);
      throw error;
    }
  }

  /**
   * Clear today's session cache (useful when session is completed or for testing)
   */
  clearTodaysSessionCache(userId: string): void {
    const todayKey = `unified_session_${userId}_${new Date().toDateString()}`;
    localStorage.removeItem(todayKey);
    console.log('🗑️ Cleared today\'s session cache for user:', userId);
  }

  /**
   * Find an existing active session for today
   * Enhanced version that doesn't rely solely on localStorage
   */
  async findTodaysActiveSession(userId: string): Promise<UnifiedSessionData | null> {
    try {
      console.log('🔍 Looking for existing active session for user:', userId);

      // Step 1: Check localStorage for today's session (fast path)
      const todayKey = `unified_session_${userId}_${new Date().toDateString()}`;
      let cachedSessionId: string | null = null;

      try {
        const cachedSessionData = localStorage.getItem(todayKey);
        if (cachedSessionData) {
          const sessionInfo = JSON.parse(cachedSessionData);
          cachedSessionId = sessionInfo.sessionId;
          console.log('📋 Found cached session ID:', cachedSessionId);
        }
      } catch (localStorageError) {
        console.warn('⚠️ localStorage unavailable or corrupted, will query backend directly:', localStorageError);
      }

      // Step 2: If we have a cached session ID, verify it's still active
      if (cachedSessionId) {
        const sessionData = await this.verifySessionExists(cachedSessionId);
        if (sessionData) {
          console.log('✅ Cached session is still active');
          return sessionData;
        } else {
          console.log('📝 Cached session is no longer active, removing from cache');
          try {
            localStorage.removeItem(todayKey);
          } catch (e) {
            // Ignore localStorage errors
          }
        }
      }

      // Step 3: No valid cached session, query backend for today's sessions
      // This is critical for detecting paused sessions that aren't in localStorage
      console.log('🔍 No valid cached session, querying backend for existing sessions');

      try {
        // Use the backend's session creation endpoint which will return existing sessions
        // if they exist (including paused ones) instead of creating new ones
        const sessionData = await this.startUnifiedSession(userId, 5);

        // Check if this is an existing session (not a newly created one)
        // We can detect this by checking if the session has existing progress
        if (sessionData.atoms && sessionData.atoms.some(atom =>
          atom.level1Attempts.length > 0 ||
          atom.level2Attempts.length > 0 ||
          atom.level3Attempts.length > 0
        )) {
          console.log('✅ Found existing session with progress via backend query:', sessionData.sessionId);

          // Cache this session for future use
          try {
            const todayKey = `unified_session_${userId}_${new Date().toDateString()}`;
            localStorage.setItem(todayKey, JSON.stringify({
              sessionId: sessionData.sessionId,
              timestamp: Date.now()
            }));
          } catch (e) {
            // Ignore localStorage errors
          }

          return sessionData;
        } else {
          console.log('📝 Backend returned new session, no existing session found');
          return null;
        }
      } catch (error) {
        console.error('❌ Error querying backend for existing sessions:', error);
        return null;
      }

    } catch (error) {
      console.error('❌ Error finding today\'s session:', error);
      return null;
    }
  }

  /**
   * Verify if a session exists and is still active
   */
  private async verifySessionExists(sessionId: string): Promise<UnifiedSessionData | null> {
    try {
      console.log('🔍 Verifying session exists:', sessionId);

      const response = await fetch(`${API_URL}/reviews/unified/sessions/${sessionId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAuthToken()}`,
        }
      });

      if (response.ok) {
        const sessionData = await response.json();
        console.log('✅ Session verification response:', sessionData);

        if (sessionData.success && sessionData.data && !sessionData.data.isSessionComplete) {
          // Convert session response to UnifiedSessionData format
          // Note: allAtoms is no longer returned from the backend to reduce payload size
          const atoms: any[] = [];

          return {
            sessionId: sessionData.data.sessionId,
            atoms,
            estimatedTimeMinutes: sessionData.data.currentQuestion?.estimatedTimeMinutes || 15
          };
        } else {
          console.log('📝 Session is completed or invalid');
          return null;
        }
      } else if (response.status === 404) {
        console.log('📭 Session not found');
        return null;
      } else {
        console.warn('⚠️ Unexpected response status:', response.status);
        return null;
      }
    } catch (error) {
      console.warn('⚠️ Error verifying session, treating as not found:', error);
      return null;
    }
  }

  /**
   * Start a unified review session
   */
  async startUnifiedSession(userId: string, maxAtoms: number = 20): Promise<UnifiedSessionData> {
    try {
      console.log('🚀 Starting unified session for user:', userId);
      console.log('🔐 User ID being sent:', userId);
      console.log('🎯 API URL:', `${API_URL}/reviews/unified/sessions`);

      // Validate user ID before sending
      if (!userId || userId.trim() === '') {
        throw new Error('Invalid user ID: cannot be empty');
      }

      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getAuthToken()}`,
      };

      console.log('📋 Request headers:', headers);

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

      console.log('📦 Request body:', requestBody);

      // Call the unified API directly
      const response = await fetch(`${API_URL}/reviews/unified/sessions`, {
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

      // Convert the response to the expected format - only use current atom since allAtoms is no longer returned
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

      const sessionData = {
        sessionId: sessionResponse.sessionId,
        atoms,
        estimatedTimeMinutes: sessionResponse.currentQuestion?.estimatedTimeMinutes || 15
      };

      // Cache the session for today to avoid creating multiple sessions
      const todayKey = `unified_session_${userId}_${new Date().toDateString()}`;
      localStorage.setItem(todayKey, JSON.stringify({
        sessionId: sessionResponse.sessionId,
        createdAt: new Date().toISOString(),
        atomCount: atoms.length
      }));

      console.log('💾 Cached session for today:', todayKey);

      return sessionData;
    } catch (error) {
      console.error('❌ Error starting unified session:', error);

      // Fallback: try to get atoms directly from the backend
      console.log('🔄 Falling back to direct atom retrieval...');
      try {
        const fallbackAtoms = await this.getAtomsWithLevels(userId, maxAtoms);

        return {
          sessionId: `fallback-${Date.now()}`,
          atoms: fallbackAtoms.map(atom => ({
            atomId: atom.atomId,
            title: atom.title,
            content: atom.content,
            currentReviewLevel: atom.currentReviewLevel,
            noteId: undefined,
            noteTitle: 'Unknown',
            difficultyScore: 0.5,
            importanceScore: 0.5
          })),
          estimatedTimeMinutes: Math.max(fallbackAtoms.length * 2, 5)
        };
      } catch (fallbackError) {
        console.error('❌ Fallback also failed:', fallbackError);
        throw error;
      }
    }
  }

  /**
   * Get atoms with their progression levels
   */
  async getAtomsWithLevels(userId: string, maxAtoms: number = 20): Promise<AtomWithLevels[]> {
    try {
      console.log('🎯 Getting atoms with levels for user:', userId);
      console.log('🔐 User ID for atoms request:', userId);

      // Validate user ID
      if (!userId || userId.trim() === '') {
        throw new Error('Invalid user ID for getting atoms: cannot be empty');
      }

      // Use getTodaysSession to get or reuse existing session instead of creating new ones
      console.log('� Getting today\'s session to get atoms...');

      const sessionData = await this.getTodaysSession(userId, maxAtoms);
      console.log('✅ Got session data:', sessionData);

      // Extract atoms from the session data
      const atomsWithLevels: AtomWithLevels[] = [];

      if (sessionData.atoms && sessionData.atoms.length > 0) {
        // Use all atoms from the session
        sessionData.atoms.forEach((atom: any) => {
          atomsWithLevels.push({
            atomId: atom.atomId,
            title: atom.title || 'Untitled Atom',
            content: atom.content || '',
            currentReviewLevel: atom.currentReviewLevel || 1,
            progressionStatus: 'ReadyForReview',
            canProgress: true,
            noteId: atom.noteId,
            noteTitle: atom.noteTitle,
            difficultyScore: atom.difficultyScore,
            importanceScore: atom.importanceScore
          });
        });
      }

      console.log('✅ Retrieved atoms with levels:', atomsWithLevels.length);
      return atomsWithLevels;
    } catch (error) {
      console.error('❌ Error getting atoms with levels:', error);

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
      const response = await fetch(`${API_URL}/atoms/${atomId}/progression`, {
        method: 'GET',
        headers: getAuthHeaders(),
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
        currentUserId = userId || getCurrentUserId();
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
        currentInterval: 1,
        easeFactor: 2.5,
        reviewCount: 0,
        lastReviewDate: undefined,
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
        currentUserId = userId || getCurrentUserId();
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
        currentInterval: 1,
        easeFactor: 2.5,
        reviewCount: 0,
        lastReviewDate: undefined,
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
        estimatedTime: responseData.estimatedReviewTimeMinutes,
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
   * Get today's review atoms without creating a session (read-only)
   * This is used for displaying atoms on home page and review page before starting a session
   */
  async getTodayReviewAtoms(userId?: string, maxAtoms: number = 15): Promise<GetDueReviewsResponse | null> {
    try {
      // Get userId from token if not provided
      let currentUserId: string;
      try {
        currentUserId = userId || getCurrentUserId();
        console.log('✅ Successfully got user ID for today\'s atoms:', currentUserId);
      } catch (authError) {
        console.warn('❌ Authentication required for fetching today\'s atoms:', authError);
        return null;
      }

      if (!currentUserId) {
        console.warn('❌ No user ID available for fetching today\'s atoms');
        return null;
      }

      console.log('📡 Fetching today\'s review atoms (read-only)');
      console.log('🔐 User ID:', currentUserId);
      console.log('📊 Limit:', maxAtoms);

      // Call the new backend endpoint that doesn't create a session
      const response = await fetch(`${API_URL}/reviews/today?userId=${encodeURIComponent(currentUserId)}&maxAtoms=${maxAtoms}`, {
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
      console.log('✅ Successfully fetched today\'s atoms:', result);

      if (result.success && result.data) {
        console.log('📊 Today\'s atoms metadata:', {
          totalCount: result.data.totalCount,
          dueAtomsCount: result.data.dueAtoms?.length || 0,
          estimatedTime: result.data.estimatedReviewTimeMinutes,
          level1Count: result.data.level1Count,
          level2Count: result.data.level2Count,
          level3Count: result.data.level3Count
        });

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
  async startReviewSession(userId?: string, maxAtoms: number = 20): Promise<{ sessionId: string; atomsToReview: ExtractedAtom[]; estimatedTimeMinutes: number }> {
    try {
      const currentUserId = userId || getCurrentUserId();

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
        currentInterval: 1,
        easeFactor: 2.5,
        reviewCount: 0,
        lastReviewDate: undefined,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        noteId: atom.noteId,
        reviewLevel: atom.currentReviewLevel
      }));

      return {
        sessionId: unifiedSessionData.sessionId,
        atomsToReview,
        estimatedTimeMinutes: unifiedSessionData.estimatedTimeMinutes
      };
    } catch (error) {
      console.error('❌ Error starting unified review session:', error);
      throw error;
    }
  }

  /**
   * Get atoms with their progression levels for unified session creation
   */
  async getAtomsWithProgression(userId?: string, maxAtoms: number = 20): Promise<Array<{
    atomId: string;
    title: string;
    content: string;
    currentReviewLevel: number;
    progressionStatus: string;
    canProgress: boolean;
  }>> {
    try {
      const currentUserId = userId || getCurrentUserId();

      if (!currentUserId) {
        throw new Error('No user ID available for getting atoms with progression');
      }

      console.log('🎯 Getting atoms with progression levels for user:', currentUserId);

      // Use the unified review service to get atoms with their levels
      const atomsWithLevels = await this.getAtomsWithLevels(currentUserId, maxAtoms);

      console.log('✅ Retrieved atoms with progression levels:', atomsWithLevels.length);

      return atomsWithLevels;
    } catch (error) {
      console.error('❌ Error getting atoms with progression:', error);

      // Fallback to regular due atoms without progression info
      console.log('🔄 Falling back to regular due atoms...');
      try {
        const dueAtoms = await this.getScheduledAtoms(userId);
        return dueAtoms.map(atom => ({
          atomId: atom.atomId,
          title: atom.title,
          content: atom.content,
          currentReviewLevel: atom.reviewLevel || 1,
          progressionStatus: 'ReadyForReview',
          canProgress: true
        }));
      } catch (fallbackError) {
        console.error('❌ Fallback also failed:', fallbackError);
        return [];
      }
    }
  }

  /**
   * Submit level result for an atom in a session
   */
  async submitLevelResult(sessionId: string, atomId: string, level: number, result: LevelResult): Promise<void> {
    try {
      console.log('Submitting level result:', { sessionId, atomId, level, result });

      const requestBody = {
        AtomId: atomId,
        ResponseData: {
          SuccessRating: result.score / 100, // Convert percentage to 0-1 scale
          ResponseTimeMs: result.timeSpent * 1000, // Convert seconds to milliseconds
          ConfidenceLevel: result.passed ? 0.8 : 0.3,
          DifficultyPerceived: level / 3, // Convert level to 0-1 scale
          ReviewMethod: `level-${level}`,
          Notes: result.gaveUp ? 'User gave up' : 'Completed'
        }
      };

      const response = await fetch(`${API_URL}/reviews/sessions/${sessionId}/responses`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API error response:', errorText);
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`);
      }

      const apiResponse: ApiResponse<{ success: boolean }> = await response.json();

      if (!apiResponse.success) {
        throw new Error(apiResponse.error || 'Failed to submit level result');
      }

      console.log('Level result submitted successfully:', apiResponse.data);
    } catch (error) {
      console.error('Error submitting level result:', error);
      throw error;
    }
  }

  /**
   * Complete a review session
   */
  async completeReviewSession(sessionId: string, sessionResult: { totalAtoms: number; completedAtoms: number; averageScore: number }): Promise<void> {
    try {
      console.log('Completing review session:', sessionId);

      const response = await fetch(`${API_URL}/reviews/sessions/${sessionId}/end`, {
        method: 'PUT',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sessionResult: sessionResult
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API error response:', errorText);
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`);
      }

      const apiResponse: ApiResponse<{ success: boolean }> = await response.json();

      if (!apiResponse.success) {
        throw new Error(apiResponse.error || 'Failed to complete review session');
      }

      console.log('Review session completed successfully:', apiResponse.data);
    } catch (error) {
      console.error('Error completing review session:', error);
      throw error;
    }
  }

  /**
   * Get review statistics for the user
   */
  async getReviewStats(userId?: string): Promise<ReviewStats> {
    try {
      // Get real data from API
      const metadata = await this.getDueReviewsWithMetadata(userId);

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

      // Calculate stats from real API data
      const now = new Date();
      const overdue = metadata.dueAtoms.filter(() => {
        // Using priority-based algorithm - all atoms in due list are ready for review
        const dueDate = new Date(); // Current date since atoms are already filtered to be due
        return dueDate < now;
      }).length;

      const totalMastery = metadata.dueAtoms.reduce((sum, atom) => sum + (atom.easeFactor || 0), 0);
      const averageMastery = metadata.dueAtoms.length > 0 ? Math.round((totalMastery / metadata.dueAtoms.length) * 20) : 0; // Convert to percentage

      return {
        totalAtoms: metadata.totalCount,
        dueToday: metadata.dueAtoms.length,
        overdue,
        reviewStreak: 0, // TODO: Get from backend when available
        averageMastery
      };
    } catch (error) {
      console.error('Error fetching review stats:', error);
      throw error;
    }
  }

  /**
   * Get current session state and next question
   */
  async getSessionState(sessionId: string): Promise<UnifiedSessionResponse> {
    try {
      // Get authenticated user ID
      const userId = getCurrentUserId();

      const response = await fetch(`${API_URL}/reviews/unified/sessions/${sessionId}?userId=${encodeURIComponent(userId)}`, {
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
  async submitAnswer(sessionId: string, request: SubmitAnswerRequest): Promise<UnifiedSessionResponse> {
    try {
      // Get authenticated user ID
      const userId = getCurrentUserId();

      const response = await fetch(`${API_URL}/reviews/unified/sessions/${sessionId}/answers`, {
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
  async generateQuestion(sessionId: string, request: GenerateQuestionRequest): Promise<UnifiedSessionResponse> {
    try {
      // Get authenticated user ID
      const userId = getCurrentUserId();

      const response = await fetch(`${API_URL}/reviews/unified/sessions/${sessionId}/questions`, {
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
  async endSession(sessionId: string): Promise<UnifiedSessionResponse> {
    try {
      // Get authenticated user ID
      const userId = getCurrentUserId();

      const response = await fetch(`${API_URL}/reviews/unified/sessions/${sessionId}/end`, {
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


}

// Export singleton instance
export const unifiedReviewService = new UnifiedReviewService();

// Export class for testing
export { UnifiedReviewService };

// Export the service as reviewService for backward compatibility
export const reviewService = unifiedReviewService;
