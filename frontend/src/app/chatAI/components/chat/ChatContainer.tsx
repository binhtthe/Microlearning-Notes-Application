// components/chat/ChatContainer.tsx - REDESIGNED VERSION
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
      {/* Chat History Sidebar - Redesigned */}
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

      {/* Main Chat Area - New Layout */}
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
            onQuickReply={handleQuickReply}
            isLoading={isLoading}
            waitingForApproval={waitingForApproval}
          />
        </div>

        {/* Input Area - Keep Original Form */}
        <div className="border-t border-slate-200/60 bg-white/90 backdrop-blur-sm">
          <ChatInput
            input={input}
            setInput={setInput}
            onSend={onSend}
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
      </div>
    </div>
  );
};