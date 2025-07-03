// components/chat/MemoryPanel.tsx
// Tạo file components/chat/MemoryPanel.tsx và copy toàn bộ nội dung này vào

import React, { useState } from "react";
import { Brain, ChevronLeft, TrendingUp, Sparkles, Zap } from "lucide-react";
import { MemoryContext, PersonalizedSuggestion } from "../../types/chat.types";
import { getPriorityColor } from "../../utils/helpers";

interface MemoryPanelProps {
  memoryContext: MemoryContext;
  onSuggestionClick: (suggestion: PersonalizedSuggestion) => void;
}

export const MemoryPanel: React.FC<MemoryPanelProps> = ({ 
  memoryContext, 
  onSuggestionClick 
}) => {
  const [showMemoryPanel, setShowMemoryPanel] = useState(true);

  if (
    !memoryContext ||
    (!memoryContext.personalized_suggestions.length &&
      !memoryContext.user_insights.length)
  ) {
    return null;
  }

  return (
    <div className="bg-gradient-to-br from-purple-50 to-blue-50 border border-purple-200 rounded-lg p-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Brain size={18} className="text-purple-600" />
          <h3 className="font-semibold text-purple-900">
            Memory Intelligence
          </h3>
          <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full">
            {memoryContext.context_notes_count} related notes
          </span>
        </div>
        <button
          onClick={() => setShowMemoryPanel(!showMemoryPanel)}
          className="text-purple-600 hover:text-purple-800"
        >
          <ChevronLeft
            size={16}
            className={`transform transition-transform ${
              showMemoryPanel ? "rotate-90" : ""
            }`}
          />
        </button>
      </div>

      {showMemoryPanel && (
        <>
          {/* User Insights */}
          {memoryContext.user_insights.length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-medium text-purple-700 mb-2 flex items-center gap-1">
                <TrendingUp size={14} />
                Learning Insights:
              </h4>
              <div className="space-y-2">
                {memoryContext.user_insights
                  .slice(0, 2)
                  .map((insight, idx) => (
                    <div
                      key={idx}
                      className="text-sm text-purple-700 bg-purple-100 px-3 py-2 rounded-lg flex items-start gap-2"
                    >
                      <Sparkles size={14} className="mt-0.5 flex-shrink-0" />
                      <span>{insight}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Personalized Suggestions */}
          {memoryContext.personalized_suggestions.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-purple-700 mb-2 flex items-center gap-1">
                <Zap size={14} />
                Smart Suggestions:
              </h4>
              <div className="grid grid-cols-1 gap-2">
                {memoryContext.personalized_suggestions
                  .slice(0, 3)
                  .map((suggestion, idx) => (
                    <button
                      key={idx}
                      onClick={() => onSuggestionClick(suggestion)}
                      className={`text-left p-3 rounded-lg border transition-colors ${getPriorityColor(
                        suggestion.priority
                      )}`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-medium uppercase tracking-wide">
                          {suggestion.type.replace("_", " ")}
                        </span>
                        {suggestion.priority === "high" && (
                          <span className="text-xs bg-red-200 text-red-700 px-1.5 py-0.5 rounded">
                            Priority
                          </span>
                        )}
                      </div>
                      <div className="text-sm">{suggestion.message}</div>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};