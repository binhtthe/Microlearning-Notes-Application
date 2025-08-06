import { API_URL } from '@/API/URIB'
import { getAuthHeaders, getCurrentUserId } from '@/utils/auth'

export interface Note {
  id: string
  title: string
  content: string
  format: string
  tags: string[]
  createdAt: string
  updatedAt: string
  isArchived: boolean
  sourceType: string
  sourceUrl: string
  qualityScore: number
  knowledgeDensity: number
  wordCount: number
  atomCount: number
}

export interface ApiResponse<T> {
  success: boolean
  data: T
  message: string
}

export interface NoteResponse {
  noteId: string
  title: string
  content: string
  format: string
  tags: string[]
  createdAt: string
  updatedAt: string
  isArchived: boolean
  sourceType: string
  sourceUrl: string
  qualityScore: number
  knowledgeDensity: number
  wordCount: number
  atomCount: number
}

export interface NoteStatisticsResponse {
  noteId: string
  noteTitle: string
  totalAtoms: number
  reviewedAtoms: number
  notReviewedAtoms: number
  completedAtoms: number
  failedAtoms: number
  inProgressAtoms: number
  averageScore: number
  atoms: AtomStatisticsResponse[]
}

export interface AtomStatisticsResponse {
  atomId: string
  title: string
  content: string
  currentLevel: number
  reviewStatus: 'not_started' | 'in_progress' | 'completed' | 'failed'
  totalAttempts: number
  successfulAttempts: number
  lastReviewDate?: string
  nextReviewLevel: number
  scores: {
    level1: number[]
    level2: number[]
    level3: number[]
  }
  failureDetails?: {
    level: number
    reason: string
    timestamp: string
  }
  // Enhanced review session data
  recentSessions: ReviewSessionSummary[]
  detailedAttempts: AttemptDetail[]
  performance: PerformanceMetrics

  // Question history including both answered and unanswered (swapped) questions
  questionHistory: SessionQuestionHistoryItem[]
}

export interface ReviewSessionSummary {
  sessionId: string
  startTime: string
  endTime?: string
  status: string
  totalQuestions: number
  correctAnswers: number
  averageScore: number
  totalResponseTime: number
}

export interface AttemptDetail {
  attemptId: string
  questionId?: string // Link to specific question in UnifiedSessionQuestions
  sessionId: string
  attemptNumber: number
  level: number
  timestamp: string
  questionType: string
  userAnswer: string
  isCorrect: boolean
  score: number
  responseTimeMs: number
  questionContent: string
  correctAnswer: string
  questionData?: string // JSON string with additional question data (options, hints, etc.)
}

export interface SessionQuestionHistoryItem {
  questionId: string
  sessionId: string
  level: number
  questionType: string
  questionContent: string
  correctAnswer: string
  questionData?: string // JSON string with additional question data
  generatedAt: string
  isAnswered: boolean
  isActive: boolean // Whether this was the active question when generated
  questionSequence: number // Order in which questions were generated

  // If answered, include attempt details
  attemptId?: string
  userAnswer?: string
  isCorrect?: boolean
  score?: number
  responseTimeMs?: number
  answeredAt?: string
}

export interface PerformanceMetrics {
  averageResponseTime: number
  accuracyRate: number
  totalReviewSessions: number
  firstReviewDate: string
  lastReviewDate: string
  consecutiveCorrectAnswers: number
  longestStreak: number
  levelPerformance: { [level: number]: number }
}

export interface CreateNoteRequest {
  title: string
  content: string
  format?: string
  tags?: string[]
  sourceType?: string
  sourceUrl?: string
}

export interface UpdateNoteRequest {
  id: string
  title: string
  content: string
  format?: string
  tags?: string[]
}

