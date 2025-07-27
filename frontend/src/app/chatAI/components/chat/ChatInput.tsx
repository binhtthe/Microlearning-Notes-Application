// components/chat/ChatInput.tsx - ENHANCED VERSION
import React from "react";
import { Send, Clock, Loader2 } from "lucide-react";
import { MemoryContext } from "../../types/chat.types";
import ModeSelector, { ChatMode } from "./ModeSelector";

interface ChatInputProps {
  input: string;
  setInput: (value: string) => void;
  onSend: () => void;
  onPause?: () => void; // ✅ NEW: Pause function
  isLoading: boolean;
  waitingForApproval: boolean;
  currentChatId: string;
  memoryContext: MemoryContext | null;
  showMemoryPanel: boolean;
  setShowMemoryPanel: (show: boolean) => void;
  chatMode: ChatMode;
  setChatMode: (mode: ChatMode) => void;
}

const getPlaceholderText = (mode: ChatMode, waitingForApproval: boolean) => {
  if (waitingForApproval) {
    return "Type custom response or use buttons above...";
  }

  if (mode === "ask") {
    return "Ask or find anything about your notes";
  } else {
    return "Research any topic or find information";
  }
};

export const ChatInput: React.FC<ChatInputProps> = ({
  input,
  setInput,
  onSend,
  onPause,
  isLoading,
  waitingForApproval,
  currentChatId,
  memoryContext,
  chatMode,
  setChatMode,
}) => {
  // ✅ Enhanced handleKeyDown - clear input after send
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendClick();
    }
  };

  // ✅ NEW: Handle send with input clearing
  const handleSendClick = () => {
    if (!input.trim() || !currentChatId || isLoading) return;

    // Call onSend first
    onSend();

    // Clear input immediately after sending
    setInput("");
  };

  // ✅ NEW: Handle pause/stop
  const handlePauseClick = () => {
    if (onPause) {
      onPause();
    }
  };

  // ✅ NEW: Get button content based on state
  const getButtonContent = () => {
    if (isLoading) {
      return (
        <>
          <Loader2 size={16} className="animate-spin" />
        </>
      );
    }

    return (
      <>
        <Send size={16} />
        {chatMode === "ask" ? "Ask" : "Research"}
      </>
    );
  };

  // ✅ NEW: Get button styling based on state
  const getButtonStyling = () => {
    if (isLoading) {
      return "bg-blue-500 hover:bg-blue-600 text-white"; // ✅ THAY ĐỔI: màu xanh thay vì đỏ
    }

    return "bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white";
  };

  return (
    <div className="border-t border-gray-200 bg-white p-6">
      <div className="max-w-4xl mx-auto">
        {/* {waitingForApproval && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-center">
            <p className="text-sm text-amber-700 font-medium flex items-center justify-center gap-2">
              <Clock size={16} />
              Waiting for your approval above, or type a custom response below
            </p>
          </div>
        )} */}

        {/* Memory Status Bar */}
        {memoryContext &&
          (memoryContext.personalized_suggestions.length > 0 ||
            memoryContext.user_insights.length > 0) && (
            // Memory status can be added here if needed
            <></>
          )}

        {/* Input Area */}
        <div className="flex w-full border-2 border-gray-300 rounded-lg overflow-hidden bg-white shadow-sm focus-within:border-blue-500">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={getPlaceholderText(chatMode, waitingForApproval)}
            className="flex-1 px-4 py-3 text-gray-900 placeholder-gray-500 text-sm caret-gray-900 border-0 outline-0 focus:outline-0 focus:ring-0 focus:border-0"
            style={{ outline: "none", border: "none", boxShadow: "none" }}
            disabled={!currentChatId && !isLoading}
          />

          {/* ✅ ENHANCED: Smart button with pause functionality */}
          <button
            onClick={isLoading ? handlePauseClick : handleSendClick}
            disabled={!isLoading && (!input.trim() || !currentChatId)}
            className={`px-6 flex items-center gap-2 font-medium transition-all duration-200 ${getButtonStyling()}`}
          >
            {/* ✅ Loading spinner when processing */}
            {getButtonContent()}
          </button>
        </div>

        {/* Mode Selector BELOW Input */}
        {!waitingForApproval && (
          <div className="mt-3 flex items-center justify-between">
            {/* Mode Selector on the left */}
            <ModeSelector selectedMode={chatMode} onModeChange={setChatMode} />

            {/* ✅ NEW: Status indicator on the right */}
            <div className="flex items-center gap-2 text-xs text-gray-500">
              {isLoading && (
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                  <span>Processing...</span>
                </div>
              )}

              {memoryContext &&
                memoryContext.context_notes_count > 0 &&
                !isLoading && (
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                    <span>
                      {memoryContext.context_notes_count} notes loaded
                    </span>
                  </div>
                )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
