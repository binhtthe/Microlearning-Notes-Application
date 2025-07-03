// utils/helpers.ts
// Tạo file utils/helpers.ts và copy toàn bộ nội dung này vào
import { ChatSession } from "../types/chat.types";
export const generateChatId = (): string => {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export const generateConversationId = (): string => {
  return "conv_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
};

export const formatTime = (date: Date): string => {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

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

export const getPriorityColor = (priority: string): string => {
  switch (priority) {
    case "high":
      return "border-red-200 bg-red-50 text-red-800 hover:bg-red-100";
    case "medium":
      return "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100";
    case "low":
      return "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100";
    default:
      return "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100";
  }
};

export const getUniqueChatSessions = (chatSessions: ChatSession[]): ChatSession[] => {
  const uniqueSessions = new Map<string, ChatSession>();

  chatSessions.forEach((session) => {
    if (
      !uniqueSessions.has(session.chatId) ||
      new Date(session.createdAt) >
        new Date(uniqueSessions.get(session.chatId)!.createdAt)
    ) {
      uniqueSessions.set(session.chatId, session);
    }
  });

  return Array.from(uniqueSessions.values()).sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
};