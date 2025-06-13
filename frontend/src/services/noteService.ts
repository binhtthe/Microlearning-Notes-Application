import { API_URL } from '@/API/URIB'
import { getAuthHeaders } from '@/utils/auth'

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
  Success: boolean
  Data: T
  Message: string
}

export interface NoteResponse {
  NoteId: string
  Title: string
  Content: string
  Format: string
  Tags: string[]
  CreatedAt: string
  UpdatedAt: string
  IsArchived: boolean
  SourceType: string
  SourceUrl: string
  QualityScore: number
  KnowledgeDensity: number
  WordCount: number
  AtomCount: number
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
      const requestBody = {
        Title: noteData.title,
        Content: noteData.content,
        Format: noteData.format || 'plain',
        Tags: noteData.tags || [],
        SourceType: noteData.sourceType || 'manual',
        SourceUrl: noteData.sourceUrl || null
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

      if (!apiResponse.Success || !apiResponse.Data) {
        console.warn('API returned unsuccessful response:', apiResponse.Message)
        return null
      }

      // Convert API response to frontend Note interface
      const noteResponseData = apiResponse.Data
      return {
        id: noteResponseData.NoteId,
        title: noteResponseData.Title,
        content: noteResponseData.Content,
        format: noteResponseData.Format,
        tags: noteResponseData.Tags || [],
        createdAt: noteResponseData.CreatedAt,
        updatedAt: noteResponseData.UpdatedAt,
        isArchived: noteResponseData.IsArchived,
        sourceType: noteResponseData.SourceType,
        sourceUrl: noteResponseData.SourceUrl,
        qualityScore: noteResponseData.QualityScore,
        knowledgeDensity: noteResponseData.KnowledgeDensity,
        wordCount: noteResponseData.WordCount,
        atomCount: noteResponseData.AtomCount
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

      if (!apiResponse.Success || !apiResponse.Data) {
        console.warn('API returned unsuccessful response:', apiResponse.Message)
        return null
      }

      // Convert API response to frontend Note interface
      const noteData = apiResponse.Data
      return {
        id: noteData.NoteId,
        title: noteData.Title,
        content: noteData.Content,
        format: noteData.Format,
        tags: noteData.Tags || [],
        createdAt: noteData.CreatedAt,
        updatedAt: noteData.UpdatedAt,
        isArchived: noteData.IsArchived,
        sourceType: noteData.SourceType,
        sourceUrl: noteData.SourceUrl,
        qualityScore: noteData.QualityScore,
        knowledgeDensity: noteData.KnowledgeDensity,
        wordCount: noteData.WordCount,
        atomCount: noteData.AtomCount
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

      if (!apiResponse.Success || !apiResponse.Data?.Notes) {
        console.warn('API returned unsuccessful response:', apiResponse.Message)
        return []
      }

      // Convert API response to frontend Note interface
      return apiResponse.Data.Notes.map((noteData: NoteResponse) => ({
        id: noteData.NoteId,
        title: noteData.Title,
        content: noteData.Content,
        format: noteData.Format,
        tags: noteData.Tags || [],
        createdAt: noteData.CreatedAt,
        updatedAt: noteData.UpdatedAt,
        isArchived: noteData.IsArchived,
        sourceType: noteData.SourceType,
        sourceUrl: noteData.SourceUrl,
        qualityScore: noteData.QualityScore,
        knowledgeDensity: noteData.KnowledgeDensity,
        wordCount: noteData.WordCount,
        atomCount: noteData.AtomCount
      }))
    } catch (error) {
      console.error('Error fetching notes:', error)
      return []
    }
  }
}
