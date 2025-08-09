/**
 * Atom API Service
 * 
 * This service handles all API requests related to atoms in the application.
 * It uses the base API client for making HTTP requests.
 */

import { api } from './client';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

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
  noteTitle?: string;
}

export interface UIAtom {
  atomId: string;
  title: string;
  content: string;
  tags: string[];
  type: string;
  importanceScore: number;
  difficultyScore: number;
  noteId?: string;
  noteTitle?: string;
  reviewLevel?: number;
  level?: number;
  isArchived?: boolean;
  isDeleted?: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
  metadata?: Record<string, any>;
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
  data: T | null;
  error: Error | null;
  status: number;
}

// Deletion-related interfaces
export interface SoftDeleteAtomRequest {
  atomId: string;
  userId: string;
}

export interface CreateAtomRequest {
  userId: string;
  title: string;
  content: string;
  type: string;
  importanceScore: number;
  difficultyScore: number;
  tags: string[];
  noteId?: string;
}

export interface UpdateAtomRequest {
  title: string;
  content: string;
  tags: string[];
  importanceScore: number;
  difficultyScore: number;
  noteId?: string;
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
      
      const response = await api.post<ExtractAtomsResponse>(`${ATOMS_ENDPOINT}/extract`, request);
      
      if (response.error) {
        console.error('[API] Error extracting atoms:', response.error.message);
        console.error('[API] Status code:', response.status);
        return {
          success: false,
          error: response.error.message
        };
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

      const saveRequest: SaveExtractedAtomsRequest = {
        userId,
        noteId,
        atoms: atoms.map(atom => ({
          atomId: atom.atomId,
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
      }

      console.log('[API] Atoms saved successfully:', response.data.totalSaved);
      return true;
    } catch (error) {
      console.error('[API] Exception in saveExtractedAtoms:', error);
      return false;
    }
  },

  /**
   * Calculate optimal chunk size based on content length (mirrors backend logic)
   * This is for display/debugging purposes only - the backend will do the actual calculation
   */
  calculateOptimalChunkSize(contentLength: number): number {
    return contentLength < 2000 ? 400 :   // Short note
           contentLength < 5000 ? 600 :   // Medium note
           contentLength < 10000 ? 800 :  // Long note
           1000;                          // Very long note
  },

  /**
   * Calculate optimal chunk overlap based on chunk size (mirrors backend logic)
   * This is for display/debugging purposes only - the backend will do the actual calculation
   */
  calculateOptimalChunkOverlap(chunkSize: number): number {
    return Math.max(50, Math.floor(chunkSize / 8)); // 12.5% overlap, minimum 50
  },

  /**
   * Get extraction parameters that would be used for given content
   * This is for display/debugging purposes only
   */
  getExtractionParameters(content: string): { chunkSize: number; chunkOverlap: number } {
    const chunkSize = this.calculateOptimalChunkSize(content.length);
    const chunkOverlap = this.calculateOptimalChunkOverlap(chunkSize);
    return { chunkSize, chunkOverlap };
  },

  /**
   * Generate fallback atoms from text content (for when API fails)
   */
  generateFallbackAtoms(textContent: string): UIAtom[] {
    const paragraphs = textContent
      .split('\n\n')
      .filter((p: string) => p.trim().length > 0);

    return paragraphs.map((content: string, index: number) => ({
      atomId: `atom-${Date.now()}-${index}`,
      title: this.generateTitleFromContent(content),
      content,
      tags: this.generateTagsFromContent(content),
      type: 'concept', // Default type for fallback atoms
      importanceScore: Math.floor(Math.random() * 3) + 3, // 3-5
      difficultyScore: Math.floor(Math.random() * 3) + 2, // 2-4
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  },

  /**
   * Generate title from content
   */
  generateTitleFromContent(content: string): string {
    // Try to extract the first meaningful phrase or sentence
    const firstSentence = content.split(/[.!?]\s+/)[0].trim();

    if (firstSentence.length > 60) {
      // If first sentence is too long, try to find a shorter meaningful phrase
      const words = firstSentence.split(' ');
      let title = '';
      for (const word of words) {
        if ((title + ' ' + word).length > 50) break;
        title += (title ? ' ' : '') + word;
      }
      return title + '...';
    }

    return firstSentence || content.substring(0, 50) + '...';
  },

  /**
   * Generate tags based on content keywords
   */
  generateTagsFromContent(content: string): string[] {
    const tags: string[] = [];

    // Simple keyword extraction
    const keywords = [
      { word: 'machine learning', tag: 'machine-learning' },
      { word: 'neural network', tag: 'neural-networks' },
      { word: 'deep learning', tag: 'deep-learning' },
      { word: 'supervised learning', tag: 'supervised-learning' },
      { word: 'unsupervised learning', tag: 'unsupervised-learning' },
      { word: 'reinforcement learning', tag: 'reinforcement-learning' },
      { word: 'AI', tag: 'AI' },
      { word: 'algorithm', tag: 'algorithm' },
      { word: 'data', tag: 'data' },
      { word: 'model', tag: 'model' },
      { word: 'training', tag: 'training' },
      { word: 'example', tag: 'example' },
      { word: 'concept', tag: 'concept' },
      { word: 'definition', tag: 'definition' },
    ];

    const contentLower = content.toLowerCase();
    keywords.forEach(({ word, tag }) => {
      if (contentLower.includes(word.toLowerCase()) && !tags.includes(tag)) {
        tags.push(tag);
      }
    });

    // Add a default tag if none found
    if (tags.length === 0) {
      tags.push('general');
    }

    return tags.slice(0, 3); // Limit to 3 tags
  },

  /**
   * Get all atoms for a specific user
   */
  getAtomsByUser: async (userId: string): Promise<UIAtom[]> => {
    try {
      console.log('[API] Getting atoms for user:', userId);
      
      const apiUrl = `${ATOMS_ENDPOINT}?userId=${encodeURIComponent(userId)}`;
      console.log('[API] Making request to:', apiUrl);
      
      const response = await api.get<any>(apiUrl);
      
      if (response.error) {
        console.error('[API] Error getting user atoms:', response.error.message);
        return [];
      } else if (!response.data) {
        console.error('[API] No data returned from getAtomsByUser');
        return [];
      }
      
      // Handle different response formats from backend
      let atoms = [];
      
      if (response.data && typeof response.data === 'object') {
        if (response.data.success !== undefined) {
          if (!response.data.success) {
            console.error('[API] API returned unsuccessful response:', response.data.message || 'Unknown error');
            return [];
          }
          atoms = response.data.atoms || response.data.Atoms || response.data?.atoms || response.data?.Atoms || [];
        } else if (response.data.Success !== undefined) {
          if (!response.data.Success) {
            console.error('[API] API returned unsuccessful response:', response.data.Message || 'Unknown error');
            return [];
          }
          atoms = response.data.Atoms || response.data.atoms || [];
        } else {
          atoms = response.data.atoms || response.data.Atoms || response.data || [];
        }
      }
      
      if (!Array.isArray(atoms)) {
        console.error('[API] Atoms is not an array:', atoms);
        return [];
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
  archiveAtom: async (atomId: string, isArchived: boolean): Promise<ApiResponse<any>> => {
    try {
      console.log(`[API] ${isArchived ? 'Archiving' : 'Unarchiving'} atom:`, atomId);
      
      const response = await api.put<ApiResponse<any>>(`${ATOMS_ENDPOINT}/${atomId}/archive`, { archive: isArchived });
      
      if (response.error) {
        console.error('[API] Error archiving atom:', response.error.message);
        return {
          data: null,
          error: response.error,
          status: response.status || 500
        };
      }
      
      console.log(`[API] Atom ${isArchived ? 'archived' : 'unarchived'} successfully`);
      return response.data || {
        data: null,
        error: new Error('No response data'),
        status: 500
      };
    } catch (error) {
      console.error('[API] Exception in archiveAtom:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred'),
        status: 500
      };
    }
  },

  /**
   * Hard delete an atom (immediate permanent removal)
   */
  deleteAtom: async (atomId: string): Promise<ApiResponse<any>> => {
    try {
      console.log('[API] Hard deleting atom:', atomId);
      
      const response = await api.delete<ApiResponse<any>>(`${ATOMS_ENDPOINT}/${atomId}`);
      
      if (response.error) {
        console.error('[API] Error deleting atom:', response.error.message);
        return {
          data: null,
          error: response.error,
          status: response.status || 500
        };
      }
      
      console.log('[API] Atom deleted successfully');
      return response.data || {
        data: null,
        error: new Error('No response data'),
        status: 500
      };
    } catch (error) {
      console.error('[API] Exception in deleteAtom:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred'),
        status: 500
      };
    }
  },

  /**
   * Soft delete an atom (move to trash)
   */
  softDeleteAtom: async (atomId: string, userId: string): Promise<boolean> => {
    try {
      console.log('[API] Soft deleting atom:', atomId);

      const request: SoftDeleteAtomRequest = { atomId, userId };
      const response = await api.post<ApiResponse<any>>(`${ATOMS_ENDPOINT}/soft-delete`, request);

      if (response.error) {
        console.error('[API] Error soft deleting atom:', response.error.message);
        return false;
      }

      console.log('[API] softDeleteAtom - response:', response);
      console.log('[API] softDeleteAtom - response.data:', response.data);

      if (response.data && typeof response.data === 'object' && 'success' in response.data) {
        return response.data.success === true;
      }
      return false;
    } catch (error) {
      console.error('[API] Exception in softDeleteAtom:', error);
      return false;
    }
  },

  /**
   * Get atom by ID
   */
  getAtomById: async (atomId: string): Promise<ApiResponse<UIAtom>> => {
    try {
      console.log('[API] Getting atom by ID:', atomId);
      
      const response = await api.get<Atom>(`${ATOMS_ENDPOINT}/${atomId}`);
      
      if (response.error) {
        console.error('[API] Error getting atom:', response.error.message);
        return {
          data: null,
          error: response.error,
          status: response.status || 500
        };
      }

      if (!response.data) {
        console.error('[API] API returned no data');
        return {
          data: null,
          error: new Error('Failed to get atom'),
          status: 404
        };
      }

      // Transform backend Atom to UIAtom
      const uiAtom: UIAtom = {
        atomId: response.data.atomId,
        title: response.data.title,
        content: response.data.content,
        type: response.data.type,
        tags: response.data.tags,
        // Backend returns lowercase field names
        importanceScore: response.data.importanceScore || 3.0,
        difficultyScore: response.data.difficultyScore || 3.0,
        noteId: response.data.noteId,
        noteTitle: response.data.noteId ? (response.data.noteTitle || 'No Source Note') : 'No Source Note',
        isArchived: response.data.isArchived,
        isDeleted: response.data.isDeleted,
        deletedAt: response.data.deletedAt,
        createdAt: response.data.createdAt,
        updatedAt: response.data.updatedAt
      };
      
      return {
        data: uiAtom,
        error: null,
        status: 200
      };
    } catch (error) {
      console.error('[API] Exception in getAtomById:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred'),
        status: 500
      };
    }
  },

  /**
   * Create a new atom
   */
  createAtom: async (request: CreateAtomRequest): Promise<{ id: string; title: string } | null> => {
    try {
      console.log('[API] Creating new atom:', {
        title: request.title,
        userId: request.userId,
        noteId: request.noteId
      });

      const response = await api.post<Atom>(`${ATOMS_ENDPOINT}`, request);

      if (response.error) {
        console.error('[API] Error creating atom:', response.error.message);
        return null;
      }

      if (!response.data) {
        console.error('[API] API returned no data');
        return null;
      }

      return {
        id: response.data.atomId,
        title: response.data.title // Return the title (may be auto-generated by server)
      };
    } catch (error) {
      console.error('[API] Exception in createAtom:', error);
      return null;
    }
  },

  /**
   * Update an existing atom
   */
  updateAtom: async (atomId: string, request: UpdateAtomRequest): Promise<{ title: string } | boolean> => {
    try {
      console.log('[API] Updating atom:', atomId, {
        title: request.title,
        noteId: request.noteId
      });

      // Format request to match backend expectations
      const backendRequest = {
        title: request.title,
        content: request.content,
        tags: request.tags, // Backend expects List<string>, which maps to string[]
        importanceScore: request.importanceScore,
        difficultyScore: request.difficultyScore,
        noteId: request.noteId
      };

      const response = await api.put<Atom>(`${ATOMS_ENDPOINT}/${atomId}`, backendRequest);

      if (response.error) {
        console.error('[API] Error updating atom:', response.error.message);
        return false;
      }

      if (!response.data) {
        return false;
      }

      return {
        title: response.data.title // Return the title (may be auto-generated by server)
      };
    } catch (error) {
      console.error('[API] Exception in updateAtom:', error);
      return false;
    }
  },

  /**
   * Search atoms
   */
  searchAtoms: async (query: string, options: {
    page: number;
    pageSize: number;
    includeArchived: boolean;
  }): Promise<{ success: boolean; atoms?: UIAtom[]; error?: string }> => {
    try {
      console.log('[API] Searching atoms:', query, options);

      const response = await api.post<{ atoms: Atom[]; totalCount: number }>(`${ATOMS_ENDPOINT}/search`, {
        query,
        ...options
      });

      if (response.error) {
        console.error('[API] Error searching atoms:', response.error.message);
        return { success: false, error: response.error.message };
      }

      if (!response.data) {
        return { success: false, error: 'No data returned' };
      }

      const uiAtoms = atomService.transformAtomsForUI(response.data.atoms);
      return { success: true, atoms: uiAtoms };
    } catch (error) {
      console.error('[API] Exception in searchAtoms:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  },

  /**
   * Transform API atoms to UI format
   */
  transformAtomsForUI: (apiAtoms: Atom[]): UIAtom[] => {
    return apiAtoms.map(atom => ({
      atomId: atom.atomId,
      title: atom.title,
      content: atom.content,
      tags: atom.tags,
      type: atom.type,
      // Backend returns lowercase field names
      importanceScore: atom.importanceScore || 3.0,
      difficultyScore: atom.difficultyScore || 3.0,
      noteId: atom.noteId,
      noteTitle: atom.noteId ? (atom.noteTitle || 'No Source Note') : 'No Source Note',
      isArchived: atom.isArchived || false,
      isDeleted: atom.isDeleted || false,
      deletedAt: atom.deletedAt,
      createdAt: atom.createdAt,
      updatedAt: atom.updatedAt
    }));
  },

  /**
   * Get all atoms in trash for a user
   */
  getTrashAtoms: async (userId: string): Promise<UIAtom[]> => {
    try {
      console.log('[API] Getting trash atoms for user:', userId);
      const request = { userId };
      const response = await api.post<any>(`${ATOMS_ENDPOINT}/trash`, request);
      if (response.error) {
        console.error('[API] Error getting trash atoms:', response.error.message);
        return [];
      }
      if (!response.data) {
        console.error('[API] No data returned from getTrashAtoms');
        return [];
      }
      // Xử lý nhiều format trả về từ backend
      let atomsRaw = [];
      if (response.data.data && Array.isArray(response.data.data.atoms)) {
        atomsRaw = response.data.data.atoms;
      } else if (Array.isArray(response.data.atoms)) {
        atomsRaw = response.data.atoms;
      } else if (Array.isArray(response.data.Atoms)) {
        atomsRaw = response.data.Atoms;
      } else if (Array.isArray(response.data)) {
        atomsRaw = response.data;
      } else {
        console.error('[API] Trash atoms response format not recognized:', response.data);
        return [];
      }
      console.log('[API] Trash atoms fetched successfully:', atomsRaw.length);
      return atomService.transformAtomsForUI(atomsRaw);
    } catch (error) {
      console.error('[API] Exception in getTrashAtoms:', error);
      return [];
    }
  },

  /**
   * Restore an atom from trash
   */
  restoreAtom: async (atomId: string, userId: string): Promise<boolean> => {
    try {
      console.log('[API] Restoring atom from trash:', atomId, userId);
      const request: RestoreAtomRequest = { atomId, userId };
      const response = await api.post<ApiResponse<any>>(`${ATOMS_ENDPOINT}/restore-from-trash`, request);
      if (response.error) {
        console.error('[API] Error restoring atom:', response.error.message);
        return false;
      }
      if (response.data && typeof response.data === 'object' && 'success' in response.data) {
        return response.data.success === true;
      }
      return false;
    } catch (error) {
      console.error('[API] Exception in restoreAtom:', error);
      return false;
    }
  },

  /**
   * Permanently delete an atom (hard delete)
   */
  permanentlyDeleteAtom: async (atomId: string, userId: string): Promise<boolean> => {
    try {
      console.log('[API] Permanently deleting atom:', atomId, userId);
      const request = { AtomId: atomId, UserId: userId };
      // Lấy token nếu có
      let token: string | null = null;
      try {
        // Add a small delay to ensure SecureStore is ready
        await new Promise(resolve => setTimeout(resolve, 10));
        token = await SecureStore.getItemAsync('notesprint_auth_token');
      } catch (error) {
        console.warn('Error getting token from SecureStore:', error);
        // Check if the error is related to NativeModule
        if (error && typeof error === 'object' && 'message' in error) {
          const errorMessage = (error as Error).message;
          if (errorMessage.includes('NativeModule') || errorMessage.includes('undefined')) {
            console.warn('SecureStore NativeModule not available in atomService');
          }
        }
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      // Dùng axios.delete trực tiếp vì api.delete không hỗ trợ body
      const url = `https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/atoms/permanent-delete`;
      const response = await axios.delete(url, {
        data: request,
        headers,
      });
      if (response.data && typeof response.data === 'object' && 'success' in response.data) {
        return response.data.success === true;
      }
      return false;
    } catch (error: any) {
      console.error('[API] Error permanently deleting atom:', error?.response?.data || error?.message || error);
      return false;
    }
  },

  /**
   * Empty all atoms in trash for a user
   */
  emptyTrash: async (userId: string): Promise<boolean> => {
    try {
      console.log('[API] Emptying trash for user:', userId);
      const request = { userId };
      const response = await api.post<any>(`${ATOMS_ENDPOINT}/empty-trash`, request);
      if (response.error) {
        console.error('[API] Error emptying trash:', response.error.message);
        return false;
      }
      if (response.data && typeof response.data === 'object' && 'success' in response.data) {
        return response.data.success === true;
      }
      return false;
    } catch (error) {
      console.error('[API] Exception in emptyTrash:', error);
      return false;
    }
  },

  /**
   * Get atoms that belong to a specific note and are currently in trash
   */
  getTrashedAtomsByNoteId: async (noteId: string): Promise<UIAtom[]> => {
    try {
      console.log('[API] Getting trashed atoms for note:', noteId);
      const queryParams = new URLSearchParams({ noteId });
      const response = await api.get<any>(`${ATOMS_ENDPOINT}/trashed-by-note?${queryParams}`);

      if (response.error) {
        console.error('[API] Error getting trashed atoms by note:', response.error.message);
        return [];
      }

      if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for getTrashedAtomsByNoteId');
        return [];
      }

      // Handle different response formats
      let atomsRaw = [];
      if (response.data.data && Array.isArray(response.data.data.atoms)) {
        atomsRaw = response.data.data.atoms;
      } else if (Array.isArray(response.data.atoms)) {
        atomsRaw = response.data.atoms;
      } else {
        console.error('[API] Trashed atoms by note response format not recognized:', response.data);
        return [];
      }

      console.log('[API] Trashed atoms by note fetched successfully:', atomsRaw.length);
      return atomService.transformAtomsForUI(atomsRaw);
    } catch (error) {
      console.error('[API] Exception in getTrashedAtomsByNoteId:', error);
      return [];
    }
  },

  /**
   * Permanently delete multiple atoms in a batch operation
   */
  batchPermanentlyDeleteAtoms: async (atomIds: string[], userId: string): Promise<{ success: boolean; deletedCount: number; errors: string[] }> => {
    try {
      console.log('[API] Batch permanently deleting atoms:', atomIds.length, 'atoms for user:', userId);
      console.log('[API] Atom IDs:', atomIds);
      console.log('[API] Request payload:', { AtomIds: atomIds, UserId: userId });

      // Validate atom IDs format
      const invalidIds = atomIds.filter(id => !id || typeof id !== 'string' || id.trim().length === 0);
      if (invalidIds.length > 0) {
        console.error('[API] Invalid atom IDs detected:', invalidIds);
        return { success: false, deletedCount: 0, errors: ['Invalid atom IDs provided'] };
      }

      const request = { AtomIds: atomIds, UserId: userId };
      const response = await api.delete<any>(`${ATOMS_ENDPOINT}/batch-permanent-delete`, request);

      if (response.error) {
        console.error('[API] Error batch permanently deleting atoms:', response.error.message);
        return { success: false, deletedCount: 0, errors: [response.error.message] };
      }

      if (!response.data) {
        console.error('[API] No response data for batch permanent delete');
        return { success: false, deletedCount: 0, errors: ['No response data'] };
      }

      // Handle response format
      const success = response.data.success === true;
      const deletedCount = response.data.data?.deletedCount || 0;
      const errors = response.data.data?.errors || [];

      // Filter out "Atom not found" errors if some atoms were successfully deleted
      // This handles the case where atoms might have been deleted by another process
      const filteredErrors = errors.filter((error: string) => !error.includes('not found'));
      const hasOnlyNotFoundErrors = errors.length > 0 && filteredErrors.length === 0 && deletedCount === 0;

      console.log('[API] Batch permanent delete result:', {
        success,
        deletedCount,
        originalErrors: errors.length,
        filteredErrors: filteredErrors.length,
        hasOnlyNotFoundErrors
      });

      return {
        success: hasOnlyNotFoundErrors ? true : (filteredErrors.length === 0),
        deletedCount,
        errors: hasOnlyNotFoundErrors ? [] : filteredErrors
      };
    } catch (error) {
      console.error('[API] Exception in batchPermanentlyDeleteAtoms:', error);
      return {
        success: false,
        deletedCount: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error occurred']
      };
    }
  },

  /**
   * Restore multiple atoms from trash in a batch operation
   */
  batchRestoreAtomsFromTrash: async (atomIds: string[], userId: string): Promise<{ success: boolean; restoredCount: number; errors: string[] }> => {
    try {
      console.log('[API] Batch restoring atoms from trash:', atomIds.length, 'atoms for user:', userId);
      console.log('[API] Atom IDs:', atomIds);

      const request = { AtomIds: atomIds, UserId: userId };
      const response = await api.post<any>(`${ATOMS_ENDPOINT}/batch-restore-from-trash`, request);

      if (response.error) {
        console.error('[API] Error batch restoring atoms from trash:', response.error.message);
        return { success: false, restoredCount: 0, errors: [response.error.message] };
      }

      if (!response.data) {
        console.error('[API] No response data for batch restore from trash');
        return { success: false, restoredCount: 0, errors: ['No response data'] };
      }

      // Handle response format
      const success = response.data.success === true;
      const restoredCount = response.data.data?.restoredCount || 0;
      const errors = response.data.data?.errors || [];

      console.log('[API] Batch restore from trash result:', { success, restoredCount, errors: errors.length });
      return { success, restoredCount, errors };
    } catch (error) {
      console.error('[API] Exception in batchRestoreAtomsFromTrash:', error);
      return {
        success: false,
        restoredCount: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error occurred']
      };
    }
  },

  /**
   * Get comprehensive atom details including review data
   * Combines basic atom data with review statistics from note statistics
   * (Matching web frontend functionality)
   */
  getAtomDetailWithReviewData: async (atomId: string): Promise<{
    atom: UIAtom | null;
    reviewData: {
      currentLevel: number;
      reviewStatus: 'not_started' | 'in_progress' | 'completed' | 'failed';
      totalAttempts: number;
      successfulAttempts: number;
      lastReviewDate?: string;
      nextReviewLevel: number;
      scores: {
        level1: number[];
        level2: number[];
        level3: number[];
      };
      failureDetails?: {
        level: number;
        reason: string;
        timestamp: string;
      };
      recentSessions: Array<{
        sessionId: string;
        startTime: string;
        endTime?: string;
        status: string;
        totalQuestions: number;
        correctAnswers: number;
        averageScore: number;
        totalResponseTime: number;
      }>;
      detailedAttempts: any[];
      performance: {
        averageResponseTime: number;
        accuracyRate: number;
        totalReviewSessions: number;
        firstReviewDate: string;
        lastReviewDate: string;
        consecutiveCorrectAnswers: number;
        longestStreak: number;
        levelPerformance: Record<number, number>;
      };
      questionHistory: any[];
    } | null;
  }> => {
    try {
      // Get basic atom data
      const atomResponse = await atomService.getAtomById(atomId);
      if (atomResponse.error || !atomResponse.data) {
        console.error(`Atom not found: ${atomId}`);
        return { atom: null, reviewData: null };
      }

      const atom = atomResponse.data;

      // Get note statistics to find this atom's review data
      if (!atom.noteId) {
        console.warn(`Atom ${atomId} has no noteId, cannot fetch review data`);
        return { atom, reviewData: null };
      }

      // Import notesService dynamically to avoid circular dependencies
      const { notesService } = await import('./notesService');
      const noteStats = await notesService.getNoteStatistics(atom.noteId);

      if (!noteStats || !noteStats.atoms) {
        console.warn(`No note statistics found for noteId: ${atom.noteId}`);
        return { atom, reviewData: null };
      }

      // Find this atom's statistics in the note statistics
      const atomStats = noteStats.atoms.find(a => a.atomId === atomId);
      if (!atomStats) {
        console.warn(`Atom ${atomId} not found in note statistics`);
        return { atom, reviewData: null };
      }

      // Return combined data
      return {
        atom,
        reviewData: {
          currentLevel: atomStats.currentLevel,
          reviewStatus: atomStats.reviewStatus,
          totalAttempts: atomStats.totalAttempts,
          successfulAttempts: atomStats.successfulAttempts,
          lastReviewDate: atomStats.lastReviewDate,
          nextReviewLevel: atomStats.nextReviewLevel,
          scores: atomStats.scores,
          failureDetails: atomStats.failureDetails,
          recentSessions: atomStats.recentSessions,
          detailedAttempts: atomStats.detailedAttempts,
          performance: atomStats.performance,
          questionHistory: atomStats.questionHistory
        }
      };
    } catch (error) {
      console.error('Error fetching atom detail with review data:', error);
      return { atom: null, reviewData: null };
    }
  },
};