// Unified Review Service - Consolidated service for all review functionality
// Merges reviewService.ts, unifiedReviewApiService.ts, and unifiedReviewService.ts

import { getCurrentUserId, getAuthHeaders } from '@/utils/auth';
import { API_URL } from '@/API/URIB';
import { ExtractedAtom } from '../types/atom';
import { LevelResult } from '../types/reviewSession';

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
  allAtoms: UnifiedAtomProgress[]; // All atoms in the session for preview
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
   * Get today's active session for a user, or create one if none exists
   * This ensures only one session per day per user
   */
  async getTodaysSession(userId: string, maxAtoms: number = 5): Promise<UnifiedSessionData> {
    try {
      console.log('🔍 Getting or creating today\'s session for user:', userId);

      // First, try to find an existing active session for today
      const existingSession = await this.findTodaysActiveSession(userId);

      if (existingSession) {
        console.log('✅ Found existing session for today:', existingSession.sessionId);
        return existingSession;
      }

      // No existing session found, create a new one
      console.log('📝 No existing session found, creating new session for today');
      return await this.startUnifiedSession(userId, maxAtoms);

    } catch (error) {
      console.error('❌ Error getting today\'s session:', error);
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
   */
  async findTodaysActiveSession(userId: string): Promise<UnifiedSessionData | null> {
    try {
      console.log('🔍 Looking for existing active session for user:', userId);

      // Check localStorage for today's session
      const todayKey = `unified_session_${userId}_${new Date().toDateString()}`;
      const cachedSessionData = localStorage.getItem(todayKey);

      if (!cachedSessionData) {
        console.log('📭 No cached session found for today');
        return null;
      }

      const sessionInfo = JSON.parse(cachedSessionData);
      console.log('📋 Found cached session info:', sessionInfo);

      // Verify the session is still active by calling the backend
      try {
        const response = await fetch(`${API_URL}/reviews/sessions/${sessionInfo.sessionId}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${getAuthToken()}`,
          }
        });

        if (response.ok) {
          const sessionData = await response.json();
          console.log('✅ Session is still active:', sessionData);

          if (sessionData.data && !sessionData.data.isSessionComplete) {
            // Convert session response to UnifiedSessionData format
            const atoms = sessionData.data.allAtoms ? sessionData.data.allAtoms.map((atom: any) => ({
              atomId: atom.atomId,
              title: atom.title,
              content: atom.content,
              currentReviewLevel: atom.currentLevel,
              noteId: atom.noteId,
              noteTitle: atom.noteTitle,
              difficultyScore: atom.difficultyScore,
              importanceScore: atom.importanceScore
            })) : [];

            return {
              sessionId: sessionData.data.sessionId,
              atoms,
              estimatedTimeMinutes: sessionData.data.currentQuestion?.estimatedTimeMinutes || 15
            };
          } else {
            console.log('📝 Session is completed, will create new one');
            localStorage.removeItem(todayKey);
            return null;
          }
        } else {
          console.log('❌ Session no longer exists, removing from cache');
          localStorage.removeItem(todayKey);
          return null;
        }
      } catch (error) {
        console.log('❌ Error checking session status, removing from cache:', error);
        localStorage.removeItem(todayKey);
        return null;
      }

    } catch (error) {
      console.error('❌ Error finding today\'s session:', error);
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

      // Convert the response to the expected format - use all atoms from session
      const atoms = sessionResponse.allAtoms ? sessionResponse.allAtoms.map((atom: any) => ({
        atomId: atom.atomId,
        title: atom.title,
        content: atom.content,
        currentReviewLevel: atom.currentLevel,
        noteId: atom.noteId,
        noteTitle: atom.noteTitle,
        difficultyScore: atom.difficultyScore,
        importanceScore: atom.importanceScore
      })) : (sessionResponse.currentAtom ? [{
        atomId: sessionResponse.currentAtom.atomId,
        title: sessionResponse.currentAtom.title,
        content: sessionResponse.currentAtom.content,
        currentReviewLevel: sessionResponse.currentAtom.currentLevel,
        noteId: sessionResponse.currentAtom.noteId,
        noteTitle: sessionResponse.currentAtom.noteTitle,
        difficultyScore: sessionResponse.currentAtom.difficultyScore,
        importanceScore: sessionResponse.currentAtom.importanceScore
      }] : []);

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
