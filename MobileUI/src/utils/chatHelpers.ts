/**
 * Chat Helper Functions
 * 
 * Mobile versions of the frontend chat helper functions with identical logic
 * to ensure consistent behavior between web and mobile implementations.
 */

import { ChatSession } from '@/src/types/aiChat';

/**
 * Generate a unique chat ID
 * Matches frontend implementation exactly
 */
export const generateChatId = (): string => {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

/**
 * Generate a unique conversation ID
 * Matches frontend implementation exactly
 */
export const generateConversationId = (): string => {
  return "conv_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
};

/**
 * Format time for display
 * Matches frontend implementation exactly
 */
export const formatTime = (date: Date): string => {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

/**
 * Format date for display
 * Matches frontend implementation exactly
 */
export const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString("en-US");
};

/**
 * Get unique chat sessions from a list of sessions
 * 
 * ✅ CRITICAL: This function matches the frontend implementation EXACTLY
 * It assumes the input is a valid array and does NO null/undefined checking
 * This is the key to preventing "map of undefined" errors - ensure data
 * is always valid before calling this function.
 * 
 * @param chatSessions - Array of chat sessions (must be valid array)
 * @returns Array of unique sessions sorted by creation date
 */
export const getUniqueChatSessions = (chatSessions: ChatSession[]): ChatSession[] => {
  // ✅ Frontend pattern: No null checks - assumes valid array
  const uniqueSessions = new Map<string, ChatSession>();

  // ✅ Frontend pattern: Direct forEach - no safety checks
  chatSessions.forEach((session) => {
    if (
      !uniqueSessions.has(session.sessionId) ||
      new Date(session.createdAt) >
        new Date(uniqueSessions.get(session.sessionId)!.createdAt)
    ) {
      uniqueSessions.set(session.sessionId, session);
    }
  });

  // ✅ Frontend pattern: Direct array operations
  return Array.from(uniqueSessions.values()).sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
};

/**
 * Safe wrapper for getUniqueChatSessions that ensures input is valid
 * 
 * This function provides the safety layer that the frontend doesn't need
 * because the frontend guarantees valid data at the API/hook level.
 * 
 * @param chatSessions - Potentially invalid chat sessions data
 * @returns Array of unique sessions (always valid array)
 */
export const getUniqueChatSessionsSafe = (chatSessions: any): ChatSession[] => {
  // ✅ Safety layer: Ensure we have a valid array
  if (!chatSessions || !Array.isArray(chatSessions)) {
    console.warn('[ChatHelpers] getUniqueChatSessionsSafe: Invalid input, returning empty array');
    return [];
  }

  // ✅ Filter out any invalid sessions
  const validSessions = chatSessions.filter((session: any) => {
    return session && 
           typeof session === 'object' && 
           session.sessionId && 
           session.createdAt;
  });

  if (validSessions.length === 0) {
    console.log('[ChatHelpers] getUniqueChatSessionsSafe: No valid sessions found');
    return [];
  }

  // ✅ Now we can safely call the main function
  try {
    return getUniqueChatSessions(validSessions);
  } catch (error) {
    console.error('[ChatHelpers] getUniqueChatSessionsSafe: Error processing sessions:', error);
    return [];
  }
};

/**
 * Convert mobile ChatSession to frontend ChatSession format
 * 
 * @param mobileSessions - Mobile chat sessions
 * @returns Frontend-compatible chat sessions
 */
export const convertMobileSessionsToFrontendFormat = (mobileSessions: ChatSession[]): any[] => {
  if (!Array.isArray(mobileSessions)) {
    return [];
  }

  return mobileSessions.map(session => ({
    chatId: session.sessionId,
    userId: session.userId,
    userMessage: session.title || session.lastMessage || 'New conversation',
    agentReply: '', // Not needed for history display
    timestamp: session.lastMessageTime.toISOString(),
    createdAt: session.createdAt.toISOString(),
  }));
};

/**
 * Validate chat session data structure
 * 
 * @param session - Session to validate
 * @returns True if session is valid
 */
export const isValidChatSession = (session: any): session is ChatSession => {
  return session &&
         typeof session === 'object' &&
         typeof session.sessionId === 'string' &&
         typeof session.userId === 'string' &&
         session.createdAt &&
         session.lastMessageTime;
};

/**
 * Clean and validate an array of chat sessions
 * 
 * @param sessions - Raw sessions data
 * @returns Clean, validated sessions array
 */
export const cleanChatSessions = (sessions: any): ChatSession[] => {
  if (!Array.isArray(sessions)) {
    return [];
  }

  return sessions.filter(isValidChatSession);
};
