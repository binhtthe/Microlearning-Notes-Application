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
  updatedAt: string; // Always has value - backend now ensures this is never null
  isArchived: boolean;
  isDeleted?: boolean;
  deletedAt?: string;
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
  userId?: string;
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

// Note Statistics interfaces (matching web frontend)
export interface NoteStatisticsResponse {
  noteId: string;
  noteTitle: string;
  totalAtoms: number;
  reviewedAtoms: number;
  notReviewedAtoms: number;
  completedAtoms: number;
  failedAtoms: number;
  inProgressAtoms: number;
  averageScore: number;
  atoms: AtomStatisticsResponse[];
}

export interface AtomStatisticsResponse {
  atomId: string;
  title: string;
  content: string;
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
  recentSessions: ReviewSessionSummary[];
  detailedAttempts: AttemptDetail[];
  performance: PerformanceMetrics;
  questionHistory: SessionQuestionHistoryItem[];
}

export interface ReviewSessionSummary {
  sessionId: string;
  date: string;
  totalQuestions: number;
  correctAnswers: number;
  averageScore: number;
  duration: number;
}

export interface AttemptDetail {
  attemptId: string;
  timestamp: string;
  level: number;
  score: number;
  isCorrect: boolean;
  responseTime: number;
  questionType: string;
}

export interface PerformanceMetrics {
  averageResponseTime: number;
  accuracyRate: number;
  totalReviewSessions: number;
  firstReviewDate: string;
  lastReviewDate: string;
  consecutiveCorrectAnswers: number;
  longestStreak: number;
  levelPerformance: { [key: string]: number };
}

export interface SessionQuestionHistoryItem {
  questionId: string;
  timestamp: string;
  level: number;
  questionType: string;
  isCorrect: boolean;
  score: number;
  responseTime: number;
}

// Note deletion-related interfaces
export interface SoftDeleteNoteRequest {
  NoteId: string;
  UserId: string;
}

export interface RestoreNoteRequest {
  NoteId: string;
  UserId: string;
}

export interface PermanentDeleteNoteRequest {
  noteId: string;
  userId: string;
}

export interface EmptyTrashNotesRequest {
  userId: string;
}

export interface GetTrashNotesRequest {
  UserId: string;
}

export interface TrashNoteResponse {
  noteId: string;
  title: string;
  content: string;
  createdAt: string;
  deletedAt: string;
  userId: string;
  tags?: string[];
  wordCount?: number;
  qualityScore?: number;
}

export interface TrashListResponse {
  notes: TrashNoteResponse[];
  totalCount: number;
}

// Configuration for mock data
const USE_MOCK_DATA = false; // Set to true to use mock data instead of real API calls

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

