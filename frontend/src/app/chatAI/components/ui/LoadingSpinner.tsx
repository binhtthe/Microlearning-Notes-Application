// components/ui/LoadingSpinner.tsx
// Tạo file components/ui/LoadingSpinner.tsx và copy toàn bộ nội dung này vào

import React from "react";
import { Bot } from "lucide-react";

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
    : message || "AI is thinking with memory context...";

  return (
    <div className="flex justify-start">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center">
          <Bot size={18} />
        </div>
        <div className="bg-gray-50 border border-gray-200 px-4 py-3 rounded-lg">
          <div className="flex items-center gap-3">
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent"></div>
            <span className="text-sm text-gray-700">{displayMessage}</span>
          </div>
        </div>
      </div>
    </div>
  );
};