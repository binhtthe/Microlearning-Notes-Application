// types/chat.types.ts - CLEANED: Removed Atom Learning Types

export interface JwtPayload {
  sub: string;
}

export type ChatMode = "ask" | "research";

// export interface SmartSuggestion {
//   text: string;
//   action: string;
//   icon: string;
// }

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

export interface SmartSuggestion {
  text: string;
  action: "create_note" | "extract_atoms" | "show_details";
  icon: string;
  data?: {
    content?: string;
    title?: string;
    original_query?: string;
  };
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
  smart_suggestions?: SmartSuggestion[];
  follow_up_suggestions?: SmartSuggestion[];
}

export interface ChatMessage {
  role: "user" | "agent" | "memory";
  content: string;
  timestamp?: Date;
  memory_context?: MemoryContext;
  message_id?: string;
  smart_suggestions?: SmartSuggestion[];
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
  all_notes_result?: string; // ✅ NEW: Added all_notes_result

  all_atoms_result?: string;
  atoms_by_date_result?: string;

  smart_suggestions?: SmartSuggestion[];
  follow_up_suggestions?: SmartSuggestion[];
  requires_user_input?: boolean;

  // ✅ NEW: Action result fields
  note_creation_result?: string;
  atoms_extraction_result?: string;
  show_details_result?: string;
  action_completed?: boolean;
  atoms_count?: number;
  note_id?: string;
  content_length?: number;
  content_processed?: number;
  analysis_length?: number;
  original_query?: string;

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
  conversation_history?: ChatMessage[];
  conversation_metadata?: ConversationMetadata;
  context_window?: ContextWindow;
  smart_suggestion_context?: {
    action: string;
    data: unknown;
    execute_directly: boolean;
  };
   jwt_token?: string;
}
export interface ConversationMetadata {
  session_start: string;
  total_turns: number;
  current_topic?: string;
  last_user_intent?: string;
  entities_mentioned?: string[];
}

export interface ContextWindow {
  recent_messages: ChatMessage[];
  important_messages: ChatMessage[];
  reference_entities: Record<string, unknown>; // changed from any to unknown
  token_count?: number;
}

export interface UserStats {
  totalConversations: number;
  totalNotes: number;
  favoriteTopics: string[];
  streak: number;
}
