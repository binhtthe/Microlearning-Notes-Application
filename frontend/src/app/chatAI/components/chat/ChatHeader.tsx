// components/chat/ChatHeader.tsx - SIMPLIFIED VERSION

import React from "react";
import { Bot, Brain } from "lucide-react";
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
    <div className="border-b border-gray-200 bg-white px-8 py-6">
      <div className="text-center max-w-4xl mx-auto">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="relative">
            <div className="p-3 bg-blue-600 rounded-lg">
              <Bot size={24} className="text-white" />
            </div>
            {memoryContext &&
              (memoryContext.personalized_suggestions.length > 0 ||
                memoryContext.user_insights.length > 0) && (
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-purple-500 rounded-full animate-pulse"></div>
              )}
          </div>
          <h1 className="text-3xl font-bold text-gray-900">MicroNote AI</h1>
          <div className="flex items-center gap-2">
            {waitingForApproval && (
              <div className="px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-sm font-medium animate-pulse">
                Waiting for approval
              </div>
            )}
            {memoryContext && memoryContext.context_notes_count > 0 && (
              <div className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm font-medium flex items-center gap-1">
                <Brain size={12} />
                {memoryContext.context_notes_count} notes loaded
              </div>
            )}
          </div>
        </div>

        

        {/* ✅ REMOVED: Features Grid - This was the 6 icons section */}
        {/* 
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4 max-w-5xl mx-auto">
          ...features grid content...
        </div>
        */}
      </div>
    </div>
  );
};