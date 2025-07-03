// components/chat/ChatHistorySidebar.tsx - CLEANED: Removed Atom Learning References

import React from "react";
import { Plus, Brain, History, MessageSquare, Clock, Trash2, ChevronLeft } from "lucide-react";
import { ChatSession, UserStats, MemoryContext } from "../../types/chat.types";
import { formatDate, getUniqueChatSessions } from "../../utils/helpers";

interface ChatHistorySidebarProps {
  showChatHistory: boolean;
  setShowChatHistory: (show: boolean) => void;
  chatSessions: ChatSession[];
  currentChatId: string;
  userStats: UserStats;
  memoryContext: MemoryContext | null;
  isDeleting: boolean;
  onStartNewChat: () => void;
  onLoadChatHistory: (chatId: string) => void;
  onDeleteChat: (chatId: string, event: React.MouseEvent) => void;
  
  // ✅ CLEANED: Removed atom learning props
  // onStartLearningSession?: () => void;
  // onGetLearningStats?: () => void;
}

export const ChatHistorySidebar: React.FC<ChatHistorySidebarProps> = ({
  showChatHistory,
  setShowChatHistory,
  chatSessions,
  currentChatId,
  userStats,
  memoryContext,
  isDeleting,
  onStartNewChat,
  onLoadChatHistory,
  onDeleteChat,
  // ✅ CLEANED: Removed atom learning props
}) => {
  if (!showChatHistory) {
    return (
      <div className="w-16 bg-white border-r border-gray-200 flex flex-col items-center justify-start pt-8">
        <button
          onClick={() => setShowChatHistory(true)}
          className="p-3 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
          title="Show chat history"
        >
          <MessageSquare size={20} />
        </button>
      </div>
    );
  }

  const uniqueSessions = getUniqueChatSessions(chatSessions);

  return (
    <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
      {/* Header with Memory Stats */}
      <div className="p-6 border-b border-gray-200">
        <button
          onClick={onStartNewChat}
          className="w-full flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 text-white px-6 py-4 rounded-lg font-medium transition-colors mb-4"
        >
          <Plus size={20} />
          New Conversation
        </button>

        {/* Memory Stats */}
        <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg p-3 mb-4">
          <div className="flex items-center gap-2 mb-2">
            <Brain size={16} className="text-purple-600" />
            <span className="text-sm font-medium text-purple-900">
              Your AI Stats
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="text-center">
              <div className="font-bold text-purple-700">
                {userStats.totalConversations}
              </div>
              <div className="text-purple-600">Conversations</div>
            </div>
            <div className="text-center">
              <div className="font-bold text-blue-700">
                {memoryContext?.context_notes_count || 0}
              </div>
              <div className="text-blue-600">Related Notes</div>
            </div>
          </div>
        </div>

        {/* ✅ CLEANED: Removed atom learning quick actions */}
      </div>

      {/* Chat Sessions List */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-4 px-3 flex items-center gap-2">
            <History size={16} />
            Chat History
          </h3>

          {uniqueSessions.length === 0 ? (
            <div className="text-center text-gray-500 py-12 px-4">
              <MessageSquare size={40} className="text-gray-300 mx-auto mb-4" />
              <p className="font-medium text-gray-600 mb-2">
                No conversations yet
              </p>
              <p className="text-sm text-gray-400">
                Start chatting to build your conversation history
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {uniqueSessions.map((session) => (
                <div
                  key={session.chatId}
                  className={`group relative w-full text-left p-4 rounded-lg transition-all duration-200 ${
                    currentChatId === session.chatId
                      ? "bg-blue-50 border border-blue-200 shadow-sm"
                      : "hover:bg-gray-50 border border-transparent"
                  }`}
                >
                  <button
                    onClick={() => onLoadChatHistory(session.chatId)}
                    className="w-full text-left"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2 rounded-lg flex-shrink-0 ${
                          currentChatId === session.chatId
                            ? "bg-blue-100 text-blue-600"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        <MessageSquare size={16} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-gray-900 truncate mb-1">
                          {session.userMessage || "New conversation"}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <Clock size={12} />
                          {formatDate(session.createdAt)}
                        </div>
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={(e) => onDeleteChat(session.chatId, e)}
                    disabled={isDeleting}
                    className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-all duration-200 p-2 hover:bg-red-100 rounded-lg text-gray-400 hover:text-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Delete conversation"
                  >
                    {isDeleting ? (
                      <div className="animate-spin rounded-full h-3 w-3 border-2 border-red-600 border-t-transparent"></div>
                    ) : (
                      <Trash2 size={14} />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Toggle Button */}
      <div className="p-4 border-t border-gray-200">
        <button
          onClick={() => setShowChatHistory(false)}
          className="w-full flex items-center justify-center gap-2 text-gray-500 hover:text-gray-700 py-3 text-sm hover:bg-gray-50 rounded-lg transition-colors"
        >
          <ChevronLeft size={18} />
          Hide History
        </button>
      </div>
    </div>
  );
};