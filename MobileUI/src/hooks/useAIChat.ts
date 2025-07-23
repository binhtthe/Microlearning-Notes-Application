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
  AgentCapabilities,
  ApprovalRequest,
  MemoryContext,
  PersonalizedSuggestion,
  QuickReply,
  LangGraphResponse,
} from '@/src/types/aiChat';
import { aiChatService } from '@/src/services/api';
import { useAuth } from '@/src/context/AuthContext';
import { generateChatId } from '@/src/utils/chatHelpers';

/**
 * Custom hook for AI chat functionality
 * 
 * @returns Object containing chat state and methods
 */
export const useAIChat = (): UseChatReturn => {
  const { user } = useAuth();
  const userId = user?.userid;

  // Core chat state - enhanced with approval and memory features
  const [chatState, setChatState] = useState<ChatUIState>({
    isVisible: false,
    isLoading: false,
    isTyping: false,
    currentSessionId: null,
    messages: [],
    inputText: '',
    chatMode: null,
    error: null,
    waitingForApproval: false,
    memoryContext: null,
    quickReplies: [],
  });

  // Additional state
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [stats, setStats] = useState<ChatStats | null>(null);
  const [capabilities] = useState<AgentCapabilities>(DEFAULT_AGENT_CAPABILITIES);
  const [lastError, setLastError] = useState<ChatError | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(true);

  // Session state management
  useEffect(() => {
    // Sessions updated - no logging needed in production
  }, [sessions]);

  // Refs for managing state
  const conversationIdRef = useRef<string | null>(null);
  const chatIdRef = useRef<string | null>(null); // GUID format for backend compatibility
  const messageTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  /**
   * Generate a welcome message for new chat sessions
   */
  const getWelcomeMessage = useCallback((): ChatMessage => ({
    id: aiChatService.generateMessageId(),
    role: 'agent',
    content: `Hi! I'm your study assistant. Ask me anything about your notes.`,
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
   * Handle agent response with advanced features (approval, memory context)
   */
  const handleAgentResponse = useCallback(async (responseData: LangGraphResponse, userMessage: string) => {
    const { tool_results } = responseData;

    // Update memory context
    if (tool_results.memory_context) {
      setChatState(prev => ({
        ...prev,
        memoryContext: tool_results.memory_context || null,
      }));
    }

    // Handle approval requests
    if (tool_results.requires_approval && tool_results.approval_request) {
      const approvalMessage: ChatMessage = {
        id: aiChatService.generateMessageId(),
        role: 'approval',
        content: tool_results.approval_request.message,
        approval_data: tool_results.approval_request,
        timestamp: new Date(),
        message_id: `approval_${Date.now()}`,
      };

      setChatState(prev => ({
        ...prev,
        messages: [...prev.messages, approvalMessage],
        isLoading: false,
        waitingForApproval: true,
      }));
      return;
    }

    // Normal response
    const replyContent = aiChatService.parseResponse(responseData);
    const agentMessage: ChatMessage = {
      id: aiChatService.generateMessageId(),
      role: 'agent',
      content: replyContent,
      memory_context: tool_results.memory_context || undefined,
      timestamp: new Date(),
      message_id: `agent_${Date.now()}`,
    };

    setChatState(prev => ({
      ...prev,
      messages: [...prev.messages, agentMessage],
      isLoading: false,
      waitingForApproval: false,
    }));

    // Update quick replies based on personalized suggestions
    if (tool_results.personalized_suggestions && tool_results.personalized_suggestions.length > 0) {
      const quickReplies: QuickReply[] = tool_results.personalized_suggestions.map((suggestion, index) => ({
        id: `suggestion_${index}`,
        text: suggestion.message,
        action: suggestion.action,
        priority: suggestion.priority === 'high' ? 1 : suggestion.priority === 'medium' ? 2 : 3,
      }));

      setChatState(prev => ({
        ...prev,
        quickReplies,
      }));
    }
  }, []);

  /**
   * Handle approval response from user with Research mode support
   */
  const handleApprovalResponse = useCallback(async (response: string, approvalData?: ApprovalRequest) => {
    if (!userId || !approvalData) return;

    const userMessage: ChatMessage = {
      id: aiChatService.generateMessageId(),
      role: 'user',
      content: response,
      timestamp: new Date(),
    };

    setChatState(prev => ({
      ...prev,
      messages: [...prev.messages, userMessage],
      isLoading: true,
      waitingForApproval: false,
    }));

    try {
      const chatRequest: ChatRequest = {
        query: response,
        userId,
        conversationId: conversationIdRef.current || aiChatService.generateConversationId(),
        chatMode: chatState.chatMode,
        context: {
          previousMessages: chatState.messages.slice(-5),
        },
      };

      // Add approval context with Research mode action
      const requestWithApproval = {
        ...chatRequest,
        approval_context: {
          ...approvalData,
          action: response.toLowerCase(), // Pass the action for Research mode processing
        },
      };

      const agentResponse = await aiChatService.sendMessage(requestWithApproval);

      if (agentResponse.success && agentResponse.data) {
        await handleAgentResponse(agentResponse.data, response);
      } else {
        throw new Error(agentResponse.error || 'Failed to process approval response');
      }
    } catch (error) {
      console.error('[AI Chat Hook] Error handling approval response:', error);

      const errorMessage: ChatMessage = {
        id: aiChatService.generateMessageId(),
        role: 'agent',
        content: `❌ Error processing your response: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date(),
      };

      setChatState(prev => ({
        ...prev,
        messages: [...prev.messages, errorMessage],
        isLoading: false,
      }));
    }
  }, [userId, chatState.chatMode, chatState.messages, handleAgentResponse]);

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

      if (response.success && response.data) {
        // Handle LangGraph response with advanced features
        await handleAgentResponse(response.data, message.trim());

        // Update conversation ID if provided
        if (response.data.conversation_id) {
          conversationIdRef.current = response.data.conversation_id;
        }

        // Save the conversation to backend
        // Use GUID format for chatId (backend requirement) and conversationId for AI agent
        if (!chatIdRef.current) {
          chatIdRef.current = generateChatId(); // Generate GUID format
        }
        const saveSuccess = await aiChatService.saveMessage({
          chatId: chatIdRef.current, // Use GUID format for backend
          userId,
          userMessage: message.trim(),
          agentReply: response.message || '',
          timestamp: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });

        if (saveSuccess) {
          // Update current session ID if this is a new conversation
          if (!chatState.currentSessionId) {
            setChatState(prev => ({
              ...prev,
              currentSessionId: chatIdRef.current,
            }));
          }

          // Refresh sessions list to include the new/updated session
          if (userId) {
            try {
              const updatedSessions = await aiChatService.getSessions(userId);
              setSessions(updatedSessions);
            } catch (error) {
              console.error('[AI Chat Hook] Error refreshing sessions:', error);
              // Don't update sessions if there's an error
            }
          }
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
   * Handle personalized suggestion click
   */
  const handlePersonalizedSuggestion = useCallback((suggestion: PersonalizedSuggestion) => {
    // Convert suggestion to a message and send it
    sendMessage(suggestion.message);
  }, [sendMessage]);

  /**
   * Handle quick reply selection
   */
  const handleQuickReply = useCallback((text: string, action: string) => {
    // Send the quick reply text as a message
    sendMessage(text);
  }, [sendMessage]);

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
    chatIdRef.current = null; // Reset chatId for new session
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
      // Set the chatId to the sessionId when loading existing session (assuming sessionId is GUID format)
      chatIdRef.current = sessionId;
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
  const deleteSession = useCallback(async (sessionId: string): Promise<void> => {
    const success = await aiChatService.deleteSession(sessionId);
    if (success) {
      setSessions(prev => (prev || []).filter(session => session.sessionId !== sessionId));

      // If current session was deleted, start new session
      if (chatState.currentSessionId === sessionId) {
        startNewSession();
      }
    }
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
   * ✅ Following frontend pattern: Simple error handling, keep existing state on error
   */
  useEffect(() => {
    if (!userId) {
      console.log('[useAIChat] No userId available, skipping session load');
      return; // ✅ Frontend pattern: Don't reset state when no userId
    }

    console.log('[useAIChat] Loading sessions for userId:', userId);

    // ✅ Frontend pattern: Simple async call with basic error handling
    const loadSessions = async () => {
      try {
        console.log('[useAIChat] Calling aiChatService.getSessions...');
        const loadedSessions = await aiChatService.getSessions(userId);
        console.log('[useAIChat] Sessions loaded successfully:', {
          count: loadedSessions?.length || 0,
          sessions: loadedSessions
        });
        setSessions(loadedSessions);
      } catch (error) {
        console.error('[useAIChat] Error loading sessions:', error);
        // ✅ Frontend pattern: Don't reset state on error, keep existing sessions
      }
    };

    const loadStats = async () => {
      try {
        const stats = await aiChatService.getStats(userId);
        setStats(stats);
      } catch (error) {
        console.error('[useAIChat] Error loading stats:', error);
        // ✅ Frontend pattern: Keep existing stats on error
      }
    };

    loadSessions();
    loadStats();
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

    // New approval and memory features
    handleApprovalResponse,
    handlePersonalizedSuggestion,
    handleQuickReply,

    // Utilities
    isConnected,
    lastError,
    clearError,
  };
};
