// components/chat/ChatContainer.tsx - FIXED: Removed unused variables

"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "../../hooks/useAuth";
import { useChat } from "../../hooks/useChat";
import { ChatHeader } from "./ChatHeader";
import { ChatMessages } from "./ChatMessages";
import { ChatInput } from "./ChatInput";
import { ChatHistorySidebar } from "./ChatHistorySidebar";
import { PersonalizedSuggestion } from "../../types/chat.types";

export const ChatContainer: React.FC = () => {
  const { userId } = useAuth();
  const {
    currentChatId,
    // conversationId, // ✅ REMOVED: Unused variable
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
    handleQuickReply,
    handlePersonalizedSuggestion,
  } = useChat(userId);

  // UI States
  const [showChatHistory, setShowChatHistory] = useState(true);
  const [showMemoryPanel, setShowMemoryPanel] = useState(true);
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

  // Handle send message
  const onSend = async () => {
    if (!input.trim()) return;
    
    await handleSend(input);
    setInput("");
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

  if (!userId) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading authentication...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900">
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
      <div className="flex-1 flex flex-col bg-white">
        {/* Header */}
        <ChatHeader
          waitingForApproval={waitingForApproval}
          memoryContext={memoryContext}
        />

        {/* Messages */}
        <ChatMessages
          messages={messages}
          memoryContext={memoryContext}
          showMemoryPanel={showMemoryPanel}
          setShowMemoryPanel={setShowMemoryPanel}
          onPersonalizedSuggestion={onPersonalizedSuggestion}
          onQuickReply={handleQuickReply}
          isLoading={isLoading}
          waitingForApproval={waitingForApproval}
        />

        {/* Input */}
        <ChatInput
          input={input}
          setInput={setInput}
          onSend={onSend}
          isLoading={isLoading}
          waitingForApproval={waitingForApproval}
          currentChatId={currentChatId}
          memoryContext={memoryContext}
          showMemoryPanel={showMemoryPanel}
          setShowMemoryPanel={setShowMemoryPanel}
          chatMode={chatMode}
          setChatMode={setChatMode}
        />
      </div>
    </div>
  );
};