// components/chat/ApprovalMessage.tsx
// Tạo file components/chat/ApprovalMessage.tsx và copy toàn bộ nội dung này vào

import React from "react";
import { Bot, BookOpen, Lightbulb, MessageCircle, Save, FileText, HelpCircle, Search, Target } from "lucide-react";
import { ChatMessage, SmartSuggestion } from "../../types/chat.types";

interface ApprovalMessageProps {
  message: ChatMessage;
  onQuickReply: (suggestionText: string, action: string) => void;
  isLoading: boolean;
}

export const ApprovalMessage: React.FC<ApprovalMessageProps> = ({
  message,
  onQuickReply,
  isLoading
}) => {
  if (!message.approval_data) return null;

  const { approval_data } = message;

  const renderSuggestionIcon = (iconName: string) => {
    switch (iconName) {
      case "💾":
        return <Save size={16} />;
      case "📝":
        return <FileText size={16} />;
      case "❓":
        return <HelpCircle size={16} />;
      case "🔍":
        return <Search size={16} />;
      case "✂️":
        return <FileText size={16} />;
      case "🎯":
        return <Target size={16} />;
      case "💡":
        return <Lightbulb size={16} />;
      case "🔄":
        return <MessageCircle size={16} />;
      case "↶":
        return <MessageCircle size={16} />;
      default:
        return <MessageCircle size={16} />;
    }
  };

  return (
    <div className="flex justify-start mb-6">
      <div className="flex items-start gap-3 max-w-[90%]">
        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center">
          <Bot size={18} />
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="text-sm text-gray-900 mb-3 font-medium">
            {approval_data.message}
          </div>

          <div className="bg-white border border-amber-200 rounded-lg p-3 mb-4">
            <div className="text-xs font-medium text-amber-700 mb-2 flex items-center gap-1">
              <BookOpen size={11} />
              Research Preview:
            </div>
            <div className="text-sm text-gray-700 whitespace-pre-wrap max-h-96 overflow-y-auto">
              {approval_data.research_preview}
            </div>
          </div>

          <div className="mb-4">
            <div className="text-xs font-medium text-amber-700 mb-3 flex items-center gap-1">
              <Lightbulb size={12} />
              Quick Actions:
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {approval_data.smart_suggestions.map((suggestion: SmartSuggestion, idx: number) => (
                <button
                  key={idx}
                  onClick={() =>
                    onQuickReply(suggestion.text, suggestion.action)
                  }
                  disabled={isLoading}
                  className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left justify-start"
                >
                  {renderSuggestionIcon(suggestion.icon)}
                  <span className="truncate">{suggestion.text}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs text-amber-600 flex items-center gap-1">
            <MessageCircle size={12} />
            You can also type a custom response below
          </div>
        </div>
      </div>
    </div>
  );
};