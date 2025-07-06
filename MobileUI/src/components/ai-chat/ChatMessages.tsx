/**
 * Chat Messages Component
 * 
 * Scrollable container for displaying chat messages with proper styling and animations.
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { ChatMessage } from '@/src/types/aiChat';
import { MessageBubble } from './MessageBubble';
import { TypingIndicator } from './TypingIndicator';

interface ChatMessagesProps {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function ChatMessages({
  messages,
  isLoading,
  error,
  onRetry,
}: ChatMessagesProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const errorColor = useThemeColor({ light: '#DC2626', dark: '#EF4444' }, 'destructive');

  // Ref for auto-scrolling
  const scrollViewRef = useRef<ScrollView>(null);

  /**
   * Auto-scroll to bottom when new messages arrive
   */
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  /**
   * Render empty state
   */
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <Ionicons name="chatbubble-outline" size={48} color={mutedColor} />
      </View>
      <Text style={[styles.emptyTitle, { color: textColor }]}>
        Start a conversation
      </Text>
      <Text style={[styles.emptySubtitle, { color: mutedColor }]}>
        Ask me anything about your notes and study materials
      </Text>
    </View>
  );

  /**
   * Render error state
   */
  const renderError = () => (
    <View style={styles.errorContainer}>
      <View style={[styles.errorBubble, { backgroundColor: errorColor + '15' }]}>
        <View style={styles.errorHeader}>
          <Ionicons name="warning" size={16} color={errorColor} />
          <Text style={[styles.errorTitle, { color: errorColor }]}>
            Connection Error
          </Text>
        </View>
        <Text style={[styles.errorMessage, { color: textColor }]}>
          {error}
        </Text>
        <TouchableOpacity
          style={[styles.retryButton, { borderColor: errorColor }]}
          onPress={onRetry}
        >
          <Ionicons name="refresh" size={14} color={errorColor} />
          <Text style={[styles.retryText, { color: errorColor }]}>
            Try Again
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor }]}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Empty state */}
        {messages.length === 0 && renderEmptyState()}

        {/* Messages */}
        {messages.map((message, index) => (
          <MessageBubble
            key={message.id}
            message={message}
            isFirst={index === 0}
            isLast={index === messages.length - 1}
          />
        ))}

        {/* Typing indicator */}
        {isLoading && (
          <View style={styles.typingContainer}>
            <TypingIndicator />
          </View>
        )}

        {/* Error display */}
        {error && renderError()}

        {/* Bottom spacing for keyboard */}
        <View style={styles.bottomSpacing} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIconContainer: {
    marginBottom: 16,
    opacity: 0.6,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  typingContainer: {
    marginVertical: 8,
  },
  errorContainer: {
    marginVertical: 8,
  },
  errorBubble: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DC2626',
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  errorMessage: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  retryText: {
    fontSize: 12,
    fontWeight: '600',
  },
  bottomSpacing: {
    height: 20,
  },
});
