// components/chat/ChatMessages.tsx - FIXED: Proper typing and removed unused variables

import React, { useRef, useEffect } from "react";
import { ChatMessage, PersonalizedSuggestion, MemoryContext } from "../../types/chat.types";
import { MessageBubble } from "./MessageBubble";
import { ApprovalMessage } from "./ApprovalMessage";
import { MemoryPanel } from "./MemoryPanel";
import { LoadingSpinner } from "../ui/LoadingSpinner";

interface ChatMessagesProps {
  messages: ChatMessage[];
  memoryContext: MemoryContext | null; // ✅ FIXED: Proper typing instead of any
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
  // showMemoryPanel, // ✅ REMOVED: Unused variable
  // setShowMemoryPanel, // ✅ REMOVED: Unused variable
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
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Memory Panel */}
        {memoryContext && (
          <MemoryPanel
            memoryContext={memoryContext}
            onSuggestionClick={onPersonalizedSuggestion}
          />
        )}

        {/* Messages */}
        {messages.map((msg, idx) => {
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
  );
};