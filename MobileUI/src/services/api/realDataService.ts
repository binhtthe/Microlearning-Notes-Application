/**
 * Real Data Service
 * 
 * Service layer for fetching real data from backend services instead of using mock data.
 * Integrates with actual AI_Agent_Service and ChatManagementFunction endpoints.
 */

import { aiChatService } from './aiChatService';
import { 
  ChatRequest, 
  ChatResponse, 
  ChatSession, 
  ChatMessage,
  ApprovalRequest,
  MemoryContext,
  PersonalizedSuggestion,
  LangGraphResponse,
  ChatMode,
} from '@/src/types/aiChat';

/**
 * Real data service for backend integration
 */
export const realDataService = {
  /**
   * Get real chat sessions for a user with comprehensive error handling
   */
  async getRealChatSessions(userId: string): Promise<ChatSession[]> {
    try {
      if (!userId || userId.trim() === '') {
        throw new Error('User ID is required');
      }

      const sessions = await aiChatService.getSessions(userId);

      if (!Array.isArray(sessions)) {
        console.warn('[Real Data Service] Invalid sessions response format, returning empty array');
        return [];
      }

      return sessions;
    } catch (error) {
      console.error('[Real Data Service] Error fetching real chat sessions:', error);

      if (error instanceof Error) {
        // Network or API errors
        if (error.message.includes('Network') || error.message.includes('fetch')) {
          throw new Error('Network error: Unable to connect to chat service. Please check your internet connection.');
        }
        // Authentication errors
        if (error.message.includes('401') || error.message.includes('Unauthorized')) {
          throw new Error('Authentication error: Please log in again.');
        }
        // Server errors
        if (error.message.includes('500') || error.message.includes('Internal Server Error')) {
          throw new Error('Server error: The chat service is temporarily unavailable. Please try again later.');
        }
        // Rate limiting
        if (error.message.includes('429') || error.message.includes('Too Many Requests')) {
          throw new Error('Rate limit exceeded: Please wait a moment before trying again.');
        }

        throw new Error(`Failed to fetch chat sessions: ${error.message}`);
      }

      throw new Error('Failed to fetch chat sessions: Unknown error occurred');
    }
  },

  /**
   * Get real chat history for a session
   */
  async getRealChatHistory(chatId: string): Promise<ChatMessage[]> {
    try {
      const history = await aiChatService.getHistory(chatId);
      
      return history;
    } catch (error) {
      console.error('[Real Data Service] Error fetching real chat history:', error);
      throw new Error(`Failed to fetch chat history: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  },

  /**
   * Send real message and get actual AI response with comprehensive error handling
   */
  async sendRealMessage(request: ChatRequest): Promise<ChatResponse> {
    try {
      // Validate request
      if (!request.query || request.query.trim() === '') {
        throw new Error('Message query is required');
      }
      if (!request.userId || request.userId.trim() === '') {
        throw new Error('User ID is required');
      }
      if (!request.chatMode) {
        throw new Error('Chat mode is required');
      }

      const response = await aiChatService.sendMessage(request);

      // Validate response
      if (!response) {
        throw new Error('No response received from AI service');
      }

      // Handle unsuccessful responses
      if (!response.success) {
        const errorMessage = response.error || 'AI service returned unsuccessful response';
        console.error('[Real Data Service] AI service error:', errorMessage);

        // Return the error response instead of throwing, so UI can handle it gracefully
        return {
          success: false,
          error: errorMessage,
          message: `Error: ${errorMessage}`,
        };
      }

      return response;
    } catch (error) {
      console.error('[Real Data Service] Error sending real message:', error);

      if (error instanceof Error) {
        // Network or connectivity errors
        if (error.message.includes('Network') || error.message.includes('fetch') || error.message.includes('ECONNREFUSED')) {
          return {
            success: false,
            error: 'Network error: Unable to connect to AI service. Please check your internet connection.',
            message: 'Network error: Unable to connect to AI service. Please check your internet connection.',
          };
        }

        // Timeout errors
        if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT')) {
          return {
            success: false,
            error: 'Request timeout: The AI service is taking too long to respond. Please try again.',
            message: 'Request timeout: The AI service is taking too long to respond. Please try again.',
          };
        }

        // Authentication errors
        if (error.message.includes('401') || error.message.includes('Unauthorized')) {
          return {
            success: false,
            error: 'Authentication error: Please log in again.',
            message: 'Authentication error: Please log in again.',
          };
        }

        // Server errors
        if (error.message.includes('500') || error.message.includes('Internal Server Error')) {
          return {
            success: false,
            error: 'Server error: The AI service is temporarily unavailable. Please try again later.',
            message: 'Server error: The AI service is temporarily unavailable. Please try again later.',
          };
        }

        // Rate limiting
        if (error.message.includes('429') || error.message.includes('Too Many Requests')) {
          return {
            success: false,
            error: 'Rate limit exceeded: Please wait a moment before trying again.',
            message: 'Rate limit exceeded: Please wait a moment before trying again.',
          };
        }

        return {
          success: false,
          error: `Failed to send message: ${error.message}`,
          message: `Failed to send message: ${error.message}`,
        };
      }

      return {
        success: false,
        error: 'Failed to send message: Unknown error occurred',
        message: 'Failed to send message: Unknown error occurred',
      };
    }
  },

  /**
   * Get real approval request from backend response
   */
  extractRealApprovalRequest(response: LangGraphResponse): ApprovalRequest | null {
    try {
      const approvalRequest = aiChatService.extractApprovalRequest(response);
      
      return approvalRequest;
    } catch (error) {
      console.error('[Real Data Service] Error extracting approval request:', error);
      return null;
    }
  },

  /**
   * Get real memory context from backend response
   */
  extractRealMemoryContext(response: LangGraphResponse): MemoryContext | null {
    try {
      const memoryContext = aiChatService.extractMemoryContext(response);
      
      return memoryContext;
    } catch (error) {
      console.error('[Real Data Service] Error extracting memory context:', error);
      return null;
    }
  },

  /**
   * Get real personalized suggestions from backend response
   */
  extractRealPersonalizedSuggestions(response: LangGraphResponse): PersonalizedSuggestion[] {
    try {
      const suggestions = aiChatService.extractPersonalizedSuggestions(response);
      
      return suggestions;
    } catch (error) {
      console.error('[Real Data Service] Error extracting personalized suggestions:', error);
      return [];
    }
  },

  /**
   * Create real Ask mode request
   */
  createRealAskModeRequest(query: string, userId: string, conversationId?: string): ChatRequest {
    return {
      query,
      userId,
      conversationId: conversationId || aiChatService.generateConversationId(),
      chatMode: 'ask' as ChatMode,
      context: {
        previousMessages: [],
      },
    };
  },

  /**
   * Create real Research mode request
   */
  createRealResearchModeRequest(query: string, userId: string, conversationId?: string): ChatRequest {
    return {
      query,
      userId,
      conversationId: conversationId || aiChatService.generateConversationId(),
      chatMode: 'research' as ChatMode,
      context: {
        previousMessages: [],
      },
    };
  },

  /**
   * Test real backend connectivity with comprehensive error handling
   */
  async testRealBackendConnectivity(): Promise<boolean> {
    try {
      // Test with a simple Ask mode query
      const testRequest = this.createRealAskModeRequest(
        'Hello, can you help me test the connection?',
        'test_connectivity_user'
      );

      const response = await this.sendRealMessage(testRequest);

      const isConnected = response.success && !!response.message;

      if (!isConnected) {
        console.warn('[Real Data Service] Backend connectivity test failed:', {
          success: response.success,
          error: response.error,
          hasMessage: !!response.message,
        });
      }

      return isConnected;
    } catch (error) {
      console.error('[Real Data Service] Backend connectivity test failed with exception:', error);

      // Log specific error types for debugging
      if (error instanceof Error) {
        if (error.message.includes('Network') || error.message.includes('fetch')) {
          console.error('[Real Data Service] Network connectivity issue detected');
        } else if (error.message.includes('timeout')) {
          console.error('[Real Data Service] Backend timeout detected');
        } else if (error.message.includes('401') || error.message.includes('403')) {
          console.error('[Real Data Service] Authentication issue detected');
        } else {
          console.error('[Real Data Service] Unknown connectivity error:', error.message);
        }
      }

      return false;
    }
  },

  /**
   * Get real user learning stats
   */
  async getRealUserStats(userId: string): Promise<any> {
    try {
      const stats = await aiChatService.getStats(userId);
      
      return stats;
    } catch (error) {
      console.error('[Real Data Service] Error fetching real user stats:', error);
      throw new Error(`Failed to fetch user stats: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  },

  /**
   * Save real message to backend
   */
  async saveRealMessage(messageData: {
    chatId: string;
    userId: string;
    userMessage: string;
    agentReply: string;
    timestamp: string;
    createdAt: string;
  }): Promise<boolean> {
    try {
      const result = await aiChatService.saveMessage(messageData);
      
      return result;
    } catch (error) {
      console.error('[Real Data Service] Error saving real message:', error);
      throw new Error(`Failed to save message: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  },

  /**
   * Generate real conversation ID
   */
  generateRealConversationId(): string {
    return aiChatService.generateConversationId();
  },

  /**
   * Generate real message ID
   */
  generateRealMessageId(): string {
    return aiChatService.generateMessageId();
  },

  /**
   * Get real user learning patterns from backend
   */
  async getRealUserLearningPatterns(userId: string): Promise<any> {
    try {
      if (!userId || userId.trim() === '') {
        throw new Error('User ID is required');
      }

      // Send a query to get learning patterns
      const request = this.createRealAskModeRequest(
        'Show me my learning patterns, favorite topics, and study statistics',
        userId
      );

      const response = await this.sendRealMessage(request);

      if (response.success && response.data) {
        const memoryContext = this.extractRealMemoryContext(response.data);

        if (memoryContext?.learning_patterns) {
          return memoryContext.learning_patterns;
        }
      }

      console.warn('[Real Data Service] No learning patterns found in response');
      return null;
    } catch (error) {
      console.error('[Real Data Service] Error fetching real user learning patterns:', error);
      throw new Error(`Failed to fetch learning patterns: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  },

  /**
   * Get real user insights from backend
   */
  async getRealUserInsights(userId: string): Promise<string[]> {
    try {
      if (!userId || userId.trim() === '') {
        throw new Error('User ID is required');
      }

      // Send a query to get user insights
      const request = this.createRealAskModeRequest(
        'Analyze my learning behavior and provide insights about my study patterns',
        userId
      );

      const response = await this.sendRealMessage(request);

      if (response.success && response.data) {
        const memoryContext = this.extractRealMemoryContext(response.data);

        if (memoryContext?.user_insights) {
          return memoryContext.user_insights;
        }
      }

      console.warn('[Real Data Service] No user insights found in response');
      return [];
    } catch (error) {
      console.error('[Real Data Service] Error fetching real user insights:', error);
      throw new Error(`Failed to fetch user insights: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  },

  /**
   * Get real personalized suggestions for user
   */
  async getRealPersonalizedSuggestions(userId: string): Promise<PersonalizedSuggestion[]> {
    try {
      if (!userId || userId.trim() === '') {
        throw new Error('User ID is required');
      }

      // Send a query to get personalized suggestions
      const request = this.createRealAskModeRequest(
        'What should I study next? Give me personalized learning suggestions based on my progress',
        userId
      );

      const response = await this.sendRealMessage(request);

      if (response.success && response.data) {
        const suggestions = this.extractRealPersonalizedSuggestions(response.data);
        return suggestions;
      }

      console.warn('[Real Data Service] No personalized suggestions found in response');
      return [];
    } catch (error) {
      console.error('[Real Data Service] Error fetching real personalized suggestions:', error);
      throw new Error(`Failed to fetch personalized suggestions: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  },

  /**
   * Get comprehensive real user data including sessions, patterns, and insights
   */
  async getRealUserData(userId: string): Promise<{
    sessions: ChatSession[];
    learningPatterns: any;
    userInsights: string[];
    personalizedSuggestions: PersonalizedSuggestion[];
    stats: any;
  }> {
    try {
      if (!userId || userId.trim() === '') {
        throw new Error('User ID is required');
      }

      // Fetch all user data in parallel for better performance
      const [sessions, learningPatterns, userInsights, personalizedSuggestions, stats] = await Promise.allSettled([
        this.getRealChatSessions(userId),
        this.getRealUserLearningPatterns(userId),
        this.getRealUserInsights(userId),
        this.getRealPersonalizedSuggestions(userId),
        this.getRealUserStats(userId),
      ]);

      const result = {
        sessions: sessions.status === 'fulfilled' ? sessions.value : [],
        learningPatterns: learningPatterns.status === 'fulfilled' ? learningPatterns.value : null,
        userInsights: userInsights.status === 'fulfilled' ? userInsights.value : [],
        personalizedSuggestions: personalizedSuggestions.status === 'fulfilled' ? personalizedSuggestions.value : [],
        stats: stats.status === 'fulfilled' ? stats.value : null,
      };

      // Log any failed requests
      if (sessions.status === 'rejected') {
        console.warn('[Real Data Service] Failed to fetch sessions:', sessions.reason);
      }
      if (learningPatterns.status === 'rejected') {
        console.warn('[Real Data Service] Failed to fetch learning patterns:', learningPatterns.reason);
      }
      if (userInsights.status === 'rejected') {
        console.warn('[Real Data Service] Failed to fetch user insights:', userInsights.reason);
      }
      if (personalizedSuggestions.status === 'rejected') {
        console.warn('[Real Data Service] Failed to fetch personalized suggestions:', personalizedSuggestions.reason);
      }
      if (stats.status === 'rejected') {
        console.warn('[Real Data Service] Failed to fetch stats:', stats.reason);
      }

      return result;
    } catch (error) {
      console.error('[Real Data Service] Error fetching comprehensive real user data:', error);
      throw new Error(`Failed to fetch user data: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  },
};
