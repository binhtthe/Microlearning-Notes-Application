/**
 * Atom API Service
 * 
 * This service handles all API requests related to atoms in the application.
 * It uses the base API client for making HTTP requests.
 */

import { api } from './client';

// Type definitions for Atoms (matching backend structure)
export interface Atom {
  atomId: string;
  noteId: string;
  userId: string;
  title: string;
  content: string;
  type: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
  importanceScore: number;
  difficultyScore: number;
  currentInterval?: number;
  easeFactor?: number;
  reviewCount?: number;
  nextReviewDate?: string;
  lastReviewDate?: string;
}

export interface UIAtom {
  id: string;
  title: string;
  content: string;
  tags: string[];
  type: string;
  importanceScore: number;
  difficultyScore: number;
  noteId?: string;
}

export interface ExtractAtomsRequest {
  userId: string;
  content: string;
  chunkSize?: number;
  chunkOverlap?: number;
  noteId?: string;
}

export interface ExtractAtomsResponse {
  success: boolean;
  extractedAtoms?: Atom[];
  totalConcepts?: number;
  message?: string;
  error?: string;
}

export interface SaveExtractedAtomsRequest {
  userId: string;
  noteId?: string;
  atoms: Array<{
    atomId: string;
    noteId?: string;
    title: string;
    content: string;
    type?: string;
    importanceScore?: number;
    difficultyScore?: number;
    tags?: string[];
  }>;
}

export interface SaveExtractedAtomsResponse {
  success: boolean;
  savedAtoms?: Atom[];
  totalRequested: number;
  totalSaved: number;
  totalFailed: number;
  failedReasons?: string[];
  message: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

// Configuration for mock data
const USE_MOCK_DATA = false; // Set to true to use mock data instead of real API calls

// Mock data generator for testing when API fails
const generateMockAtoms = (content: string, count: number = 2): Atom[] => {
  const mockAtoms: Atom[] = [];
  
  for (let i = 0; i < count; i++) {
    const atomId = `mock-atom-${Date.now()}-${i}`;
    mockAtoms.push({
      atomId,
      noteId: `mock-note-${Date.now()}`,
      userId: "mock-user-id",
      title: `Key Concept ${i + 1}`,
      content: `This is a sample atom extracted from your content. It represents an important concept that can be used for spaced repetition learning.`,
      type: "concept",
      tags: ["concept", "important"],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isArchived: false,
      importanceScore: 0.8 - (i * 0.1),
      difficultyScore: 0.6 - (i * 0.1)
    });
  }
  
  return mockAtoms;
};

// Atom API endpoints
const ATOMS_ENDPOINT = '/atoms';

/**
 * Atom API Service with methods for extraction and saving operations
 */
export const atomService = {
  /**
   * Extract atoms from text content
   */
  extractAtoms: async (request: ExtractAtomsRequest): Promise<ExtractAtomsResponse> => {
    try {
      console.log('[API] Extracting atoms from content:', {
        contentLength: request.content.length,
        userId: request.userId,
        noteId: request.noteId
      });
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for atom extraction');
        
        // Generate mock atoms based on content
        const mockAtoms = generateMockAtoms(request.content);
        
        return {
          success: true,
          extractedAtoms: mockAtoms,
          totalConcepts: mockAtoms.length,
          message: `Successfully extracted ${mockAtoms.length} atoms (mock)`
        };
      }
      
      const response = await api.post<ExtractAtomsResponse>(`${ATOMS_ENDPOINT}/extract`, request);
      
      // Enhanced logging
      if (response.error) {
        console.error('[API] Error extracting atoms:', response.error.message);
        console.error('[API] Status code:', response.status);
      } else if (!response.data) {
        console.error('[API] No data returned from extractAtoms');
      } else if (!response.data.success && !response.data.Success) {
        console.error('[API] API returned unsuccessful response:', response.data.message || response.data.Message);
      } else {
        console.log('[API] Atoms extracted successfully:', response.data.totalConcepts);
      }
      
      return response.data || {
        success: false,
        error: 'No response data received'
      };
    } catch (error) {
      console.error('[API] Exception in extractAtoms:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred in extractAtoms'
      };
    }
  },

