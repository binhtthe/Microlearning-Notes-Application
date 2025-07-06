/**
 * Message Bubble Component
 * 
 * Individual message bubble component with different styles for user and agent messages.
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { ChatMessage } from '@/src/types/aiChat';
import { currentColors } from '@/src/constants/Colors';

interface MessageBubbleProps {
  message: ChatMessage;
  isFirst: boolean;
  isLast: boolean;
}

export function MessageBubble({ message, isFirst, isLast }: MessageBubbleProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const cardColor = useThemeColor({}, 'card');

  const isUser = message.role === 'user';
  const isAgent = message.role === 'agent';
  const isError = message.role === 'error';
  const isSystem = message.role === 'system';

  /**
   * Get bubble style based on message role
   */
  const getBubbleStyle = () => {
    if (isUser) {
      return {
        backgroundColor: currentColors.primary,
        alignSelf: 'flex-end' as const,
        marginLeft: 60,
      };
    }
    
    if (isError) {
      return {
        backgroundColor: '#DC2626' + '15',
        borderColor: '#DC2626',
        borderWidth: 1,
        alignSelf: 'flex-start' as const,
        marginRight: 60,
      };
    }
    
    if (isSystem) {
      return {
        backgroundColor: currentColors.accent,
        alignSelf: 'center' as const,
        marginHorizontal: 40,
      };
    }
    
    // Agent message (default)
    return {
      backgroundColor: cardColor,
      borderColor: currentColors.border,
      borderWidth: 1,
      alignSelf: 'flex-start' as const,
      marginRight: 60,
    };
  };

  /**
   * Get text color based on message role
   */
  const getTextColor = () => {
    if (isUser) {
      return '#FFFFFF';
    }
    
    if (isError) {
      return textColor;
    }
    
    return textColor;
  };

  /**
   * Format timestamp for display
   */
  const formatTime = (timestamp: Date) => {
    return timestamp.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  /**
   * Render message avatar/icon
   */
  const renderAvatar = () => {
    if (isUser) {
      return (
        <View style={[styles.avatar, styles.userAvatar]}>
          <Ionicons name="person" size={16} color="#FFFFFF" />
        </View>
      );
    }
    
    if (isAgent) {
      return (
        <View style={[styles.avatar, styles.agentAvatar]}>
          <Text style={styles.agentAvatarText}>AI</Text>
        </View>
      );
    }
    
    if (isError) {
      return (
        <View style={[styles.avatar, styles.errorAvatar]}>
          <Ionicons name="warning" size={16} color="#DC2626" />
        </View>
      );
    }
    
    return null;
  };

  return (
    <View style={[
      styles.container,
      isFirst && styles.firstMessage,
      isLast && styles.lastMessage,
    ]}>
      {/* Message row */}
      <View style={[
        styles.messageRow,
        isUser && styles.userMessageRow,
      ]}>
        {/* Avatar (for non-user messages) */}
        {!isUser && (
          <View style={styles.avatarContainer}>
            {renderAvatar()}
          </View>
        )}

        {/* Message bubble */}
        <View style={[
          styles.bubble,
          getBubbleStyle(),
        ]}>
          {/* Message content */}
          <Text style={[
            styles.messageText,
            { color: getTextColor() },
            isSystem && styles.systemText,
          ]}>
            {message.content}
          </Text>

          {/* Error details */}
          {isError && message.error && (
            <Text style={[styles.errorDetails, { color: mutedColor }]}>
              {message.error}
            </Text>
          )}

          {/* Timestamp */}
          <Text style={[
            styles.timestamp,
            { color: isUser ? '#FFFFFF80' : mutedColor },
          ]}>
            {formatTime(message.timestamp)}
          </Text>
        </View>

        {/* Avatar (for user messages) */}
        {isUser && (
          <View style={styles.avatarContainer}>
            {renderAvatar()}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
  },
  firstMessage: {
    marginTop: 8,
  },
  lastMessage: {
    marginBottom: 8,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  userMessageRow: {
    flexDirection: 'row-reverse',
  },
  avatarContainer: {
    marginHorizontal: 8,
    marginBottom: 4,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatar: {
    backgroundColor: currentColors.primary,
  },
  agentAvatar: {
    backgroundColor: currentColors.primaryLight,
    borderWidth: 1,
    borderColor: currentColors.primary,
  },
  agentAvatarText: {
    fontSize: 10,
    fontWeight: '600',
    color: currentColors.primary,
  },
  errorAvatar: {
    backgroundColor: '#DC2626' + '15',
    borderWidth: 1,
    borderColor: '#DC2626',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    minWidth: 60,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  systemText: {
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  errorDetails: {
    fontSize: 12,
    marginTop: 4,
    fontStyle: 'italic',
  },
  timestamp: {
    fontSize: 11,
    marginTop: 6,
    textAlign: 'right',
  },
});
