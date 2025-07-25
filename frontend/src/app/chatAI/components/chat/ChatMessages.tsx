// components/chat/ChatMessages.tsx - REDESIGNED VERSION

import React, { useRef, useEffect } from "react";
import {
  ChatMessage,
  PersonalizedSuggestion,
  MemoryContext,
  SmartSuggestion,
} from "../../types/chat.types";
import { MessageBubble } from "./MessageBubble";
import { MemoryPanel } from "./MemoryPanel";
import { LoadingSpinner } from "../ui/LoadingSpinner";

interface ChatMessagesProps {
  messages: ChatMessage[];
  memoryContext: MemoryContext | null;
  showMemoryPanel: boolean;
  setShowMemoryPanel: (show: boolean) => void;
  onPersonalizedSuggestion: (suggestion: PersonalizedSuggestion) => void;
  isLoading: boolean;
  waitingForApproval: boolean;
  actionLoading?: {
    isLoading: boolean;
    action: string | null;
    progress: string;
    startTime: number | null;
  };
  onSmartSuggestion?: (suggestion: SmartSuggestion) => void;
}

export const ChatMessages: React.FC<ChatMessagesProps> = ({
  messages,
  memoryContext,
  onPersonalizedSuggestion,
  isLoading,
  waitingForApproval,
  actionLoading, // ✅ NEW: Action loading state
  onSmartSuggestion, // ✅ NEW: Smart suggestion handler
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto">
      {/* Gradient overlay at top */}
      <div className="sticky top-0 h-4 bg-gradient-to-b from-white/80 to-transparent pointer-events-none z-10"></div>

      <div className="px-8 py-6">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Memory Panel - Enhanced Design */}
          {memoryContext && (
            <MemoryPanel
              memoryContext={memoryContext}
              onSuggestionClick={onPersonalizedSuggestion}
            />
          )}

          {/* Messages */}
          {messages.map((msg, idx) => {
            // Skip the greeting message for rendering if we have more messages
            if (
              idx === 0 &&
              messages.length > 1 &&
              msg.message_id === "greeting"
            ) {
              return null;
            }

            // Normal messages với smart suggestion support
            return (
              <div key={msg.message_id || idx} data-message-content>
                <MessageBubble 
                  message={msg}
                  // ✅ NEW: Pass smart suggestion props
                  onSmartSuggestionClick={onSmartSuggestion}
                  isLoadingAction={actionLoading?.isLoading}
                  loadingAction={actionLoading?.action || undefined}
                  loadingProgress={actionLoading?.progress || undefined}
                />
              </div>
            );
          })}

          {/* Loading State */}
          {isLoading && (
            <LoadingSpinner waitingForApproval={waitingForApproval} />
          )}

          {/* ✅ NEW: Action Loading Overlay (Optional Enhancement) */}
          {actionLoading?.isLoading && (
            <div className="fixed inset-0 bg-black/5 backdrop-blur-sm z-20 flex items-center justify-center pointer-events-none">
              <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-6 max-w-sm mx-4">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                  <div>
                    <div className="text-sm font-semibold text-slate-800">
                      Processing Action
                    </div>
                    <div className="text-xs text-slate-600 mt-1">
                      {actionLoading.progress}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef}></div>
        </div>
      </div>

      {/* Gradient overlay at bottom */}
      <div className="sticky bottom-0 h-4 bg-gradient-to-t from-white/80 to-transparent pointer-events-none"></div>
    </div>
  );
};