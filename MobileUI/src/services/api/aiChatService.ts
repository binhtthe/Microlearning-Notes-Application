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
  ChatMode,
  LangGraphResponse,
  LangGraphToolResults,
  ApprovalRequest,
  MemoryContext,
  PersonalizedSuggestion
} from '@/src/types/aiChat';

// Backend API endpoints (matching the web frontend implementation)
const CHAT_ENDPOINTS = {
  SESSIONS: '/chat/sessions',      // GET /chat/sessions/{userId}
  HISTORY: '/chat/history',        // GET /chat/history/{chatId}
  SAVE: '/chat/save',             // POST /chat/save
  DELETE: '/chat/delete',         // DELETE /chat/delete/{chatId}
} as const;

// AI Agent endpoint for sending queries
const AGENT_ENDPOINTS = {
  QUERY: '/agent/query',          // POST /agent/query
} as const;

/**
 * Parse agent response from LangGraph format
 */
function parseAgentResponse(data: SendMessageResponse): string {
  const toolResults = data.tool_results;

  // Handle approval requests
  if (toolResults.requires_approval && toolResults.approval_request) {
    return toolResults.approval_request.message || 'Approval required';
  }

  // Handle different response types with Research mode priority
  if (toolResults.response) return toolResults.response;
  if (toolResults.research_result) return toolResults.research_result;
  if (toolResults.external_answer) return toolResults.external_answer;
  if (toolResults.summary_result) return toolResults.summary_result;
  if (toolResults.examples_result) return toolResults.examples_result;
  if (toolResults.chitchat_result) return toolResults.chitchat_result;
  if (toolResults.search_status) return toolResults.search_status;
  if (toolResults.formatted_notes) return toolResults.formatted_notes;
  if (toolResults.learning_result) return toolResults.learning_result;
  if (toolResults.stats_result) return toolResults.stats_result;
  if (toolResults.browse_result) return toolResults.browse_result;
  if (toolResults.conversation_history_result) return toolResults.conversation_history_result;
  if (toolResults.notes_by_date_result) return toolResults.notes_by_date_result;
  if (toolResults.all_notes_result) return toolResults.all_notes_result;

  // Handle action feedback
  if (toolResults.action_taken) {
    const actionMessages = {
      complete_success: "✅ Task completed successfully!",
      note_created_atoms_failed: "✅ Note created but failed to extract atoms",
      cancelled: "❌ Operation cancelled by user",
      modification_error: "❌ Error during content modification",
      timeout_error: "⏱️ Request timeout during processing",
      general_error: "❌ An error occurred during processing",
    };

    const actionMessage = actionMessages[toolResults.action_taken as keyof typeof actionMessages];
    if (actionMessage) return actionMessage;
  }

  // Handle errors
  if (toolResults.error_message) {
    return `❌ Error: ${toolResults.error_message}`;
  }

  // Fallback
  return 'No response available';
}

/**
 * Check if response requires approval
 */
function requiresApproval(data: SendMessageResponse): boolean {
  return !!data.tool_results?.requires_approval;
}

/**
 * Extract approval request from response
 */
function extractApprovalRequest(data: SendMessageResponse): ApprovalRequest | null {
  return data.tool_results?.approval_request || null;
}

/**
 * Extract memory context from response
 */
function extractMemoryContext(data: SendMessageResponse): MemoryContext | null {
  return data.tool_results?.memory_context || null;
}

/**
 * Extract personalized suggestions from response
 */
function extractPersonalizedSuggestions(data: SendMessageResponse): PersonalizedSuggestion[] {
  return data.tool_results?.personalized_suggestions || [];
}

// Backend data structures (matching Common.Models.ChatMessage)
interface BackendChatMessage {
  chatId: string;
  timestamp: string;
  userId: string;
  userMessage: string;
  agentReply: string;
  createdAt: string;
}

// Request/Response interfaces for API calls
interface SendMessageRequest {
  query: string;
  user_id: string;
  conversation_id: string;
  confirmed: boolean;
  chat_mode?: ChatMode;
  approval_context?: any;
  // Add smart suggestion context support
  smart_suggestion_context?: {
    action: string;
    data: any;
    execute_directly: boolean;
  };
  conversation_history?: any[];
  conversation_metadata?: any;
  context_window?: any;
  // Add JWT token for authentication
  jwt_token?: string | null;
}

// Updated to match LangGraph response format
interface SendMessageResponse {
  user_input: string;
  user_id: string;
  confirmed: boolean;
  tool_results: LangGraphToolResults;
  error?: string;
  next_action: string;
  conversation_id?: string;
  chat_mode?: string;
  mode_processed?: boolean;
}

// Save message request (matching backend SaveMessageHandler)
interface SaveMessageRequest {
  chatId: string;
  userId: string;
  userMessage: string;
  agentReply: string;
  timestamp: string;
  createdAt: string;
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

