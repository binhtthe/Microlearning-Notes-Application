/**
 * Chat Input Component
 * 
 * Text input component for sending messages to the AI Agent.
 * Includes send button, character counter, and proper keyboard handling.
 */

import React, { forwardRef } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Text,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { currentColors } from '@/src/constants/Colors';

interface ChatInputProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  isLoading: boolean;
  placeholder?: string;
  maxLength?: number;
}

export const ChatInput = forwardRef<TextInput, ChatInputProps>(({
  value,
  onChangeText,
  onSend,
  isLoading,
  placeholder = 'Type your message...',
  maxLength = 1000,
}, ref) => {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const borderColor = useThemeColor({ light: '#E5E5E7', dark: '#38383A' }, 'border');

  const canSend = value.trim().length > 0 && !isLoading;
  const isNearLimit = value.length > maxLength * 0.8;
  const isOverLimit = value.length > maxLength;

  /**
   * Handle send button press
   */
  const handleSend = () => {
    if (canSend && !isOverLimit) {
      onSend();
    }
  };

  /**
   * Handle text change with length validation
   */
  const handleTextChange = (text: string) => {
    if (text.length <= maxLength) {
      onChangeText(text);
    }
  };

  return (
    <View style={styles.container}>
      {/* Character counter (shown when near limit) */}
      {isNearLimit && (
        <View style={styles.counterContainer}>
          <Text style={[
            styles.counterText,
            { color: isOverLimit ? '#DC2626' : mutedColor }
          ]}>
            {value.length}/{maxLength}
          </Text>
        </View>
      )}

      {/* Input row */}
      <View style={styles.inputRow}>
        {/* Text input */}
        <View style={[
          styles.inputContainer,
          { 
            backgroundColor,
            borderColor: isOverLimit ? '#DC2626' : borderColor,
          }
        ]}>
          <TextInput
            ref={ref}
            style={[styles.textInput, { color: textColor }]}
            value={value}
            onChangeText={handleTextChange}
            placeholder={placeholder}
            placeholderTextColor={mutedColor}
            multiline
            maxLength={maxLength}
            returnKeyType="send"
            onSubmitEditing={handleSend}
            blurOnSubmit={false}
            textAlignVertical="top"
          />
        </View>

        {/* Send button */}
        <TouchableOpacity
          style={[
            styles.sendButton,
            {
              backgroundColor: canSend && !isOverLimit 
                ? currentColors.primary 
                : mutedColor + '40',
            }
          ]}
          onPress={handleSend}
          disabled={!canSend || isOverLimit}
          activeOpacity={0.7}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons 
              name="send" 
              size={18} 
              color="#FFFFFF" 
            />
          )}
        </TouchableOpacity>
      </View>

      {/* Error message for over limit */}
      {isOverLimit && (
        <View style={styles.errorContainer}>
          <Ionicons name="warning" size={14} color="#DC2626" />
          <Text style={[styles.errorText, { color: '#DC2626' }]}>
            Message is too long. Please shorten it.
          </Text>
        </View>
      )}
    </View>
  );
});

ChatInput.displayName = 'ChatInput';

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  counterContainer: {
    alignItems: 'flex-end',
  },
  counterText: {
    fontSize: 12,
    fontWeight: '500',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  inputContainer: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 44,
    maxHeight: 120,
  },
  textInput: {
    fontSize: 16,
    lineHeight: 20,
    minHeight: 20,
    maxHeight: 96,
    textAlignVertical: 'top',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  errorText: {
    fontSize: 12,
    flex: 1,
  },
});
