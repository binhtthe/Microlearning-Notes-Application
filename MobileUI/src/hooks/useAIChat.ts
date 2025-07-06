/**
 * AI Chat Hook
 * 
 * Custom hook for managing AI Agent chat functionality in the mobile app.
 * Handles chat state, message sending/receiving, session management, and UI state.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { 
  ChatMessage, 
  ChatSession, 
  ChatStats, 
  ChatUIState, 
  ChatMode, 
  ChatError,
  ChatRequest,
  UseChatReturn,
  DEFAULT_CHAT_CONFIG,
  DEFAULT_AGENT_CAPABILITIES,
  AgentCapabilities
} from '@/src/types/aiChat';
import { aiChatService } from '@/src/services/api';
import { useAuth } from '@/src/context/AuthContext';

/**
 * Custom hook for AI chat functionality
 * 
 * @returns Object containing chat state and methods
 */
export const useAIChat = (): UseChatReturn => {
  const { user } = useAuth();
  const userId = user?.userId;

  // Core chat state
  const [chatState, setChatState] = useState<ChatUIState>({
    isVisible: false,
    isLoading: false,
    isTyping: false,
    currentSessionId: null,
    messages: [],
    inputText: '',
    chatMode: 'ask',
    error: null,
  });

  // Additional state
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [stats, setStats] = useState<ChatStats | null>(null);
  const [capabilities] = useState<AgentCapabilities>(DEFAULT_AGENT_CAPABILITIES);
  const [lastError, setLastError] = useState<ChatError | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(true);

  // Refs for managing state
  const conversationIdRef = useRef<string | null>(null);
  const messageTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  /**
   * Generate a welcome message for new chat sessions
   */
  const getWelcomeMessage = useCallback((): ChatMessage => ({
    id: aiChatService.generateMessageId(),
    role: 'agent',
    content: `Hello! I'm your AI study assistant. I can help you with:

• Searching through your notes and atoms
• Answering questions about your study materials  
• Providing study tips and insights
• Creating summaries and explanations

What would you like to know?`,
    timestamp: new Date(),
  }), []);

  /**
   * Open the chat interface
   */
  const openChat = useCallback(() => {
    setChatState(prev => ({
      ...prev,
      isVisible: true,
    }));

    // Initialize with welcome message if no messages exist
    if (chatState.messages.length === 0) {
      setChatState(prev => ({
        ...prev,
        messages: [getWelcomeMessage()],
      }));
    }

    // Generate conversation ID if not exists
    if (!conversationIdRef.current) {
      conversationIdRef.current = aiChatService.generateConversationId();
    }
  }, [chatState.messages.length, getWelcomeMessage]);

  /**
   * Close the chat interface
   */
  const closeChat = useCallback(() => {
    setChatState(prev => ({
      ...prev,
      isVisible: false,
      error: null,
    }));
    
    // Clear any pending timeouts
    if (messageTimeoutRef.current) {
      clearTimeout(messageTimeoutRef.current);
      messageTimeoutRef.current = null;
    }
  }, []);

  /**
   * Send a message to the AI Agent
   */
  const sendMessage = useCallback(async (message: string) => {
    if (!userId || !message.trim()) {
      return;
    }

    const userMessage: ChatMessage = {
      id: aiChatService.generateMessageId(),
      role: 'user',
      content: message.trim(),
      timestamp: new Date(),
    };

    // Add user message to chat
    setChatState(prev => ({
      ...prev,
      messages: [...prev.messages, userMessage],
      inputText: '',
      isLoading: true,
      error: null,
    }));

    try {
      // Prepare chat request
      const chatRequest: ChatRequest = {
        query: message.trim(),
        userId,
        conversationId: conversationIdRef.current || aiChatService.generateConversationId(),
        chatMode: chatState.chatMode,
        context: {
          previousMessages: chatState.messages.slice(-5), // Last 5 messages for context
        },
      };

      // Send message to AI Agent
      const response = await aiChatService.sendMessage(chatRequest);

      if (response.success && response.message) {
        // Add AI response to chat
        const agentMessage: ChatMessage = {
          id: aiChatService.generateMessageId(),
          role: 'agent',
          content: response.message,
          timestamp: new Date(),
        };

        setChatState(prev => ({
          ...prev,
          messages: [...prev.messages, agentMessage],
          isLoading: false,
        }));

        // Update conversation ID if provided
        if (response.data?.conversationId) {
          conversationIdRef.current = response.data.conversationId;
        }

      } else {
        // Handle error response
        const errorMessage: ChatMessage = {
          id: aiChatService.generateMessageId(),
          role: 'error',
          content: response.error || 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date(),
          error: response.error,
        };

        setChatState(prev => ({
          ...prev,
          messages: [...prev.messages, errorMessage],
          isLoading: false,
          error: response.error || 'Unknown error occurred',
        }));
      }

    } catch (error) {
      console.error('[AI Chat Hook] Error sending message:', error);
      
      const errorMessage: ChatMessage = {
        id: aiChatService.generateMessageId(),
        role: 'error',
        content: 'Connection error. Please check your internet connection and try again.',
        timestamp: new Date(),
        error: error instanceof Error ? error.message : 'Network error',
      };

      setChatState(prev => ({
        ...prev,
        messages: [...prev.messages, errorMessage],
        isLoading: false,
        error: 'Network error',
      }));

      setLastError({
        code: 'NETWORK_ERROR',
        message: error instanceof Error ? error.message : 'Network error',
        timestamp: new Date(),
      });
    }
  }, [userId, chatState.chatMode, chatState.messages]);

  /**
   * Change chat mode (ask vs research)
   */
  const changeChatMode = useCallback((mode: ChatMode) => {
    setChatState(prev => ({
      ...prev,
      chatMode: mode,
    }));
  }, []);

  /**
   * Update input text
   */
  const updateInputText = useCallback((text: string) => {
    setChatState(prev => ({
      ...prev,
      inputText: text,
    }));
  }, []);

  /**
   * Start a new chat session
   */
  const startNewSession = useCallback(() => {
    conversationIdRef.current = aiChatService.generateConversationId();
    setChatState(prev => ({
      ...prev,
      currentSessionId: null,
      messages: [getWelcomeMessage()],
      inputText: '',
      error: null,
    }));
  }, [getWelcomeMessage]);

  /**
   * Load a specific chat session
   */
  const loadSession = useCallback(async (sessionId: string) => {
    if (!userId) return;

    setChatState(prev => ({ ...prev, isLoading: true }));

    try {
      const messages = await aiChatService.getHistory(sessionId);
      setChatState(prev => ({
        ...prev,
        currentSessionId: sessionId,
        messages,
        isLoading: false,
        error: null,
      }));
    } catch (error) {
      console.error('[AI Chat Hook] Error loading session:', error);
      setChatState(prev => ({
        ...prev,
        isLoading: false,
        error: 'Failed to load chat session',
      }));
    }
  }, [userId]);

  /**
   * Delete a chat session
   */
  const deleteSession = useCallback(async (sessionId: string) => {
    const success = await aiChatService.deleteSession(sessionId);
    if (success) {
      setSessions(prev => prev.filter(session => session.sessionId !== sessionId));
      
      // If current session was deleted, start new session
      if (chatState.currentSessionId === sessionId) {
        startNewSession();
      }
    }
    return success;
  }, [chatState.currentSessionId, startNewSession]);

  /**
   * Clear all messages in current session
   */
  const clearMessages = useCallback(() => {
    setChatState(prev => ({
      ...prev,
      messages: [getWelcomeMessage()],
      error: null,
    }));
  }, [getWelcomeMessage]);

  /**
   * Clear the last error
   */
  const clearError = useCallback(() => {
    setLastError(null);
    setChatState(prev => ({
      ...prev,
      error: null,
    }));
  }, []);

  /**
   * Load user's chat sessions on mount
   */
  useEffect(() => {
    if (userId) {
      aiChatService.getSessions(userId).then(setSessions);
      aiChatService.getStats(userId).then(setStats);
    }
  }, [userId]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      if (messageTimeoutRef.current) {
        clearTimeout(messageTimeoutRef.current);
      }
    };
  }, []);

  return {
    // State
    chatState,
    sessions,
    stats,
    capabilities,
    
    // Actions
    openChat,
    closeChat,
    sendMessage,
    changeChatMode,
    updateInputText,
    startNewSession,
    loadSession,
    deleteSession,
    clearMessages,
    
    // Utilities
    isConnected,
    lastError,
    clearError,
  };
};
