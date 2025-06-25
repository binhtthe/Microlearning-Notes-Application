import { ReviewAtom } from '@/services/reviewService'
import { formatRelativeTime } from '@/utils/timezone'
// isOverdue removed - using priority-based algorithm

// Interface for the converted atom used in the review pages
export interface Atom {
  id: string
  title: string
  content: string
  preview: string
  source: string
  difficulty: number
  lastReview: string
  masteryLevel: number
  category: string
  reviewCount: number
  // nextReview removed - using priority-based algorithm
  reviewLevel: number // Review level (1, 2, or 3) indicating which level this atom is due for
  reviewedToday: boolean // Whether this atom has been reviewed today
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
  const masteryLevel = Math.round((reviewAtom.easeFactor || 2.5) * 20); // Convert ease factor to percentage
  const difficulty = Math.round((reviewAtom.difficultyScore || 0.5) * 5); // Convert to 1-5 scale

  const content = reviewAtom.content || 'No content available';

  // Check if atom has been reviewed today
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
  const reviewedToday = reviewAtom.lastReviewedToday === today;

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
    source: `Note ${reviewAtom.noteId || 'Unknown'}`,
    difficulty,
    lastReview: reviewAtom.lastReviewDate ? formatRelativeTime(reviewAtom.lastReviewDate) : 'Never',
    masteryLevel,
    category: reviewAtom.type || 'General',
    reviewCount: reviewAtom.reviewCount || 0,
    // nextReview removed - using priority-based algorithm
    reviewLevel: reviewAtom.reviewLevel || 1, // Default to Level 1 if not specified
    reviewedToday, // Whether this atom has been reviewed today
    details: {
      fullContent: content,
      examples: [], // We don't have examples in ReviewAtom, so empty array
      relatedNote: {
        title: `Note ${reviewAtom.noteId || 'Unknown'}`,
        createdAt: reviewAtom.createdAt ? new Date(reviewAtom.createdAt).toLocaleDateString() : 'Unknown',
        id: reviewAtom.noteId || `note-${index + 100}`
      },
      tags: reviewAtom.tags || [],
      studyHistory: [], // We don't have study history in ReviewAtom, so empty array
      estimatedStudyTime: '5 min' // Default estimate
    }
  };
};
