/**
 * AI Chat Modal Component
 * 
 * Main modal component for the AI Agent chat interface.
 * Provides a full-screen chat experience optimized for mobile devices.
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Modal,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { useThemeColor } from '@/src/hooks';
import { ChatHeader } from './ChatHeader';
import { ChatMessages } from './ChatMessages';
import { ChatInput } from './ChatInput';
import { ChatModeSelector } from './ChatModeSelector';
import { useAIChat } from '@/src/hooks/useAIChat';

interface ChatModalProps {
  visible: boolean;
  onClose: () => void;
}

export function ChatModal({ visible, onClose }: ChatModalProps) {
  const {
    chatState,
    sendMessage,
    updateInputText,
    changeChatMode,
    clearMessages,
    startNewSession,
    clearError,
  } = useAIChat();

  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');

  // Refs for managing focus and scroll
  const inputRef = useRef<any>(null);

  /**
   * Handle sending a message
   */
  const handleSendMessage = async () => {
    if (chatState.inputText.trim() && !chatState.isLoading) {
      await sendMessage(chatState.inputText);
    }
  };

  /**
   * Handle modal close
   */
  const handleClose = () => {
    clearError();
    onClose();
  };

  /**
   * Handle starting a new chat session
   */
  const handleNewChat = () => {
    startNewSession();
  };

  /**
   * Handle clearing current messages
   */
  const handleClearMessages = () => {
    clearMessages();
  };

  /**
   * Focus input when modal opens
   */
  useEffect(() => {
    if (visible && inputRef.current) {
      // Small delay to ensure modal is fully rendered
      setTimeout(() => {
        inputRef.current?.focus();
      }, 300);
    }
  }, [visible]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        <StatusBar barStyle="dark-content" backgroundColor={backgroundColor} />
        
        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          {/* Chat Header */}
          <ChatHeader
            onClose={handleClose}
            onNewChat={handleNewChat}
            onClearMessages={handleClearMessages}
            isLoading={chatState.isLoading}
            messageCount={chatState.messages.length}
          />

          {/* Chat Mode Selector */}
          <View style={[styles.modeSelectorContainer, { backgroundColor: cardColor }]}>
            <ChatModeSelector
              currentMode={chatState.chatMode}
              onModeChange={changeChatMode}
              disabled={chatState.isLoading}
            />
          </View>

          {/* Chat Messages */}
          <View style={styles.messagesContainer}>
            <ChatMessages
              messages={chatState.messages}
              isLoading={chatState.isLoading}
              error={chatState.error}
              onRetry={clearError}
            />
          </View>

          {/* Chat Input */}
          <View style={[styles.inputContainer, { backgroundColor: cardColor }]}>
            <ChatInput
              ref={inputRef}
              value={chatState.inputText}
              onChangeText={updateInputText}
              onSend={handleSendMessage}
              isLoading={chatState.isLoading}
              placeholder={
                chatState.chatMode === 'ask' 
                  ? 'Ask me anything about your notes...' 
                  : 'What would you like me to research?'
              }
              maxLength={1000}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  modeSelectorContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E7',
  },
  messagesContainer: {
    flex: 1,
  },
  inputContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E5E7',
  },
});
