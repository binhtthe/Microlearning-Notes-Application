// components/chat/MessageBubble.tsx - REDESIGNED VERSION

import React from "react";
import { Bot, User, Brain, Sparkles } from "lucide-react";
import { ChatMessage } from "../../types/chat.types";
import { formatTime } from "../../utils/helpers";

interface MessageBubbleProps {
  message: ChatMessage;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const isUser = message.role === "user";
  
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-6`}>
      <div className={`flex items-start gap-4 max-w-[85%] ${
        isUser ? "flex-row-reverse" : ""
      }`}>
        {/* Avatar */}
        <div className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center shadow-sm relative ${
          isUser
            ? "bg-gradient-to-br from-blue-600 to-blue-700 text-white"
            : "bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 border border-slate-200"
        }`}>
          {isUser ? <User size={20} /> : <Bot size={20} />}
          
          {/* Memory indicator */}
          {message.memory_context &&
            (message.memory_context.personalized_suggestions.length > 0 ||
              message.memory_context.user_insights.length > 0) && (
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-purple-500 rounded-full border-2 border-white shadow-sm">
                <Sparkles size={8} className="text-white absolute inset-0.5" />
              </div>
            )}
        </div>

        {/* Message Content */}
        <div className={`relative ${
          isUser ? "bg-gradient-to-br from-blue-600 to-blue-700 text-white" : "bg-white border border-slate-200"
        } rounded-2xl shadow-sm`}>
          {/* Message bubble pointer */}
          <div className={`absolute top-4 w-3 h-3 transform rotate-45 ${
            isUser
              ? "-right-1.5 bg-gradient-to-br from-blue-600 to-blue-700"
              : "-left-1.5 bg-white border-l border-t border-slate-200"
          }`}></div>

          {/* Main content */}
          <div className="px-6 py-4">
            <div className={`whitespace-pre-wrap text-sm leading-relaxed ${
              isUser ? "text-white" : "text-slate-800"
            }`}>
              {message.content}
            </div>

            {/* Memory Context Indicator */}
            {message.memory_context && message.memory_context.context_notes_count > 0 && (
              <div className={`mt-4 pt-3 border-t ${
                isUser ? "border-blue-500/30" : "border-slate-200"
              }`}>
                <div className={`text-xs flex items-center gap-2 ${
                  isUser ? "text-blue-100" : "text-slate-500"
                }`}>
                  <Brain size={12} />
                  <span>Enhanced with context from {message.memory_context.context_notes_count} related notes</span>
                  <div className={`w-1.5 h-1.5 rounded-full ${
                    isUser ? "bg-blue-300" : "bg-purple-400"
                  } animate-pulse`}></div>
                </div>
              </div>
            )}

            {/* Timestamp */}
            {message.timestamp && (
              <div className={`text-xs mt-3 ${
                isUser ? "text-blue-200" : "text-slate-400"
              }`}>
                {formatTime(message.timestamp)}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};