// components/chat/MessageBubble.tsx
// Tạo file components/chat/MessageBubble.tsx và copy toàn bộ nội dung này vào

import React from "react";
import { Bot, User, Brain } from "lucide-react";
import { ChatMessage } from "../../types/chat.types";
import { formatTime } from "../../utils/helpers";

interface MessageBubbleProps {
  message: ChatMessage;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  return (
    <div className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
      <div className={`flex items-start gap-3 max-w-[85%] ${
        message.role === "user" ? "flex-row-reverse" : ""
      }`}>
        {/* Avatar */}
        <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center relative ${
          message.role === "user"
            ? "bg-blue-600 text-white"
            : "bg-gray-100 text-gray-600"
        }`}>
          {message.role === "user" ? <User size={18} /> : <Bot size={18} />}
          {message.memory_context &&
            (message.memory_context.personalized_suggestions.length > 0 ||
              message.memory_context.user_insights.length > 0) && (
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-purple-500 rounded-full"></div>
            )}
        </div>

        {/* Message Content */}
        <div className={`px-4 py-3 rounded-lg shadow-sm ${
          message.role === "user"
            ? "bg-blue-600 text-white"
            : "bg-gray-50 text-gray-900 border border-gray-200"
        }`}>
          <div className="whitespace-pre-wrap text-sm leading-relaxed">
            {message.content}
          </div>

          {/* Memory Context Indicator */}
          {message.memory_context && message.memory_context.context_notes_count > 0 && (
            <div className="mt-2 pt-2 border-t border-gray-300">
              <div className="text-xs text-gray-600 flex items-center gap-1">
                <Brain size={12} />
                Using context from {message.memory_context.context_notes_count} related notes
              </div>
            </div>
          )}

          {message.timestamp && (
            <div className={`text-xs mt-2 opacity-75 ${
              message.role === "user" ? "text-blue-100" : "text-gray-500"
            }`}>
              {formatTime(message.timestamp)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};