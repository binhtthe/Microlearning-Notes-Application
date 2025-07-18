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
  isDeleted?: boolean;
  deletedAt?: string;
  importanceScore: number;
  difficultyScore: number;
  // Legacy review fields removed - will be calculated by backend when needed:
  // - currentInterval, easeFactor, reviewCount, nextReviewDate, lastReviewDate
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
  isArchived?: boolean;
  isDeleted?: boolean;
  deletedAt?: string;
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

// Deletion-related interfaces
export interface SoftDeleteAtomRequest {
  atomId: string;
  userId: string;
}

export interface RestoreAtomRequest {
  atomId: string;
  userId: string;
}

export interface PermanentDeleteAtomRequest {
  atomId: string;
  userId: string;
}

export interface EmptyTrashRequest {
  userId: string;
}

export interface GetTrashAtomsRequest {
  userId: string;
}

export interface BatchDeleteAtomsRequest {
  AtomIds: string[];
}

export interface BatchDeleteAtomsResponse {
  DeletedAtoms: UIAtom[];
  Errors: string[];
  Success: boolean;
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
      } else if (!response.data.success) {
        console.error('[API] API returned unsuccessful response:', response.data.message);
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
   * Create a new atom
   */
  createAtom: async (atomData: {
    userId: string;
    title: string;
    content: string;
    type: string;
    importanceScore: number;
    difficultyScore: number;
    tags: string[];
    noteId?: string | null;
  }): Promise<UIAtom | null> => {
    try {
      console.log('[API] Creating new atom:', atomData);
      console.log('[API] Endpoint URL:', `${ATOMS_ENDPOINT}`);
      console.log('[API] Full request payload:', JSON.stringify(atomData, null, 2));

      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for atom creation');

        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1000));

        const mockAtom: UIAtom = {
          id: `mock-atom-${Date.now()}`,
          title: atomData.title,
          content: atomData.content,
          tags: atomData.tags,
          type: atomData.type,
          importanceScore: atomData.importanceScore,
          difficultyScore: atomData.difficultyScore,
          noteId: atomData.noteId || undefined,
          isArchived: false
        };

        console.log('[API] Successfully created atom (mock):', mockAtom);
        return mockAtom;
      }

      const response = await api.post<any>(`${ATOMS_ENDPOINT}`, atomData);

      console.log('[API] Raw response from createAtom:', response);
      console.log('[API] Response status:', response.status);
      console.log('[API] Response error:', response.error);
      console.log('[API] Response data:', response.data);

      if (response.error) {
        console.error('[API] Error creating atom:', response.error.message);
        console.error('[API] Full error object:', response.error);
        return null;
      } else if (!response.data) {
        console.error('[API] No response data from atom creation');
        console.error('[API] Response status was:', response.status);
        return null;
      }

      // The backend returns CreateAtomResponse directly: { Atom: {...}, Message: "..." }
      const createAtomResponse = response.data;
      const createdAtom = createAtomResponse.Atom || createAtomResponse.atom;

      if (!createdAtom) {
        console.error('[API] No atom data in response:', createAtomResponse);
        return null;
      }

      const uiAtom: UIAtom = {
        id: createdAtom.AtomId || createdAtom.atomId,
        title: createdAtom.Title || createdAtom.title,
        content: createdAtom.Content || createdAtom.content,
        tags: createdAtom.Tags || createdAtom.tags || [],
        type: createdAtom.Type || createdAtom.type,
        importanceScore: createdAtom.ImportanceScore || createdAtom.importanceScore,
        difficultyScore: createdAtom.DifficultyScore || createdAtom.difficultyScore,
        noteId: createdAtom.NoteId || createdAtom.noteId,
        isArchived: createdAtom.IsArchived || createdAtom.isArchived || false
      };

      console.log('[API] Atom created successfully:', uiAtom);
      return uiAtom;
    } catch (error) {
      console.error('[API] Exception in createAtom:', error);
      return null;
    }
  },

  /**
   * Update an existing atom
   */
  updateAtom: async (atomId: string, updatedAtom: {
    title: string;
    content: string;
    tags: string[];
    importanceScore?: number;
    difficultyScore?: number;
    noteId?: string | null;
  }): Promise<boolean> => {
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
      } else if (!response.data || !response.data.success) {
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
   * Get all atoms for a specific user
   */
  getAtomsByUser: async (userId: string): Promise<UIAtom[]> => {
    try {
      console.log('[API] Getting atoms for user:', userId);
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for user atoms');
        return [
          {
            id: 'mock-atom-1',
            title: 'React Hooks Concept',
            content: 'useState is a Hook that lets you add React state to function components. It returns an array with two elements: the current state value and a setter function.',
            tags: ['react', 'hooks', 'state'],
            type: 'concept',
            importanceScore: 0.9,
            difficultyScore: 0.3, // Easy
            noteId: 'mock-note-1',
            isArchived: false
          },
          {
            id: 'mock-atom-2',
            title: 'JavaScript Closure',
            content: 'A closure is a function having access to the parent scope, even after the parent function has closed. This is a powerful feature in JavaScript.',
            tags: ['javascript', 'closure', 'scope'],
            type: 'definition',
            importanceScore: 0.8,
            difficultyScore: 0.8, // Hard
            noteId: 'mock-note-2',
            isArchived: false
          },
          {
            id: 'mock-atom-3',
            title: 'API Integration Pattern',
            content: 'When integrating with REST APIs, always handle errors gracefully and provide fallback mechanisms for better user experience.',
            tags: ['api', 'rest', 'integration'],
            type: 'best-practice',
            importanceScore: 0.7,
            difficultyScore: 0.5, // Medium
            noteId: 'mock-note-3',
            isArchived: false
          },
          {
            id: 'mock-atom-4',
            title: 'TypeScript Interface',
            content: 'Interfaces in TypeScript define the structure of objects and help with type checking during development.',
            tags: ['typescript', 'interface', 'types'],
            type: 'concept',
            importanceScore: 0.85,
            difficultyScore: 0.4, // Easy-Medium
            isArchived: true // Archived example
          },
          {
            id: 'mock-atom-5',
            title: 'Mobile UI Best Practices',
            content: 'Design mobile interfaces with touch-first approach, adequate spacing for fingers, and clear visual hierarchy.',
            tags: ['mobile', 'ui', 'design'],
            type: 'guideline',
            importanceScore: 0.75,
            difficultyScore: 0.6, // Medium
            noteId: 'mock-note-4',
            isArchived: false
          }
        ];
      }
      
      const apiUrl = `${ATOMS_ENDPOINT}?userId=${encodeURIComponent(userId)}`;
      console.log('[API] Making request to:', apiUrl);
      console.log('[API] User ID being sent:', userId);
      
      const response = await api.get<any>(apiUrl);
      
      console.log('[API] Response status:', response.status);
      console.log('[API] Response error:', response.error);
      console.log('[API] Raw response from getAtomsByUser:', JSON.stringify(response, null, 2));
      
      if (response.error) {
        console.error('[API] Error getting user atoms:', response.error.message);
        return [];
      } else if (!response.data) {
        console.error('[API] No data returned from getAtomsByUser');
        return [];
      }
      
      // Handle different response formats from backend
      let atoms = [];
      
      console.log('[API] Analyzing response structure...');
      console.log('[API] response.data type:', typeof response.data);
      console.log('[API] response.data keys:', response.data ? Object.keys(response.data) : 'null');
      
      // Check if response.data has success field (wrapped response)
      if (response.data && typeof response.data === 'object') {
        // Case 1: Wrapped response with success field
        if (response.data.success !== undefined) {
          console.log('[API] Detected wrapped response with success field');
          if (!response.data.success) {
            console.error('[API] API returned unsuccessful response:', response.data.message || 'Unknown error');
            return [];
          }
          // Try multiple possible paths for atoms array
          atoms = response.data.atoms || response.data.Atoms || response.data.data?.atoms || response.data.data?.Atoms || [];
        }
        // Case 2: Direct response with Success field (PascalCase)
        else if (response.data.Success !== undefined) {
          console.log('[API] Detected PascalCase response with Success field');
          if (!response.data.Success) {
            console.error('[API] API returned unsuccessful response:', response.data.Message || 'Unknown error');
            return [];
          }
          atoms = response.data.Atoms || response.data.atoms || [];
        }
        // Case 3: Direct atoms array or object with atoms
        else {
          console.log('[API] Detected direct response format');
          atoms = response.data.atoms || response.data.Atoms || response.data || [];
        }
      } else {
        console.log('[API] Response data is not an object');
        atoms = [];
      }
      
      console.log('[API] Extracted atoms array:', atoms);
      console.log('[API] Atoms array length:', Array.isArray(atoms) ? atoms.length : 'Not an array');
      
      if (!Array.isArray(atoms)) {
        console.error('[API] Atoms is not an array:', atoms);
        return [];
      }
      
      console.log('[API] User atoms fetched successfully:', atoms.length);
      
      if (atoms.length > 0) {
        console.log('[API] Sample atom structure:', atoms[0]);
      }
      
      return atomService.transformAtomsForUI(atoms);
    } catch (error) {
      console.error('[API] Exception in getAtomsByUser:', error);
      return [];
    }
  },

  /**
   * Archive or unarchive an atom
   */
  archiveAtom: async (atomId: string, isArchived: boolean): Promise<boolean> => {
    try {
      console.log(`[API] ${isArchived ? 'Archiving' : 'Unarchiving'} atom:`, atomId);
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for atom archive');
        return true;
      }
      
      const response = await api.put<ApiResponse<any>>(`${ATOMS_ENDPOINT}/${atomId}/archive`, { isArchived });
      
      if (response.error) {
        console.error('[API] Error archiving atom:', response.error.message);
        return false;
      } else if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for atom archive');
        return false;
      }
      
      console.log(`[API] Atom ${isArchived ? 'archived' : 'unarchived'} successfully`);
      return true;
    } catch (error) {
      console.error('[API] Exception in archiveAtom:', error);
      return false;
    }
  },

  /**
   * Hard delete an atom (immediate permanent removal)
   */
  deleteAtom: async (atomId: string): Promise<boolean> => {
    try {
      console.log('[API] Hard deleting atom:', atomId);
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for atom deletion');
        return true;
      }
      
      const response = await api.delete<ApiResponse<any>>(`${ATOMS_ENDPOINT}/${atomId}`);
      
      if (response.error) {
        console.error('[API] Error deleting atom:', response.error.message);
        return false;
      } else if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for atom deletion');
        return false;
      }
      
      console.log('[API] Atom deleted successfully');
      return true;
    } catch (error) {
      console.error('[API] Exception in deleteAtom:', error);
      return false;
    }
  },

  /**
   * Soft delete an atom (move to trash)
   */
  softDeleteAtom: async (atomId: string, userId: string): Promise<boolean> => {
    try {
      console.log('[API] Soft deleting atom:', atomId);
      
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for soft delete');
        return true;
      }
      
      const request: SoftDeleteAtomRequest = { atomId, userId };
      const response = await api.post<ApiResponse<any>>(`${ATOMS_ENDPOINT}/soft-delete`, request);
      
      if (response.error) {
        console.error('[API] Error soft deleting atom:', response.error.message);
        return false;
      } else if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for soft delete');
        return false;
      }
      
      console.log('[API] Atom moved to trash successfully');
      return true;
    } catch (error) {
      console.error('[API] Exception in softDeleteAtom:', error);
      return false;
    }
  },

  /**
   * Restore an atom from trash
   */
  restoreAtom: async (atomId: string, userId: string): Promise<boolean> => {
    try {
      console.log('[API] Restoring atom from trash:', atomId);
      
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for restore');
        return true;
      }
      
      const request: RestoreAtomRequest = { atomId, userId };
      const response = await api.post<ApiResponse<any>>(`${ATOMS_ENDPOINT}/restore-from-trash`, request);
      
      if (response.error) {
        console.error('[API] Error restoring atom:', response.error.message);
        return false;
      } else if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for restore');
        return false;
      }
      
      console.log('[API] Atom restored successfully');
      return true;
    } catch (error) {
      console.error('[API] Exception in restoreAtom:', error);
      return false;
    }
  },

  /**
   * Permanently delete an atom from trash
   */
  permanentlyDeleteAtom: async (atomId: string, userId: string): Promise<boolean> => {
    try {
      console.log('[API] Permanently deleting atom:', atomId);
      
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for permanent delete');
        return true;
      }
      
      const request: PermanentDeleteAtomRequest = { atomId, userId };
      const response = await api.delete<ApiResponse<any>>(`${ATOMS_ENDPOINT}/permanent-delete`, {
        data: request
      });
      
      if (response.error) {
        console.error('[API] Error permanently deleting atom:', response.error.message);
        return false;
      } else if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for permanent delete');
        return false;
      }
      
      console.log('[API] Atom permanently deleted successfully');
      return true;
    } catch (error) {
      console.error('[API] Exception in permanentlyDeleteAtom:', error);
      return false;
    }
  },

  /**
   * Get all atoms in trash for a user
   */
  getTrashAtoms: async (userId: string): Promise<UIAtom[]> => {
    try {
      console.log('[API] Getting trash atoms for user:', userId);
      
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for trash atoms');
        return [
          {
            id: 'trash-atom-1',
            title: 'Deleted React Concept',
            content: 'This is a deleted atom that is now in trash.',
            tags: ['react', 'deleted'],
            type: 'concept',
            importanceScore: 0.7,
            difficultyScore: 0.4,
            noteId: 'note-1',
            isArchived: false,
            isDeleted: true,
            deletedAt: new Date().toISOString()
          },
          {
            id: 'trash-atom-2',
            title: 'Deleted JavaScript Tip',
            content: 'Another deleted atom in the trash.',
            tags: ['javascript', 'deleted'],
            type: 'tip',
            importanceScore: 0.6,
            difficultyScore: 0.3,
            noteId: 'note-2',
            isArchived: false,
            isDeleted: true,
            deletedAt: new Date(Date.now() - 86400000).toISOString() // 1 day ago
          }
        ];
      }
      
      const request: GetTrashAtomsRequest = { userId };
      const response = await api.post<any>(`${ATOMS_ENDPOINT}/trash`, request);
      
      if (response.error) {
        console.error('[API] Error getting trash atoms:', response.error.message);
        return [];
      } else if (!response.data) {
        console.error('[API] No data returned from getTrashAtoms');
        return [];
      }
      
      // Handle different response formats
      let atoms = [];
      if (response.data.success !== undefined) {
        if (!response.data.success) {
          console.error('[API] API returned unsuccessful response:', response.data.message);
          return [];
        }
        atoms = response.data.atoms || response.data.Atoms || [];
      } else {
        atoms = response.data.atoms || response.data.Atoms || response.data || [];
      }
      
      if (!Array.isArray(atoms)) {
        console.error('[API] Trash atoms is not an array:', atoms);
        return [];
      }
      
      console.log('[API] Trash atoms fetched successfully:', atoms.length);
      return atomService.transformAtomsForUI(atoms);
    } catch (error) {
      console.error('[API] Exception in getTrashAtoms:', error);
      return [];
    }
  },

  /**
   * Empty entire trash (permanently delete all trashed atoms)
   */
  emptyTrash: async (userId: string): Promise<boolean> => {
    try {
      console.log('[API] Emptying trash for user:', userId);
      
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for empty trash');
        return true;
      }
      
      const request: EmptyTrashRequest = { userId };
      const response = await api.delete<ApiResponse<any>>(`${ATOMS_ENDPOINT}/trash`, {
        data: request
      });
      
      if (response.error) {
        console.error('[API] Error emptying trash:', response.error.message);
        return false;
      } else if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for empty trash');
        return false;
      }
      
      console.log('[API] Trash emptied successfully');
      return true;
    } catch (error) {
      console.error('[API] Exception in emptyTrash:', error);
      return false;
    }
  },

  /**
   * Batch delete multiple atoms (hard delete)
   */
  batchDeleteAtoms: async (atomIds: string[]): Promise<BatchDeleteAtomsResponse> => {
    try {
      console.log('[API] Batch deleting atoms:', atomIds);
      
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for batch delete');
        return {
          DeletedAtoms: [],
          Errors: [],
          Success: true
        };
      }
      
      const request: BatchDeleteAtomsRequest = { AtomIds: atomIds };
      const response = await api.post<BatchDeleteAtomsResponse>(`${ATOMS_ENDPOINT}/batch-delete`, request);
      
      if (response.error) {
        console.error('[API] Error batch deleting atoms:', response.error.message);
        return {
          DeletedAtoms: [],
          Errors: [response.error.message],
          Success: false
        };
      } else if (!response.data) {
        console.error('[API] No data returned from batch delete');
        return {
          DeletedAtoms: [],
          Errors: ['No response data'],
          Success: false
        };
      }
      
      console.log('[API] Batch delete completed:', response.data.Success);
      return response.data;
    } catch (error) {
      console.error('[API] Exception in batchDeleteAtoms:', error);
      return {
        DeletedAtoms: [],
        Errors: [error instanceof Error ? error.message : 'Unknown error'],
        Success: false
      };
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
      noteId: atom.noteId,
      isArchived: atom.isArchived || false,
      isDeleted: atom.isDeleted || false,
      deletedAt: atom.deletedAt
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
   * Search atoms with various search types
   */
  searchAtoms: async (
    query: string, 
    options: {
      page?: number;
      pageSize?: number;
      includeArchived?: boolean;
      searchType?: 'basic' | 'fulltext' | 'phonetic';
      userId?: string;
    } = {}
  ) => {
    try {
      const {
        page = 1,
        pageSize = 20,
        includeArchived = false,
        searchType = 'basic',
        userId
      } = options;

      console.log('[API] Searching atoms with query:', query, 'options:', options);

      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for atom search');
        // Return mock search results based on query
        const mockResults = [
          {
            id: 'search-atom-1',
            title: `Search result for "${query}"`,
            content: `This is a search result atom containing information about ${query}. It demonstrates how search functionality works.`,
            tags: ['search', 'result', query.toLowerCase()],
            type: 'concept',
            importanceScore: 0.9,
            difficultyScore: 0.4,
            noteId: 'search-note-1',
            isArchived: false
          }
        ];
        return {
          data: {
            success: true,
            atoms: mockResults,
            totalCount: mockResults.length,
            page,
            pageSize,
            searchType,
            message: `Mock search completed for "${query}"`
          },
          error: null,
          status: 200
        };
      }

      const requestBody = {
        query,
        userId,
        page,
        pageSize,
        includeArchived,
        searchType
      };

      console.log('[API] Search atoms request body:', requestBody);

      const response = await api.post<any>(`${ATOMS_ENDPOINT}/search`, requestBody);
      
      console.log('[API] Search atoms response:', response);
      
      if (response.error) {
        console.error('[API] Error searching atoms:', response.error.message);
        return {
          data: null,
          error: response.error,
          status: response.status || 500
        };
      }

      if (!response.data) {
        console.error('[API] No data returned from searchAtoms');
        return {
          data: null,
          error: new Error('No data returned from search'),
          status: 500
        };
      }

      // Handle different response formats
      let searchResult = response.data;
      
      // If the response has atoms, transform them for UI
      if (searchResult.atoms && Array.isArray(searchResult.atoms)) {
        searchResult.atoms = atomService.transformAtomsForUI(searchResult.atoms);
      }

      return {
        data: searchResult,
        error: null,
        status: 200
      };
    } catch (error) {
      console.error('[API] Exception in searchAtoms:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred during atom search'),
        status: 500
      };
    }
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