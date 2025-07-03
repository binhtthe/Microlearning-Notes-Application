// components/chat/ChatInput.tsx
// Thay thế toàn bộ nội dung file ChatInput.tsx bằng code này

import React from "react";
import { Send, Clock, Sparkles } from "lucide-react";
import { MemoryContext } from "../../types/chat.types";
import ModeSelector, { ChatMode } from "./ModeSelector";

interface ChatInputProps {
  input: string;
  setInput: (value: string) => void;
  onSend: () => void;
  isLoading: boolean;
  waitingForApproval: boolean;
  currentChatId: string;
  memoryContext: MemoryContext | null;
  showMemoryPanel: boolean;
  setShowMemoryPanel: (show: boolean) => void;
  
  // ✅ NEW: Mode props
  chatMode: ChatMode;
  setChatMode: (mode: ChatMode) => void;
}

const getPlaceholderText = (mode: ChatMode, waitingForApproval: boolean) => {
  if (waitingForApproval) {
    return "Type custom response or use buttons above...";
  }
  
  if (mode === 'ask') {
    return "Ask about your notes, atoms, or search your knowledge base... (Enter to send)";
  } else {
    return "Research any topic and get comprehensive information... (Enter to send)";
  }
};

const getModeExamples = (mode: ChatMode) => {
  if (mode === 'ask') {
    return [
      "What did I learn about ...",
      "Show me my notes", 
      "Browse my atoms about Python",
     
    ];
  } else {
    return [
      "Research the latest trends in AI",
      "Explain quantum computing principles",
      "What are the benefits of meditation?",
      "How does blockchain technology work?"
    ];
  }
};

export const ChatInput: React.FC<ChatInputProps> = ({
  input,
  setInput,
  onSend,
  isLoading,
  waitingForApproval,
  currentChatId,
  memoryContext,
  showMemoryPanel,
  setShowMemoryPanel,
  chatMode,
  setChatMode
}) => {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  const handleExampleClick = (example: string) => {
    setInput(example);
  };

  return (
    <div className="border-t border-gray-200 bg-white p-6">
      <div className="max-w-4xl mx-auto">
        {waitingForApproval && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-center">
            <p className="text-sm text-amber-700 font-medium flex items-center justify-center gap-2">
              <Clock size={16} />
              Waiting for your approval above, or type a custom response below
            </p>
          </div>
        )}

        {/* ✅ NEW: Mode Selector */}
        {!waitingForApproval && (
          <div className="mb-4">
            <ModeSelector
              selectedMode={chatMode}
              onModeChange={setChatMode}
              className="mb-3"
            />
            
            {/* Mode Examples */}
            <div className="text-center">
              <p className="text-xs text-gray-500 mb-2">
                {chatMode === 'ask' ? '💡 Try asking:' : '🔍 Try researching:'}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {getModeExamples(chatMode).slice(0, 2).map((example, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleExampleClick(example)}
                    className="text-xs px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-full transition-colors"
                    disabled={isLoading}
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Memory Status Bar */}
        {memoryContext &&
          (memoryContext.personalized_suggestions.length > 0 ||
            memoryContext.user_insights.length > 0) && (
            <div className="mb-4 p-3 bg-purple-50 border border-purple-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-purple-700">
                  <Sparkles size={16} />
                  <span className="font-medium">Memory Active:</span>
                  <span>
                    {memoryContext.personalized_suggestions.length} suggestions,{" "}
                    {memoryContext.user_insights.length} insights
                  </span>
                </div>
                <button
                  onClick={() => setShowMemoryPanel(!showMemoryPanel)}
                  className="text-purple-600 hover:text-purple-800 text-sm"
                >
                  {showMemoryPanel ? "Hide" : "Show"}
                </button>
              </div>
            </div>
          )}

        {/* Input Area */}
        <div className="flex w-full border border-gray-300 rounded-lg overflow-hidden bg-white focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 shadow-sm">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={getPlaceholderText(chatMode, waitingForApproval)}
            className="flex-1 px-4 py-3 text-gray-900 focus:outline-none placeholder-gray-500 text-sm"
            disabled={isLoading || !currentChatId}
          />
          <button
            onClick={onSend}
            disabled={isLoading || !input.trim() || !currentChatId}
            className={`px-6 flex items-center gap-2 font-medium transition-colors ${
              chatMode === 'ask' 
                ? 'bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300' 
                : 'bg-green-600 hover:bg-green-700 disabled:bg-gray-300'
            } disabled:cursor-not-allowed text-white`}
          >
            <Send size={16} />
            {isLoading ? "Sending..." : chatMode === 'ask' ? "Ask" : "Research"}
          </button>
        </div>

        <div className="text-sm text-gray-500 mt-3 text-center">
          <span className={`font-medium ${chatMode === 'ask' ? 'text-blue-600' : 'text-green-600'}`}>
            {chatMode === 'ask' ? '🔍 Ask Mode' : '🌍 Research Mode'}
          </span>
          {' • '}
          Powered by LangGraph AI Agent with Cross-Session Memory & Personalized Learning
        </div>
      </div>
    </div>
  );
};