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
  loadingProgress
}) => {
  /**
   * Get color scheme for each action type
   */
  const getActionColors = (action: string) => {
    switch (action) {
      case "create_note":
        return {
          normal: "bg-green-50 hover:bg-green-100 border-green-200 text-green-800",
          loading: "bg-green-100 border-green-300 text-green-700",
          spinner: "border-green-600"
        };
      case "extract_atoms":
        return {
          normal: "bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-800",
          loading: "bg-purple-100 border-purple-300 text-purple-700",
          spinner: "border-purple-600"
        };
      case "show_details":
        return {
          normal: "bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-800",
          loading: "bg-blue-100 border-blue-300 text-blue-700",
          spinner: "border-blue-600"
        };
      default:
        return {
          normal: "bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-800",
          loading: "bg-gray-100 border-gray-300 text-gray-700",
          spinner: "border-gray-600"
        };
    }
  };

  /**
   * Get description text for each action
   */
  const getActionDescription = (action: string) => {
    switch (action) {
      case "create_note":
        return "Save research as a structured note";
      case "extract_atoms":
        return "Break down into knowledge atoms & save";
      case "show_details":
        return "View comprehensive analysis & breakdown";
      default:
        return "Perform this action";
    }
  };

  if (!suggestions || suggestions.length === 0) {
    return null;
  }

  return (
    <div className="mt-6 p-5 bg-gradient-to-br from-slate-50 to-blue-50/30 rounded-xl border border-slate-200/60 shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <div className="p-2 bg-blue-100 rounded-lg">
          <span className="text-lg">💡</span>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-slate-800">Smart Actions</h4>
          <p className="text-xs text-slate-600">What would you like to do with this research?</p>
        </div>
      </div>
      
      {/* Loading Progress */}
      {isLoading && loadingAction && loadingProgress && (
        <div className="mb-4">
          <div className={`p-4 rounded-xl border-2 ${getActionColors(loadingAction).loading}`}>
            <div className="flex items-center gap-3">
              <div className={`w-5 h-5 border-2 border-t-transparent rounded-full animate-spin ${getActionColors(loadingAction).spinner}`}></div>
              <div>
                <div className="text-sm font-semibold">Processing...</div>
                <div className="text-xs mt-0.5 opacity-80">{loadingProgress}</div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Action Buttons */}
      <div className="grid gap-3">
        {suggestions.map((suggestion, index) => {
          const isCurrentAction = loadingAction === suggestion.action;
          const colors = getActionColors(suggestion.action);
          const colorClass = isCurrentAction ? colors.loading : colors.normal;
          const description = getActionDescription(suggestion.action);
            
          return (
            <button
              key={index}
              onClick={() => onSuggestionClick(suggestion)}
              disabled={isLoading}
              className={`group flex items-center gap-4 p-4 text-left border-2 rounded-xl transition-all duration-200 transform hover:scale-[1.02] hover:shadow-md disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none disabled:hover:shadow-none ${colorClass}`}
            >
              {/* Icon */}
              <div className="flex-shrink-0">
                <span className="text-2xl group-hover:scale-110 transition-transform duration-200">
                  {suggestion.icon}
                </span>
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold mb-1">
                  {suggestion.text}
                </div>
                <div className="text-xs opacity-75 leading-relaxed">
                  {description}
                </div>
              </div>
              
              {/* Loading Spinner for Current Action */}
              {isCurrentAction && (
                <div className="flex-shrink-0">
                  <div className={`w-5 h-5 border-2 border-t-transparent rounded-full animate-spin ${colors.spinner}`}></div>
                </div>
              )}
              
              {/* Hover Arrow */}
              {!isLoading && (
                <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-current">
                    <path 
                      d="M6 3L11 8L6 13" 
                      stroke="currentColor" 
                      strokeWidth="2" 
                      strokeLinecap="round" 
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}
            </button>
          );
        })}
      </div>
      
      {/* Footer Hint */}
      <div className="mt-4 pt-3 border-t border-slate-200/60">
        <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
          <span>💬</span>
          <span>You can also continue typing to ask follow-up questions</span>
        </div>
      </div>
    </div>
  );
};