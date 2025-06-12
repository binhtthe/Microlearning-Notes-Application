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

// Configuration for mock data
const USE_MOCK_DATA = true; // Set to true to use mock data instead of real API calls

// Mock data generator for testing when API fails
const generateMockNotes = (count: number = 3): Note[] => {
  const mockNotes: Note[] = [];
  
  for (let i = 0; i < count; i++) {
    const noteId = `mock-${Date.now()}-${i}`;
    mockNotes.push({
      noteId,
      title: `Sample Note ${i + 1}`,
      content: `This is a sample note created for testing purposes. It contains some placeholder content to demonstrate how notes appear in the app.\n\nYou can edit this note or create new ones to start building your knowledge base.`,
      format: "markdown",
      tags: ["sample", "test", "demo"],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isArchived: false,
      qualityScore: 0.8,
      knowledgeDensity: 0.7,
      wordCount: 42,
      atomCount: 2
    });
  }
  
  return mockNotes;
};

// Generate mock atoms for a note
const generateMockAtoms = (noteId: string, count: number = 2): Atom[] => {
  const mockAtoms: Atom[] = [];
  
  for (let i = 0; i < count; i++) {
    mockAtoms.push({
      atomId: `mock-atom-${Date.now()}-${i}`,
      noteId,
      userId: "mock-user-id",
      title: `Sample Atom ${i + 1}`,
      content: `This is a sample atom for testing. It represents a key concept from the parent note.`,
      type: "concept",
      tags: ["sample", "test"],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isArchived: false,
      importanceScore: 0.8,
      difficultyScore: 0.6
    });
  }
  
  return mockAtoms;
};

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
    try {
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
      }
      
      console.log(`[API] Making request to ${NOTES_ENDPOINT}/by-user with params:`, Object.fromEntries(queryParams.entries()));
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data instead of real API call');
        
        // Generate mock notes with atoms
        const mockNotes = generateMockNotes(5);
        const notesWithAtoms: NoteWithAtoms[] = mockNotes.map(note => ({
          ...note,
          atoms: generateMockAtoms(note.noteId, 3)
        }));
        
        // Return a successful mock response
        return {
          data: {
            success: true,
            data: notesWithAtoms,
            message: "Mock notes retrieved successfully",
            error: null
          },
          error: null,
          status: 200
        };
      }
      
      const response = await api.get<ApiResponse<NoteWithAtoms[]>>(`${NOTES_ENDPOINT}/by-user?${queryParams}`, {
        headers
      });
      
      // Enhanced logging
      if (response.error) {
        console.error('[API] Error in getNotesByUserWithAtoms:', response.error.message);
        console.error('[API] Status code:', response.status);
      } else if (!response.data) {
        console.error('[API] No data returned from getNotesByUserWithAtoms');
      } else if (!response.data.success) {
        console.error('[API] API returned unsuccessful response:', response.data.message);
      } else {
        console.log(`[API] Successfully retrieved ${response.data.data?.length || 0} notes with atoms`);
      }
      
      return response;
    } catch (error) {
      console.error('[API] Exception in getNotesByUserWithAtoms:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred in getNotesByUserWithAtoms'),
        status: 500
      };
    }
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
    try {
      console.log('[API] Creating new note:', { title: noteData.title, contentLength: noteData.content.length });
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for note creation');
        
        // Generate a mock note with the provided data
        const mockNote: Note = {
          noteId: `mock-${Date.now()}`,
          title: noteData.title,
          content: noteData.content,
          format: noteData.format || "markdown",
          tags: noteData.tags || [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isArchived: false,
          sourceType: noteData.sourceType,
          sourceUrl: noteData.sourceUrl,
          qualityScore: 0.8,
          knowledgeDensity: 0.7,
          wordCount: noteData.content.split(/\s+/).length,
          atomCount: 0
        };
        
        // Return a successful mock response
        return {
          data: {
            success: true,
            data: mockNote,
            message: "Note created successfully (mock)",
            error: null
          },
          error: null,
          status: 201
        };
      }
      
      const response = await api.post<ApiResponse<Note>>(NOTES_ENDPOINT, noteData);
      
      // Enhanced logging
      if (response.error) {
        console.error('[API] Error creating note:', response.error.message);
        console.error('[API] Status code:', response.status);
      } else if (!response.data) {
        console.error('[API] No data returned from createNote');
      } else if (!response.data.success) {
        console.error('[API] API returned unsuccessful response:', response.data.message);
      } else {
        console.log('[API] Note created successfully with ID:', response.data.data?.noteId);
      }
      
      return response;
    } catch (error) {
      console.error('[API] Exception in createNote:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred in createNote'),
        status: 500
      };
    }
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
   * Get user learning statistics
   * 
   * This method fetches the user's learning statistics from the API.
   * It handles potential 404 errors gracefully.
   */
  getUserStatistics: async () => {
    try {
      console.log('🌐 Making API request: Getting user statistics');
      
      // Try the user statistics endpoint first
      const response = await api.get<ApiResponse<UserLearningStatistics>>('/user/statistics');
      
      // If successful, return the response
      if (response.status === 200 && !response.error) {
        console.log('✅ User statistics fetched successfully');
        return response;
      }
      
      // If the endpoint returns 404, try the alternative endpoint
      if (response.status === 404) {
        console.log('⚠️ User statistics endpoint not found, trying alternative endpoint');
        
        // Try the notes statistics endpoint
        const altResponse = await api.get<ApiResponse<UserLearningStatistics>>('/notes/user-statistics');
        
        if (altResponse.status === 200 && !altResponse.error) {
          console.log('✅ User statistics fetched from alternative endpoint');
          return altResponse;
        }
        
        // If both endpoints fail, return a default empty statistics object
        console.log('❌ Both statistics endpoints failed, returning default statistics');
        return {
          data: {
            success: true,
            data: {
              totalNotes: 0,
              archivedNotes: 0,
              totalWords: 0,
              totalAtoms: 0,
              averageQualityScore: 0,
              topTags: []
            },
            message: "Default statistics (API endpoint not available)",
            error: null
          },
          error: null,
          status: 200
        };
      }
      
      // Return the original response if it's not a 404
      return response;
    } catch (error) {
      console.error('❌ Error fetching user statistics:', error);
      
      // Return a default response on error
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Failed to fetch user statistics'),
        status: 500
      };
    }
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
