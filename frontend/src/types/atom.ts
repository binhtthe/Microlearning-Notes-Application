// Types for the ExtractAtoms API
export interface ExtractAtomsRequest {
  userId: string;
  noteId?: string;
  content: string;
  chunkSize?: number; // Optional - backend will calculate optimal size if not provided
  chunkOverlap?: number; // Optional - backend will calculate optimal overlap if not provided
}

export interface ExtractedAtom {
  atomId: string;
  userId?: string;
  noteId?: string;
  title: string; // Added title field
  content: string;
  type?: string;
  importanceScore?: number;
  difficultyScore?: number;
  // Legacy review fields removed - calculated dynamically from backend:
  // - currentInterval, easeFactor, reviewCount, lastReviewDate
  tags: string[];
  createdAt?: string;
  updatedAt?: string;
  // Review level (1, 2, or 3) indicating which level this atom is due for
  reviewLevel?: number;
  // Additional UI fields
  source?: string;
  difficulty?: number; // 1-5 scale for UI
  masteryLevel?: number; // 0-100 percentage for UI
  lastReviewed?: string | null;
  nextReview?: string | null;
}

export interface ExtractedConcept {
  title: string;
  summary: string;
  keywords: string[];
  importance: string;
  difficulty: string;
  mergedFromCount?: number;
}

export interface ExtractAtomsResponse {
  success: boolean;
  extractedAtoms: ExtractedAtom[];
  totalConcepts: number;
  originalCount: number;
  mergedCount: number;
  concepts: ExtractedConcept[];
  warnings: string[];
  message: string;
  error?: string;
}

// UI-friendly atom interface
export interface UIAtom {
  id: string;
  title: string; // Added title field
  content: string;
  tags: string[];
  importance: number; // 1-5 scale
  difficulty: number; // 1-5 scale
  // Additional metadata
  noteId?: string;
  noteTitle?: string; // Added note title field
  atomType?: string; // Added atom type field
  reviewLevel?: number; // Added review level field
  createdAt?: string;
  updatedAt?: string;
  // Enhanced with level statistics for consistent next review level display
  levelStatistics?: Record<string, unknown>; // Level statistics from backend
  // Legacy review fields removed - calculated dynamically from backend:
  // - reviewCount, nextReviewDate, lastReviewDate, easeFactor, currentInterval
}

// Interface for the atom structure sent to the backend in saveExtractedAtoms
export interface SaveAtomPayload {
  atomId: string;
  noteId?: string;
  title: string;
  content: string;
  tags: string[];
  importanceScore: number;
  difficultyScore: number;
  type: string;
}

// Mindmap-specific node payload for create/update
export interface NodePayload {
  title: string;
  content?: string;
  icon: string;
  userId: string;
  parentNodeId: string;
  ParentNodeId?: string | null; // For API requests - backend expects this field name
  children?: MindmapNode[]; 
  nodeIds?: string[];
}

// MindmapNode structure returned by the API (used as nodeRef in mindmap)
export interface MindmapNode {
  nodeId: string; // Maps to NodeId in MindmapNode
  noteId: string;
  parentNodeId: string | null; // Maps to ParentNodeId in MindmapNode
  childNodeIds: string[]; // Maps to ChildNodeIds in MindmapNode
  title: string;
  content?: string; // Maps to Content in MindmapNode
  ParentNodeId?: string | null; // For API requests - backend expects this field name
  positionX?: number;
  positionY?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateAtomRequest {
  userId: string;
  atomId: string;
  title: string;
  content: string;
  tags: string[];
  importanceScore?: number;
  difficultyScore?: number;
  noteId?: string;
}

export interface SearchAtomsRequest {
  query: string;
  userId: string;
  searchType: 'basic' | 'fulltext' | 'phonetic';
  page: number;
  pageSize: number;
  includeArchived: boolean;
}

export interface SoftDeleteAtomRequest {
  atomId: string;
  userId: string;
}