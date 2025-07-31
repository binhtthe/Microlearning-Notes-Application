/**
 * Enhanced Chat Modal Wrapper
 * 
 * Compatibility wrapper that bridges the existing useAIChat hook with the enhanced chat modal.
 * This allows seamless integration of enhanced components with the current mobile app architecture.
 */

import React, { useState, useEffect } from 'react';
import { EnhancedChatModal } from './EnhancedChatModal';
import { ChatHistoryPanel } from './ChatHistoryPanel';
import { ChatErrorBoundary } from './ChatErrorBoundary';
import { useAIChat } from '@/src/hooks/useAIChat';
import { ChatMode } from '@/src/types/aiChat';


interface EnhancedChatModalWrapperProps {
  visible: boolean;
  onClose: () => void;
}

function EnhancedChatModalWrapperInner({
  visible,
  onClose
}: EnhancedChatModalWrapperProps) {
  // Component rendering

  const {
    chatState,
    sessions,
    sendMessage,
    updateInputText,
    changeChatMode,
    clearMessages,
    startNewSession,
    loadSession,
    deleteSession,
    handlePersonalizedSuggestion,
    handleSmartSuggestion,
    handleQuickReply,
    openChat,
    hasShownInitialSuggestions,
    hasUserInteracted,
  } = useAIChat();

  // Initialize chat when modal becomes visible
  useEffect(() => {
    if (visible) {
      openChat();
    } else {
      // Reset chat history panel when modal closes
      setShowChatHistory(false);
    }
  }, [visible, openChat]);

  // Chat state management

  // State for chat history modal
  const [showChatHistory, setShowChatHistory] = useState(false);
  
  // Debug: Track showChatHistory state changes
  React.useEffect(() => {
    console.log('[EnhancedChatModalWrapper] showChatHistory state changed to:', showChatHistory);
  }, [showChatHistory]);



  /**
   * Handle sending a message
   */
  const handleSendMessage = () => {
    if (chatState.inputText.trim()) {
      sendMessage(chatState.inputText.trim());
    }
  };

  /**
   * Handle input text change
   */
  const handleInputChange = (text: string) => {
    updateInputText(text);
  };

  /**
   * Handle mode change
   */
  const handleModeChange = (mode: ChatMode) => {
    changeChatMode(mode);
  };

  /**
   * Handle new chat
   */
  const handleNewChat = () => {
    startNewSession();
    // Close the history panel to show the new chat
    setShowChatHistory(false);
  };

  /**
   * Handle clear messages
   */
  const handleClearMessages = () => {
    clearMessages();
  };

  /**
   * Handle chat history
   */
  const handleChatHistory = () => {
    try {
      console.log('[EnhancedChatModalWrapper] handleChatHistory called - setting showChatHistory to true');
      setShowChatHistory(true);
    } catch (error) {
      console.error('[EnhancedChatModalWrapper] Error in handleChatHistory:', error);
    }
  };

  /**
   * Handle load chat history
   */
  const handleLoadChatHistory = async (sessionId: string) => {
    await loadSession(sessionId);
    setShowChatHistory(false);
  };

  /**
   * Handle delete chat
   */
  const handleDeleteChat = async (sessionId: string) => {
    await deleteSession(sessionId);
  };

  // Convert mobile ChatSession to the format expected by ChatHistoryModal
  // ✅ Following frontend pattern: Simple, direct conversion
  const convertedSessions = React.useMemo(() => {
    // Since ChatHistoryPanel now handles both formats, pass sessions directly
    return sessions || [];
  }, [sessions]);

  // ✅ Following frontend pattern: Clean, simple rendering
  return (
    <>
      <EnhancedChatModal
        visible={visible}
        onClose={onClose}
        messages={chatState.messages || []}
        inputValue={chatState.inputText || ''}
        onInputChange={handleInputChange}
        onSendMessage={handleSendMessage}
        isLoading={chatState.isLoading || false}
        mode={chatState.chatMode}
        onModeChange={handleModeChange}
        onNewChat={handleNewChat}
        onClearMessages={handleClearMessages}
        onChatHistory={handleChatHistory}
        isHistoryPanelVisible={showChatHistory}
        currentSessionId={chatState.currentSessionId}
        memoryContext={chatState.memoryContext}
        onPersonalizedSuggestion={handlePersonalizedSuggestion}
        onSmartSuggestionPress={handleSmartSuggestion}
        onQuickReply={handleQuickReply}
        hasShownInitialSuggestions={hasShownInitialSuggestions}
        hasUserInteracted={hasUserInteracted}
      />

      <ChatHistoryPanel
        visible={showChatHistory}
        onClose={() => setShowChatHistory(false)}
        chatSessions={convertedSessions}
        currentChatId={chatState.currentSessionId || ''}
        onLoadChatHistory={handleLoadChatHistory}
        onDeleteChat={handleDeleteChat}
        onStartNewChat={handleNewChat}
      />


    </>
  );
}

export function EnhancedChatModalWrapper(props: EnhancedChatModalWrapperProps) {
  return (
    <ChatErrorBoundary>
      <EnhancedChatModalWrapperInner {...props} />
    </ChatErrorBoundary>
  );
}