      // Get JWT token for authentication
      let jwtToken: string | null = null;
      try {
        const SecureStore = await import('expo-secure-store');
        jwtToken = await SecureStore.getItemAsync('notesprint_auth_token');
        console.log('[AI Chat] JWT token retrieved for message:', !!jwtToken);
      } catch (error) {
        console.error('[AI Chat] Failed to get JWT token:', error);
      }

      const payload: SendMessageRequest = {
        query: request.query,
        user_id: request.userId,
        conversation_id: request.conversationId,
        confirmed: true,
        chat_mode: request.chatMode,
        // Add JWT token for authentication
        jwt_token: jwtToken,
      };

      // Use the agent endpoint (matching web implementation)
      const response = await api.post<SendMessageResponse>(
        AGENT_ENDPOINTS.QUERY,
        payload
      );

      if (response.error) {
        throw response.error;
      }

      if (!response.data) {
        throw new Error('No response data received');
      }

      // Extract response from tool_results with enhanced parsing
      const agentResponse = parseAgentResponse(response.data);

      console.log('[AI Chat] Agent response parsed:', {
        responseLength: agentResponse.length,
        hasError: !!response.data.error,
        requiresApproval: !!response.data.tool_results?.requires_approval,
        hasMemoryContext: !!response.data.tool_results?.memory_context,
        chatMode: response.data.chat_mode,
      });

