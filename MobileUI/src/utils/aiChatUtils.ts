/**
 * AI Chat Utilities
 * 
 * Helper functions and utilities for AI chat functionality.
 */

import { ChatMessage, ChatMode } from '@/src/types/aiChat';

/**
 * Format timestamp for display in chat messages
 */
export function formatChatTimestamp(timestamp: Date): string {
  const now = new Date();
  const diff = now.getTime() - timestamp.getTime();
  
  // Less than 1 minute ago
  if (diff < 60000) {
    return 'Just now';
  }
  
  // Less than 1 hour ago
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return `${minutes}m ago`;
  }
  
  // Less than 24 hours ago
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours}h ago`;
  }
  
  // More than 24 hours ago - show date
  return timestamp.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Validate chat message content
 */
export function validateChatMessage(content: string, maxLength: number = 1000): {
  isValid: boolean;
  error?: string;
} {
  if (!content || content.trim().length === 0) {
    return {
      isValid: false,
      error: 'Message cannot be empty',
    };
  }
  
  if (content.length > maxLength) {
    return {
      isValid: false,
      error: `Message is too long (${content.length}/${maxLength} characters)`,
    };
  }
  
  return { isValid: true };
}

/**
 * Generate a chat session title from the first message
 */
export function generateSessionTitle(firstMessage: string, maxLength: number = 50): string {
  if (!firstMessage || firstMessage.trim().length === 0) {
    return 'New Chat';
  }
  
  const cleaned = firstMessage.trim();
  
  if (cleaned.length <= maxLength) {
    return cleaned;
  }
  
  // Truncate at word boundary
  const truncated = cleaned.substring(0, maxLength);
  const lastSpace = truncated.lastIndexOf(' ');
  
  if (lastSpace > maxLength * 0.7) {
    return truncated.substring(0, lastSpace) + '...';
  }
  
  return truncated + '...';
}

/**
 * Get chat mode description
 */
export function getChatModeDescription(mode: ChatMode): string {
  switch (mode) {
    case 'ask':
      return 'Quick answers about your notes and study materials';
    case 'research':
      return 'Deep research and analysis of your content';
    default:
      return 'Chat with AI assistant';
  }
}

/**
 * Get chat mode icon name
 */
export function getChatModeIcon(mode: ChatMode): string {
  switch (mode) {
    case 'ask':
      return 'help-circle';
    case 'research':
      return 'search';
    default:
      return 'chatbubble';
  }
}

/**
 * Filter messages by role
 */
export function filterMessagesByRole(
  messages: ChatMessage[], 
  role: ChatMessage['role']
): ChatMessage[] {
  return messages.filter(message => message.role === role);
}

/**
 * Get the last message from a conversation
 */
export function getLastMessage(messages: ChatMessage[]): ChatMessage | null {
  if (messages.length === 0) {
    return null;
  }
  
  return messages[messages.length - 1];
}

/**
 * Count messages by role
 */
export function countMessagesByRole(messages: ChatMessage[]): Record<string, number> {
  return messages.reduce((counts, message) => {
    counts[message.role] = (counts[message.role] || 0) + 1;
    return counts;
  }, {} as Record<string, number>);
}

/**
 * Calculate conversation statistics
 */
export function calculateConversationStats(messages: ChatMessage[]): {
  totalMessages: number;
  userMessages: number;
  agentMessages: number;
  averageMessageLength: number;
  conversationDuration: number; // in minutes
} {
  const userMessages = filterMessagesByRole(messages, 'user');
  const agentMessages = filterMessagesByRole(messages, 'agent');
  
  const totalLength = messages.reduce((sum, msg) => sum + msg.content.length, 0);
  const averageMessageLength = messages.length > 0 ? totalLength / messages.length : 0;
  
  let conversationDuration = 0;
  if (messages.length > 1) {
    const firstMessage = messages[0];
    const lastMessage = messages[messages.length - 1];
    conversationDuration = (lastMessage.timestamp.getTime() - firstMessage.timestamp.getTime()) / 60000;
  }
  
  return {
    totalMessages: messages.length,
    userMessages: userMessages.length,
    agentMessages: agentMessages.length,
    averageMessageLength: Math.round(averageMessageLength),
    conversationDuration: Math.round(conversationDuration),
  };
}

/**
 * Sanitize message content for display
 */
export function sanitizeMessageContent(content: string): string {
  // Remove potentially harmful content
  return content
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .trim();
}

/**
 * Extract keywords from message content
 */
export function extractKeywords(content: string, maxKeywords: number = 5): string[] {
  // Simple keyword extraction - can be enhanced with NLP
  const words = content
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 3)
    .filter(word => !['this', 'that', 'with', 'have', 'will', 'from', 'they', 'been', 'were', 'said', 'each', 'which', 'their', 'time', 'would', 'there', 'could', 'other'].includes(word));
  
  // Count word frequency
  const wordCount = words.reduce((counts, word) => {
    counts[word] = (counts[word] || 0) + 1;
    return counts;
  }, {} as Record<string, number>);
  
  // Sort by frequency and return top keywords
  return Object.entries(wordCount)
    .sort(([, a], [, b]) => b - a)
    .slice(0, maxKeywords)
    .map(([word]) => word);
}

/**
 * Check if a message contains a question
 */
export function isQuestion(content: string): boolean {
  const questionWords = ['what', 'how', 'why', 'when', 'where', 'who', 'which', 'can', 'could', 'would', 'should', 'is', 'are', 'do', 'does', 'did'];
  const lowerContent = content.toLowerCase().trim();
  
  // Check for question mark
  if (lowerContent.endsWith('?')) {
    return true;
  }
  
  // Check for question words at the beginning
  return questionWords.some(word => lowerContent.startsWith(word + ' '));
}

/**
 * Generate quick reply suggestions based on message content
 */
export function generateQuickReplies(content: string): string[] {
  const suggestions: string[] = [];
  
  if (isQuestion(content)) {
    suggestions.push('Can you explain more?', 'Show me examples');
  } else {
    suggestions.push('Tell me more', 'What else?', 'How does this relate to my notes?');
  }
  
  return suggestions.slice(0, 3); // Limit to 3 suggestions
}
