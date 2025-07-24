/**
 * Enhanced Chat Input Component
 * 
 * Professional text input with modern design, animations, and improved UX.
 * Features: gradient send button, smooth animations, better keyboard handling.
 */

import React, { forwardRef, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Text,
  ActivityIndicator,
  Animated,
  Pressable,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Shadows, Typography } from '@/src/constants/Colors';
import { EnhancedChatModeSelector } from './EnhancedChatModeSelector';
import { ChatMode } from '@/src/types/aiChat';

interface EnhancedChatInputProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  isLoading: boolean;
  placeholder?: string;
  maxLength?: number;
  mode: ChatMode | null;
  onModeChange: (mode: ChatMode | null) => void;
  isLoadingMode?: boolean;
}

export const EnhancedChatInput = forwardRef<TextInput, EnhancedChatInputProps>(({
  value,
  onChangeText,
  onSend,
  isLoading,
  placeholder = 'Type your message...',
  maxLength = 1000,
  mode,
  onModeChange,
  isLoadingMode = false,
}, ref) => {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const borderColor = useThemeColor({ light: '#E5E5E7', dark: '#38383A' }, 'border');

  // Animation values
  // const sendButtonScale = useRef(new Animated.Value(1)).current;
  const inputFocusAnim = useRef(new Animated.Value(0)).current;
  const counterOpacity = useRef(new Animated.Value(0)).current;

  const canSend = value.trim().length > 0 && !isLoading;
  const isNearLimit = value.length > maxLength * 0.8;
  const isOverLimit = value.length > maxLength;

  // Animate counter visibility
  useEffect(() => {
    Animated.timing(counterOpacity, {
      toValue: isNearLimit ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [isNearLimit]);

  /**
   * Handle send button press with haptic feedback
   */
  const handleSend = () => {
    if (canSend) {
      // Add haptic feedback
      if (Platform.OS === 'ios') {
        const { impactAsync, ImpactFeedbackStyle } = require('expo-haptics');
        impactAsync(ImpactFeedbackStyle.Light);
      }
      onSend();
    }
  };

  return (
    <View style={styles.container}>
      {/* Text input ở trên */}
      <Animated.View style={[
        styles.inputContainer,
        {
          backgroundColor,
          borderColor: borderColor,
          ...Shadows.md,
          flexDirection: 'column',
          alignItems: 'stretch',
          paddingTop: 8,
          paddingBottom: 12,
        }
      ]}>
        <TextInput
          ref={ref}
          style={[
            styles.textInput,
            { color: textColor },
            Typography.body,
            { minHeight: 32, maxHeight: 64,
              fontSize: value.length === 0 ? 10 : 12,
              lineHeight: 16,
              fontStyle: value.length === 0 ? 'italic' : 'normal' },
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={
            mode === 'ask'
              ? 'Ask me about your notes, atoms, or learning progress'
              : mode === 'research'
                ? 'Research topics, find sources, create notes'
                : 'Type your message...'
          }
          placeholderTextColor={mutedColor}
          multiline
          maxLength={maxLength}
          textAlignVertical="top"
          returnKeyType="send"
          onSubmitEditing={handleSend}
        />
        {/* Hàng icon dưới - với padding để tránh overflow và giữ trong container */}
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 28, // reduced from 36
          marginTop: -8,
          marginLeft: -8,
          paddingLeft: 8,
          paddingRight: 0,
          paddingHorizontal: 12,
          overflow: 'hidden',
        }}>
          {/* 2 icon mode sát trái */}
          <EnhancedChatModeSelector
            currentMode={mode}
            onModeChange={onModeChange}
            disabled={isLoading || isLoadingMode}
            size="small"
          />
          {/* Nút gửi tròn sát phải, không còn absolute, căn giữa dọc */}
          <View style={styles.sendButtonContainerSmall}>
            <Pressable
              style={({ pressed }) => [
                styles.sendButtonSmall,
                { opacity: pressed ? 0.9 : 1 }
              ]}
              onPress={handleSend}
              disabled={!canSend}
              android_ripple={{ color: 'rgba(255,255,255,0.3)', borderless: true }}
            >
              <LinearGradient
                colors={canSend ? currentColors.gradientPurple : [currentColors.backgroundSecondary, currentColors.backgroundSecondary]}
                style={[styles.sendButtonGradientSmall, { width: 24, height: 24, borderRadius: 12 }]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                {canSend ? (
                  <Ionicons
                    name="arrow-up"
                    size={14}
                    color="#FFFFFF"
                    style={styles.sendIconSmall}
                  />
                ) : (
                  <Ionicons
                    name="arrow-up"
                    size={14}
                    color={mutedColor}
                    style={styles.sendIconSmall}
                  />
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </View>
  );
});

EnhancedChatInput.displayName = 'EnhancedChatInput';

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: 'transparent',
  },
  counterContainer: {
    alignItems: 'flex-end',
    marginBottom: 4,
  },
  counterText: {
    ...Typography.caption,
    fontSize: 11,
    fontWeight: '500',
  },
  inputContainer: {
    flexDirection: 'column',
    alignItems: 'stretch',
    borderWidth: 0,
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingVertical: 8,
    paddingTop: 8,
    paddingBottom: 12,
    minHeight: 70,
    maxHeight: 140,
    gap: 0,
    overflow: 'hidden',
    backgroundColor: 'white',
  },
  inputWrapper: {
    flex: 1,
    position: 'relative',
  },
  textInput: {
    flex: 1,
    minHeight: 24,
    maxHeight: 64,
    paddingVertical: 0,
    fontSize: 12,
    lineHeight: 16,
  },
  inlineCounter: {
    position: 'absolute',
    bottom: -2,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.05)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  sendButtonContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  sendButton: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E5E7',
  },
  sendButtonGradient: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendIcon: {
    // No margin, perfectly centered
  },
  loadingButton: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E5E7',
  },
  loadingButtonGradient: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Small variants for compact mode
  sendButtonContainerSmall: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2,
  },
  sendButtonSmall: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E5E7',
  },
  sendButtonGradientSmall: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendIconSmall: {
    // No margin, perfectly centered
  },
  loadingButtonSmall: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E5E7',
  },
});
