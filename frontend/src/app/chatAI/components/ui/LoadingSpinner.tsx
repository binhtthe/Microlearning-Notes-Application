// components/ui/LoadingSpinner.tsx - REDESIGNED VERSION

import React from "react";
import { Bot, Brain, Sparkles } from "lucide-react";

interface LoadingSpinnerProps {
  message?: string;
  waitingForApproval?: boolean;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ 
  message = "AI is thinking...",
  waitingForApproval = false
}) => {
  const displayMessage = waitingForApproval 
    ? "Processing your choice..." 
    : message || "AI is analyzing with memory context...";

  return (
    <div className="flex justify-start mb-6">
      <div className="flex items-start gap-4 max-w-[85%]">
        {/* Avatar with enhanced animation */}
        <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 border border-slate-200 flex items-center justify-center relative shadow-sm">
          <Bot size={20} />
          
          {/* Thinking indicator */}
          <div className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center animate-pulse">
            <Brain size={8} className="text-white" />
          </div>
        </div>

        {/* Message Content */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm relative">
          {/* Bubble pointer */}
          <div className="absolute top-4 -left-1.5 w-3 h-3 bg-white border-l border-t border-slate-200 transform rotate-45"></div>
          
          <div className="px-6 py-4">
            <div className="flex items-center gap-3 mb-3">
              {/* Enhanced loading animation */}
              <div className="relative">
                <div className="w-5 h-5 border-2 border-blue-200 rounded-full animate-spin">
                  <div className="absolute inset-0.5 border-2 border-transparent border-t-blue-600 rounded-full animate-spin"></div>
                </div>
              </div>
              
              <span className="text-sm font-medium text-slate-700">{displayMessage}</span>
            </div>

            {/* Thinking dots animation */}
            <div className="flex items-center gap-1">
              <span className="text-xs text-slate-500">Thinking</span>
              <div className="flex gap-1">
                <div className="w-1 h-1 bg-slate-400 rounded-full animate-pulse" style={{ animationDelay: '0ms' }}></div>
                <div className="w-1 h-1 bg-slate-400 rounded-full animate-pulse" style={{ animationDelay: '150ms' }}></div>
                <div className="w-1 h-1 bg-slate-400 rounded-full animate-pulse" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>

            {/* Memory context indicator */}
            {!waitingForApproval && (
              <div className="mt-3 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Sparkles size={12} className="text-purple-500" />
                  <span>Accessing memory and context...</span>
                  <div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-pulse"></div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};