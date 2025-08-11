import { ReviewAtom } from '@/services/unifiedReviewService'
import { UIAtom } from '@/types/atom'
import { AtomLevelStatistics } from '@/services/levelStatisticsService'
// Legacy import removed - formatRelativeTime no longer used
// isOverdue removed - using priority-based algorithm

// Interface for the converted atom used in the review pages
export interface Atom {
  id: string
  title: string
  content: string
  preview: string
  source: string
  difficulty: number
  importance: number // Add importance field
  // Legacy review fields removed - will be calculated by backend when needed:
  // - lastReview, reviewCount
  masteryLevel: number
  category: string
  // nextReview removed - using priority-based algorithm
  reviewLevel: number // Review level (1, 2, or 3) indicating which level this atom is due for
  reviewedToday: boolean // Whether this atom has been reviewed today
  tags?: string[]
  // Enhanced with level statistics for consistent next review level display
  levelStatistics?: AtomLevelStatistics // Level statistics from backend
  // Today's review status for UI display
  todayReviewStatus?: string // "not_reviewed", "completed", "failed", "reviewed"
  todayReviewCompleted?: boolean
  todayFailedAtLevel?: number // 1, 2, or 3 if failed
  details: {
    fullContent: string
    examples: string[]
    relatedNote: {
      title: string
      createdAt: string
      id: string
    }
    tags: string[]
    studyHistory: Array<{
      date: string
      performance: number
    }>
    estimatedStudyTime: string
  }
}

// Function to convert ReviewAtom to Atom interface
export const convertReviewAtomToAtom = (reviewAtom: ReviewAtom, index: number): Atom => {
  const masteryLevel = 50; // Legacy easeFactor field removed - using default mastery level
  
  // Handle difficulty: use difficultyScore directly (already in 1-5 scale) or default to 3
  const difficulty = reviewAtom.difficultyScore || 3;
  
  // Handle importance: use importanceScore directly (already in 1-5 scale) or default to 3
  const importance = reviewAtom.importanceScore || 3;
  
  // Debug logging for difficulty and importance
  console.log(`🔍 Converting atom ${reviewAtom.atomId}:`, {
    difficultyScore: reviewAtom.difficultyScore,
    importanceScore: reviewAtom.importanceScore,
    finalDifficulty: difficulty,
    finalImportance: importance
  });

  const content = reviewAtom.content || 'No content available';

  // Legacy lastReviewedToday field removed - review status now handled by backend
  const reviewedToday = false; // Will be calculated by backend when needed

  // Use title field if available, otherwise extract from content
  const getTitle = (): string => {
    if (reviewAtom.title && reviewAtom.title.trim()) {
      console.log('🔍 Using provided title:', reviewAtom.title.trim());
      return reviewAtom.title.trim();
    }

    // Fallback: Extract title from content with improved logic
    const extractTitle = (text: string): string => {
      if (!text || text.trim().length === 0) {
        return 'Untitled Atom';
      }

      // Clean the text first
      const cleanText = text.trim();

      // Try to get first sentence (ending with . ! or ?)
      const firstSentence = cleanText.match(/^[^.!?]*[.!?]/);
      if (firstSentence && firstSentence[0].length > 10 && firstSentence[0].length <= 100) {
        const extractedTitle = firstSentence[0].trim().replace(/[.!?]+$/, '');
        console.log('🔍 Extracted title from first sentence:', extractedTitle);
        return extractedTitle;
      }

      // Try to get first line if it's reasonable length
      const firstLine = cleanText.split('\n')[0];
      if (firstLine.length > 10 && firstLine.length <= 100) {
        console.log('🔍 Extracted title from first line:', firstLine.trim());
        return firstLine.trim();
      }

      // Fallback to first 80 characters, but try to break at word boundary
      if (cleanText.length <= 80) {
        console.log('🔍 Using full content as title (short):', cleanText);
        return cleanText;
      }

      const truncated = cleanText.substring(0, 80);
      const lastSpace = truncated.lastIndexOf(' ');
      if (lastSpace > 40) {
        const extractedTitle = truncated.substring(0, lastSpace) + '...';
        console.log('🔍 Extracted title (truncated at word):', extractedTitle);
        return extractedTitle;
      }

      const extractedTitle = truncated + '...';
      console.log('🔍 Extracted title (truncated):', extractedTitle);
      return extractedTitle;
    };

    return extractTitle(content);
  };

  return {
    id: reviewAtom.atomId || `atom-${index + 1}`,
    title: getTitle(),
    content: content,
    preview: content.length > 150 ? content.substring(0, 150) + '...' : content,
    source: reviewAtom.noteTitle || `Note ${reviewAtom.noteId || 'Unknown'}`,
    difficulty,
    importance,
    // Legacy review fields removed - will be calculated by backend when needed:
    // - lastReview, reviewCount
    masteryLevel,
    category: reviewAtom.type || 'General',
    // nextReview removed - using priority-based algorithm
    reviewLevel: reviewAtom.reviewLevel || 1, // Default to Level 1 if not specified
    reviewedToday, // Whether this atom has been reviewed today
    tags: reviewAtom.tags || [],
    // Map today's review status fields
    todayReviewStatus: reviewAtom.todayReviewStatus || 'not_reviewed',
    todayReviewCompleted: reviewAtom.todayReviewCompleted || false,
    todayFailedAtLevel: reviewAtom.todayFailedAtLevel,
    details: {
      fullContent: content,
      examples: [], // We don't have examples in ReviewAtom, so empty array
      relatedNote: {
        title: reviewAtom.noteTitle || `Note ${reviewAtom.noteId || 'Unknown'}`,
        createdAt: reviewAtom.createdAt ? new Date(reviewAtom.createdAt).toLocaleDateString() : 'Unknown',
        id: reviewAtom.noteId || `note-${index + 100}`
      },
      tags: reviewAtom.tags || [],
      studyHistory: [], // We don't have study history in ReviewAtom, so empty array
      estimatedStudyTime: '5 min' // Default estimate
    }
  };
};

