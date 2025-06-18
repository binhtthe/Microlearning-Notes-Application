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

export interface CreateNoteRequest {
  title: string
  content: string
  format?: string
  tags?: string[]
  sourceType?: string
  sourceUrl?: string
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
   * Get a specific note by ID
   */
  async getNoteById(noteId: string): Promise<Note | null> {
    try {
      const response = await fetch(`${API_URL}/notes/${noteId}`, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (!response.ok) {
        if (response.status === 404) {
          return null
        }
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
      const response = await fetch(`${API_URL}/notes`, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const apiResponse = await response.json()

      if (!apiResponse.success || !apiResponse.data?.notes) {
        console.warn('API returned unsuccessful response:', apiResponse.message)
        return []
      }

      // Convert API response to frontend Note interface
      return apiResponse.data.notes.map((noteData: NoteResponse) => ({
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
  }
}
