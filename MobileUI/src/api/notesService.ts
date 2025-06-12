/**
 * Notes API Service
 * 
 * This service handles all API requests related to notes in the application.
 * It uses the base API client for making HTTP requests.
 */

import { api } from './client';

// Type definitions for Notes (matching backend structure)
export interface Note {
  noteId: string;
  title: string;
  content: string;
  format: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
  sourceType?: string;
  sourceUrl?: string;
  qualityScore: number;
  knowledgeDensity: number;
  wordCount: number;
  atomCount: number;
}

export interface NoteListResponse {
  notes: Note[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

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

export interface CreateNoteRequest {
  title: string;
  content: string;
  format?: string;
  tags?: string[];
  sourceType?: string;
  sourceUrl?: string;
}

export interface UpdateNoteRequest {
  noteId: string;
  title?: string;
  content?: string;
  format?: string;
  tags?: string[];
}

export interface UserLearningStatistics {
  totalNotes: number;
  archivedNotes: number;
  totalWords: number;
  totalAtoms: number;
  averageQualityScore: number;
  topTags: string[];
}

// Notes API endpoints
const NOTES_ENDPOINT = '/notes';
const ATOMS_ENDPOINT = '/atoms';

/**
 * Decode JWT token (basic decode, not verification)
 */
const decodeJWT = (token: string) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error('Error decoding JWT:', error);
    return null;
  }
};

/**
 * Notes API Service with methods for CRUD operations
 */
export const notesService = {
  /**
   * Get all notes for the current user with pagination
   */
  getAllNotes: async (page: number = 1, pageSize: number = 20, includeArchived: boolean = false) => {
    const queryParams = new URLSearchParams({
      page: page.toString(),
      pageSize: pageSize.toString(),
      includeArchived: includeArchived.toString()
    });
    
    const response = await api.get<ApiResponse<NoteListResponse>>(`${NOTES_ENDPOINT}?${queryParams}`);
    return response;
  },

  /**
   * Get all notes with atoms included and option to provide explicit userId
   */
  getNotesByUserWithAtoms: async (
    sortByTime: boolean = true, 
    explicitUserId?: string, 
    includeArchived: boolean = false,
    pageSize: number = 100
  ) => {
    const queryParams = new URLSearchParams({
      sortByTime: sortByTime.toString(),
      includeAtoms: 'true',
      includeArchived: includeArchived.toString(),
      pageSize: pageSize.toString()
    });
    
    // The response is an array of Note objects with atoms included
    interface NoteWithAtoms extends Note {
      atoms: Atom[];
    }
    
    // Add the x-user-id header explicitly if provided
    const headers: Record<string, string> = {};
    if (explicitUserId) {
      headers['x-user-id'] = explicitUserId;
      console.log('[API] Using explicit userId:', explicitUserId);
      
      // DEBUG: Thêm log để kiểm tra userId được gửi đi
      console.log('[DEBUG] Headers being sent:', headers);
      console.log('[DEBUG] UserId format check:', {
        userId: explicitUserId,
        length: explicitUserId.length,
        isEmail: explicitUserId.includes('@'),
        isGuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(explicitUserId)
      });
    }
    
    const response = await api.get<ApiResponse<NoteWithAtoms[]>>(`${NOTES_ENDPOINT}/by-user?${queryParams}`, {
      headers
    });
    return response;
  },

  /**
   * Get all notes with a custom user ID header (for debugging)
   */
  getAllNotesWithCustomUserId: async (customUserId: string, page: number = 1, pageSize: number = 20, includeArchived: boolean = false) => {
    const queryParams = new URLSearchParams({
      page: page.toString(),
      pageSize: pageSize.toString(),
      includeArchived: includeArchived.toString()
    });
    
    const response = await api.get<ApiResponse<NoteListResponse>>(`${NOTES_ENDPOINT}?${queryParams}`, {
      headers: {
        'x-user-id': customUserId  // Override user ID
      }
    });
    return response;
  },

  /**
   * Get a specific note by ID
   */
  getNoteById: async (noteId: string) => {
    const response = await api.get<ApiResponse<Note>>(`${NOTES_ENDPOINT}/${noteId}`);
    return response;
  },

  /**
   * Get atoms for a specific note
   */
  getAtomsByNoteId: async (noteId: string) => {
    const response = await api.get<ApiResponse<Atom[]>>(`${ATOMS_ENDPOINT}/note/${noteId}`);
    return response;
  },

  /**
   * Create a new note
   */
  createNote: async (noteData: CreateNoteRequest) => {
    const response = await api.post<ApiResponse<Note>>(NOTES_ENDPOINT, noteData);
    return response;
  },

  /**
   * Update an existing note
   */
  updateNote: async (noteData: UpdateNoteRequest) => {
    const response = await api.put<ApiResponse<Note>>(`${NOTES_ENDPOINT}/${noteData.noteId}`, noteData);
    return response;
  },

  /**
   * Delete a note
   */
  deleteNote: async (noteId: string) => {
    const response = await api.delete<ApiResponse<void>>(`${NOTES_ENDPOINT}/${noteId}`);
    return response;
  },

  /**
   * Archive/Unarchive a note
   */
  archiveNote: async (noteId: string, archive: boolean = true) => {
    const response = await api.post<ApiResponse<void>>(`${NOTES_ENDPOINT}/${noteId}/${archive ? 'archive' : 'restore'}`, {});
    return response;
  },

  /**
   * Search notes by query
   */
  searchNotes: async (query: string, page: number = 1, pageSize: number = 20) => {
    const queryParams = new URLSearchParams({
      q: query,
      page: page.toString(),
      pageSize: pageSize.toString()
    });
    
    const response = await api.get<ApiResponse<NoteListResponse>>(`${NOTES_ENDPOINT}/search?${queryParams}`);
    return response;
  },

  /**
   * Get all tags for the current user
   */
  getAllTags: async () => {
    const response = await api.get<ApiResponse<string[]>>(`${NOTES_ENDPOINT}/tags`);
    return response;
  },

  /**
   * Get learning statistics for the current user's notes and progress
   */
  getUserLearningStatistics: async () => {
    const response = await api.get<ApiResponse<UserLearningStatistics>>(`${NOTES_ENDPOINT}/statistics`);
    return response;
  },

  /**
   * Get current user information (for debugging)
   */
  getCurrentUser: async () => {
    const response = await api.get<ApiResponse<{userId: string, timestamp: string, headers: string[]}>>(`${NOTES_ENDPOINT}/current-user`);
    return response;
  },

  /**
   * Debug user notes by trying multiple user ID formats (for debugging)
   */
  debugUserNotes: async () => {
    const response = await api.get<ApiResponse<any>>(`${NOTES_ENDPOINT}/debug-user`);
    return response;
  },
};
