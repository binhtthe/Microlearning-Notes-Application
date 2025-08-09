/**
 * Enhanced Message Bubble Component
 *
 * Professional message bubble with modern design, animations, and improved UX.
 * Features: gradient backgrounds, subtle shadows, smooth animations, and better typography.
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AntDesign from '@expo/vector-icons/AntDesign';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/src/hooks';
import { ChatMessage, SmartSuggestion } from '@/src/types/aiChat';
import { currentColors, Shadows, Typography } from '@/src/constants/Colors';


interface MessageBubbleProps {
  message: ChatMessage;
  isFirst: boolean;
  isLast: boolean;
  onLongPress?: () => void;
  onSmartSuggestionPress?: (suggestion: SmartSuggestion) => void;
}

export function MessageBubble({ message, isFirst, isLast, onLongPress, onSmartSuggestionPress }: MessageBubbleProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const cardColor = useThemeColor({}, 'card');

  // Animation values
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  const isUser = message.role === 'user';
  const isAgent = message.role === 'agent';
  const isError = message.role === 'error';
  const isSystem = message.role === 'system';

  // Debug logging for suggestions (can be removed in production)
  if (isAgent && __DEV__) {
    console.log('🔍 MessageBubble Debug:', {
      messageId: message.message_id,
      hasSmartSuggestions: !!message.smart_suggestions,
      smartSuggestionsCount: message.smart_suggestions?.length || 0,
      hasMemoryContext: !!message.memory_context,
      hasFollowUpSuggestions: !!message.memory_context?.follow_up_suggestions,
      followUpCount: message.memory_context?.follow_up_suggestions?.length || 0,
      hasHandler: !!onSmartSuggestionPress
    });
  }

  // Entrance animation
  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  /**
   * Get bubble style based on message role with enhanced design
   */
  const getBubbleStyle = () => {
    const baseStyle = {
      ...Shadows.sm,
      borderRadius: 20,
    };

    if (isUser) {
      return {
        ...baseStyle,
        alignSelf: 'flex-end' as const,
        marginLeft: 60,
        borderBottomRightRadius: 6, // Tail effect
        backgroundColor: '#fff',
        borderColor: currentColors.border, // Sử dụng màu border giống AI
        borderWidth: 0.5, // Sử dụng độ dày giống AI
      };
    }

    if (isError) {
      return {
        ...baseStyle,
        backgroundColor: currentColors.errorLight,
        borderColor: currentColors.error,
        borderWidth: 1,
        alignSelf: 'flex-start' as const,
        marginRight: 60,
        borderBottomLeftRadius: 6,
      };
    }

    if (isSystem) {
      return {
        ...baseStyle,
        backgroundColor: currentColors.accent,
        alignSelf: 'center' as const,
        marginHorizontal: 40,
        borderRadius: 16,
      };
    }

    // Agent message (default)
    return {
      ...baseStyle,
      backgroundColor: cardColor,
      borderColor: currentColors.border,
      borderWidth: 0.5,
      alignSelf: 'flex-start' as const,
      marginRight: 0, // Sát trái
      borderBottomLeftRadius: 6, // Tail effect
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
   * Render enhanced avatar with gradient and better icons
   */
  const renderAvatar = () => {
    if (isUser) {
      return (
        <View style={[styles.avatar, styles.userAvatar, { backgroundColor: '#f3f4f6', borderWidth: 0, marginRight: 8 }]}> 
          <AntDesign name="user" size={20} color="black" />
        </View>
      );
    }

    if (isAgent) {
      return (
        <View style={[styles.avatar, styles.agentAvatar, { backgroundColor: '#f3f4f6' }]}> 
          <MaterialCommunityIcons name="robot-angry-outline" size={24} color="black" />
        </View>
      );
    }

    if (isError) {
      return (
        <View style={[styles.avatar, styles.errorAvatar]}>
          <Ionicons name="alert-circle" size={16} color={currentColors.error} />
        </View>
      );
    }

    return null;
  };

  return (
    <Animated.View style={[
      styles.container,
      isFirst && styles.firstMessage,
      isLast && styles.lastMessage,
      {
        transform: [{ scale: scaleAnim }],
        opacity: opacityAnim,
      }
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
        <Pressable
          style={[
            styles.bubble,
            getBubbleStyle(),
          ]}
          onLongPress={onLongPress}
          android_ripple={{ color: 'rgba(0,0,0,0.1)', borderless: false }}
        >
          <View style={styles.agentBubbleContent}>
            <Text style={[
              styles.messageText,
              { color: textColor },
              isSystem && styles.systemText,
            ]}>
              {message.content}
            </Text>
            {/* Error details */}
            {isError && message.error && !isUser && (
              <Text style={[styles.errorDetails, { color: mutedColor }]}> 
                {message.error}
              </Text>
            )}
          </View>
        </Pressable>

        {/* Avatar (for user messages) */}
        {isUser && (
          <View style={styles.userAvatarContainer}>
            {renderAvatar()}
          </View>
        )}
      </View>


    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  firstMessage: {
    paddingTop: 8,
  },
  lastMessage: {
    paddingBottom: 8,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'flex-start', // Đảm bảo luôn sát trái
  },
  userMessageRow: {
    justifyContent: 'flex-end',
  },
  avatarContainer: {
    marginLeft: 0, // Default for AI
    marginRight: 8,
    marginBottom: 4,
  },
  userAvatarContainer: {
    marginLeft: 6, // Dịch icon user sát hơn
    marginRight: 0,
    marginBottom: 4,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.xs,
  },
  userAvatar: {
    // Gradient applied via LinearGradient component
  },
  agentAvatar: {
    backgroundColor: '#f3f4f6',
  },
  agentAvatarEmoji: {
    fontSize: 16,
  },
  agentAvatarText: {
    fontSize: 12,
    fontWeight: '600',
    color: currentColors.primary,
  },
  errorAvatar: {
    backgroundColor: currentColors.errorLight,
  },
  bubble: {
    maxWidth: '75%',
    marginVertical: 2,
    overflow: 'hidden',
  },
  // userBubbleGradient removed; use agentBubbleContent for both
  agentBubbleContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    borderColor: '#f7f7fa',
    borderWidth: 0.5,
    shadowColor: 'transparent',
    elevation: 0,
  },
  messageText: {
    ...Typography.body,
    fontSize: 14, // Giữ nguyên size chữ
    lineHeight: 16, // Giảm lineHeight để giảm khoảng trắng giữa các dòng
  },
  systemText: {
    ...Typography.caption,
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  errorDetails: {
    ...Typography.caption,
    fontSize: 12,
    marginTop: 4,
    fontStyle: 'italic',
  },
  timestamp: {
    ...Typography.caption,
    fontSize: 11,
    marginTop: 4,
    textAlign: 'right',
  },
  userTimestamp: {
    ...Typography.caption,
    fontSize: 11,
    color: '#FFFFFF80',
  },
  messageFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  suggestionsContainer: {
    marginTop: 8,
    marginLeft: 48, // Align with message content (avatar width + margin)
    marginRight: 16,
  },
});
