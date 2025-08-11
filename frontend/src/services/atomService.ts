import { API_URL } from '@/API/URIB';
import {
  ExtractAtomsRequest,
  ExtractedAtom,
  ExtractAtomsResponse,
  UIAtom,
  SaveAtomPayload,
  UpdateAtomRequest,
  SearchAtomsRequest,
  SoftDeleteAtomRequest,
} from '@/types/atom';
import { noteService, AttemptDetail, SessionQuestionHistoryItem } from './noteService';

export const atomService = {
  /**
   * Get a specific atom by ID directly from the backend
   */
  async getAtomById(atomId: string): Promise<UIAtom | null> {
    try {
      const response = await fetch(`${API_URL}/atoms/${atomId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`HTTP error! status: ${response.status}, response: ${errorText}`);
        return null;
      }

      const data = await response.json();
      console.log('🔍 Raw API response for atom:', JSON.stringify(data, null, 2));

      // Transform the response to UIAtom format
      const transformedAtom = {
        id: data.AtomId || data.atomId || data.id || atomId,
        title: data.Title || data.title || this.generateTitleFromContent(data.Content || data.content || ''),
        content: data.Content || data.content || '',
        tags: data.Tags || data.tags || [],
        importance: typeof data.ImportanceScore === 'number' ? data.ImportanceScore : 
                   typeof data.importanceScore === 'number' ? data.importanceScore :
                   typeof data.importance === 'number' ? data.importance : 3,
        difficulty: typeof data.DifficultyScore === 'number' ? data.DifficultyScore :
                   typeof data.difficultyScore === 'number' ? data.difficultyScore :
                   typeof data.difficulty === 'number' ? data.difficulty : 3,
        // Additional metadata
        noteId: data.NoteId || data.noteId,
        createdAt: data.CreatedAt || data.createdAt,
        updatedAt: data.UpdatedAt || data.updatedAt
        // Legacy review fields removed - calculated dynamically from backend:
        // - reviewCount, nextReviewDate, lastReviewDate, easeFactor, currentInterval
      };

      console.log('🔄 Transformed atom for UI:', JSON.stringify(transformedAtom, null, 2));
      return transformedAtom;
    } catch (error) {
      console.error('Error fetching atom by ID:', error);
      return null;
    }
  },

  /**
   * Extract atoms from text content using the backend API
   * The backend will automatically calculate optimal chunk size and overlap based on content length
   */
  async extractAtoms(request: ExtractAtomsRequest): Promise<ExtractAtomsResponse> {
    try {
      // Prepare request body - only include chunk parameters if explicitly provided
      const requestBody: Record<string, unknown> = {
        userId: request.userId,
        content: request.content,
      };

      // Add optional fields only if provided
      if (request.noteId) {
        requestBody.noteId = request.noteId;
      }
      if (request.chunkSize !== undefined) {
        requestBody.chunkSize = request.chunkSize;
      }
      if (request.chunkOverlap !== undefined) {
        requestBody.chunkOverlap = request.chunkOverlap;
      }

      console.log('Sending extraction request:', {
        ...requestBody,
        content: `${(requestBody.content as string).substring(0, 100)}...` // Log truncated content
      });

      const response = await fetch(`${API_URL}/atoms/extract`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error extracting atoms:', error);
      throw error;
    }
  },

  /**
   * Transform API response atoms to UI-friendly format
   */
  transformAtomsForUI(apiAtoms: ExtractedAtom[]): UIAtom[] {
    return apiAtoms.map((atom, index) => ({
      id: atom.atomId || `atom-${Date.now()}-${index}`,
      title: atom.title || this.generateTitleFromContent(atom.content),
      content: atom.content,
      tags: atom.tags || [],
      importance: typeof atom.importanceScore === 'number' ? atom.importanceScore : 3.0, // Already in 1.0-5.0 scale
      difficulty: typeof atom.difficultyScore === 'number' ? atom.difficultyScore : 3.0, // Already in 1.0-5.0 scale
    }));
  },

  /**
   * Generate fallback atoms from text content (for when API fails)
   */
  generateFallbackAtoms(textContent: string): UIAtom[] {
    const paragraphs = textContent
      .split('\n\n')
      .filter((p: string) => p.trim().length > 0);

    return paragraphs.map((content: string, index: number) => ({
      id: `atom-${Date.now()}-${index}`,
      title: this.generateTitleFromContent(content),
      content,
      tags: this.generateTagsFromContent(content),
      importance: Math.floor(Math.random() * 3) + 3, // 3-5
      difficulty: Math.floor(Math.random() * 3) + 2, // 2-4
    }));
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
   * Save extracted atoms to database
   */
  async saveExtractedAtoms(atoms: UIAtom[], userId?: string, noteId?: string): Promise<boolean> {
    try {
      // Get userId from auth if not provided
      const finalUserId = userId || await this.getCurrentUserId();
      
      if (!finalUserId) {
        console.error('UserId is required to save atoms');
        return false;
      }

      const requestBody: { userId: string; atoms: SaveAtomPayload[]; noteId?: string } = {
        userId: finalUserId,
        atoms: atoms.map(atom => ({
          atomId: atom.id,
          title: atom.title,
          content: atom.content,
          tags: atom.tags,
          importanceScore: atom.importance, // Use 5-point scale directly
          difficultyScore: atom.difficulty,
          type: 'concept',
          noteId: noteId // Pass the noteId to each atom payload
        }))
      };

      // Log the exact request body being sent
      console.log('Saving atoms with request body:', JSON.stringify(requestBody, null, 2));
      console.log('First atom in request:', JSON.stringify(requestBody.atoms[0], null, 2));

      const response = await fetch(`${API_URL}/atoms/save-extracted`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error response:', errorText);
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }

      const data = await response.json();
      console.log('Atoms saved successfully:', data);
      return data.success === true;
    } catch (error) {
      console.error('Error saving extracted atoms:', error);
      return false;
    }
  },

  /**
   * Get all atoms for a user
   */
  async getAllAtomsByUser(userId?: string): Promise<UIAtom[]> {
    try {
      const finalUserId = userId || await this.getCurrentUserId();

      if (!finalUserId) {
        console.error('UserId is required to fetch atoms');
        return [];
      }

      console.log('Fetching all atoms for user:', finalUserId);

      const response = await fetch(`${API_URL}/atoms?userId=${encodeURIComponent(finalUserId)}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.error(`HTTP error! status: ${response.status}`);
        return [];
      }

      const data = await response.json();
      console.log('Raw atoms response:', data);

      // Transform the response to UIAtom format
      const atoms = data.atoms || [];

      // Create a map to store note titles to avoid duplicate fetches
      const noteTitleCache = new Map<string, string>();

      // Backend now provides note titles directly, so skip frontend fetching
      const SKIP_NOTE_FETCHING = true;

      console.log('✅ Using note titles from backend response');

      if (!SKIP_NOTE_FETCHING) {
        // Fetch note titles for all unique noteIds (with better error handling and timeout)
        const noteIds = atoms.map((atom: { noteId?: string }) => atom.noteId).filter((id: string | undefined): id is string => Boolean(id));
        const uniqueNoteIds: string[] = Array.from(new Set(noteIds));

        console.log(`Attempting to fetch ${uniqueNoteIds.length} unique note titles...`);

        // Fetch note titles with timeout and parallel processing
        const notePromises = uniqueNoteIds.map(async (noteId) => {
          try {
            // Add timeout to prevent hanging
            const timeoutPromise = new Promise<null>((_, reject) =>
              setTimeout(() => reject(new Error('Timeout')), 5000)
            );

            const notePromise = noteService.getNoteById(noteId);
            const note = await Promise.race([notePromise, timeoutPromise]);

            if (note) {
              noteTitleCache.set(noteId, note.title);
              console.log(`✅ Successfully fetched note title for ${noteId}: ${note.title}`);
            } else {
              console.warn(`⚠️ Note not found for noteId ${noteId}`);
              noteTitleCache.set(noteId, 'Unknown Note');
            }
          } catch (error) {
            console.warn(`❌ Failed to fetch note title for noteId ${noteId}:`, error);
            // Set a fallback title instead of leaving it undefined
            noteTitleCache.set(noteId, 'Unknown Note');
          }
        });

        // Wait for all note fetches to complete (or timeout)
        await Promise.allSettled(notePromises);
      } else {
        console.log('⏭️ Skipping note title fetching to avoid 404 errors');
      }

      return atoms.map((atom: {
        atomId?: string;
        id?: string;
        title?: string;
        content?: string;
        tags?: string[];
        importanceScore?: number;
        difficultyScore?: number;
        noteId?: string;
        noteTitle?: string; // Add noteTitle field from backend
        createdAt?: string;
        updatedAt?: string;
        // Legacy review fields removed - calculated dynamically from backend:
        // - reviewCount, nextReviewDate, lastReviewDate, easeFactor, currentInterval
        type?: string;
        level?: number;
        levelStatistics?: {
          nextReviewLevel?: number;
          nextReviewLevelText?: string;
          currentLevel?: number;
          level1Status?: string;
          level2Status?: string;
          level3Status?: string;
          [key: string]: unknown;
        }; // Level statistics from backend
      }) => {
        // Calculate final review level from backend statistics
        const atomId = atom.atomId || atom.id;
        const nextReviewLevel = atom.levelStatistics?.nextReviewLevel;
        const currentLevel = atom.levelStatistics?.currentLevel;
        const finalReviewLevel = nextReviewLevel || currentLevel || atom.level || 1;

        return {
          id: atomId,
          title: atom.title || this.generateTitleFromContent(atom.content || ''),
          content: atom.content || '',
          tags: atom.tags || [],
          importance: typeof atom.importanceScore === 'number' ? atom.importanceScore : 3,
          difficulty: typeof atom.difficultyScore === 'number' ? atom.difficultyScore : 3,
          // Additional metadata
          noteId: atom.noteId,
          noteTitle: atom.noteTitle || 'No Source Note', // Use noteTitle from backend
          atomType: atom.type || 'concept',
          reviewLevel: finalReviewLevel, // Use NextReviewLevel from backend
          createdAt: atom.createdAt,
          updatedAt: atom.updatedAt,
          // Enhanced with level statistics for consistent next review level display
          levelStatistics: atom.levelStatistics
          // Legacy review fields removed - calculated dynamically from backend:
          // - reviewCount, nextReviewDate, lastReviewDate, easeFactor, currentInterval
        };
      });
    } catch (error) {
      console.error('Error fetching all atoms by user:', error);
      return [];
    }
  },

  /**
   * Create a new atom
   */
  async createAtom(atomData: {
    title: string;
    content: string;
    type: string;
    importance: number;
    difficulty: number;
    tags: string[];
    noteId?: string | null;
  }): Promise<UIAtom | null> {
    try {
      const userId = await this.getCurrentUserId();
      console.log('🔍 Current userId for atom creation:', userId);

      // Check if we have a valid token
      const token = localStorage.getItem('token');
      console.log('🔑 Token exists:', !!token);
      if (token) {
        console.log('🔑 Token preview:', token.substring(0, 50) + '...');
      }

      if (!userId) {
        console.error('❌ UserId is required to create atom');
        return null;
      }

      console.log('Creating new atom:', atomData);

      const requestBody = {
        userId,
        title: atomData.title,
        content: atomData.content,
        type: atomData.type,
        importanceScore: atomData.importance,
        difficultyScore: atomData.difficulty,
        tags: atomData.tags,
        noteId: atomData.noteId
      };

      console.log('Request body being sent:', requestBody);
      console.log('API URL:', `${API_URL}/atoms`);

      const response = await fetch(`${API_URL}/atoms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`HTTP error! status: ${response.status}, body: ${errorText}`);
        return null;
      }

      const data = await response.json();
      console.log('Atom created successfully:', data);

      // The backend returns response with lowercase "atom" property
      const atom = data.atom || data.Atom || data;

      if (!atom) {
        console.error('No atom data in response:', data);
        return null;
      }

      return {
        id: atom.atomId || atom.AtomId || atom.id,
        title: atom.title || atom.Title || atomData.title,
        content: atom.content || atom.Content || atomData.content,
        tags: atom.tags || atom.Tags || atomData.tags,
        importance: atom.importanceScore || atom.ImportanceScore || atomData.importance,
        difficulty: atom.difficultyScore || atom.DifficultyScore || atomData.difficulty,
        atomType: atom.type || atom.Type || atomData.type,
        reviewLevel: atom.level || atom.Level || 1,
        noteId: atom.noteId || atom.NoteId,
        noteTitle: 'Manual Entry',
        createdAt: atom.createdAt || atom.CreatedAt,
        updatedAt: atom.updatedAt || atom.UpdatedAt
        // Legacy review fields removed - calculated dynamically from backend:
        // - reviewCount, nextReviewDate, lastReviewDate, easeFactor, currentInterval
      };
    } catch (error) {
      console.error('Error creating atom:', error);
      return null;
    }
  },

  /**
   * Get current user ID from localStorage or auth context
   */
  async getCurrentUserId(): Promise<string | null> {
    try {
      // Try to get from auth utils first
      if (typeof window !== 'undefined') {
        // Dynamic import to avoid SSR issues
        const authUtils = await import('@/utils/auth');
        return authUtils.getCurrentUserId() || null;
      }
    } catch (error) {
      console.warn('Could not get userId from auth utils:', error);
    }

    // Fallback to localStorage
    if (typeof window !== 'undefined') {
      return localStorage.getItem('userId') || null;
    }

    return null;
  },

  /**
   * Update an existing atom with full metadata support
   */
  async updateAtom(atomId: string, updatedAtom: {
    atomId?: string;
    title: string;
    content: string;
    tags: string[];
    importanceScore?: number;
    difficultyScore?: number;
    noteId?: string | null;
  }): Promise<boolean> {
    try {
      const userId = await this.getCurrentUserId();

      if (!userId) {
        console.error('UserId is required to update atom');
        return false;
      }

      const requestBody: UpdateAtomRequest = {
        userId,
        atomId,
        title: updatedAtom.title,
        content: updatedAtom.content,
        tags: updatedAtom.tags,
        importanceScore: updatedAtom.importanceScore,
        difficultyScore: updatedAtom.difficultyScore,
        noteId: updatedAtom.noteId || undefined
      };

      console.log('Updating atom with request body:', requestBody);

      const response = await fetch(`${API_URL}/atoms/${atomId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error response:', errorText);
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }

      const data = await response.json();
      console.log('Atom updated successfully:', data);
      return data.success === true || data.Success === true || true; // Handle different response formats
    } catch (error) {
      console.error('Error updating atom:', error);
      return false;
    }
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
   * Search atoms using backend API
   */
  async searchAtoms(
    query: string,
    searchType: 'basic' | 'fulltext' | 'phonetic' = 'basic',
    page: number = 1,
    pageSize: number = 20,
    includeArchived: boolean = false
  ): Promise<{
    atoms: UIAtom[];
    totalCount: number;
    page: number;
    pageSize: number;
    searchType: string;
  }> {
    try {
      const userId = await this.getCurrentUserId();

      if (!userId) {
        console.error('UserId is required to search atoms');
        return { atoms: [], totalCount: 0, page: 1, pageSize: 20, searchType };
      }

      if (!query.trim()) {
        console.warn('Empty search query provided');
        return { atoms: [], totalCount: 0, page: 1, pageSize: 20, searchType };
      }

      console.log('Searching atoms with query:', query, 'searchType:', searchType);

      const requestBody: SearchAtomsRequest = {
        query: query.trim(),
        userId,
        searchType,
        page,
        pageSize,
        includeArchived
      };

      const response = await fetch(`${API_URL}/atoms/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Search API error! status: ${response.status}, message: ${errorText}`);
        return { atoms: [], totalCount: 0, page: 1, pageSize: 20, searchType };
      }

      const data = await response.json();
      console.log('Search response:', data);

      // Transform the response atoms to UIAtom format
      const atoms = (data.atoms || []).map((atom: {
        atomId?: string;
        id?: string;
        title?: string;
        content?: string;
        tags?: string[];
        importanceScore?: number;
        difficultyScore?: number;
        noteId?: string;
        noteTitle?: string; // Add noteTitle field from backend
        createdAt?: string;
        updatedAt?: string;
        // Legacy review fields removed - calculated dynamically from backend:
        // - reviewCount, nextReviewDate, lastReviewDate, easeFactor, currentInterval
        type?: string;
        level?: number;
        levelStatistics?: {
          NextReviewLevel?: number;
          NextReviewLevelText?: string;
          CurrentLevel?: number;
          Level1Status?: string;
          Level2Status?: string;
          Level3Status?: string;
          [key: string]: unknown;
        }; // Level statistics from backend
      }) => {
        // Calculate final review level from backend statistics
        const atomId = atom.atomId || atom.id;
        const nextReviewLevel = atom.levelStatistics?.NextReviewLevel;
        const currentLevel = atom.levelStatistics?.CurrentLevel;
        const finalReviewLevel = nextReviewLevel || currentLevel || atom.level || 1;

        return {
          id: atomId,
          title: atom.title || this.generateTitleFromContent(atom.content || ''),
          content: atom.content || '',
          tags: atom.tags || [],
          importance: typeof atom.importanceScore === 'number' ? atom.importanceScore : 3,
          difficulty: typeof atom.difficultyScore === 'number' ? atom.difficultyScore : 3,
          noteId: atom.noteId,
          noteTitle: atom.noteTitle || 'No Source Note', // Use noteTitle from backend
          atomType: atom.type || 'concept',
          reviewLevel: finalReviewLevel, // Use NextReviewLevel from backend
          createdAt: atom.createdAt,
          updatedAt: atom.updatedAt
          // Legacy review fields removed - calculated dynamically from backend:
          // - reviewCount, nextReviewDate, lastReviewDate, easeFactor, currentInterval
        };
      });

      return {
        atoms,
        totalCount: data.totalCount || 0,
        page: data.page || 1,
        pageSize: data.pageSize || 20,
        searchType: data.searchType || searchType
      };
    } catch (error) {
      console.error('Error searching atoms:', error);
      return { atoms: [], totalCount: 0, page: 1, pageSize: 20, searchType };
    }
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
   * Soft delete an atom (move to recycle bin)
   */
  async softDeleteAtom(atomId: string): Promise<boolean> {
    try {
      const userId = await this.getCurrentUserId();

      if (!userId) {
        console.error('UserId is required to soft delete atom');
        return false;
      }

      const requestBody: SoftDeleteAtomRequest = { atomId, userId };
      const response = await fetch(`${API_URL}/atoms/soft-delete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Soft delete atom failed:', errorText);
        return false;
      }
      const data = await response.json();
      return data.success === true || data.Success === true;
    } catch (error) {
      console.error('Error in softDeleteAtom:', error);
      return false;
    }
  },

  /**
   * Get comprehensive atom details including review data
   * Combines basic atom data with review statistics from note statistics
   */
  async getAtomDetailWithReviewData(atomId: string): Promise<{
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
      detailedAttempts: AttemptDetail[];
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
      questionHistory: SessionQuestionHistoryItem[];
    } | null;
  }> {
    try {
      // Get basic atom data
      const atom = await this.getAtomById(atomId);
      if (!atom) {
        console.error(`Atom not found: ${atomId}`);
        return { atom: null, reviewData: null };
      }

      // Get note statistics to find this atom's review data
      if (!atom.noteId) {
        console.warn(`Atom ${atomId} has no noteId, cannot fetch review data`);
        return { atom, reviewData: null };
      }

      const { noteService } = await import('./noteService');
      const noteStats = await noteService.getNoteStatistics(atom.noteId);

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
