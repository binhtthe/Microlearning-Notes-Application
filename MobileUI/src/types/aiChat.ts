/**
 * AI Chat Types
 * 
 * Type definitions for the AI Agent chat functionality in the mobile app.
 * These types are adapted from the web chat interface but optimized for mobile usage.
 */

// Chat message roles
export type ChatMessageRole = 'user' | 'agent' | 'system' | 'error';

// Chat modes available to users
export type ChatMode = 'ask' | 'research';

// Individual chat message structure
export interface ChatMessage {
  id: string;
  role: ChatMessageRole;
  content: string;
  timestamp: Date;
  isLoading?: boolean;
  error?: string;
}

// Chat session metadata
export interface ChatSession {
  sessionId: string;
  userId: string;
  title: string;
  lastMessage: string;
  lastMessageTime: Date;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

// Request payload for sending messages to AI Agent
export interface ChatRequest {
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

// Response from AI Agent
export interface ChatResponse {
  success: boolean;
  message?: string;
  error?: string;
  data?: {
    response: string;
    conversationId: string;
    suggestions?: string[];
    context?: {
      notesUsed?: number;
      atomsReferenced?: number;
    };
  };
}

// Chat statistics and user insights
export interface ChatStats {
  totalConversations: number;
  totalMessages: number;
  averageResponseTime: number;
  favoriteTopics: string[];
  mostUsedMode: ChatMode;
}

// Chat UI state management
export interface ChatUIState {
  isVisible: boolean;
  isLoading: boolean;
  isTyping: boolean;
  currentSessionId: string | null;
  messages: ChatMessage[];
  inputText: string;
  chatMode: ChatMode;
  error: string | null;
}

// Quick reply suggestions
export interface QuickReply {
  id: string;
  text: string;
  action: string;
  icon?: string;
}

// AI Agent capabilities and features
export interface AgentCapabilities {
  canSearchNotes: boolean;
  canAnalyzeAtoms: boolean;
  canProvideStudyTips: boolean;
  canCreateSummaries: boolean;
  canAnswerQuestions: boolean;
}

// Chat configuration and settings
export interface ChatConfig {
  maxMessageLength: number;
  maxMessagesPerSession: number;
  autoSaveInterval: number;
  typingIndicatorDelay: number;
  responseTimeout: number;
  enableQuickReplies: boolean;
  enableVoiceInput: boolean;
}

// Error types for chat functionality
export interface ChatError {
  code: string;
  message: string;
  details?: any;
  timestamp: Date;
}

// Chat event types for analytics and logging
export type ChatEventType = 
  | 'chat_opened'
  | 'chat_closed'
  | 'message_sent'
  | 'message_received'
  | 'mode_changed'
  | 'session_started'
  | 'session_ended'
  | 'error_occurred';

export interface ChatEvent {
  type: ChatEventType;
  timestamp: Date;
  sessionId: string;
  userId: string;
  data?: any;
}

// Default configuration values
export const DEFAULT_CHAT_CONFIG: ChatConfig = {
  maxMessageLength: 1000,
  maxMessagesPerSession: 100,
  autoSaveInterval: 30000, // 30 seconds
  typingIndicatorDelay: 1000, // 1 second
  responseTimeout: 30000, // 30 seconds
  enableQuickReplies: true,
  enableVoiceInput: false, // Disabled for initial implementation
};

// Default agent capabilities
export const DEFAULT_AGENT_CAPABILITIES: AgentCapabilities = {
  canSearchNotes: true,
  canAnalyzeAtoms: true,
  canProvideStudyTips: true,
  canCreateSummaries: true,
  canAnswerQuestions: true,
};

// Utility type for chat hook return values
export interface UseChatReturn {
  // State
  chatState: ChatUIState;
  sessions: ChatSession[];
  stats: ChatStats | null;
  capabilities: AgentCapabilities;
  
  // Actions
  openChat: () => void;
  closeChat: () => void;
  sendMessage: (message: string) => Promise<void>;
  changeChatMode: (mode: ChatMode) => void;
  updateInputText: (text: string) => void;
  startNewSession: () => void;
  loadSession: (sessionId: string) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;
  clearMessages: () => void;
  
  // Utilities
  isConnected: boolean;
  lastError: ChatError | null;
  clearError: () => void;
}
