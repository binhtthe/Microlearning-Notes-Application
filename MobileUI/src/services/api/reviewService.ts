/**
 * Review Service
 * 
 * This service handles all review-related API calls including
 * fetching due reviews, submitting review results, and managing review sessions.
 */

import { api } from './client';

// Enums to match backend
export enum AtomLevelStatus {
  Locked = 'Locked',
  Available = 'Available',
  Completed = 'Completed'
}

export enum AtomMasteryStatus {
  NotStarted = 'NotStarted',
  Learning = 'Learning',
  Reviewing = 'Reviewing',
  Mastered = 'Mastered'
}

// TypeScript interfaces based on backend models
export interface ReviewAtom {
  id: string; // Alias for AtomId
  atomId: string;
  userId: string;
  title?: string;
  content: string;
  type?: string;
  importanceScore?: number;
  difficultyScore?: number;
  currentInterval: number;
  easeFactor: number;
  reviewCount: number;
  nextReviewDate: string;
  lastReviewDate: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  noteId: string;
  
  // Level-specific tracking
  level1Status: AtomLevelStatus;
  level2Status: AtomLevelStatus;
  level3Status: AtomLevelStatus;
  
  level1CorrectCount: number;
  level2CorrectCount: number;
  level3CorrectCount: number;
  
  level1AttemptCount: number;
  level2AttemptCount: number;
  level3AttemptCount: number;
  
  lastLevel1Date?: string;
  lastLevel2Date?: string;
  lastLevel3Date?: string;
  
  nextLevel1ReviewDate?: string;
  nextLevel2ReviewDate?: string;
  nextLevel3ReviewDate?: string;
  
  masteryStatus: AtomMasteryStatus;
  reviewLevel?: number; // Current review level (1, 2, or 3) this atom is due for
}

// Backend response format with camelCase (EXACTLY as backend returns after JsonHelper conversion)
export interface BackendReviewAtom {
  id?: string; // Computed property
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
  nextReviewDate?: string;
  lastReviewDate?: string;
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
  noteId?: string;
  reviewLevel?: number; // Review level (1, 2, or 3) that this atom needs to be reviewed at
}

// Backend response format (camelCase)
export interface GetDueReviewsResponse {
  dueAtoms: BackendReviewAtom[];
  totalCount: number;
  reviewLimitReached: boolean;
  estimatedReviewTimeMinutes: number;
  nextReviewTime?: string;
  serverTimeUtc: string;
  userTimezone: string;
}

// Backend API response format (camelCase)
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  timestamp?: string;
}

// UI-friendly atom interface for the dashboard (transformed from ReviewAtom)
export interface UIReviewAtom {
  id: string;
  title: string;
  content: string;
  difficulty: number;
  lastReview: string;
  masteryLevel: number;
  category: string;
  tags: string[];
  reviewCount: number;
  nextReview: string;
  reviewLevel: number; // Review level (1, 2, or 3) that this atom needs to be reviewed at
}

/**
 * Review Service Class
 */
export class ReviewService {
  /**
   * Get due reviews for a specific user
   * @param userId - The user ID to get reviews for
   * @param limit - Maximum number of atoms to return (default: 15)
   * @returns Promise with due reviews data
   */
  async getDueReviews(userId: string, limit: number = 15): Promise<ApiResponse<GetDueReviewsResponse>> {
    try {
      const endpoint = `/reviews/due?user_id=${encodeURIComponent(userId)}&limit=${limit}`;
      console.log('📡 Making API request to:', endpoint);
      console.log('🔐 User ID:', userId);
      
      const response = await api.get<ApiResponse<GetDueReviewsResponse>>(endpoint);
      
      console.log('📥 API Response status:', response.status);
      console.log('📥 API Response data:', response.data);
      console.log('📥 API Response error:', response.error);
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to fetch due reviews'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      // response.data contains the ApiResponse<GetDueReviewsResponse>
      const apiResponse = response.data as ApiResponse<GetDueReviewsResponse>;
      console.log('✅ API Success:', apiResponse);
      return apiResponse;
    } catch (error) {
      console.error('❌ Network error fetching due reviews:', error);
      return {
        success: false,
        message: 'Network error occurred while fetching reviews'
      };
    }
  }

