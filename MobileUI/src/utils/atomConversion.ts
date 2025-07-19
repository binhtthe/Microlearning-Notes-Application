// Atom Conversion Utils - Mobile Implementation
// Migrated from web frontend with React Native compatibility

// Interface for the converted atom used in the review pages
export interface Atom {
  id: string;
  title: string;
  content: string;
  preview: string;
  source: string;
  difficulty: number;
  importance: number;
  masteryLevel: number;
  category: string;
  reviewLevel: number;
  reviewedToday: boolean;
  tags?: string[];
  details: {
    fullContent: string;
    examples: string[];
    relatedNote: {
      title: string;
      createdAt: string;
      id: string;
    };
    tags: string[];
    studyHistory: Array<{
      date: string;
      performance: number;
    }>;
    estimatedStudyTime: string;
  };
}

// Review atom interface (from API)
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

// UI atom interface
export interface UIAtom {
  id: string;
  title?: string;
  content: string;
  difficulty?: number;
  importance?: number;
  atomType?: string;
  tags?: string[];
  createdAt?: string;
  noteId?: string;
  noteTitle?: string;
  reviewLevel?: number;
}

// Function to convert ReviewAtom to Atom interface
export const convertReviewAtomToAtom = (reviewAtom: ReviewAtom, index: number): Atom => {
  const masteryLevel = 50; // Default mastery level
  
  // Handle difficulty: use difficultyScore directly or default to 3
  const difficulty = reviewAtom.difficultyScore || 3;
  
  // Handle importance: use importanceScore directly or default to 3
  const importance = reviewAtom.importanceScore || 3;
  
  const content = reviewAtom.content || 'No content available';
  const reviewedToday = false; // Will be calculated by backend when needed

  // Extract title from content or use provided title
  const getTitle = (): string => {
    if (reviewAtom.title && reviewAtom.title.trim()) {
      return reviewAtom.title.trim();
    }

    // Fallback: Extract title from content
    const extractTitle = (text: string): string => {
      if (!text || text.trim().length === 0) {
        return 'Untitled Atom';
      }

      const cleanText = text.trim();

      // Try to get first sentence (ending with . ! or ?)
      const firstSentence = cleanText.match(/^[^.!?]*[.!?]/);
      if (firstSentence && firstSentence[0].length > 10 && firstSentence[0].length <= 100) {
        return firstSentence[0].trim().replace(/[.!?]+$/, '');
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
    id: reviewAtom.atomId || `atom-${index + 1}`,
    title: getTitle(),
    content: content,
    preview: content.length > 150 ? content.substring(0, 150) + '...' : content,
    source: reviewAtom.noteTitle || `Note ${reviewAtom.noteId || 'Unknown'}`,
    difficulty,
    importance,
    masteryLevel,
    category: reviewAtom.type || 'General',
    reviewLevel: reviewAtom.reviewLevel || 1,
    reviewedToday,
    tags: reviewAtom.tags || [],
    details: {
      fullContent: content,
      examples: [],
      relatedNote: {
        title: reviewAtom.noteTitle || `Note ${reviewAtom.noteId || 'Unknown'}`,
        createdAt: reviewAtom.createdAt ? new Date(reviewAtom.createdAt).toLocaleDateString() : 'Unknown',
        id: reviewAtom.noteId || `note-${index + 100}`
      },
      tags: reviewAtom.tags || [],
      studyHistory: [],
      estimatedStudyTime: '5 min'
    }
  };
};

// Function to convert UIAtom to Atom interface for display
export const convertUIAtomToAtom = (uiAtom: UIAtom, index: number): Atom => {
  const masteryLevel = 50; // Default mastery level
  const difficulty = uiAtom.difficulty || 3;
  const content = uiAtom.content || 'No content available';
  const reviewedToday = false;

  // Extract title from content or use provided title
  const getTitle = (): string => {
    if (uiAtom.title && uiAtom.title.trim()) {
      return uiAtom.title.trim();
    }

    // Fallback: Extract title from content
    const extractTitle = (text: string): string => {
      if (!text || text.trim().length === 0) {
        return 'Untitled Atom';
      }

      const cleanText = text.trim();

      // Try to get first sentence
      const firstSentence = cleanText.match(/^[^.!?]*[.!?]/);
      if (firstSentence && firstSentence[0].length > 10 && firstSentence[0].length <= 100) {
        return firstSentence[0].trim().replace(/[.!?]+$/, '');
      }

      // Try to get first line
      const firstLine = cleanText.split('\n')[0];
      if (firstLine.length > 10 && firstLine.length <= 100) {
        return firstLine.trim();
      }

      // Fallback to first 80 characters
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
    source: uiAtom.noteTitle || 'Unknown Note',
    difficulty,
    importance: uiAtom.importance || 3,
    masteryLevel,
    category: uiAtom.atomType || 'concept',
    reviewLevel: uiAtom.reviewLevel || 1,
    reviewedToday,
    tags: uiAtom.tags || [],
    details: {
      fullContent: content,
      examples: [],
      relatedNote: {
        title: uiAtom.noteTitle || 'Unknown Note',
        createdAt: uiAtom.createdAt ? new Date(uiAtom.createdAt).toLocaleDateString() : 'Unknown',
        id: uiAtom.noteId || `note-${index + 100}`
      },
      tags: uiAtom.tags || [],
      studyHistory: [],
      estimatedStudyTime: '5 min'
    }
  };
};

// Helper function to convert ReviewAtom to UIReviewAtom
export const convertToUIAtom = (atom: ReviewAtom): any => {
  const masteryLevel = 50; // Default mastery level
  const isOverdue = false; // All atoms in due review list are ready for review
  const category = atom.type || 'General';
  
  // Ensure tags is always an array
  let tags = Array.isArray(atom.tags) ? atom.tags : [];

  return {
    id: atom.atomId,
    title: atom.title || atom.content?.substring(0, 60) + '...' || 'Untitled Atom',
    content: atom.content || 'No content available',
    difficulty: (atom.difficultyScore && atom.difficultyScore >= 1) ? atom.difficultyScore : (atom.difficultyScore || 0.5) * 5,
    importance: (atom.importanceScore && atom.importanceScore >= 1) ? atom.importanceScore : (atom.importanceScore || 0.5) * 5,
    masteryLevel: Math.max(0, masteryLevel),
    category,
    tags: tags,
    nextReview: isOverdue ? 'Overdue' : 'Today',
    reviewLevel: atom.reviewLevel || 1
  };
};
