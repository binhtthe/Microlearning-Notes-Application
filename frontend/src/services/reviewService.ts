import { ExtractedAtom } from '../types/atom';
import { LevelResult } from '../types/reviewSession';
import { API_URL } from '@/API/URIB';
import { getAuthHeaders, getCurrentUserId } from '@/utils/auth';
import { unifiedReviewService } from './unifiedReviewService';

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

// Backend response interfaces - ReviewAtom objects are now camelCase (converted by JsonHelper)
// The JsonHelper.Serialize() converts PascalCase database fields to camelCase JSON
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
  lastReviewedToday?: string; // ISO date string (YYYY-MM-DD) when atom was last reviewed today
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
  noteId?: string;
  noteTitle?: string; // Add note title field from backend
  // Review level (1, 2, or 3) indicating which level this atom is due for
  reviewLevel?: number;
}

// Backend response format (camelCase - as returned by JsonHelper)
export interface GetDueReviewsResponse {
  dueAtoms: ReviewAtom[];
  totalCount: number;
  reviewLimitReached: boolean;
  estimatedReviewTimeMinutes: number;
  // nextReviewTime removed - using priority-based algorithm

  // Level breakdown for frontend display
  level1Count: number;
  level2Count: number;
  level3Count: number;

  // Timezone context
  serverTimeUtc: string;
  userTimezone: string;
}

// Backend API response format (camelCase - as returned by JsonHelper)
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  timestamp?: string;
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
    // nextReviewDate removed - using priority-based algorithm
    lastReviewDate: reviewAtom.lastReviewDate,
    tags: reviewAtom.tags || [],
    createdAt: reviewAtom.createdAt || new Date().toISOString(),
    updatedAt: reviewAtom.updatedAt || new Date().toISOString(),
    noteId: reviewAtom.noteId,
    reviewLevel: reviewAtom.reviewLevel || 1
  };
}

