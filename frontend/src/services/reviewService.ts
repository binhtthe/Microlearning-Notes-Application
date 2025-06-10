import { ExtractedAtom } from '../types/atom';
import { LevelResult } from '../types/reviewSession';
import { API_URL } from '@/API/URIB';
import { getAuthHeaders, getCurrentUserId } from '@/utils/auth';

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

// Backend response interfaces - Updated to match actual backend response format
export interface ReviewAtom {
  AtomId: string;
  UserId: string;
  Title?: string;
  Content: string;
  Type?: string;
  ImportanceScore?: number;
  DifficultyScore?: number;
  CurrentInterval?: number;
  EaseFactor?: number;
  ReviewCount?: number;
  NextReviewDate?: string;
  LastReviewDate?: string;
  Tags?: string[];
  CreatedAt?: string;
  UpdatedAt?: string;
  NoteId?: string;
}

export interface GetDueReviewsResponse {
  DueAtoms: ReviewAtom[];
  TotalCount: number;
  ReviewLimitReached: boolean;
  EstimatedReviewTimeMinutes: number;
  NextReviewTime: string;

  // Timezone context
  ServerTimeUtc: string;
  UserTimezone: string;
}

export interface ApiResponse<T> {
  Success: boolean;
  Data?: T;
  Message?: string;
  Error?: string;
  Timestamp?: string;
}

// Helper function to convert ReviewAtom to ExtractedAtom
function convertReviewAtomToExtractedAtom(reviewAtom: ReviewAtom): ExtractedAtom {
  return {
    atomId: reviewAtom.AtomId,
    userId: reviewAtom.UserId,
    title: reviewAtom.Title || reviewAtom.Content?.substring(0, 50) + '...' || 'Untitled Atom',
    content: reviewAtom.Content || '',
    type: reviewAtom.Type || 'concept',
    importanceScore: reviewAtom.ImportanceScore || 0.5,
    difficultyScore: reviewAtom.DifficultyScore || 0.5,
    currentInterval: reviewAtom.CurrentInterval || 1,
    easeFactor: reviewAtom.EaseFactor || 2.5,
    reviewCount: reviewAtom.ReviewCount || 0,
    nextReviewDate: reviewAtom.NextReviewDate,
    lastReviewDate: reviewAtom.LastReviewDate,
    tags: reviewAtom.Tags || [],
    createdAt: reviewAtom.CreatedAt || new Date().toISOString(),
    updatedAt: reviewAtom.UpdatedAt || new Date().toISOString(),
    noteId: reviewAtom.NoteId
  };
}

export const reviewService = {
  /**
   * Get atoms scheduled for review today from the backend
   */
  async getScheduledAtoms(userId?: string): Promise<ExtractedAtom[]> {
    try {
      // Get userId from token if not provided
      const currentUserId = userId || getCurrentUserId();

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

      if (!apiResponse.Success || !apiResponse.Data) {
        console.warn('API returned unsuccessful response:', apiResponse.Message);
        return [];
      }

      console.log('Successfully fetched due review atoms:', apiResponse.Data.DueAtoms.length);

      // Convert ReviewAtom[] to ExtractedAtom[]
      return apiResponse.Data.DueAtoms.map(convertReviewAtomToExtractedAtom);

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
      const currentUserId = userId || getCurrentUserId();

      if (!currentUserId) {
        console.warn('No user ID available for fetching due reviews');
        return null;
      }

      console.log('Fetching due reviews with metadata for user:', currentUserId);
      console.log('API URL:', `${API_URL}/reviews/due?user_id=${encodeURIComponent(currentUserId)}&limit=${limit}`);

      // Call the GetDueReviewsHandler endpoint
      const response = await fetch(`${API_URL}/reviews/due?user_id=${encodeURIComponent(currentUserId)}&limit=${limit}`, {
        method: 'GET',
        headers: getAuthHeaders(),
      });

      console.log('Response status:', response.status);
      console.log('Response ok:', response.ok);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API error response:', errorText);
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`);
      }

      const apiResponse: ApiResponse<GetDueReviewsResponse> = await response.json();
      console.log('Raw API response:', apiResponse);

      if (!apiResponse.Success || !apiResponse.Data) {
        console.warn('API returned unsuccessful response:', apiResponse.Message);
        return null;
      }

      console.log('Successfully fetched due reviews metadata:', {
        totalCount: apiResponse.Data.TotalCount,
        estimatedTime: apiResponse.Data.EstimatedReviewTimeMinutes,
        limitReached: apiResponse.Data.ReviewLimitReached
      });

      return apiResponse.Data;

    } catch (error) {
      console.error('Error fetching due reviews metadata:', error);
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
   * Start a new review session
   */
  async startReviewSession(userId?: string, maxAtoms: number = 20): Promise<{ sessionId: string; atomsToReview: ExtractedAtom[]; estimatedTimeMinutes: number }> {
    try {
      const currentUserId = userId || getCurrentUserId();

      if (!currentUserId) {
        throw new Error('No user ID available for starting review session');
      }

      console.log('Starting review session for user:', currentUserId);

      const requestBody = {
        UserId: currentUserId,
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
        console.error('API error response:', errorText);
        throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`);
      }

      const apiResponse: ApiResponse<{ SessionId: string; AtomsToReview: ReviewAtom[]; EstimatedTimeMinutes: number }> = await response.json();

      if (!apiResponse.Success || !apiResponse.Data) {
        throw new Error(apiResponse.Error || 'Failed to start review session');
      }

      console.log('Review session started successfully:', apiResponse.Data);

      return {
        sessionId: apiResponse.Data.SessionId,
        atomsToReview: (apiResponse.Data.AtomsToReview || []).map(convertReviewAtomToExtractedAtom),
        estimatedTimeMinutes: apiResponse.Data.EstimatedTimeMinutes || 0
      };
    } catch (error) {
      console.error('Error starting review session:', error);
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

      if (!apiResponse.Success) {
        throw new Error(apiResponse.Error || 'Failed to submit level result');
      }

      console.log('Level result submitted successfully:', apiResponse.Data);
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

      if (!apiResponse.Success) {
        throw new Error(apiResponse.Error || 'Failed to complete review session');
      }

      console.log('Review session completed successfully:', apiResponse.Data);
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
      const overdue = metadata.DueAtoms.filter(atom => {
        const dueDate = new Date(atom.NextReviewDate || '');
        return dueDate < now;
      }).length;

      const totalMastery = metadata.DueAtoms.reduce((sum, atom) => sum + (atom.EaseFactor || 0), 0);
      const averageMastery = metadata.DueAtoms.length > 0 ? Math.round((totalMastery / metadata.DueAtoms.length) * 20) : 0; // Convert to percentage

      return {
        totalAtoms: metadata.TotalCount,
        dueToday: metadata.DueAtoms.length,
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
