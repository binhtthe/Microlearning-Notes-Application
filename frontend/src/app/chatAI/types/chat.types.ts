// types/chat.types.ts - CLEANED: Removed Atom Learning Types

export interface JwtPayload {
  sub: string;
}

export type ChatMode = 'ask' | 'research';

export interface SmartSuggestion {
  text: string;
  action: string;
  icon: string;
}

export interface ApprovalRequest {
  type: string;
  message: string;
  research_preview: string;
  full_research_content?: string;
  smart_suggestions: SmartSuggestion[];
  requires_user_input: boolean;
  query?: string;
  user_id?: string;
  sources_used?: unknown[];
  search_intent?: string;
  action?: string;
}

export interface PersonalizedSuggestion {
  type: string;
  message: string;
  action: string;
  priority: string;
  topic?: string;
  tool?: string;
  time_slot?: string;
}

export interface UserInsight {
  type: string;
  message: string;
  confidence: number;
}

export interface MemoryContext {
  context_notes_count: number;
  personalized_suggestions: PersonalizedSuggestion[];
  user_insights: string[];
  learning_patterns?: {
    most_used_tools?: Record<string, number>;
    favorite_topics?: Record<string, number>;
    peak_time?: string;
  };
}

export interface ChatMessage {
  role: "user" | "agent" | "approval" | "memory";
  content: string;
  timestamp?: Date;
  approval_data?: ApprovalRequest;
  memory_context?: MemoryContext;
  message_id?: string;
}

export interface ChatSession {
  chatId: string;
  userId: string;
  userMessage: string;
  agentReply: string;
  timestamp: string;
  createdAt: string;
}

// ✅ CLEANED: Removed all atom learning interfaces
// export interface LearningContext { ... }
// export interface AtomData { ... }

export interface LangGraphToolResults {
  response?: string;
  research_result?: string;
  summary_result?: string;
  examples_result?: string;
  search_result?: unknown[];
  external_answer?: string;
  chitchat_result?: string;
  error_message?: string;
  full_messages?: unknown[];
  requires_approval?: boolean;
  approval_request?: ApprovalRequest;
  action_taken?: string;
  context_notes_count?: number;
  personalized_suggestions?: PersonalizedSuggestion[];
  user_insights?: string[];
  notes_by_date_result?: string;
  conversation_history_result?: string;
  all_notes_result?: string;  // ✅ NEW: Added all_notes_result
  
  // ✅ CLEANED: Removed atom learning results
  // learning_result?: string;
  // browse_result?: string;
  // stats_result?: string;
}

export interface LangGraphResponse {
  user_input: string;
  user_id: string;
  confirmed: boolean;
  tool_results: LangGraphToolResults;
  error?: string;
  next_action: string;
  conversation_id?: string;
}

export interface RequestPayload {
  query: string;
  user_id: string;
  conversation_id: string;
  confirmed: boolean;
  approval_context?: ApprovalRequest;
  chat_mode?: ChatMode;
}

export interface UserStats {
  totalConversations: number;
  totalNotes: number;
  favoriteTopics: string[];
  streak: number;
}