/**
 * Enhanced Chat Modal Component
 * 
 * Professional full-screen chat interface with modern design and smooth animations.
 * Integrates all enhanced components for a premium chat experience.
 */

import React, { useRef, useEffect } from 'react';
import {
  View,
  Modal,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Animated,
  StatusBar,
  SafeAreaView,
  Dimensions,
  Text,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Shadows } from '@/src/constants/Colors';
import { ChatMessage, ChatMode, MemoryContext, PersonalizedSuggestion, SmartSuggestion } from '@/src/types/aiChat';

// Enhanced components
import { EnhancedChatHeader } from './EnhancedChatHeader';
import { ChatMessages } from './ChatMessages';
import { EnhancedChatInput } from './EnhancedChatInput';
import { EnhancedChatModeSelector } from './EnhancedChatModeSelector';
import { EnhancedTypingIndicator } from './EnhancedTypingIndicator';
import { QuickReplies } from './QuickReplies';
import SmartSuggestions from './SmartSuggestions';

interface EnhancedChatModalProps {
  visible: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  inputValue: string;
  onInputChange: (text: string) => void;
  onSendMessage: () => void;
  isLoading: boolean;
  mode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  onNewChat: () => void;
  onClearMessages?: () => void;
  onChatHistory?: () => void;
  isHistoryPanelVisible?: boolean;
  currentSessionId?: string | null;
  memoryContext?: MemoryContext | null;
  onPersonalizedSuggestion?: (suggestion: PersonalizedSuggestion) => void;
  onSmartSuggestionPress?: (suggestion: SmartSuggestion) => void;
  onQuickReply?: (text: string, action: string) => void;
  // Props for controlling initial suggestions display
  hasShownInitialSuggestions?: boolean;
  hasUserInteracted?: boolean;
}