  /**
   * Convert BackendReviewAtom (camelCase) to ReviewAtom (camelCase)
   * @param backendAtom - Backend atom with camelCase fields
   * @returns ReviewAtom with camelCase fields
   */
  convertBackendAtom(backendAtom: BackendReviewAtom): ReviewAtom {
    return {
      id: backendAtom.id || backendAtom.atomId || `atom-${Date.now()}-${Math.random()}`,
      atomId: backendAtom.atomId || '',
      userId: backendAtom.userId || '',
      title: backendAtom.title,
      content: backendAtom.content || '',
      type: backendAtom.type,
      importanceScore: backendAtom.importanceScore,
      difficultyScore: backendAtom.difficultyScore,
      currentInterval: backendAtom.currentInterval || 1,
      easeFactor: backendAtom.easeFactor || 2.5,
      reviewCount: backendAtom.reviewCount || 0,
      nextReviewDate: backendAtom.nextReviewDate || '',
      lastReviewDate: backendAtom.lastReviewDate || '',
      tags: backendAtom.tags || [],
      createdAt: backendAtom.createdAt || '',
      updatedAt: backendAtom.updatedAt || '',
      noteId: backendAtom.noteId || '',
      
      // Default values for level tracking
      level1Status: AtomLevelStatus.Locked,
      level2Status: AtomLevelStatus.Locked,
      level3Status: AtomLevelStatus.Locked,
      level1CorrectCount: 0,
      level2CorrectCount: 0,
      level3CorrectCount: 0,
      level1AttemptCount: 0,
      level2AttemptCount: 0,
      level3AttemptCount: 0,
      masteryStatus: AtomMasteryStatus.NotStarted,
      reviewLevel: backendAtom.reviewLevel
    };
  }

  /**
   * Convert ReviewAtom to UI-friendly format
   * @param atom - Backend ReviewAtom object
   * @returns UI-friendly atom object
   */
  convertToUIAtom(atom: ReviewAtom): UIReviewAtom {
    // Ensure unique ID - use atomId or fallback to a unique value
    const uniqueId = atom.atomId || atom.id || `atom-${Date.now()}-${Math.random()}`;
    
    // Calculate mastery level from ease factor (2.5 is default, higher is better)
    const masteryLevel = Math.min(Math.round(((atom.easeFactor || 2.5) - 1.3) * 50), 100);

    // Format last review date
    const lastReviewDate = atom.lastReviewDate ? new Date(atom.lastReviewDate) : null;
    const lastReview = lastReviewDate ? this.formatRelativeTime(lastReviewDate) : 'Never';

    // Determine if overdue
    const nextReviewDate = atom.nextReviewDate ? new Date(atom.nextReviewDate) : null;
    const isOverdue = nextReviewDate && nextReviewDate < new Date();

    // Extract category from Type
    const category = atom.type || 'General';

    console.log(`🔄 Converting atom: ${uniqueId} - ${atom.title || 'No title'} - Level: ${atom.reviewLevel || 'undefined'}`);

    return {
      id: uniqueId,
      title: atom.title || atom.content?.substring(0, 60) + '...' || 'Untitled Atom',
      content: atom.content || 'No content available',
      difficulty: Math.round((atom.difficultyScore || 0.5) * 5), // Convert 0-1 to 1-5
      lastReview,
      masteryLevel: Math.max(0, masteryLevel),
      category,
      tags: atom.tags || [],
      reviewCount: atom.reviewCount || 0,
      nextReview: isOverdue ? 'Overdue' : 'Today',
      reviewLevel: atom.reviewLevel || 1 // Default to Level 1 if not specified
    };
  }

