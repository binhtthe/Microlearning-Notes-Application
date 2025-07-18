// components/chat/ChatMessages.tsx - REDESIGNED VERSION

import React, { useRef, useEffect } from "react";
import { ChatMessage, PersonalizedSuggestion, MemoryContext } from "../../types/chat.types";
import { MessageBubble } from "./MessageBubble";
import { ApprovalMessage } from "./ApprovalMessage";
import { MemoryPanel } from "./MemoryPanel";
import { LoadingSpinner } from "../ui/LoadingSpinner";

interface ChatMessagesProps {
  messages: ChatMessage[];
  memoryContext: MemoryContext | null;
  showMemoryPanel: boolean;
  setShowMemoryPanel: (show: boolean) => void;
  onPersonalizedSuggestion: (suggestion: PersonalizedSuggestion) => void;
  onQuickReply: (text: string, action: string) => void;
  isLoading: boolean;
  waitingForApproval: boolean;
}

export const ChatMessages: React.FC<ChatMessagesProps> = ({
  messages,
  memoryContext,
  onPersonalizedSuggestion,
  onQuickReply,
  isLoading,
  waitingForApproval,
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
            if (idx === 0 && messages.length > 1 && msg.message_id === "greeting") {
              return null;
            }

            // Handle approval messages
            if (msg.role === "approval") {
              return (
                <ApprovalMessage
                  key={msg.message_id || idx}
                  message={msg}
                  onQuickReply={onQuickReply}
                  isLoading={isLoading}
                />
              );
            }

            // Normal messages
            return (
              <MessageBubble
                key={msg.message_id || idx}
                message={msg}
              />
            );
          })}

          {/* Loading State */}
          {isLoading && (
            <LoadingSpinner
              waitingForApproval={waitingForApproval}
            />
          )}

          <div ref={bottomRef}></div>
        </div>
      </div>

      {/* Gradient overlay at bottom */}
      <div className="sticky bottom-0 h-4 bg-gradient-to-t from-white/80 to-transparent pointer-events-none"></div>
    </div>
  );
};