  /**
   * Save extracted atoms to the knowledge base
   */
  saveExtractedAtoms: async (
    atoms: UIAtom[], 
    userId: string, 
    noteId?: string
  ): Promise<boolean> => {
    try {
      console.log('[API] Saving extracted atoms:', {
        atomCount: atoms.length,
        userId,
        noteId
      });
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for saving atoms');
        
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        console.log('[API] Successfully saved atoms (mock)');
        return true;
      }
      
      const saveRequest: SaveExtractedAtomsRequest = {
        userId,
        noteId,
        atoms: atoms.map(atom => ({
          atomId: atom.id,
          noteId: atom.noteId,
          title: atom.title,
          content: atom.content,
          type: atom.type,
          importanceScore: atom.importanceScore,
          difficultyScore: atom.difficultyScore,
          tags: atom.tags
        }))
      };
      
      const response = await api.post<SaveExtractedAtomsResponse>(`${ATOMS_ENDPOINT}/save-extracted`, saveRequest);
      
      // Enhanced logging
      if (response.error) {
        console.error('[API] Error saving atoms:', response.error.message);
        console.error('[API] Status code:', response.status);
        return false;
      } else if (!response.data) {
        console.error('[API] No data returned from saveExtractedAtoms');
        return false;
      } else if (!response.data.success) {
        console.error('[API] API returned unsuccessful response:', response.data.message);
        return false;
      } else {
        console.log('[API] Atoms saved successfully:', response.data.totalSaved);
        return true;
      }
    } catch (error) {
      console.error('[API] Exception in saveExtractedAtoms:', error);
      return false;
    }
  },

  /**
   * Update an existing atom
   */
  updateAtom: async (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }): Promise<boolean> => {
    try {
      console.log('[API] Updating atom:', atomId);
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for atom update');
        return true;
      }
      
      const response = await api.put<ApiResponse<Atom>>(`${ATOMS_ENDPOINT}/${atomId}`, updatedAtom);
      
      if (response.error) {
        console.error('[API] Error updating atom:', response.error.message);
        return false;
      } else if (!response.data || (!response.data.success && !response.data.Success)) {
        console.error('[API] API returned unsuccessful response for atom update');
        return false;
      }
      
      console.log('[API] Atom updated successfully');
      return true;
    } catch (error) {
      console.error('[API] Exception in updateAtom:', error);
      return false;
    }
  },

  /**
   * Transform API atoms to UI format
   */
  transformAtomsForUI: (apiAtoms: Atom[]): UIAtom[] => {
    return apiAtoms.map(atom => ({
      id: atom.atomId,
      title: atom.title,
      content: atom.content,
      tags: atom.tags,
      type: atom.type,
      importanceScore: atom.importanceScore,
      difficultyScore: atom.difficultyScore,
      noteId: atom.noteId
    }));
  },

  /**
   * Generate fallback atoms for testing
   */
  generateFallbackAtoms: (content: string): UIAtom[] => {
    const words = content.split(/\s+/).filter(word => word.length > 3);
    const fallbackAtoms: UIAtom[] = [];
    
    // Generate 1-3 fallback atoms based on content
    const atomCount = Math.min(Math.max(1, Math.floor(words.length / 20)), 3);
    
    for (let i = 0; i < atomCount; i++) {
      fallbackAtoms.push({
        id: `fallback-${Date.now()}-${i}`,
        title: `Key Concept ${i + 1}`,
        content: `This is a fallback atom generated from your content. It represents an important concept that can be used for learning.`,
        tags: ['concept', 'fallback'],
        type: 'concept',
        importanceScore: 0.8 - (i * 0.1),
        difficultyScore: 0.6 - (i * 0.1)
      });
    }
    
    return fallbackAtoms;
  },

  /**
   * Get optimal chunk parameters for extraction
   */
  getExtractionParameters: (content: string) => {
    const contentLength = content.length;
    
    // Adjust chunk size based on content length
    let chunkSize = 1000; // Default
    let chunkOverlap = 200; // Default
    
    if (contentLength < 500) {
      chunkSize = 500;
      chunkOverlap = 100;
    } else if (contentLength > 5000) {
      chunkSize = 2000;
      chunkOverlap = 400;
    }
    
    return { chunkSize, chunkOverlap };
  }
}; 