export function EnhancedChatModal({
  visible,
  onClose,
  messages,
  inputValue,
  onInputChange,
  onSendMessage,
  isLoading,
  mode,
  onModeChange,
  onNewChat,
  onClearMessages,
  onChatHistory,
  isHistoryPanelVisible = false,
  currentSessionId,
  memoryContext,
  onPersonalizedSuggestion,
  onSmartSuggestionPress,
  onQuickReply,
  hasShownInitialSuggestions = false,
  hasUserInteracted = false,
}: EnhancedChatModalProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');

  // Extract smart suggestions from the latest agent message
  const getLatestSmartSuggestions = () => {
    try {
      if (!messages || !Array.isArray(messages) || messages.length === 0) return [];

      // Find the latest agent message with smart suggestions
      for (let i = messages.length - 1; i >= 0; i--) {
        const message = messages[i];
        if (message && message.role === 'agent') {
          const smartSuggestions = Array.isArray(message.smart_suggestions) ? message.smart_suggestions : [];
          const followUpSuggestions = Array.isArray(message.memory_context?.follow_up_suggestions)
            ? message.memory_context.follow_up_suggestions
            : [];

          const allSuggestions = [...smartSuggestions, ...followUpSuggestions];

          // Filter out invalid suggestions
          return allSuggestions.filter(suggestion =>
            suggestion &&
            typeof suggestion === 'object' &&
            suggestion.text &&
            typeof suggestion.text === 'string' &&
            suggestion.action &&
            typeof suggestion.action === 'string'
          );
        }
      }
      return [];
    } catch (error) {
      console.error('Error getting smart suggestions:', error);
      return [];
    }
  };

  const latestSmartSuggestions = getLatestSmartSuggestions();

  // Animation values
  const slideAnim = useRef(new Animated.Value(0)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  // Animate modal entrance/exit
  useEffect(() => {
    if (visible) {
      // Entrance animation
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      // Exit animation
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  /**
   * Get slide transform
   */
  const getSlideTransform = () => {
    return slideAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [50, 0],
    });
  };

  // ✅ TEMPORARY: Simple test modal to debug visibility issue
  if (visible) {
    console.log('[EnhancedChatModal] About to render Modal with visible=true');
  }

  // ✅ Use absolute positioned overlay instead of Modal (fixes Android Modal issues)
  if (!visible) {
    return null;
  }

  return (
    <View style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 9999,
      elevation: 9999,
    }}>
      <StatusBar barStyle="light-content" backgroundColor="rgba(0,0,0,0.5)" />

      {/* Overlay background */}
      <Animated.View style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: 'rgba(0,0,0,0.7)',
          opacity: overlayOpacity
        }
      ]} />

      {/* Chat content */}
      <Animated.View style={[
        styles.modalContainer,
        {
          transform: [
            { translateY: getSlideTransform() },
            { scale: slideAnim }
          ],
          opacity: 1, // Keep full opacity since panel overlays from top
          pointerEvents: isHistoryPanelVisible ? 'none' : 'auto', // Disable interactions when panel is visible
        }
      ]}>
        <SafeAreaView style={styles.safeArea}>
          <LinearGradient
            colors={[backgroundColor, currentColors.backgroundSecondary]}
            style={styles.contentContainer}
          >
            {/* Header */}
            <EnhancedChatHeader
              onClose={onClose}
              onChatHistory={onChatHistory}
              onNewChat={onNewChat}
              isLoading={isLoading}
            />

            {/* Messages area */}
            <KeyboardAvoidingView
              style={styles.keyboardAvoidingView}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
            >
              <View style={styles.messagesContainer}>
                <ChatMessages
                  messages={messages}
                  isLoading={isLoading}
                  error={null}
                  onRetry={() => {}}
                  memoryContext={memoryContext}
                  onPersonalizedSuggestion={onPersonalizedSuggestion}
                  onSmartSuggestionPress={onSmartSuggestionPress}
                  onQuickReply={onQuickReply}
                />
              </View>

              {/* Quick Replies */}
              {!isLoading && messages.length > 0 && (mode === 'ask' || mode === 'research') && (
                <QuickReplies
                  quickReplies={[]}
                  onQuickReply={onQuickReply || (() => {})}
                  chatMode={mode}
                  isLoading={isLoading}
                  showInitialSuggestions={!hasShownInitialSuggestions}
                  hasUserInteracted={hasUserInteracted}
                />
              )}

              {/* Smart Suggestions - displayed above input like QuickReplies */}
              {!isLoading &&
               Array.isArray(latestSmartSuggestions) &&
               latestSmartSuggestions.length > 0 &&
               onSmartSuggestionPress && (
                <SmartSuggestions
                  suggestions={latestSmartSuggestions}
                  onSuggestionPress={onSmartSuggestionPress}
                  isLoading={isLoading}
                />
              )}

              {/* Input area */}
              <View style={styles.inputContainer}>
                <LinearGradient
                  colors={[
                    'rgba(255,255,255,0.95)',
                    'rgba(255,255,255,0.98)'
                  ]}
                  style={styles.inputBackground}
                >
                  <EnhancedChatInput
                    value={inputValue}
                    onChangeText={onInputChange}
                    onSend={onSendMessage}
                    isLoading={isLoading}
                    placeholder={
                      mode === 'ask'
                        ? 'Ask about your notes and learning...'
                        : 'What would you like to research?'
                    }
                    maxLength={1000}
                    mode={mode}
                    onModeChange={onModeChange}
                  />
                </LinearGradient>
              </View>
            </KeyboardAvoidingView>
          </LinearGradient>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

const { height: screenHeight } = Dimensions.get('window');

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    zIndex: 2,
    width: '100%',
  },
  safeArea: {
    height: screenHeight * 0.75,
    backgroundColor: 'transparent',
    width: '100%',
  },
  contentContainer: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
    width: '100%',
    ...Shadows.lg,
  },
  modeSelectorContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
  },
  inputContainer: {
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
  },
  inputBackground: {
    paddingBottom: Platform.OS === 'ios' ? 0 : 16,
  },
});
