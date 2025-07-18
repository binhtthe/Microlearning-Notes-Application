// components/chat/MemoryPanel.tsx - REDESIGNED VERSION

import React, { useState } from "react";
import { Brain, ChevronDown, TrendingUp, Sparkles, Zap, Target, Clock, BookOpen } from "lucide-react";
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
  const [isExpanded, setIsExpanded] = useState(true);

  if (
    !memoryContext ||
    (!memoryContext.personalized_suggestions.length &&
      !memoryContext.user_insights.length)
  ) {
    return null;
  }

  const getSuggestionIcon = (type: string) => {
    switch (type) {
      case "review_topic": return BookOpen;
      case "explore_tool": return Zap;
      case "schedule_learning": return Clock;
      case "create_notes": return Target;
      default: return Sparkles;
    }
  };

  return (
    <div className="bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 border border-purple-200/60 rounded-2xl p-6 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-purple-600 to-blue-600 rounded-xl shadow-sm">
            <Brain size={20} className="text-white" />
          </div>
          <div>
            <h3 className="font-bold text-slate-800 text-lg">
              AI Memory Intelligence
            </h3>
            <p className="text-sm text-slate-600">
              Personalized insights from {memoryContext.context_notes_count} related notes
            </p>
          </div>
        </div>
        
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="p-2 text-purple-600 hover:text-purple-800 hover:bg-purple-100 rounded-lg transition-all duration-200"
        >
          <ChevronDown
            size={18}
            className={`transform transition-transform duration-200 ${
              isExpanded ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {isExpanded && (
        <div className="space-y-6">
          {/* User Insights */}
          {memoryContext.user_insights.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp size={16} className="text-purple-600" />
                <h4 className="font-semibold text-purple-800">Learning Insights</h4>
                <div className="px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-medium">
                  {memoryContext.user_insights.length}
                </div>
              </div>
              
              <div className="grid gap-3">
                {memoryContext.user_insights.slice(0, 3).map((insight, idx) => (
                  <div
                    key={idx}
                    className="bg-white/80 backdrop-blur-sm border border-purple-200/50 rounded-xl p-4 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-purple-100 rounded-lg flex-shrink-0">
                        <Sparkles size={14} className="text-purple-600" />
                      </div>
                      <div className="text-sm text-slate-700 leading-relaxed">
                        {insight}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Personalized Suggestions */}
          {memoryContext.personalized_suggestions.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Zap size={16} className="text-blue-600" />
                <h4 className="font-semibold text-blue-800">Smart Suggestions</h4>
                <div className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                  {memoryContext.personalized_suggestions.length}
                </div>
              </div>
              
              <div className="grid gap-3">
                {memoryContext.personalized_suggestions.slice(0, 4).map((suggestion, idx) => {
                  const IconComponent = getSuggestionIcon(suggestion.type);
                  
                  return (
                    <button
                      key={idx}
                      onClick={() => onSuggestionClick(suggestion)}
                      className={`text-left p-4 rounded-xl border transition-all duration-200 transform hover:scale-[1.02] hover:shadow-md bg-white/80 backdrop-blur-sm ${getPriorityColor(
                        suggestion.priority
                      )}`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`p-2 rounded-lg flex-shrink-0 ${
                          suggestion.priority === "high" 
                            ? "bg-red-100" 
                            : suggestion.priority === "medium" 
                            ? "bg-blue-100" 
                            : "bg-slate-100"
                        }`}>
                          <IconComponent size={16} className={
                            suggestion.priority === "high" 
                              ? "text-red-600" 
                              : suggestion.priority === "medium" 
                              ? "text-blue-600" 
                              : "text-slate-600"
                          } />
                        </div>
                        
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                              {suggestion.type.replace("_", " ")}
                            </span>
                            {suggestion.priority === "high" && (
                              <div className="px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-medium flex items-center gap-1">
                                <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse"></div>
                                Priority
                              </div>
                            )}
                          </div>
                          <div className="text-sm font-medium text-slate-800 leading-relaxed">
                            {suggestion.message}
                          </div>
                          
                          {/* Additional context */}
                          {(suggestion.topic || suggestion.tool || suggestion.time_slot) && (
                            <div className="mt-2 text-xs text-slate-500">
                              {suggestion.topic && `Topic: ${suggestion.topic}`}
                              {suggestion.tool && `Tool: ${suggestion.tool}`}
                              {suggestion.time_slot && `Time: ${suggestion.time_slot}`}
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};