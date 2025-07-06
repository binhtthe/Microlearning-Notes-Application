/**
 * AI Chat Service
 * 
 * This service handles all API requests related to AI Agent chat functionality.
 * It integrates with the existing mobile API infrastructure and authentication.
 */

import { api } from './client';
import { 
  ChatRequest, 
  ChatResponse, 
  ChatSession, 
  ChatStats,
  ChatMessage,
  ChatMode 
} from '@/src/types/aiChat';

// API endpoints for AI chat functionality
const CHAT_ENDPOINTS = {
  SEND_MESSAGE: '/ai/chat/message',
  GET_SESSIONS: '/ai/chat/sessions',
  GET_SESSION: '/ai/chat/sessions',
  CREATE_SESSION: '/ai/chat/sessions',
  DELETE_SESSION: '/ai/chat/sessions',
  GET_STATS: '/ai/chat/stats',
  GET_HISTORY: '/ai/chat/history',
} as const;

// Alternative AI Agent endpoint (matching web implementation)
const AGENT_ENDPOINTS = {
  QUERY: '/agent/query',
  SESSIONS: '/agent/sessions',
  HISTORY: '/agent/history',
} as const;

// Request/Response interfaces for API calls
interface SendMessageRequest {
  query: string;
  userId: string;
  conversationId: string;
  chatMode: ChatMode;
  context?: {
    noteId?: string;
    atomId?: string;
    previousMessages?: ChatMessage[];
  };
}

interface SendMessageResponse {
  success: boolean;
  data?: {
    response: string;
    conversationId: string;
    messageId: string;
    suggestions?: string[];
    context?: {
      notesUsed?: number;
      atomsReferenced?: number;
    };
  };
  error?: string;
}

interface GetSessionsResponse {
  success: boolean;
  data?: ChatSession[];
  error?: string;
}

interface GetStatsResponse {
  success: boolean;
  data?: ChatStats;
  error?: string;
}

interface CreateSessionRequest {
  userId: string;
  title?: string;
  initialMessage?: string;
}

interface CreateSessionResponse {
  success: boolean;
  data?: {
    sessionId: string;
    conversationId: string;
  };
  error?: string;
}

/**
 * AI Chat API Service
 * 
 * Provides methods for interacting with the AI Agent backend.
 * Uses the existing mobile API client for authentication and error handling.
 */
export const aiChatService = {
  /**
   * Send a message to the AI Agent
   * 
   * @param request - The chat request containing message and context
   * @returns Promise with AI Agent response
   */
  sendMessage: async (request: ChatRequest): Promise<ChatResponse> => {
    try {
      console.log('[AI Chat] Sending message:', {
        query: request.query.substring(0, 100) + '...',
        userId: request.userId,
        chatMode: request.chatMode,
      });

      const payload: SendMessageRequest = {
        query: request.query,
        userId: request.userId,
        conversationId: request.conversationId,
        chatMode: request.chatMode,
        context: request.context,
      };

      // Try primary AI chat endpoint first
      let response: SendMessageResponse;
      try {
        response = await api.post<SendMessageResponse>(
          CHAT_ENDPOINTS.SEND_MESSAGE, 
          payload
        );
      } catch (primaryError) {
        console.log('[AI Chat] Primary endpoint failed, trying agent endpoint...');
        
        // Fallback to agent endpoint (matching web implementation)
        response = await api.post<SendMessageResponse>(
          AGENT_ENDPOINTS.QUERY, 
          payload
        );
      }

      if (!response.success) {
        throw new Error(response.error || 'Failed to send message');
      }

      return {
        success: true,
        message: response.data?.response,
        data: response.data,
      };

    } catch (error) {
      console.error('[AI Chat] Error sending message:', error);
      
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },

  /**
   * Get all chat sessions for a user
   * 
   * @param userId - The user ID
   * @returns Promise with list of chat sessions
   */
  getSessions: async (userId: string): Promise<ChatSession[]> => {
    try {
      console.log('[AI Chat] Loading sessions for user:', userId);

      const response = await api.get<GetSessionsResponse>(
        `${CHAT_ENDPOINTS.GET_SESSIONS}?userId=${userId}`
      );

      if (!response.success || !response.data) {
        throw new Error(response.error || 'Failed to load sessions');
      }

      return response.data;

    } catch (error) {
      console.error('[AI Chat] Error loading sessions:', error);
      return []; // Return empty array on error
    }
  },

  /**
   * Create a new chat session
   * 
   * @param request - Session creation request
   * @returns Promise with new session details
   */
  createSession: async (request: CreateSessionRequest): Promise<string | null> => {
    try {
      console.log('[AI Chat] Creating new session for user:', request.userId);

      const response = await api.post<CreateSessionResponse>(
        CHAT_ENDPOINTS.CREATE_SESSION,
        request
      );

      if (!response.success || !response.data) {
        throw new Error(response.error || 'Failed to create session');
      }

      return response.data.sessionId;

    } catch (error) {
      console.error('[AI Chat] Error creating session:', error);
      return null;
    }
  },

  /**
   * Delete a chat session
   * 
   * @param sessionId - The session ID to delete
   * @returns Promise with deletion result
   */
  deleteSession: async (sessionId: string): Promise<boolean> => {
    try {
      console.log('[AI Chat] Deleting session:', sessionId);

      const response = await api.delete<{ success: boolean; error?: string }>(
        `${CHAT_ENDPOINTS.DELETE_SESSION}/${sessionId}`
      );

      return response.success;

    } catch (error) {
      console.error('[AI Chat] Error deleting session:', error);
      return false;
    }
  },

  /**
   * Get chat statistics for a user
   * 
   * @param userId - The user ID
   * @returns Promise with chat statistics
   */
  getStats: async (userId: string): Promise<ChatStats | null> => {
    try {
      console.log('[AI Chat] Loading stats for user:', userId);

      const response = await api.get<GetStatsResponse>(
        `${CHAT_ENDPOINTS.GET_STATS}?userId=${userId}`
      );

      if (!response.success || !response.data) {
        throw new Error(response.error || 'Failed to load stats');
      }

      return response.data;

    } catch (error) {
      console.error('[AI Chat] Error loading stats:', error);
      return null;
    }
  },

  /**
   * Get chat history for a specific session
   * 
   * @param sessionId - The session ID
   * @returns Promise with chat messages
   */
  getHistory: async (sessionId: string): Promise<ChatMessage[]> => {
    try {
      console.log('[AI Chat] Loading history for session:', sessionId);

      const response = await api.get<{ success: boolean; data?: ChatMessage[]; error?: string }>(
        `${CHAT_ENDPOINTS.GET_HISTORY}/${sessionId}`
      );

      if (!response.success || !response.data) {
        throw new Error(response.error || 'Failed to load history');
      }

      return response.data;

    } catch (error) {
      console.error('[AI Chat] Error loading history:', error);
      return [];
    }
  },

  /**
   * Generate a unique conversation ID
   * 
   * @returns A unique conversation ID string
   */
  generateConversationId: (): string => {
    return `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  },

  /**
   * Generate a unique message ID
   * 
   * @returns A unique message ID string
   */
  generateMessageId: (): string => {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  },
};