export const reviewService = {
  /**
   * Get atoms scheduled for review today from the backend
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

      console.log('Fetching due review atoms for user:', currentUserId);

      // Call the GetDueReviewsHandler endpoint
      const response = await fetch(`${API_URL}/reviews/due?user_id=${encodeURIComponent(currentUserId)}&limit=15`, {
        method: 'GET',
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const apiResponse: ApiResponse<GetDueReviewsResponse> = await response.json();

      if (!apiResponse.success || !apiResponse.data) {
        console.warn('API returned unsuccessful response:', apiResponse.message);
        return [];
      }

      console.log('Successfully fetched due review atoms:', apiResponse.data.dueAtoms.length);

      // Convert ReviewAtom[] to ExtractedAtom[]
      return apiResponse.data.dueAtoms.map(convertReviewAtomToExtractedAtom);

    } catch (error) {
      console.error('Error fetching scheduled atoms from backend:', error);

      // Return empty array if API fails
      console.log('No fallback data available, returning empty array');
      return [];
    }
  },

  /**
   * Get due review atoms with additional metadata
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

        // Check if we have a token at all
        const token = localStorage.getItem('token');
        if (!token) {
          console.error('❌ No authentication token found in localStorage');
        } else {
          console.log('🔍 Token exists but user ID extraction failed');
          console.log('🔍 Token length:', token.length);
          console.log('🔍 Token preview:', token.substring(0, 50) + '...');
        }
        return null;
      }

      if (!currentUserId) {
        console.warn('❌ No user ID available for fetching due reviews');
        return null;
      }

      const apiUrl = `${API_URL}/reviews/due?user_id=${encodeURIComponent(currentUserId)}&limit=${limit}`;
      console.log('📡 Making API request to:', apiUrl);
      console.log('🔐 User ID:', currentUserId);
      console.log('📊 Limit:', limit);

      // Get headers and log them
      const headers = getAuthHeaders();
      console.log('📋 Request headers:', headers);

      // Call the GetDueReviewsHandler endpoint
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: headers,
      });

      console.log('📡 Response status:', response.status);
      console.log('📡 Response ok:', response.ok);
      console.log('📡 Response headers:', Object.fromEntries(response.headers.entries()));

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API error response:', errorText);
        console.error('❌ Response status:', response.status);
        console.error('❌ Response status text:', response.statusText);
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`);
      }

      const responseText = await response.text();
      console.log('📄 Raw response text:', responseText);

      let apiResponse: ApiResponse<GetDueReviewsResponse>;
      try {
        apiResponse = JSON.parse(responseText);
        console.log('✅ Successfully parsed JSON response');
      } catch (parseError) {
        console.error('❌ Failed to parse JSON response:', parseError);
        console.error('❌ Response text that failed to parse:', responseText);
        throw new Error(`Failed to parse JSON response: ${parseError}`);
      }

      console.log('📦 Parsed API response:', apiResponse);
      console.log('📦 Response success:', apiResponse.success);
      console.log('📦 Response message:', apiResponse.message);
      console.log('📦 Response data exists:', !!apiResponse.data);

      if (!apiResponse.success) {
        console.warn('❌ API returned unsuccessful response:', apiResponse.message);
        return null;
      }

      if (!apiResponse.data) {
        console.warn('❌ API response has no data');
        return null;
      }

      console.log('✅ Successfully fetched due reviews metadata:', {
        totalCount: apiResponse.data.totalCount,
        dueAtomsCount: apiResponse.data.dueAtoms?.length || 0,
        estimatedTime: apiResponse.data.estimatedReviewTimeMinutes,
        limitReached: apiResponse.data.reviewLimitReached,
        serverTime: apiResponse.data.serverTimeUtc,
        userTimezone: apiResponse.data.userTimezone
      });

      // Log sample atom data if available
      if (apiResponse.data.dueAtoms && apiResponse.data.dueAtoms.length > 0) {
        const sampleAtom = apiResponse.data.dueAtoms[0];
        console.log('📋 Sample atom data:', {
          atomId: sampleAtom.atomId,
          title: sampleAtom.title,
          contentPreview: sampleAtom.content?.substring(0, 100) + '...',
          type: sampleAtom.type,
          reviewCount: sampleAtom.reviewCount,
          // nextReviewDate removed - using priority-based algorithm
        });
      }

      return apiResponse.data;

    } catch (error) {
      console.error('❌ Error fetching due reviews metadata:', error);

      // Log additional error details
      if (error instanceof Error) {
        console.error('❌ Error name:', error.name);
        console.error('❌ Error message:', error.message);
        console.error('❌ Error stack:', error.stack);
      }

      return null;
    }
  },

  /**
   * Submit review result for an atom
   */
  async submitReviewResult(result: ReviewResult): Promise<void> {
    try {
      // For now, just log the result since we don't have the backend endpoint yet
      // In production, this would be: await fetch(`${API_URL}/review/submit`, { method: 'POST', body: JSON.stringify(result) });

      console.log('Review result submitted:', result);

      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error('Error submitting review result:', error);
      throw error;
    }
  },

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
      const unifiedSessionData = await unifiedReviewService.startUnifiedSession(currentUserId, maxAtoms);

      console.log('✅ Unified review session started successfully:', unifiedSessionData);

      // Convert unified session data to the expected format
      const atomsToReview: ExtractedAtom[] = unifiedSessionData.atoms.map(atom => ({
        atomId: atom.atomId,
        userId: currentUserId,
        title: atom.title,
        content: atom.content,
        type: 'concept',
        importanceScore: 0.5,
        difficultyScore: 0.5,
        currentInterval: 1,
        easeFactor: 2.5,
        reviewCount: 0,
        lastReviewDate: undefined,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        noteId: undefined,
        reviewLevel: atom.currentReviewLevel
      }));

      return {
        sessionId: unifiedSessionData.sessionId,
        atomsToReview,
        estimatedTimeMinutes: unifiedSessionData.estimatedTimeMinutes
      };
    } catch (error) {
      console.error('❌ Error starting unified review session:', error);

      // Fallback to original session creation if unified fails
      console.log('🔄 Falling back to original session creation...');
      try {
        const requestBody = {
          UserId: userId || getCurrentUserId(),
          SessionType: 'regular',
          MaxAtoms: maxAtoms,
          TimeLimitMinutes: 30,
          ShuffleOrder: true,
          ShowHints: false
        };

        const response = await fetch(`${API_URL}/reviews/sessions`, {
          method: 'POST',
          headers: {
            ...getAuthHeaders(),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`);
        }

        const apiResponse: ApiResponse<{ sessionId: string; atomsToReview: ReviewAtom[]; estimatedTimeMinutes: number }> = await response.json();

        if (!apiResponse.success || !apiResponse.data) {
          throw new Error(apiResponse.error || 'Failed to start review session');
        }

        return {
          sessionId: apiResponse.data.sessionId,
          atomsToReview: (apiResponse.data.atomsToReview || []).map(convertReviewAtomToExtractedAtom),
          estimatedTimeMinutes: apiResponse.data.estimatedTimeMinutes || 0
        };
      } catch (fallbackError) {
        console.error('❌ Fallback session creation also failed:', fallbackError);
        throw error; // Throw original error
      }
    }
  },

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
      const atomsWithLevels = await unifiedReviewService.getAtomsWithLevels(currentUserId, maxAtoms);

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
  },

  /**
   * Check if an atom is ready for review at any level
   */
  async isAtomReadyForReview(atomId: string): Promise<boolean> {
    try {
      return await unifiedReviewService.isAtomReadyForReview(atomId);
    } catch (error) {
      console.error('❌ Error checking atom readiness:', error);
      return true; // Default to ready if check fails
    }
  },

  /**
   * Get atom progression information
   */
  async getAtomProgression(atomId: string) {
    try {
      return await unifiedReviewService.getAtomProgression(atomId);
    } catch (error) {
      console.error('❌ Error getting atom progression:', error);
      throw error;
    }
  },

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
  },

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
  },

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
};
