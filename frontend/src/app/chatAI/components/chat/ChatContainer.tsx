// components/chat/ChatContainer.tsx - UPDATED với PAUSE support

"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "../../hooks/useAuth";
import { useChat } from "../../hooks/useChat";
import { ChatHeader } from "./ChatHeader";
import { ChatMessages } from "./ChatMessages";
import { ChatInput } from "./ChatInput";
import { ChatHistorySidebar } from "./ChatHistorySidebar";
import { PersonalizedSuggestion, SmartSuggestion} from "../../types/chat.types";

export const ChatContainer: React.FC = () => {
  const { userId } = useAuth();
  const {
    currentChatId,
    messages,
    chatSessions,
    isLoading,
    waitingForApproval,
    memoryContext,
    userStats,
    isDeleting,
    chatMode,
    setChatMode,   
    startNewChat,
    loadChatSessions,
    loadChatHistory,
    deleteChat,
    handleSend,
    handlePersonalizedSuggestion,
    pauseCurrentRequest,
    actionLoading, // ✅ NEW: Get action loading state
    handleSmartSuggestion, // ✅ NEW: Get smart suggestion handler
  } = useChat(userId);

  // UI States
  const [showChatHistory, setShowChatHistory] = useState(true);
  const [input, setInput] = useState("");

  // Initialize when userId is available
  useEffect(() => {
    if (userId) {
      const loadInitialData = async () => {
        await loadChatSessions();
        startNewChat();
      };
      loadInitialData();
    }
  }, [userId, loadChatSessions, startNewChat]);

  // ✅ ENHANCED: Handle send message (no need to clear input here anymore)
  const onSend = async () => {
    if (!input.trim()) return;
    
    await handleSend(input);
    // ✅ Input will be cleared in ChatInput component
  };

  // ✅ NEW: Handle pause/stop
  const onPause = () => {
    pauseCurrentRequest();
  };

  // Handle delete chat
  const handleDeleteClick = (chatId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    deleteChat(chatId);
  };

  // Handle personalized suggestion click
  const onPersonalizedSuggestion = (suggestion: PersonalizedSuggestion) => {
    const queryText = handlePersonalizedSuggestion(suggestion);
    setInput(queryText);
  };

  // ✅ NEW: Handle smart suggestion click
  const onSmartSuggestion = (suggestion: SmartSuggestion) => {
    console.log("ChatContainer: Smart suggestion clicked:", suggestion.action);
    handleSmartSuggestion(suggestion);
  };

  if (!userId) {
    return (
      <div className="flex h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-6 relative">
            <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
            <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center">
              <div className="w-4 h-4 bg-blue-600 rounded-full animate-pulse"></div>
            </div>
          </div>
          <h3 className="text-xl font-semibold text-slate-700 mb-2">Loading MicroNote AI</h3>
          <p className="text-slate-500">Initializing your AI assistant...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen">
      {/* Chat History Sidebar */}
      <ChatHistorySidebar
        showChatHistory={showChatHistory}
        setShowChatHistory={setShowChatHistory}
        chatSessions={chatSessions}
        currentChatId={currentChatId}
        userStats={userStats}
        memoryContext={memoryContext}
        isDeleting={isDeleting}
        onStartNewChat={startNewChat}
        onLoadChatHistory={loadChatHistory}
        onDeleteChat={handleDeleteClick}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-white/80 backdrop-blur-sm">
        {/* Header */}
        <ChatHeader
          waitingForApproval={waitingForApproval}
          memoryContext={memoryContext}
        />

        {/* Messages Area */}
        <div className="flex-1 relative">
          <ChatMessages
            messages={messages}
            memoryContext={memoryContext}
            showMemoryPanel={true}
            setShowMemoryPanel={() => {}}
            onPersonalizedSuggestion={onPersonalizedSuggestion}           
            isLoading={isLoading}
            waitingForApproval={waitingForApproval}
            // ✅ NEW: Pass smart suggestion props
            actionLoading={actionLoading}
            onSmartSuggestion={onSmartSuggestion}
          />
        </div>

        {/* Input Area - Enhanced with pause support */}
        <div className="border-t border-slate-200/60 bg-white/90 backdrop-blur-sm">
          <ChatInput
            input={input}
            setInput={setInput}
            onSend={onSend}
            onPause={onPause}
            isLoading={isLoading}
            waitingForApproval={waitingForApproval}
            currentChatId={currentChatId}
            memoryContext={memoryContext}
            showMemoryPanel={true}
            setShowMemoryPanel={() => {}}
            chatMode={chatMode}
            setChatMode={setChatMode}
          />
        </div>

        {/* ✅ NEW: Action Status Indicator (Optional Enhancement) */}
        {actionLoading.isLoading && (
          <div className="absolute bottom-4 right-4 z-30">
            <div className="bg-blue-600 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 animate-pulse">
              <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
              <span className="text-sm font-medium">
                {actionLoading.action === "create_note" && "Creating Note..."}
                {actionLoading.action === "extract_atoms" && "Extracting Atoms..."}
                {actionLoading.action === "show_details" && "Generating Details..."}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};