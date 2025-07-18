// components/chat/ChatHeader.tsx - REDESIGNED VERSION

import React from "react";
import { Bot, Brain, Sparkles, Clock, Zap } from "lucide-react";
import { MemoryContext } from "../../types/chat.types";

interface ChatHeaderProps {
  waitingForApproval: boolean;
  memoryContext: MemoryContext | null;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  waitingForApproval,
  memoryContext
}) => {
  return (
    <div className="relative">
      {/* Main Header */}
      <div className="border-b border-slate-200/60 bg-white/95 backdrop-blur-sm px-8 py-6">
        <div className="max-w-5xl mx-auto">
          {/* Top Row - Logo & Status */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              {/* Logo */}
              <div className="relative">
                <div className="p-3 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl shadow-lg">
                  <Bot size={28} className="text-white" />
                </div>
                {memoryContext &&
                  (memoryContext.personalized_suggestions.length > 0 ||
                    memoryContext.user_insights.length > 0) && (
                    <div className="absolute -top-1 -right-1 w-4 h-4 bg-purple-500 rounded-full animate-pulse border-2 border-white shadow-sm"></div>
                  )}
              </div>
              
              {/* Title */}
              <div>
                <h1 className="text-2xl font-bold text-slate-800">MicroNote AI</h1>
                <p className="text-sm text-slate-500 mt-0.5">Your intelligent knowledge companion</p>
              </div>
            </div>

            {/* Status Indicators */}
            <div className="flex items-center gap-3">
              {waitingForApproval && (
                <div className="px-4 py-2 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl text-sm font-medium flex items-center gap-2 animate-pulse">
                  <Clock size={16} />
                  Awaiting Response
                </div>
              )}
              
              {memoryContext && memoryContext.context_notes_count > 0 && (
                <div className="px-4 py-2 bg-purple-50 border border-purple-200 text-purple-700 rounded-xl text-sm font-medium flex items-center gap-2">
                  <Brain size={16} />
                  {memoryContext.context_notes_count} notes loaded
                </div>
              )}
            </div>
          </div>

          {/* Memory Context Bar */}
          {memoryContext &&
            (memoryContext.personalized_suggestions.length > 0 ||
              memoryContext.user_insights.length > 0) && (
              <div className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200/50 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-100 rounded-lg">
                      <Sparkles size={16} className="text-purple-600" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-purple-900">AI Memory Active</p>
                      <p className="text-xs text-purple-700">
                        {memoryContext.personalized_suggestions.length} suggestions • {memoryContext.user_insights.length} insights available
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <div className="px-3 py-1.5 bg-white/80 border border-purple-200 rounded-lg text-xs font-medium text-purple-700 flex items-center gap-1.5">
                      <Zap size={12} />
                      Enhanced Mode
                    </div>
                  </div>
                </div>
              </div>
            )}
        </div>
      </div>

      {/* Subtle gradient separator */}
      <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent"></div>
    </div>
  );
};