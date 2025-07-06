/**
 * Chat Header Component
 * 
 * Header component for the AI chat interface with title, actions, and status indicators.
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { currentColors } from '@/src/constants/Colors';

interface ChatHeaderProps {
  onClose: () => void;
  onNewChat: () => void;
  onClearMessages: () => void;
  isLoading: boolean;
  messageCount: number;
}

export function ChatHeader({
  onClose,
  onNewChat,
  onClearMessages,
  isLoading,
  messageCount,
}: ChatHeaderProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = useThemeColor({}, 'tint');

  return (
    <View style={[styles.container, { backgroundColor }]}>
      {/* Left side - Close button */}
      <TouchableOpacity
        style={styles.actionButton}
        onPress={onClose}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Ionicons name="close" size={24} color={textColor} />
      </TouchableOpacity>

      {/* Center - Title and status */}
      <View style={styles.centerContainer}>
        <View style={styles.titleContainer}>
          <Text style={[styles.title, { color: textColor }]}>
            AI Assistant
          </Text>
          <View style={styles.aiIndicator}>
            <View style={[styles.aiDot, { backgroundColor: primaryColor }]} />
            <Text style={[styles.aiText, { color: primaryColor }]}>AI</Text>
          </View>
        </View>
        
        {/* Status indicator */}
        <View style={styles.statusContainer}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={primaryColor} />
              <Text style={[styles.statusText, { color: mutedColor }]}>
                Thinking...
              </Text>
            </View>
          ) : (
            <Text style={[styles.statusText, { color: mutedColor }]}>
              {messageCount > 1 ? `${messageCount - 1} messages` : 'Ready to help'}
            </Text>
          )}
        </View>
      </View>

      {/* Right side - Action buttons */}
      <View style={styles.rightActions}>
        {/* Clear messages button */}
        {messageCount > 1 && (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={onClearMessages}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="refresh" size={20} color={mutedColor} />
          </TouchableOpacity>
        )}

        {/* New chat button */}
        <TouchableOpacity
          style={styles.actionButton}
          onPress={onNewChat}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="add" size={22} color={mutedColor} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E7',
    minHeight: 60,
  },
  actionButton: {
    padding: 8,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  aiIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: currentColors.primaryLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    gap: 4,
  },
  aiDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  aiText: {
    fontSize: 10,
    fontWeight: '600',
  },
  statusContainer: {
    marginTop: 2,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusText: {
    fontSize: 12,
    textAlign: 'center',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