// Function to convert UIAtom to Atom interface for display
export const convertUIAtomToAtom = (uiAtom: UIAtom, index: number): Atom => {
  const masteryLevel = 50; // Legacy easeFactor field removed - using default mastery level
  const difficulty = uiAtom.difficulty || 3; // Already in 1-5 scale

  const content = uiAtom.content || 'No content available';

  // Legacy lastReviewDate field removed - using default value
  const reviewedToday = false; // Default to not reviewed today

  // Use title field if available, otherwise extract from content
  const getTitle = (): string => {
    if (uiAtom.title && uiAtom.title.trim()) {
      return uiAtom.title.trim();
    }

    // Fallback: Extract title from content with improved logic
    const extractTitle = (text: string): string => {
      if (!text || text.trim().length === 0) {
        return 'Untitled Atom';
      }

      // Clean the text first
      const cleanText = text.trim();

      // Try to get first sentence (ending with . ! or ?)
      const firstSentence = cleanText.match(/^[^.!?]*[.!?]/);
      if (firstSentence && firstSentence[0].length > 10 && firstSentence[0].length <= 100) {
        const extractedTitle = firstSentence[0].trim().replace(/[.!?]+$/, '');
        return extractedTitle;
      }

      // Try to get first line if it's reasonable length
      const firstLine = cleanText.split('\n')[0];
      if (firstLine.length > 10 && firstLine.length <= 100) {
        return firstLine.trim();
      }

      // Fallback to first 80 characters, but try to break at word boundary
      if (cleanText.length <= 80) {
        return cleanText;
      }

      const truncated = cleanText.substring(0, 80);
      const lastSpace = truncated.lastIndexOf(' ');
      if (lastSpace > 40) {
        return truncated.substring(0, lastSpace) + '...';
      }

      return truncated + '...';
    };

    return extractTitle(content);
  };

  return {
    id: uiAtom.id,
    title: getTitle(),
    content: content,
    preview: content.length > 150 ? content.substring(0, 150) + '...' : content,
    source: uiAtom.noteTitle || 'Unknown Note', // Use note title instead of noteId
    difficulty,
    importance: uiAtom.importance || 3, // Use actual importance from database
    // Legacy review fields removed - will be calculated by backend when needed:
    // - lastReview, reviewCount
    masteryLevel,
    category: uiAtom.atomType || 'concept', // Use actual atom type
    reviewLevel: uiAtom.reviewLevel || 1, // Use actual review level from database
    reviewedToday,
    tags: uiAtom.tags || [],
    // Enhanced with level statistics for consistent next review level display
    levelStatistics: uiAtom.levelStatistics as unknown as AtomLevelStatistics,
    details: {
      fullContent: content,
      examples: [], // UIAtom doesn't have examples
      relatedNote: {
        title: uiAtom.noteTitle || 'Unknown Note', // Use note title
        createdAt: uiAtom.createdAt ? new Date(uiAtom.createdAt).toLocaleDateString() : 'Unknown',
        id: uiAtom.noteId || `note-${index + 100}`
      },
      tags: uiAtom.tags || [],
      studyHistory: [], // UIAtom doesn't have study history
      estimatedStudyTime: '5 min' // Default estimate
    }
  };
};