  /**
   * Format relative time (e.g., "2 days ago")
   * @param date - Date to format
   * @returns Formatted relative time string
   */
  private formatRelativeTime(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 14) return '1 week ago';
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return `${Math.floor(diffDays / 30)} months ago`;
  }

  /**
   * Get tag color for UI display
   * @param tag - Tag name
   * @returns Color string
   */
  getTagColor(tag: string): string {
    const tagColors: { [key: string]: string } = {
      // Technology & Programming
      'react': '#3B82F6',      // Blue
      'react-native': '#3B82F6',
      'javascript': '#F59E0B',  // Yellow/Orange
      'typescript': '#3B82F6',
      'nodejs': '#10B981',      // Green
      'python': '#3B82F6',
      'mobile': '#8B5CF6',      // Purple
      'frontend': '#06B6D4',    // Cyan
      'backend': '#10B981',
      'api': '#8B5CF6',
      'database': '#8B5CF6',    // Purple
      'sql': '#8B5CF6',
      'css': '#06B6D4',         // Cyan
      'html': '#EF4444',        // Red
      'layout': '#06B6D4',
      
      // Learning & Education
      'learning-theory': '#10B981',  // Green
      'education': '#10B981',
      'study': '#10B981',
      'memory': '#F59E0B',      // Orange
      'cognition': '#F59E0B',
      
      // Science & Research
      'biology': '#10B981',     // Green
      'genetics': '#10B981',
      'dna': '#10B981',
      'molecular-biology': '#10B981',
      'biotechnology': '#10B981',
      'cell-biology': '#10B981',
      'photosynthesis': '#10B981',
      'plants': '#10B981',
      'biochemistry': '#10B981',
      
      // Chemistry
      'chemistry': '#3B82F6',   // Blue
      'atomic-structure': '#3B82F6',
      'atoms': '#3B82F6',
      'electrons': '#06B6D4',   // Cyan
      'nucleus': '#3B82F6',
      'periodic-table': '#3B82F6',
      'elements': '#06B6D4',
      
      // Physics
      'physics': '#8B5CF6',     // Purple
      'electromagnetic': '#8B5CF6',
      'spectrum': '#8B5CF6',
      'waves': '#8B5CF6',
      'radiation': '#8B5CF6',
      'frequency': '#8B5CF6',
      
      // Economics & Finance
      'economics': '#EF4444',   // Red
      'inflation': '#EF4444',
      'finance': '#EF4444',
      'market': '#EF4444',
      'trading': '#EF4444',
      
      // Data & Analytics
      'data-visualization': '#8B5CF6',  // Purple
      'data': '#8B5CF6',
      'analytics': '#8B5CF6',
      'visualization': '#8B5CF6',
      'charts': '#8B5CF6',
      
      // Security
      'security': '#EF4444',    // Red
      'authentication': '#EF4444',
      'authorization': '#EF4444',
      'encryption': '#EF4444',
      
      // General
      'concept': '#64748B',     // Gray
      'structure': '#64748B',
      'energy': '#F59E0B',      // Orange
      'theory': '#10B981',      // Green
      'research': '#8B5CF6',    // Purple
      'development': '#3B82F6', // Blue
      'design': '#06B6D4',      // Cyan
      'architecture': '#64748B', // Gray
    };

    // Fallback colors for unknown tags - cycle through colors
    const fallbackColors = [
      '#3B82F6',  // Blue
      '#10B981',  // Green
      '#F59E0B',  // Orange
      '#8B5CF6',  // Purple
      '#EF4444',  // Red
      '#06B6D4',  // Cyan
      '#64748B',  // Gray
    ];

    const normalizedTag = tag.toLowerCase().replace(/\s+/g, '-');
    
    if (tagColors[normalizedTag]) {
      return tagColors[normalizedTag];
    }
    
    // Use hash of tag name to consistently assign color
    let hash = 0;
    for (let i = 0; i < tag.length; i++) {
      hash = tag.charCodeAt(i) + ((hash << 5) - hash);
    }
    
    return fallbackColors[Math.abs(hash) % fallbackColors.length];
  }
}

// Export singleton instance
export const reviewService = new ReviewService();