// Note: JWT decoding is now handled by AuthContext
// Use useAuth() hook to access user data instead of manual token decoding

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
   * Get notes by user ID (simplified version for dropdowns)
   */
  getNotesByUser: async (userId: string) => {
    try {
      console.log('[API] Getting notes for user:', userId);

      // Use the existing method but extract just the basic note info
      const response = await notesService.getNotesByUserWithAtoms(true, userId, false);

      if (response.error) {
        console.error('[API] Error getting notes by user:', response.error.message);
        return response;
      }

      if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for getNotesByUser');
        return response;
      }

      // Transform the response to simple note format
      const notes = response.data.data?.map(note => ({
        noteId: note.noteId,
        title: note.title,
        createdAt: note.createdAt
      })) || [];

      return {
        data: {
          success: true,
          data: notes,
          message: 'Notes retrieved successfully'
        },
        error: null,
        status: response.status
      };
    } catch (error) {
      console.error('[API] Exception in getNotesByUser:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred'),
        status: 500
      };
    }
  },

  /**
   * Get all notes with atoms included and option to provide explicit userId
   * Updated to match backend GetUserNotesHandler which expects POST with JSON body
   */
  getNotesByUserWithAtoms: async (
    sortByTime: boolean = true,
    explicitUserId?: string,
    includeArchived: boolean = false
  ) => {
    try {
      // The response is an array of Note objects with atoms included
      interface NoteWithAtoms extends Note {
        atoms: Atom[];
      }

      // Prepare request body matching GetUserNotesRequest structure
      const requestBody = {
        userId: explicitUserId || '', // Will be filled by backend if not provided
        sortByTime: sortByTime,
        includeAtoms: true,
        includeArchived: includeArchived
      };

      console.log(`[API] Making POST request to ${NOTES_ENDPOINT}/by-user with body:`, requestBody);

      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data instead of real API call');

        // Generate mock notes with atoms
        const mockNotes = generateMockNotes(5);
        const notesWithAtoms: NoteWithAtoms[] = mockNotes.map(note => {
          const atoms = generateMockAtoms(note.noteId, note.atomCount);
          return {
            ...note,
            atoms
          };
        });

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

      // Use POST method as specified in the backend handler routing
      const response = await api.post<ApiResponse<NoteWithAtoms[]>>(`${NOTES_ENDPOINT}/by-user`, requestBody);

      // Enhanced logging and data processing
      if (response.error) {
        console.error('[API] Error in getNotesByUserWithAtoms:', response.error.message);
        console.error('[API] Status code:', response.status);
      } else if (!response.data) {
        console.error('[API] No data returned from getNotesByUserWithAtoms');
      } else if (!response.data.success) {
        console.error('[API] API returned unsuccessful response:', response.data.message);
      } else {
        console.log(`[API] Successfully retrieved ${response.data.data?.length || 0} notes with atoms`);

        // Ensure atomCount matches actual atoms array length for consistency
        if (response.data.data && Array.isArray(response.data.data)) {
          response.data.data.forEach((note: NoteWithAtoms) => {
            if (note.atoms && Array.isArray(note.atoms)) {
              const actualAtomCount = note.atoms.length;
              if (note.atomCount !== actualAtomCount) {
                console.warn(`[API] Note "${note.title}" atomCount mismatch: stored=${note.atomCount}, actual=${actualAtomCount}. Using actual count.`);
                note.atomCount = actualAtomCount;
              }
            }
          });
        }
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
    try {
      console.log('[API] getAtomsByNoteId called with noteId:', noteId);
      const queryParams = new URLSearchParams({
        noteId: noteId
      });

      const endpoint = `${ATOMS_ENDPOINT}?${queryParams}`;
      console.log('[API] Making request to endpoint:', endpoint);

      // Backend returns: { Data: { Atoms: Atom[], TotalCount: number } }
      const response = await api.get<ApiResponse<{ Atoms: Atom[], TotalCount: number }>>(endpoint);
      console.log('[API] getAtomsByNoteId response received:', response);
      return response;
    } catch (error) {
      console.error('[API] Exception in getAtomsByNoteId:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error in getAtomsByNoteId'),
        status: 500
      };
    }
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
   * 
   * This method integrates with the UpdateNoteHandler.cs backend functionality.
   * It sends a PUT request to /notes/{noteId} and handles the response
   * according to the backend handler's response format.
   */
  updateNote: async (noteData: UpdateNoteRequest) => {
    try {
      console.log('[API] Updating note:', noteData.noteId);
      console.log('[API] Update data:', {
        noteId: noteData.noteId,
        titleLength: noteData.title?.length || 0,
        contentLength: noteData.content?.length || 0,
        tagsCount: noteData.tags?.length || 0,
        format: noteData.format
      });
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for note update');
        
        // Generate a mock updated note
        const mockNote: Note = {
          noteId: noteData.noteId,
          title: noteData.title || "Updated Note Title",
          content: noteData.content || "Updated note content",
          format: noteData.format || "markdown",
          tags: noteData.tags || [],
          createdAt: new Date(Date.now() - 86400000).toISOString(), // Yesterday
          updatedAt: new Date().toISOString(),
          isArchived: false,
          qualityScore: 0.8,
          knowledgeDensity: 0.7,
          wordCount: (noteData.content || "").split(/\s+/).length,
          atomCount: 0
        };
        
        // Return a successful mock response
        return {
          data: {
            success: true,
            data: mockNote,
            message: "Note updated successfully (mock)",
            error: null
          },
          error: null,
          status: 200
        };
      }
      
      const response = await api.put<ApiResponse<Note>>(`${NOTES_ENDPOINT}/${noteData.noteId}`, noteData);
      
      // Enhanced logging for debugging
      console.log('[API] Update note response:', {
        status: response.status,
        hasError: !!response.error,
        hasData: !!response.data,
        success: response.data?.success,
        message: response.data?.message
      });
      
      // Handle specific error cases based on UpdateNoteHandler.cs responses
      if (response.error) {
        console.error('[API] Error updating note:', response.error.message);
        
        // Map HTTP status codes to specific error messages from the backend handler
        if (response.status === 400) {
          return {
            data: null,
            error: new Error('Invalid note data or note ID is required'),
            status: 400
          };
        } else if (response.status === 404) {
          return {
            data: null,
            error: new Error('Note not found'),
            status: 404
          };
        } else if (response.status === 401) {
          return {
            data: null,
            error: new Error('Authentication required'),
            status: 401
          };
        } else if (response.status === 403) {
          return {
            data: null,
            error: new Error('You do not have permission to update this note'),
            status: 403
          };
        } else if (response.status >= 500) {
          return {
            data: null,
            error: new Error('Server error. Please try again later.'),
            status: response.status
          };
        }
        
        return response;
      }
      
      // Validate successful response format
      // Backend returns { success: true, data: {...}, message: "..." }
      if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for note update');
        return {
          data: null,
          error: new Error(response.data?.message || 'Failed to update note'),
          status: response.status
        };
      }
      
      console.log('[API] Note updated successfully');
      return response;
      
    } catch (error) {
      console.error('[API] Exception in updateNote:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred while updating note'),
        status: 500
      };
    }
  },

  /**
   * Delete a note
   * 
   * This method integrates with the DeleteNoteHandler.cs backend functionality.
   * It sends a DELETE request to /notes/{noteId} and handles the response
   * according to the backend handler's response format.
   */
  deleteNote: async (noteId: string) => {
    try {
      console.log('[API] Deleting note:', noteId);
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for note deletion');
        
        // Simulate successful deletion
        return {
          data: {
            success: true,
            data: null,
            message: "Note deleted successfully (mock)",
            error: null
          },
          error: null,
          status: 200
        };
      }
      
      const response = await api.delete<ApiResponse<void>>(`${NOTES_ENDPOINT}/${noteId}`);
      
      // Enhanced logging for debugging
      console.log('[API] Delete note response:', {
        status: response.status,
        hasError: !!response.error,
        hasData: !!response.data,
        success: response.data?.success,
        message: response.data?.message
      });
      
      // Handle specific error cases based on DeleteNoteHandler.cs responses
      if (response.error) {
        console.error('[API] Error deleting note:', response.error.message);
        
        // Map HTTP status codes to specific error messages
        if (response.status === 400) {
          return {
            data: null,
            error: new Error('Note ID is required'),
            status: 400
          };
        } else if (response.status === 404) {
          return {
            data: null,
            error: new Error('Note not found'),
            status: 404
          };
        } else if (response.status === 401) {
          return {
            data: null,
            error: new Error('Authentication required'),
            status: 401
          };
        } else if (response.status === 403) {
          return {
            data: null,
            error: new Error('You do not have permission to delete this note'),
            status: 403
          };
        }
        
        return response;
      }
      
      // Validate successful response format
      // Backend returns { success: true, data: {...}, message: "..." }
      if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for note deletion');
        return {
          data: null,
          error: new Error(response.data?.message || 'Failed to delete note'),
          status: response.status
        };
      }
      
      console.log('[API] Note deleted successfully');
      return response;
      
    } catch (error) {
      console.error('[API] Exception in deleteNote:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred while deleting note'),
        status: 500
      };
    }
  },

  /**
   * Archive/Unarchive a note
   * 
   * This method integrates with the ArchiveNoteHandler.cs backend implementation.
   * It sends a PUT request with the proper request body format and handles all
   * the specific error cases and responses from the backend handler.
   */
  archiveNote: async (noteId: string, archive: boolean = true) => {
    try {
      console.log(`[API] ${archive ? 'Archiving' : 'Unarchiving'} note:`, noteId);
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for note archive operation');
        
        // Simulate successful archive operation
        return {
          data: {
            success: true,
            data: {
              NoteId: noteId,
              IsArchived: archive,
              Message: `Note ${archive ? 'archived' : 'restored'} successfully (mock)`
            },
            message: `Note ${archive ? 'archived' : 'restored'} successfully (mock)`,
            error: null
          },
          error: null,
          status: 200
        };
      }
      
      // Prepare request body matching ArchiveNoteRequest.cs structure
      const requestBody = {
        archive: archive
      };
      
      console.log('[API] Archive note request body:', requestBody);
      
      // Use PUT method as specified in the backend handler routing
      const response = await api.put<ApiResponse<{
        NoteId: string;
        IsArchived: boolean;
        Message: string;
      }>>(`${NOTES_ENDPOINT}/${noteId}/archive`, requestBody);
      
      // Enhanced logging for debugging
      console.log('[API] Archive note response:', {
        status: response.status,
        hasError: !!response.error,
        hasData: !!response.data,
        success: response.data?.success,
        message: response.data?.message,
        data: response.data?.data
      });
      
      // Handle specific error cases based on ArchiveNoteHandler.cs responses
      if (response.error) {
        console.error('[API] Error archiving note:', response.error.message);
        
        // Map HTTP status codes to specific error messages from the backend handler
        if (response.status === 400) {
          return {
            data: null,
            error: new Error('Invalid note ID or request format'),
            status: 400
          };
        } else if (response.status === 404) {
          return {
            data: null,
            error: new Error('Note not found or you don\'t have permission to access it'),
            status: 404
          };
        } else if (response.status === 401) {
          return {
            data: null,
            error: new Error('Authentication required'),
            status: 401
          };
        } else if (response.status === 500) {
          return {
            data: null,
            error: new Error('Failed to update note archive status'),
            status: 500
          };
        }
        
        return response;
      }
      
      // Validate successful response format
      // Backend returns { success: true, data: {...}, message: "..." }
      if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for note archive operation');
        return {
          data: null,
          error: new Error(response.data?.message || 'Failed to update note archive status'),
          status: response.status
        };
      }
      
      console.log('[API] Note archive operation completed successfully');
      console.log('[API] Archive response data:', response.data.data);
      
      return response;
      
    } catch (error) {
      console.error('[API] Exception in archiveNote:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred while archiving note'),
        status: 500
      };
    }
  },

  /**
   * Search notes by query using the backend SearchNotesHandler
   * Supports multiple search types: basic, fulltext, phonetic
   */
  searchNotes: async (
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

      console.log('[API] Searching notes with query:', query, 'options:', options);

      // Check if we should use mock data
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for search');
        
        // Generate mock search results
        const mockNotes = generateMockNotes(3).filter(note => 
          note.title.toLowerCase().includes(query.toLowerCase()) ||
          note.content.toLowerCase().includes(query.toLowerCase()) ||
          note.tags.some(tag => tag.toLowerCase().includes(query.toLowerCase()))
        );

        return {
          data: {
            success: true,
            data: {
              notes: mockNotes,
              totalCount: mockNotes.length,
              page,
              pageSize,
              totalPages: Math.ceil(mockNotes.length / pageSize),
              searchType
            },
            message: `Mock search completed. Found ${mockNotes.length} results.`,
            error: null
          },
          error: null,
          status: 200
        };
      }

      // Prepare query parameters matching backend SearchNotesHandler expectations
      const queryParams = new URLSearchParams({
        query,
        page: page.toString(),
        pageSize: pageSize.toString(),
        includeArchived: includeArchived.toString(),
        searchType,
        ...(userId && { userId }) // Only include userId if provided
      });

      console.log('[API] Search notes query params:', queryParams.toString());

      // Use GET method with query parameters as expected by backend
      const response = await api.get<ApiResponse<{
        notes: Note[];
        totalCount: number;
        page: number;
        pageSize: number;
        totalPages: number;
        searchType: string;
      }>>(`${NOTES_ENDPOINT}/search?${queryParams}`);

      // Enhanced logging
      console.log('[API] Search notes response:', {
        status: response.status,
        hasError: !!response.error,
        hasData: !!response.data,
        success: response.data?.success,
        resultCount: response.data?.data?.notes?.length || 0
      });

      if (response.error) {
        console.error('[API] Error searching notes:', response.error.message);
        return response;
      }

      if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for search');
        return {
          data: null,
          error: new Error(response.data?.message || 'Search failed'),
          status: response.status
        };
      }

      console.log(`[API] Search completed successfully. Found ${response.data.data?.notes?.length || 0} results.`);
      return response;

    } catch (error) {
      console.error('[API] Exception in searchNotes:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred during search'),
        status: 500
      };
    }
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

  /**
   * Batch archive atoms
   * 
   * This method integrates with the BatchArchiveAtomsHandler.cs backend implementation.
   * It sends a PUT request to archive/unarchive multiple atoms at once.
   */
  batchArchiveAtoms: async (atomIds: string[], archive: boolean = true) => {
    try {
      console.log(`[API] ${archive ? 'Archiving' : 'Unarchiving'} ${atomIds.length} atoms:`, atomIds);
      
      // Enhanced debug logging
      console.log('[API] Detailed atom information:');
      atomIds.forEach((id, index) => {
        console.log(`[API]   ${index + 1}. AtomId: "${id}" (type: ${typeof id}, length: ${id?.length})`);
      });
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for batch atoms archive operation');
        
        // Simulate successful batch archive operation
        return {
          data: {
            success: true,
            data: {
              Success: true,
              Message: `${atomIds.length} atoms ${archive ? 'archived' : 'unarchived'} successfully (mock)`,
              ArchivedCount: atomIds.length
            },
            message: `${atomIds.length} atoms ${archive ? 'archived' : 'unarchived'} successfully (mock)`,
            error: null
          },
          error: null,
          status: 200
        };
      }
      
      // Prepare request body matching BatchArchiveAtomsRequest format
      const requestBody = {
        atomIds: atomIds,
        archive: archive
      };
      
      console.log('[API] Batch archive atoms request body:', requestBody);
      
      // Use PUT method as specified in the backend handler routing
      const response = await api.put<ApiResponse<{
        updatedAtoms: Atom[];
        errors: string[];
        success: boolean;
      }>>(`${ATOMS_ENDPOINT}/batch-archive`, requestBody);
      
      // Enhanced logging for debugging
      console.log('[API] Batch archive atoms response:', {
        status: response.status,
        hasError: !!response.error,
        hasData: !!response.data,
        success: response.data?.success,
        message: response.data?.message,
        data: response.data?.data
      });
      
      // Handle specific error cases based on BatchArchiveAtomsHandler.cs responses
      if (response.error) {
        console.error('[API] Error batch archiving atoms:', response.error.message);
        
        // Map HTTP status codes to specific error messages
        if (response.status === 400) {
          return {
            data: null,
            error: new Error('Invalid atom IDs or request format'),
            status: 400
          };
        } else if (response.status === 401) {
          return {
            data: null,
            error: new Error('Authentication required'),
            status: 401
          };
        } else if (response.status === 500) {
          return {
            data: null,
            error: new Error('Failed to batch archive atoms'),
            status: 500
          };
        }
        
        return response;
      }
      
      // Validate successful response format
      // Backend returns { data: { success: true, updatedAtoms: [...], errors: [] } }
      if (!response.data || !response.data.data || !response.data.data.success) {
        console.error('[API] API returned unsuccessful response for batch archive atoms operation');
        const errorMessage = (response.data?.data?.errors?.length ?? 0) > 0
          ? response.data!.data!.errors.join(', ')
          : response.data?.message || 'Failed to batch archive atoms';
        return {
          data: null,
          error: new Error(errorMessage),
          status: response.status
        };
      }
      
      console.log('[API] Batch archive atoms operation completed successfully');
      console.log('[API] Batch archive response data:', response.data.data);
      
      return response;
      
    } catch (error) {
      console.error('[API] Exception in batchArchiveAtoms:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred while batch archiving atoms'),
        status: 500
      };
    }
  },

  /**
   * Batch delete atoms
   * 
   * This method integrates with the BatchDeleteAtomsHandler.cs backend implementation.
   * It sends a DELETE request to delete multiple atoms at once.
   */
  batchDeleteAtoms: async (atomIds: string[]) => {
    try {
      console.log(`[API] Deleting ${atomIds.length} atoms:`, atomIds);
      
      // Enhanced debug logging
      console.log('[API] Detailed atom information:');
      atomIds.forEach((id, index) => {
        console.log(`[API]   ${index + 1}. AtomId: "${id}" (type: ${typeof id}, length: ${id?.length})`);
      });
      
      // Check if we should use mock data (for testing or when API is down)
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for batch atoms delete operation');
        
        // Simulate successful batch delete operation
        return {
          data: {
            success: true,
            data: {
              Success: true,
              Message: `${atomIds.length} atoms deleted successfully (mock)`,
              DeletedCount: atomIds.length
            },
            message: `${atomIds.length} atoms deleted successfully (mock)`,
            error: null
          },
          error: null,
          status: 200
        };
      }
      
      // Prepare request body matching BatchDeleteAtomsRequest format
      const requestBody = {
        atomIds: atomIds
      };
      
      console.log('[API] Batch delete atoms request body:', requestBody);
      
      // Use POST method since DELETE doesn't support body in our client
      const response = await api.post<ApiResponse<{
        deletedAtoms: Atom[];
        errors: string[];
        success: boolean;
      }>>(`${ATOMS_ENDPOINT}/batch-delete`, requestBody);
      
      // Enhanced logging for debugging
      console.log('[API] Batch delete atoms response:', {
        status: response.status,
        hasError: !!response.error,
        hasData: !!response.data,
        success: response.data?.success,
        message: response.data?.message,
        data: response.data?.data
      });
      
      // Handle specific error cases based on BatchDeleteAtomsHandler.cs responses
      if (response.error) {
        console.error('[API] Error batch deleting atoms:', response.error.message);
        
        // Map HTTP status codes to specific error messages
        if (response.status === 400) {
          return {
            data: null,
            error: new Error('Invalid atom IDs or request format'),
            status: 400
          };
        } else if (response.status === 401) {
          return {
            data: null,
            error: new Error('Authentication required'),
            status: 401
          };
        } else if (response.status === 500) {
          return {
            data: null,
            error: new Error('Failed to batch delete atoms'),
            status: 500
          };
        }
        
        return response;
      }
      
      // Validate successful response format
      // Backend returns { data: { success: true, deletedAtoms: [...], errors: [] } }
      if (!response.data || !response.data.data || !response.data.data.success) {
        console.error('[API] API returned unsuccessful response for batch delete atoms operation');
        const errorMessage = (response.data?.data?.errors?.length ?? 0) > 0
          ? response.data!.data!.errors.join(', ')
          : response.data?.message || 'Failed to batch delete atoms';
        return {
          data: null,
          error: new Error(errorMessage),
          status: response.status
        };
      }
      
      console.log('[API] Batch delete atoms operation completed successfully');
      console.log('[API] Batch delete response data:', response.data.data);
      
      return response;
      
    } catch (error) {
      console.error('[API] Exception in batchDeleteAtoms:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Unknown error occurred while batch deleting atoms'),
        status: 500
      };
    }
  },

  /**
   * Soft delete a note (move to trash)
   */
  softDeleteNote: async (request: {
    noteId: string;
    userId: string;
    deleteAtoms?: boolean;
    atomIds?: string[];
  }) => {
    try {
      const response = await api.post('/notes/soft-delete', request);
      return response;
    } catch (error) {
      console.error('Error in softDeleteNote:', error);
      return {
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          status: error instanceof Error ? 500 : 500
        }
      };
    }
  },

  /**
   * Soft delete a note with selected atoms (move to trash)
   * This matches the web frontend functionality
   */
  softDeleteNoteWithAtoms: async (noteId: string, userId: string, selectedAtomIds: string[]): Promise<boolean> => {
    try {
      console.log('[API] Soft deleting note with atoms:', { noteId, atomCount: selectedAtomIds.length });
      console.log('[API] Selected atoms:', selectedAtomIds);
      
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for soft delete note with atoms');
        return true;
      }
      
      // Use the same request format as the web frontend
      const request = {
        NoteId: noteId,
        UserId: userId,
        AtomIds: selectedAtomIds // Send selected atom IDs to be deleted with the note
      };
      
      const response = await api.post<ApiResponse<any>>(`${NOTES_ENDPOINT}/soft-delete`, request);
      
      if (response.error) {
        console.error('[API] Error soft deleting note with atoms:', response.error.message);
        return false;
      } else if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for soft delete note with atoms');
        return false;
      }
      
      console.log('[API] Note and selected atoms moved to trash successfully');
      return true;
    } catch (error) {
      console.error('[API] Exception in softDeleteNoteWithAtoms:', error);
      return false;
    }
  },

  /**
   * Restore a note from trash
   */
  restoreNote: async (noteId: string, userId: string): Promise<boolean> => {
    try {
      console.log('[API] Restoring note from trash:', noteId);
      
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for restore note');
        return true;
      }
      
      const request: RestoreNoteRequest = { NoteId: noteId, UserId: userId };
      const response = await api.post<ApiResponse<any>>(`${NOTES_ENDPOINT}/restore-from-trash`, request);
      
      if (response.error) {
        console.error('[API] Error restoring note:', response.error.message);
        return false;
      } else if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for restore note');
        return false;
      }
      
      console.log('[API] Note restored successfully');
      return true;
    } catch (error) {
      console.error('[API] Exception in restoreNote:', error);
      return false;
    }
  },

  /**
   * Permanently delete a note from trash
   */
  permanentlyDeleteNote: async (noteId: string, userId: string): Promise<boolean> => {
    try {
      console.log('[API] Permanently deleting note:', noteId);
      
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for permanent delete note');
        return true;
      }
      
      const response = await api.delete<ApiResponse<any>>(`${NOTES_ENDPOINT}/permanent-delete`, {
        NoteId: noteId,
        UserId: userId
      });
      
      if (response.error) {
        console.error('[API] Error permanently deleting note:', response.error.message);
        return false;
      } else if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for permanent delete note');
        return false;
      }
      
      console.log('[API] Note permanently deleted successfully');
      return true;
    } catch (error) {
      console.error('[API] Exception in permanentlyDeleteNote:', error);
      return false;
    }
  },

  /**
   * Get all notes in trash for a user
   */
  getTrashNotes: async (userId: string): Promise<Note[]> => {
    try {
      console.log('[API] Getting trash notes for user:', userId);
      const request: GetTrashNotesRequest = { UserId: userId };
      const response = await api.post<any>(`${NOTES_ENDPOINT}/trash`, request);
      if (response.error) {
        console.error('[API] Error getting trash notes:', response.error.message);
        return [];
      }
      if (!response.data) {
        console.error('[API] No data returned from getTrashNotes');
        return [];
      }
      // Xử lý nhiều format trả về từ backend
      let notesRaw = [];
      if (response.data.data && Array.isArray(response.data.data.notes)) {
        notesRaw = response.data.data.notes;
      } else if (Array.isArray(response.data.notes)) {
        notesRaw = response.data.notes;
      } else if (Array.isArray(response.data.Notes)) {
        notesRaw = response.data.Notes;
      } else if (Array.isArray(response.data)) {
        notesRaw = response.data;
      } else {
        console.error('[API] Trash notes response format not recognized:', response.data);
        return [];
      }
      console.log('[API] Trash notes fetched successfully:', notesRaw.length);
      // Transform TrashNoteResponse to Note format
      return notesRaw.map((trashNote: TrashNoteResponse) => ({
        noteId: trashNote.noteId,
        title: trashNote.title,
        content: trashNote.content,
        format: 'markdown',
        tags: trashNote.tags || [],
        createdAt: trashNote.createdAt,
        updatedAt: trashNote.createdAt,
        isArchived: false,
        isDeleted: true,
        deletedAt: trashNote.deletedAt,
        qualityScore: trashNote.qualityScore || 0,
        knowledgeDensity: 0,
        wordCount: trashNote.wordCount || 0,
        atomCount: 0
      }));
    } catch (error) {
      console.error('[API] Exception in getTrashNotes:', error);
      return [];
    }
  },

  /**
   * Empty entire trash (permanently delete all trashed notes)
   */
  emptyTrashNotes: async (userId: string): Promise<boolean> => {
    try {
      console.log('[API] Emptying trash notes for user:', userId);
      
      if (USE_MOCK_DATA) {
        console.log('[API] Using mock data for empty trash notes');
        return true;
      }
      
      const response = await api.post<ApiResponse<any>>(`${NOTES_ENDPOINT}/trash/empty`, {
        userId
      });
      
      if (response.error) {
        console.error('[API] Error emptying trash notes:', response.error.message);
        return false;
      } else if (!response.data || !response.data.success) {
        console.error('[API] API returned unsuccessful response for empty trash notes');
        return false;
      }
      
      console.log('[API] Trash notes emptied successfully');
      return true;
    } catch (error) {
      console.error('[API] Exception in emptyTrashNotes:', error);
      return false;
    }
  },

  // Batch soft delete note and atoms
  async batchSoftDeleteNote(noteId: string, atomIds: string[]) {
    try {
      const response = await api.post(`/notes/batch-soft-delete/${noteId}`, {
        atomIds
      });
      return response;
    } catch (error) {
      console.error('Error in batchSoftDeleteNote:', error);
      return {
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          status: error instanceof Error ? 500 : 500
        }
      };
    }
  },

  /**
   * Get statistics for a specific note
   */
  getNoteStatistics: async (noteId: string): Promise<NoteStatisticsResponse | null> => {
    try {
      console.log('🌐 Making API request: Getting note statistics for noteId:', noteId);

      const response = await api.get<ApiResponse<NoteStatisticsResponse>>(`${NOTES_ENDPOINT}/${noteId}/statistics`);

      if (response.error) {
        console.error('❌ Error fetching note statistics:', response.error.message);
        return null;
      }

      if (!response.data?.success || !response.data?.data) {
        console.log('⚠️ No statistics data available for note:', noteId);
        return null;
      }

      console.log('✅ Note statistics fetched successfully');
      return response.data.data;
    } catch (error) {
      console.error('❌ Error fetching note statistics:', error);
      return null;
    }
  },

  /**
   * Clear all review data (attempts and questions) for a specific note
   * This is a destructive operation that permanently removes all review progress
   */
  clearNoteReviewData: async (noteId: string): Promise<{ success: boolean; message: string; data?: unknown }> => {
    try {
      console.log(`🗑️ Clearing review data for note: ${noteId}`);

      const response = await api.delete(`/notes/${noteId}/review-data`);
      const responseData = response.data as any;

      if (responseData.success) {
        console.log('✅ Review data cleared successfully:', responseData.data);
        return {
          success: true,
          message: responseData.message || 'Review data cleared successfully',
          data: responseData.data
        };
      } else {
        console.error('❌ Failed to clear review data:', responseData.message);
        return {
          success: false,
          message: responseData.message || 'Failed to clear review data'
        };
      }
    } catch (error: any) {
      console.error('❌ Error clearing review data:', error);
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Failed to clear review data'
      };
    }
  },
};