export const noteService = {
  /**
   * Create a new note
   */
  async createNote(noteData: CreateNoteRequest): Promise<Note | null> {
    try {
      // Get the current user ID to include in the request
      const userId = getCurrentUserId()

      const requestBody = {
        userId: userId,
        title: noteData.title,
        content: noteData.content,
        format: noteData.format || 'plain',
        tags: noteData.tags || [],
        sourceType: noteData.sourceType || 'manual',
        sourceUrl: noteData.sourceUrl || null
      }

      const response = await fetch(`${API_URL}/notes`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      })

      if (!response.ok) {
        // Handle specific authorization errors
        if (response.status === 403) {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.message || "Note creation limit exceeded")
        }
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const apiResponse: ApiResponse<NoteResponse> = await response.json()

      if (!apiResponse.success || !apiResponse.data) {
        console.warn('API returned unsuccessful response:', apiResponse.message)
        return null
      }

      // Convert API response to frontend Note interface
      const noteResponseData = apiResponse.data
      return {
        id: noteResponseData.noteId,
        title: noteResponseData.title,
        content: noteResponseData.content,
        format: noteResponseData.format,
        tags: noteResponseData.tags || [],
        createdAt: noteResponseData.createdAt,
        updatedAt: noteResponseData.updatedAt,
        isArchived: noteResponseData.isArchived,
        sourceType: noteResponseData.sourceType,
        sourceUrl: noteResponseData.sourceUrl,
        qualityScore: noteResponseData.qualityScore,
        knowledgeDensity: noteResponseData.knowledgeDensity,
        wordCount: noteResponseData.wordCount,
        atomCount: noteResponseData.atomCount
      }
    } catch (error) {
      console.error('Error creating note:', error)
      return null
    }
  },

  /**
   * Update an existing note
   */
  async updateNote(noteData: UpdateNoteRequest): Promise<Note | null> {
    try {
      // Get the current user ID to include in the request
      const userId = getCurrentUserId()

      const requestBody = {
        userId: userId,
        title: noteData.title,
        content: noteData.content,
        format: noteData.format || 'plain',
        tags: noteData.tags || []
      }

      const response = await fetch(`${API_URL}/notes/${noteData.id}`, {
        method: 'PUT',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const apiResponse: ApiResponse<NoteResponse> = await response.json()

      if (!apiResponse.success || !apiResponse.data) {
        console.warn('API returned unsuccessful response:', apiResponse.message)
        return null
      }

      // Convert API response to frontend Note interface
      const noteResponseData = apiResponse.data
      return {
        id: noteResponseData.noteId,
        title: noteResponseData.title,
        content: noteResponseData.content,
        format: noteResponseData.format,
        tags: noteResponseData.tags || [],
        createdAt: noteResponseData.createdAt,
        updatedAt: noteResponseData.updatedAt,
        isArchived: noteResponseData.isArchived,
        sourceType: noteResponseData.sourceType,
        sourceUrl: noteResponseData.sourceUrl,
        qualityScore: noteResponseData.qualityScore,
        knowledgeDensity: noteResponseData.knowledgeDensity,
        wordCount: noteResponseData.wordCount,
        atomCount: noteResponseData.atomCount
      }
    } catch (error) {
      console.error('Error updating note:', error)
      return null
    }
  },

  /**
   * Get a specific note by ID
   */
  async getNoteById(noteId: string): Promise<Note | null> {
    try {
      console.log(`Fetching note by ID: ${noteId}`);

      const response = await fetch(`${API_URL}/notes/${noteId}`, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (!response.ok) {
        if (response.status === 404) {
          console.log(`Note not found: ${noteId}`);
          return null
        }
        console.error(`HTTP error fetching note ${noteId}! status: ${response.status}`);
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const apiResponse: ApiResponse<NoteResponse> = await response.json()

      if (!apiResponse.success || !apiResponse.data) {
        console.warn('API returned unsuccessful response:', apiResponse.message)
        return null
      }

      // Convert API response to frontend Note interface
      const noteData = apiResponse.data
      return {
        id: noteData.noteId,
        title: noteData.title,
        content: noteData.content,
        format: noteData.format,
        tags: noteData.tags || [],
        createdAt: noteData.createdAt,
        updatedAt: noteData.updatedAt,
        isArchived: noteData.isArchived,
        sourceType: noteData.sourceType,
        sourceUrl: noteData.sourceUrl,
        qualityScore: noteData.qualityScore,
        knowledgeDensity: noteData.knowledgeDensity,
        wordCount: noteData.wordCount,
        atomCount: noteData.atomCount
      }
    } catch (error) {
      console.error('Error fetching note:', error)
      return null
    }
  },

  /**
   * Get all notes for the current user
   */
  async getAllNotes(): Promise<Note[]> {
    try {
      const userId = getCurrentUserId()
      
      const response = await fetch(`${API_URL}/notes/by-user`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          sortByTime: false,
          includeAtoms: false,
          includeArchived: false
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const apiResponse = await response.json()

      if (!apiResponse.success || !apiResponse.data) {
        console.warn('API returned unsuccessful response:', apiResponse.message)
        return []
      }

      // Convert API response to frontend Note interface
      return apiResponse.data.map((noteData: NoteResponse) => ({
        id: noteData.noteId,
        title: noteData.title,
        content: noteData.content,
        format: noteData.format,
        tags: noteData.tags || [],
        createdAt: noteData.createdAt,
        updatedAt: noteData.updatedAt,
        isArchived: noteData.isArchived,
        sourceType: noteData.sourceType,
        sourceUrl: noteData.sourceUrl,
        qualityScore: noteData.qualityScore,
        knowledgeDensity: noteData.knowledgeDensity,
        wordCount: noteData.wordCount,
        atomCount: noteData.atomCount
      }))
    } catch (error) {
      console.error('Error fetching notes:', error)
      return []
    }
  },

  /**
   * Extract text from image (local file)
   */
  async extractTextFromImage(file: File, userId: string, title: string = "Note from image"): Promise<string | null> {
    // Chuyển file thành mảng byte
    function fileToByteArray(file: File): Promise<number[]> {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = function (event) {
          const arrayBuffer = event.target?.result as ArrayBuffer;
          const uint8Array = new Uint8Array(arrayBuffer);
          resolve(Array.from(uint8Array));
        };
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
      });
    }
    const imageBytes = await fileToByteArray(file);
    const body = {
      userId,
      title,
      imageBytes
    };
    try {
      const response = await fetch(`${API_URL}/notes/extract-text`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const apiResponse = await response.json();
      if (!apiResponse.success) {
        console.error('Extract API error:', apiResponse);
      }
      if (apiResponse.success && apiResponse.content) {
        return apiResponse.content;
      } else {
        console.error('Extracted text is null. Full API response:', apiResponse);
        return null;
      }
    } catch {
      return null;
    }
  },

  /**
   * Upload image (multipart/form-data) to backend, return image url
   */
  async uploadImageMultipart(file: File): Promise<string | null> {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const response = await fetch(`${API_URL}/notes/upload-image`, {
        method: 'POST',
        body: formData,
      });
      const apiResponse = await response.json();
      if (apiResponse.success && apiResponse.url) {
        return apiResponse.url;
      } else {
        console.error('Image upload failed:', apiResponse);
        return null;
      }
    } catch {
      return null;
    }
  },

  async getRecentNotesByUser(userId: string, limit: number = 3): Promise<Note[]> {
    try {
      const response = await fetch(`${API_URL}/notes/by-user`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          sortByTime: true,
          includeAtoms: false,
          includeArchived: false
        }),
      });
      const apiResponse = await response.json();
      if (!apiResponse.success || !apiResponse.data) return [];
      // Lấy 3 note mới nhất
      return apiResponse.data.slice(0, limit).map((noteData: NoteResponse) => ({
        id: noteData.noteId,
        title: noteData.title,
        content: noteData.content,
        format: noteData.format,
        tags: noteData.tags || [],
        createdAt: noteData.createdAt,
        updatedAt: noteData.updatedAt,
        isArchived: noteData.isArchived,
        sourceType: noteData.sourceType,
        sourceUrl: noteData.sourceUrl,
        qualityScore: noteData.qualityScore,
        knowledgeDensity: noteData.knowledgeDensity,
        wordCount: noteData.wordCount,
        atomCount: noteData.atomCount
      }));
    } catch {
      return [];
    }
  },

  /**
   * Get statistics for a specific note
   */
  async getNoteStatistics(noteId: string): Promise<NoteStatisticsResponse | null> {
    try {
      const response = await fetch(`${API_URL}/notes/${noteId}/statistics`, {
        method: 'GET',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        if (response.status === 404) {
          console.warn(`Note statistics not found for noteId: ${noteId}`)
          return null
        }
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const apiResponse = await response.json()

      if (!apiResponse.success || !apiResponse.data) {
        console.warn('API returned unsuccessful response:', apiResponse.message)
        return null
      }

      return apiResponse.data
    } catch (error) {
      console.error('Error fetching note statistics:', error)
      return null
    }
  },

  /**
   * Clear all review data (attempts and questions) for a specific note
   * This is a destructive operation that permanently removes all review progress
   */
  async clearNoteReviewData(noteId: string): Promise<{ success: boolean; message: string; data?: unknown }> {
    try {
      console.log(`Clearing review data for note: ${noteId}`);

      const response = await fetch(`${API_URL}/notes/${noteId}/review-data`, {
        method: 'DELETE',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
      }

      const apiResponse = await response.json()

      if (!apiResponse.success) {
        throw new Error(apiResponse.message || 'Failed to clear review data')
      }

      console.log('Review data cleared successfully:', apiResponse.data)
      return {
        success: true,
        message: apiResponse.data?.message || 'Review data cleared successfully',
        data: apiResponse.data
      }
    } catch (error) {
      console.error('Error clearing review data:', error)
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to clear review data'
      }
    }
  },
}
