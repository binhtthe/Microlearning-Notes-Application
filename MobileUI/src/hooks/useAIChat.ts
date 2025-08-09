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
  SmartSuggestion,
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

  // Track whether general follow-up suggestions have been shown to avoid repetition
  const [hasShownGeneralSuggestions, setHasShownGeneralSuggestions] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean>(true);

  // Track whether initial mode-specific suggestions have been shown/used in current session
  const [hasShownInitialSuggestions, setHasShownInitialSuggestions] = useState(false);

  // Track if user has interacted (sent message or clicked suggestion)
  const [hasUserInteracted, setHasUserInteracted] = useState(false);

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
      // Set default mode to 'ask' if no mode is set
      chatMode: prev.chatMode || 'ask',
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

    // Extract and combine smart suggestions like web frontend
    let allSmartSuggestions: SmartSuggestion[] = [];

    // Always include content-specific smart suggestions (create_note, extract_atoms, show_details)
    if (tool_results.smart_suggestions) {
      allSmartSuggestions = [...tool_results.smart_suggestions];
      if (__DEV__) console.log('🎯 Smart suggestions found:', allSmartSuggestions.length);
    }

    // Include direct follow-up suggestions
    if (tool_results.follow_up_suggestions) {
      allSmartSuggestions = [...allSmartSuggestions, ...tool_results.follow_up_suggestions];
      if (__DEV__) console.log('🔄 Follow-up suggestions found:', tool_results.follow_up_suggestions.length);
    }

    // Handle memory_context follow-up suggestions with filtering for general ones
    if (tool_results.memory_context?.follow_up_suggestions) {
      const memoryFollowUps = tool_results.memory_context.follow_up_suggestions;

      // Define general suggestions that should only appear once for new users
      const generalSuggestionActions = ['research_new', 'find_sources', 'summarize'];

      let filteredMemoryFollowUps = memoryFollowUps;

      // If general suggestions have been shown before, filter them out
      if (hasShownGeneralSuggestions) {
        filteredMemoryFollowUps = memoryFollowUps.filter(
          suggestion => !generalSuggestionActions.includes(suggestion.action)
        );
        if (__DEV__) console.log('🔄 Filtered out general suggestions (already shown)');
      } else {
        // Mark that we've now shown general suggestions
        const hasGeneralSuggestions = memoryFollowUps.some(
          suggestion => generalSuggestionActions.includes(suggestion.action)
        );
        if (hasGeneralSuggestions) {
          setHasShownGeneralSuggestions(true);
          if (__DEV__) console.log('🔄 First time showing general suggestions');
        }
      }

      allSmartSuggestions = [...allSmartSuggestions, ...filteredMemoryFollowUps];
      if (__DEV__) console.log('🔄 Memory context follow-up suggestions found:', filteredMemoryFollowUps.length);
    }

    if (__DEV__) console.log('✨ Total suggestions:', allSmartSuggestions.length);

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
      smart_suggestions: allSmartSuggestions.length > 0 ? allSmartSuggestions : undefined,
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

    // Mark initial suggestions as used when user sends first message
    if (!hasShownInitialSuggestions) {
      setHasShownInitialSuggestions(true);
    }

    // Mark user as having interacted
    if (!hasUserInteracted) {
      setHasUserInteracted(true);
    }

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
   * Handle smart suggestion click - matching web frontend functionality
   */
  const handleSmartSuggestion = useCallback(async (suggestion: SmartSuggestion) => {
    try {
      // Mark initial suggestions as used when user clicks any suggestion
      if (!hasShownInitialSuggestions) {
        setHasShownInitialSuggestions(true);
      }

      // Mark user as having interacted
      if (!hasUserInteracted) {
        setHasUserInteracted(true);
      }

      // Get current state
      const currentConversationId = chatState.currentSessionId;
      const currentChatMode = chatState.chatMode;
      const currentMessages = chatState.messages || [];

      if (!userId || !currentConversationId || !currentChatMode) {
        console.error('[useAIChat] Missing required data for smart suggestion', {
          userId: !!userId,
          conversationId: !!currentConversationId,
          chatMode: !!currentChatMode,
        });
        return;
      }

      // Add user message to show what action was requested
      const userMessage: ChatMessage = {
        id: aiChatService.generateMessageId(),
        role: 'user',
        content: suggestion.text,
        timestamp: new Date(),
      };

      setChatState(prev => ({
        ...prev,
        messages: [...(prev.messages || []), userMessage],
        isLoading: true,
        error: null,
      }));

      // Send smart suggestion request using the new service method
      const response = await aiChatService.sendSmartSuggestion(
        suggestion,
        userId,
        currentConversationId,
        currentChatMode,
        currentMessages
      );

      if (response.success && response.data) {
        await handleAgentResponse(response.data, suggestion.text);
      } else {
        // Handle error
        const errorMessage: ChatMessage = {
          id: aiChatService.generateMessageId(),
          role: 'agent',
          content: `❌ Error executing ${suggestion.action}: ${response.error || 'Unknown error'}`,
          timestamp: new Date(),
        };

        setChatState(prev => ({
          ...prev,
          messages: [...(prev.messages || []), errorMessage],
          isLoading: false,
          error: response.error || 'Unknown error',
        }));
      }
    } catch (error) {
      console.error('[useAIChat] Error handling smart suggestion:', error);

      // Add error message
      const errorMessage: ChatMessage = {
        id: aiChatService.generateMessageId(),
        role: 'agent',
        content: `❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date(),
      };

      setChatState(prev => ({
        ...prev,
        messages: [...(prev.messages || []), errorMessage],
        isLoading: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }));
    }
  }, [chatState, hasShownInitialSuggestions, hasUserInteracted, handleAgentResponse]);

  /**
   * Handle quick reply selection
   */
  const handleQuickReply = useCallback((text: string, action: string) => {
    // Send the quick reply text as a message
    sendMessage(text);
  }, [sendMessage]);

  /**
   * Get initial mode-specific suggestions for new chat sessions
   */
  const getInitialSuggestions = useCallback((mode: ChatMode): SmartSuggestion[] => {
    if (mode === 'ask') {
      return [
        { text: 'Search my notes', action: 'search_notes', icon: 'search' },
        { text: 'Browse my atoms', action: 'browse_atoms', icon: 'atoms' },
        { text: 'Show learning stats', action: 'show_stats', icon: 'analytics' },
        { text: 'Recent Note', action: 'recent_note', icon: 'note' },
      ];
    } else if (mode === 'research') {
      return [
        { text: 'Research new topic', action: 'research_new', icon: 'search' },
        { text: 'Find external sources', action: 'find_sources', icon: 'search' },
        { text: 'Summarize content', action: 'summarize', icon: 'summary' },
      ];
    }
    return [];
  }, []);

  /**
   * Mark initial suggestions as used (hide them)
   */
  const markInitialSuggestionsUsed = useCallback(() => {
    setHasShownInitialSuggestions(true);
  }, []);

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

    // Reset general suggestions flag for new session
    setHasShownGeneralSuggestions(false);
    // Reset initial suggestions flag for new session
    setHasShownInitialSuggestions(false);
    // Reset user interaction flag for new session
    setHasUserInteracted(false);

    setChatState(prev => ({
      ...prev,
      currentSessionId: null,
      messages: [getWelcomeMessage()],
      inputText: '',
      error: null,
      // Set default mode to 'ask' for new sessions
      chatMode: 'ask',
    }));
  }, [getWelcomeMessage]);

  /**
   * Load a specific chat session
   */
  const loadSession = useCallback(async (sessionId: string) => {
    if (!userId) return;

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
    // Reset general suggestions flag when clearing messages
    setHasShownGeneralSuggestions(false);
    // Reset initial suggestions flag when clearing messages
    setHasShownInitialSuggestions(false);
    // Reset user interaction flag when clearing messages
    setHasUserInteracted(false);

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
    handleSmartSuggestion,
    handleQuickReply,

    // Initial suggestions features
    getInitialSuggestions,
    markInitialSuggestionsUsed,
    hasShownInitialSuggestions,
    hasUserInteracted,

    // Utilities
    isConnected,
    lastError,
    clearError,
  };
};
