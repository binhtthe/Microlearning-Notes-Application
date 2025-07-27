// components/chat/MessageBubble.tsx - REDESIGNED VERSION

import React from "react";
import { Bot, User, Brain, Sparkles } from "lucide-react";
import { ChatMessage, SmartSuggestion } from "../../types/chat.types";
import { SmartSuggestions } from "./SmartSuggestions"; // ✅ NEW: Import component vừa tạo

//import { formatTime } from "../../utils/helpers";

interface MessageBubbleProps {
  message: ChatMessage;
  onSmartSuggestionClick?: (suggestion: SmartSuggestion) => void;
  isLoadingAction?: boolean;
  loadingAction?: string;
  loadingProgress?: string;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  onSmartSuggestionClick,
  isLoadingAction = false,
  loadingAction,
  loadingProgress,
}) => {
  const isUser = message.role === "user";

  // ✅ NEW: Extract smart suggestions from message
  // Smart suggestions có thể đến từ memory_context hoặc trực tiếp từ message
  const smartSuggestions =
    message.smart_suggestions ||
    message.memory_context?.smart_suggestions ||
    [];

  // ✅ NEW: Extract follow-up suggestions from action results
  const followUpSuggestions = [];
  if (message.content && typeof message.content === "string") {
    // Check if this is an action result message that might have hidden follow-ups
    const actionKeywords = [
      "Note Created Successfully",
      "Atoms Extracted",
      "Action completed",
    ];
    const isActionResult = actionKeywords.some((keyword) =>
      message.content.includes(keyword)
    );

    if (isActionResult && message.memory_context?.follow_up_suggestions) {
      followUpSuggestions.push(...message.memory_context.follow_up_suggestions);
    }
  }

  // ✅ ENHANCED: Combine all suggestions
  const allSuggestions = [...smartSuggestions, ...followUpSuggestions];

  const hasSmartSuggestions =
    !isUser && allSuggestions.length > 0 && onSmartSuggestionClick;

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-6`}>
      <div
        className={`flex items-start gap-4 max-w-[85%] ${
          isUser ? "flex-row-reverse" : ""
        }`}
      >
        {/* Avatar */}
        <div
          className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center shadow-sm relative ${
            isUser
              ? "bg-gradient-to-br from-blue-600 to-blue-700 text-white"
              : "bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 border border-slate-200"
          }`}
        >
          {isUser ? <User size={20} /> : <Bot size={20} />}

          {/* Memory indicator */}
          {message.memory_context &&
            (message.memory_context.personalized_suggestions.length > 0 ||
              message.memory_context.user_insights.length > 0) && (
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-purple-500 rounded-full border-2 border-white shadow-sm">
                <Sparkles size={8} className="text-white absolute inset-0.5" />
              </div>
            )}

          {/* ✅ NEW: Smart suggestions indicator */}
          {hasSmartSuggestions && (
            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white shadow-sm flex items-center justify-center">
              <span className="text-white text-xs">💡</span>
            </div>
          )}
        </div>

        {/* Message Content Container */}
        <div className="flex-1">
          {/* Main Message Bubble */}
          <div
            className={`relative ${
              isUser
                ? "bg-gray-100 text-gray-900"
                : "bg-white border border-slate-200"
            } rounded-2xl shadow-sm`}
          >
            {/* Message bubble pointer */}
            <div
              className={`absolute top-4 ${
                isUser
                  ? "-right-1.5 bg-gray-100"
                  : "-left-1.5 bg-white border-l border-t border-slate-200 transform rotate-45"
              } w-3 h-3`}
            ></div>

            {/* Main content */}
            <div className="px-6 py-4">
              <div
                className={`whitespace-pre-wrap text-base leading-relaxed ${
                  isUser ? "text-gray-900" : "text-slate-800"
                }`}
              >
                {message.content}
              </div>

              {/* Memory Context Indicator */}
              {message.memory_context &&
                message.memory_context.context_notes_count > 0 && (
                  <div
                    className={`mt-4 pt-3 border-t ${
                      isUser ? "border-blue-500/30" : "border-slate-200"
                    }`}
                  >
                    <div
                      className={`text-xs flex items-center gap-2 ${
                        isUser ? "text-blue-100" : "text-slate-500"
                      }`}
                    >
                      <Brain size={12} />
                      <span>
                        Enhanced with context from{" "}
                        {message.memory_context.context_notes_count} related
                        notes
                      </span>
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${
                          isUser ? "bg-blue-300" : "bg-purple-400"
                        } animate-pulse`}
                      ></div>
                    </div>
                  </div>
                )}
            </div>
          </div>

          {/* ✅ ENHANCED: Smart Suggestions Component with follow-ups */}
          {hasSmartSuggestions && (
            <SmartSuggestions
              suggestions={allSuggestions}
              onSuggestionClick={onSmartSuggestionClick}
              isLoading={isLoadingAction}
              loadingAction={loadingAction}
              loadingProgress={loadingProgress}
            />
          )}
        </div>
      </div>
    </div>
  );
};
