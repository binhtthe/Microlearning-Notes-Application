/**
 * AI Chat Types
 *
 * Type definitions for the AI Agent chat functionality in the mobile app.
 * These types are adapted from the web chat interface but optimized for mobile usage.
 * Updated to support advanced features: approval workflow, memory context, and personalized suggestions.
 */

// Chat message roles - expanded to match web implementation
export type ChatMessageRole = 'user' | 'agent' | 'approval' | 'memory' | 'system' | 'error';

// Chat modes available to users
export type ChatMode = 'ask' | 'research' | null;

// Smart suggestion for quick actions - enhanced to match web frontend
export interface SmartSuggestion {
  text: string;
  action: "create_note" | "extract_atoms" | "show_details" | string;
  icon: string;
  data?: {
    content?: string;
    title?: string;
    original_query?: string;
  };
}

// Approval request for research workflow - enhanced with Research mode support
export interface ApprovalRequest {
  type: string;
  message: string;
  research_preview: string;
  full_research_content?: string;
  original_content?: string;
  content_expanded?: boolean;
  smart_suggestions: SmartSuggestion[];
  requires_user_input: boolean;
  query?: string;
  user_id?: string;
  sources_used?: unknown[];
  search_intent?: string;
  action?: string;
}

// Personalized suggestion from AI
export interface PersonalizedSuggestion {
  type: string;
  message: string;
  action: string;
  priority: string;
  topic?: string;
  tool?: string;
  time_slot?: string;
}

// User insight from AI analysis
export interface UserInsight {
  type: string;
  message: string;
  confidence: number;
}

// Memory context with user insights and suggestions - enhanced to match web frontend
export interface MemoryContext {
  context_notes_count: number;
  personalized_suggestions: PersonalizedSuggestion[];
  user_insights: string[];
  learning_patterns?: {
    most_used_tools?: Record<string, number>;
    favorite_topics?: Record<string, number>;
    peak_time?: string;
  };
  smart_suggestions?: SmartSuggestion[];
  follow_up_suggestions?: SmartSuggestion[];
}

// Individual chat message structure - enhanced with approval and memory support
export interface ChatMessage {
  id: string;
  role: ChatMessageRole;
  content: string;
  timestamp: Date;
  isLoading?: boolean;
  error?: string;
  approval_data?: ApprovalRequest;
  memory_context?: MemoryContext;
  message_id?: string;
  smart_suggestions?: SmartSuggestion[];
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
  approval_context?: ApprovalRequest;
}

// Response from AI Agent - updated to match LangGraph format
export interface ChatResponse {
  success: boolean;
  message?: string;
  error?: string;
  data?: LangGraphResponse;
}

// LangGraph response format from backend
export interface LangGraphResponse {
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

// Tool results from LangGraph processing - enhanced with Research mode support
export interface LangGraphToolResults {
  response?: string;
  requires_approval?: boolean;
  approval_request?: ApprovalRequest;
  context_notes_count?: number;
  personalized_suggestions?: PersonalizedSuggestion[];
  user_insights?: string[];
  memory_context?: MemoryContext;
  action_taken?: string;
  research_result?: string;
  search_status?: string;
  formatted_notes?: string;
  learning_result?: string;
  stats_result?: string;
  browse_result?: string;
  conversation_history_result?: string;
  notes_by_date_result?: string;
  chitchat_result?: string;
  error_message?: string;
  // Research mode specific results
  external_answer?: string;
  summary_result?: string;
  examples_result?: string;
  search_result?: unknown[];
  full_messages?: unknown[];
  all_notes_result?: string;
  sources_used?: unknown[];
  search_intent?: string;
  internal_found?: boolean;
  has_more_content?: boolean;
  full_content?: string;
  // Smart suggestions support - matching web frontend
  smart_suggestions?: SmartSuggestion[];
  follow_up_suggestions?: SmartSuggestion[];
  requires_user_input?: boolean;
  [key: string]: any;
}

// Chat statistics and user insights
export interface ChatStats {
  totalConversations: number;
  totalMessages: number;
  averageResponseTime: number;
  favoriteTopics: string[];
  mostUsedMode: ChatMode;
}

// Chat UI state management - enhanced with approval and memory context
export interface ChatUIState {
  isVisible: boolean;
  isLoading: boolean;
  isTyping: boolean;
  currentSessionId: string | null;
  messages: ChatMessage[];
  inputText: string;
  chatMode: ChatMode | null;
  error: string | null;
  waitingForApproval: boolean;
  memoryContext: MemoryContext | null;
  quickReplies: QuickReply[];
}

// Quick reply suggestions
export interface QuickReply {
  id: string;
  text: string;
  action: string;
  icon?: string;
  priority?: number;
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

// Utility type for chat hook return values - enhanced with approval and memory features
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

  // New approval and memory features
  handleApprovalResponse: (response: string, approvalData?: ApprovalRequest) => Promise<void>;
  handlePersonalizedSuggestion: (suggestion: PersonalizedSuggestion) => void;
  handleSmartSuggestion: (suggestion: SmartSuggestion) => Promise<void>;
  handleQuickReply: (text: string, action: string) => void;

  // Initial suggestions features
  getInitialSuggestions: (mode: ChatMode) => SmartSuggestion[];
  markInitialSuggestionsUsed: () => void;
  hasShownInitialSuggestions: boolean;
  hasUserInteracted: boolean;

  // Utilities
  isConnected: boolean;
  lastError: ChatError | null;
  clearError: () => void;
}