      return {
        success: true,
        message: agentResponse,
        data: response.data, // Return full LangGraph response for advanced features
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
   * Send a smart suggestion action to the AI Agent
   *
   * @param suggestion - The smart suggestion to execute
   * @param userId - The user ID
   * @param conversationId - The conversation ID
   * @param chatMode - The current chat mode
   * @param messages - Recent conversation messages for context
   * @returns Promise with AI Agent response
   */
  sendSmartSuggestion: async (
    suggestion: { text: string; action: string; data?: any },
    userId: string,
    conversationId: string,
    chatMode: ChatMode,
    messages: ChatMessage[] = []
  ): Promise<ChatResponse> => {
    try {
      console.log('[AI Chat] Sending smart suggestion:', {
        action: suggestion.action,
        text: suggestion.text.substring(0, 50) + '...',
        userId,
        chatMode,
      });

      // Get JWT token for authentication
      let jwtToken: string | null = null;
      try {
        const SecureStore = await import('expo-secure-store');
        jwtToken = await SecureStore.getItemAsync('notesprint_auth_token');
        console.log('[AI Chat] JWT token retrieved for smart suggestion:', !!jwtToken);
      } catch (error) {
        console.error('[AI Chat] Failed to get JWT token:', error);
      }

      const payload: SendMessageRequest = {
        query: `Execute ${suggestion.action} action`,
        user_id: userId,
        conversation_id: conversationId,
        confirmed: true,
        chat_mode: chatMode,
        conversation_history: messages.slice(-20),
        conversation_metadata: {
          session_start: new Date().toISOString(),
          total_turns: Math.floor(messages.length / 2),
          current_topic: undefined,
          last_user_intent: suggestion.action,
          entities_mentioned: [],
        },
        context_window: {
          recent_messages: messages.slice(-5),
          important_messages: [],
          reference_entities: {},
          token_count: undefined,
        },
        // Smart suggestion context for backend
        smart_suggestion_context: {
          action: suggestion.action,
          data: suggestion.data || {},
          execute_directly: true,
        },
        // Add JWT token for authentication
        jwt_token: jwtToken,
      };

      // Use the agent endpoint
      const response = await api.post<SendMessageResponse>(
        AGENT_ENDPOINTS.QUERY,
        payload
      );

      if (response.error) {
        throw response.error;
      }

      if (!response.data) {
        throw new Error('No response data received');
      }

      // Extract response from tool_results
      const agentResponse = parseAgentResponse(response.data);

      console.log('[AI Chat] Smart suggestion response parsed:', {
        responseLength: agentResponse.length,
        hasError: !!response.data.error,
        action: suggestion.action,
      });

      return {
        success: true,
        message: agentResponse,
        data: response.data,
      };

    } catch (error) {
      console.error('[AI Chat] Error sending smart suggestion:', error);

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
      console.log('[AI Chat] API endpoint:', `${CHAT_ENDPOINTS.SESSIONS}/${userId}`);

      const response = await api.get<BackendChatMessage[]>(
        `${CHAT_ENDPOINTS.SESSIONS}/${userId}`
      );

      console.log('[AI Chat] Raw API response:', {
        hasError: !!response.error,
        hasData: !!response.data,
        dataType: typeof response.data,
        dataIsArray: Array.isArray(response.data),
        dataLength: response.data?.length || 0,
        status: response.status,
        error: response.error?.message
      });

      if (response.error) {
        console.error('[AI Chat] API error:', response.error);
        throw response.error;
      }

      if (!response.data) {
        console.log('[AI Chat] No data returned from API, returning empty array');
        return [];
      }

      console.log('[AI Chat] Backend data received:', response.data);

      // Convert backend chat messages to mobile chat sessions
      const sessionMap = new Map<string, ChatSession>();
      console.log('[AI Chat] Starting data transformation...');

      response.data.forEach((message: BackendChatMessage, index: number) => {
        console.log(`[AI Chat] Processing message ${index + 1}:`, message);

        if (!sessionMap.has(message.chatId)) {
          const newSession = {
            sessionId: message.chatId,
            userId: message.userId,
            title: message.userMessage || 'New conversation',
            lastMessage: message.userMessage || '',
            lastMessageTime: new Date(message.createdAt),
            messageCount: 1,
            createdAt: new Date(message.createdAt),
            updatedAt: new Date(message.createdAt),
          };
          console.log(`[AI Chat] Created new session for chatId ${message.chatId}:`, newSession);
          sessionMap.set(message.chatId, newSession);
        } else {
          // Update with latest message info
          const session = sessionMap.get(message.chatId)!;
          session.messageCount++;
          const messageTime = new Date(message.createdAt);
          if (messageTime > session.lastMessageTime) {
            session.lastMessage = message.userMessage || session.lastMessage;
            session.lastMessageTime = messageTime;
            session.updatedAt = messageTime;
          }
          console.log(`[AI Chat] Updated existing session for chatId ${message.chatId}:`, session);
        }
      });

      const finalSessions = Array.from(sessionMap.values()).sort(
        (a, b) => b.lastMessageTime.getTime() - a.lastMessageTime.getTime()
      );

      console.log('[AI Chat] Final transformed sessions:', {
        count: finalSessions.length,
        sessions: finalSessions
      });

      return finalSessions;

    } catch (error) {
      console.error('[AI Chat] Error loading sessions:', error);
      return []; // Return empty array on error
    }
  },

  /**
   * Save a chat message to the backend
   *
   * @param messageData - Message data to save
   * @returns Promise with save result
   */
  saveMessage: async (messageData: SaveMessageRequest): Promise<boolean> => {
    try {
      console.log('[AI Chat] Saving message for chat:', messageData.chatId);

      const response = await api.post<void>(
        CHAT_ENDPOINTS.SAVE,
        messageData
      );

      if (response.error) {
        throw response.error;
      }

      return true;

    } catch (error) {
      console.error('[AI Chat] Error saving message:', error);
      return false;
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

      const response = await api.delete<void>(
        `${CHAT_ENDPOINTS.DELETE}/${sessionId}`
      );

      if (response.error) {
        throw response.error;
      }

      return true;

    } catch (error) {
      console.error('[AI Chat] Error deleting session:', error);
      return false;
    }
  },

  /**
   * Get chat statistics for a user (derived from sessions)
   *
   * @param userId - The user ID
   * @returns Promise with chat statistics
   */
  getStats: async (userId: string): Promise<ChatStats | null> => {
    try {
      console.log('[AI Chat] Loading stats for user:', userId);

      const sessions = await aiChatService.getSessions(userId);

      // Calculate stats from sessions
      const stats: ChatStats = {
        totalConversations: sessions.length,
        totalMessages: sessions.reduce((sum, session) => sum + session.messageCount, 0),
        averageResponseTime: 2000, // Default value
        favoriteTopics: [], // Could be derived from message analysis
        mostUsedMode: 'ask', // Default value
      };

      return stats;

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

      const response = await api.get<BackendChatMessage[]>(
        `${CHAT_ENDPOINTS.HISTORY}/${sessionId}`
      );

      if (response.error) {
        throw response.error;
      }

      if (!response.data) {
        return [];
      }

      // Convert backend chat messages to mobile chat messages
      const messages: ChatMessage[] = [];

      response.data.forEach((backendMessage: BackendChatMessage) => {
        // Add user message
        if (backendMessage.userMessage) {
          messages.push({
            id: aiChatService.generateMessageId(),
            role: 'user',
            content: backendMessage.userMessage,
            timestamp: new Date(backendMessage.timestamp),
          });
        }

        // Add agent reply
        if (backendMessage.agentReply) {
          messages.push({
            id: aiChatService.generateMessageId(),
            role: 'agent',
            content: backendMessage.agentReply,
            timestamp: new Date(backendMessage.timestamp),
          });
        }
      });

      // Sort by timestamp
      return messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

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
    return `conv_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  },

  /**
   * Generate a unique message ID
   *
   * @returns A unique message ID string
   */
  generateMessageId: (): string => {
    return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  },

  /**
   * Utility functions for handling LangGraph responses
   */

  // Check if response requires approval
  requiresApproval: (data: SendMessageResponse): boolean => {
    return requiresApproval(data);
  },

  // Extract approval request from response
  extractApprovalRequest: (data: SendMessageResponse): ApprovalRequest | null => {
    return extractApprovalRequest(data);
  },

  // Extract memory context from response
  extractMemoryContext: (data: SendMessageResponse): MemoryContext | null => {
    return extractMemoryContext(data);
  },

  // Extract personalized suggestions from response
  extractPersonalizedSuggestions: (data: SendMessageResponse): PersonalizedSuggestion[] => {
    return extractPersonalizedSuggestions(data);
  },

  // Parse agent response content
  parseResponse: (data: SendMessageResponse): string => {
    return parseAgentResponse(data);
  },
};
