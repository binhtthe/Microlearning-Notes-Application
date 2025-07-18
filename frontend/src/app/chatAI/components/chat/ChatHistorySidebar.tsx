// components/chat/ChatHistorySidebar.tsx - REDESIGNED VERSION

import React from "react";
import { Plus, Brain, History, MessageSquare, Clock, Trash2, ChevronLeft, BarChart3} from "lucide-react";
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
}) => {
  if (!showChatHistory) {
    return (
      <div className="w-16 bg-white/90 backdrop-blur-sm border-r border-slate-200/60 flex flex-col items-center justify-start pt-8">
        <button
          onClick={() => setShowChatHistory(true)}
          className="p-3 text-slate-500 hover:text-slate-700 hover:bg-slate-50 rounded-xl transition-all duration-200 group"
          title="Show chat history"
        >
          <MessageSquare size={20} className="group-hover:scale-110 transition-transform" />
        </button>
      </div>
    );
  }

  const uniqueSessions = getUniqueChatSessions(chatSessions);

  return (
    <div className="w-80 bg-white/95 backdrop-blur-sm border-r border-slate-200/60 flex flex-col shadow-sm">
      {/* Header Section */}
      <div className="p-6 border-b border-slate-200/60">
        {/* New Chat Button */}
        <button
          onClick={onStartNewChat}
          className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-6 py-4 rounded-xl font-semibold transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-[1.02] mb-6"
        >
          <Plus size={20} />
          New Conversation
        </button>

        {/* Enhanced Stats Card */}
        <div className="bg-gradient-to-br from-slate-50 to-blue-50/50 border border-slate-200/60 rounded-xl p-5 space-y-4">
          {/* Header */}
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 rounded-lg">
              <BarChart3 size={18} className="text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800">Your AI Journey</h3>
              <p className="text-xs text-slate-500">Track your progress</p>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center bg-white/70 rounded-lg p-3 border border-slate-200/40">
              <div className="text-2xl font-bold text-blue-600 mb-1">
                {userStats.totalConversations}
              </div>
              <div className="text-xs font-medium text-slate-600">Conversations</div>
            </div>
            
            <div className="text-center bg-white/70 rounded-lg p-3 border border-slate-200/40">
              <div className="text-2xl font-bold text-purple-600 mb-1">
                {memoryContext?.context_notes_count || 0}
              </div>
              <div className="text-xs font-medium text-slate-600">Notes</div>
            </div>
          </div>

          {/* Memory Status */}
          {memoryContext && memoryContext.context_notes_count > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 bg-purple-50 border border-purple-200/50 rounded-lg">
              <Brain size={14} className="text-purple-600" />
              <span className="text-xs font-medium text-purple-700">
                Memory Active
              </span>
              <div className="ml-auto w-2 h-2 bg-purple-500 rounded-full animate-pulse"></div>
            </div>
          )}
        </div>
      </div>

      {/* Chat History Section */}
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="p-6 pb-4">
          <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <History size={16} />
            Recent Conversations
          </h3>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {uniqueSessions.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 bg-slate-100 rounded-2xl flex items-center justify-center">
                <MessageSquare size={24} className="text-slate-400" />
              </div>
              <h4 className="font-semibold text-slate-700 mb-2">No conversations yet</h4>
              <p className="text-sm text-slate-500 leading-relaxed">
                Start your first conversation to begin building your knowledge base
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {uniqueSessions.map((session) => (
                <div
                  key={session.chatId}
                  className={`group relative rounded-xl transition-all duration-200 ${
                    currentChatId === session.chatId
                      ? "bg-blue-50 border-2 border-blue-200 shadow-sm"
                      : "bg-white/60 border border-slate-200/60 hover:bg-slate-50/80 hover:border-slate-300/60"
                  }`}
                >
                  <button
                    onClick={() => onLoadChatHistory(session.chatId)}
                    className="w-full text-left p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2.5 rounded-lg flex-shrink-0 transition-colors ${
                          currentChatId === session.chatId
                            ? "bg-blue-100 text-blue-600"
                            : "bg-slate-100 text-slate-500 group-hover:bg-slate-200"
                        }`}
                      >
                        <MessageSquare size={16} />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-slate-800 truncate mb-1.5">
                          {session.userMessage || "New conversation"}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <Clock size={12} />
                          {formatDate(session.createdAt)}
                        </div>
                      </div>
                    </div>
                  </button>

                  {/* Delete Button */}
                  <button
                    onClick={(e) => onDeleteChat(session.chatId, e)}
                    disabled={isDeleting}
                    className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-all duration-200 p-2 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Delete conversation"
                  >
                    {isDeleting ? (
                      <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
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

      {/* Footer Toggle */}
      <div className="p-6 border-t border-slate-200/60">
        <button
          onClick={() => setShowChatHistory(false)}
          className="w-full flex items-center justify-center gap-2 text-slate-500 hover:text-slate-700 py-3 text-sm hover:bg-slate-50 rounded-xl transition-all duration-200"
        >
          <ChevronLeft size={18} />
          Hide Sidebar
        </button>
      </div>
    </div>
  );
};