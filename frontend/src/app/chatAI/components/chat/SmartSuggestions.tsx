// components/chat/SmartSuggestions.tsx - SIMPLE VERSION như trong hình
import React from "react";
import { SmartSuggestion } from "../../types/chat.types";

interface SmartSuggestionsProps {
  suggestions: SmartSuggestion[];
  onSuggestionClick: (suggestion: SmartSuggestion) => void;
  isLoading?: boolean;
  loadingAction?: string;
  loadingProgress?: string;
}

export const SmartSuggestions: React.FC<SmartSuggestionsProps> = ({
  suggestions,
  onSuggestionClick,
  isLoading = false,
  loadingAction,
}) => {
  if (!suggestions || suggestions.length === 0) {
    return null;
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {suggestions.map((suggestion, index) => {
        const isCurrentAction = loadingAction === suggestion.action;

        return (
          <button
            key={index}
            onClick={() => onSuggestionClick(suggestion)}
            disabled={isLoading}
            className={`
              inline-flex items-center px-3 py-1.5 text-sm
              border border-gray-300 rounded-lg
              transition-all duration-200
              ${
                isCurrentAction
                  ? "bg-blue-50 border-blue-300 text-blue-700"
                  : isLoading
                  ? "bg-gray-50 text-gray-400 cursor-not-allowed"
                  : "bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-400 cursor-pointer"
              }
            `}
          >
            {/* Loading spinner for current action */}
            {isCurrentAction && isLoading && (
              <div className="w-3 h-3 border border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            )}

            {/* Text only - no icon */}
            <span className="font-medium">
              {suggestion.text.includes(": ")
                ? suggestion.text.split(": ").slice(1).join(": ")
                : suggestion.text}
            </span>
          </button>
        );
      })}
    </div>
  );
};
