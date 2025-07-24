/**
 * Enhanced Chat Mode Selector Component
 * 
 * Professional toggle component with smooth animations, gradient backgrounds, and modern design.
 * Features: sliding indicator, haptic feedback, and improved visual states.
 */

import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Pressable,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/src/hooks';
import { ChatMode } from '@/src/types/aiChat';
import { currentColors, Shadows, Typography } from '@/src/constants/Colors';

interface EnhancedChatModeSelectorProps {
  currentMode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  disabled?: boolean;
  size?: 'small' | 'medium' | 'large';
}

export function EnhancedChatModeSelector({
  currentMode,
  onModeChange,
  disabled = false,
  size = 'medium',
}: EnhancedChatModeSelectorProps) {
  // Theme colors
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const backgroundColor = useThemeColor({}, 'background');

  // Animation values
  const slideAnim = useRef(new Animated.Value(currentMode === 'ask' ? 0 : 1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  // State: only show label and purple after user presses
  const [showLabel, setShowLabel] = useState(false);

  // Update slide animation when mode changes
  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: currentMode === 'ask' ? 0 : 1,
      tension: 120,
      friction: 8,
      useNativeDriver: false,
    }).start();
  }, [currentMode]);

  /**
   * Handle mode selection with haptic feedback
   */
  const handleModePress = async (mode: ChatMode) => {
    if (disabled || mode === currentMode) return;
    setShowLabel(true);

    // Add haptic feedback
    if (Platform.OS === 'ios') {
      try {
        const { impactAsync, ImpactFeedbackStyle } = require('expo-haptics');
        await impactAsync(ImpactFeedbackStyle.Light);
      } catch (error) {
        // Haptics not available
      }
    }

    // Scale animation for press feedback
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    onModeChange(mode);
  };

  /**
   * Get mode configuration
   */
  const getModeConfig = (mode: ChatMode) => {
    const configs = {
      ask: {
        icon: 'chat',
        label: 'Ask',
        description: 'Search your notes',
        color: currentColors.primary,
        gradient: currentColors.gradientPurple,
      },
      research: {
        icon: 'search',
        label: 'Research',
        description: 'Explore new topics',
        color: currentColors.secondary,
        gradient: currentColors.gradientPink,
      },
    };
    return configs[mode];
  };

  /**
   * Get size-based styles
   */
  const getSizeStyles = () => {
    const sizes = {
      small: {
        container: { height: 44, paddingHorizontal: 4, borderRadius: 22 },
        button: { paddingHorizontal: 16, paddingVertical: 10, minWidth: 80 },
        text: { fontSize: 13, fontWeight: '600' as const },
        icon: 16,
        description: { fontSize: 10 },
      },
      medium: {
        container: { height: 52, paddingHorizontal: 6, borderRadius: 26 },
        button: { paddingHorizontal: 20, paddingVertical: 12, minWidth: 100 },
        text: { fontSize: 15, fontWeight: '600' as const },
        icon: 18,
        description: { fontSize: 11 },
      },
      large: {
        container: { height: 60, paddingHorizontal: 8, borderRadius: 30 },
        button: { paddingHorizontal: 24, paddingVertical: 14, minWidth: 120 },
        text: { fontSize: 17, fontWeight: '600' as const },
        icon: 20,
        description: { fontSize: 12 },
      },
    };
    return sizes[size];
  };

  const sizeStyles = getSizeStyles();

  /**
   * Get sliding indicator position
   */
  const getIndicatorTranslateX = () => {
    const buttonWidth = sizeStyles.button.minWidth;
    return slideAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [4, buttonWidth + 4], // Dynamic based on button width with padding
    });
  };

  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 16 }}>
      {(['ask', 'research'] as ChatMode[]).map((mode, idx) => {
        const config = getModeConfig(mode);
        const isSelected = currentMode === mode;
        return (
          <Pressable
            key={mode}
            style={({ pressed }) => [
              showLabel && isSelected ? {
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 6, // reduced from 10
                height: 24, // reduced from 32
                borderRadius: 12, // reduced from 16
                backgroundColor: currentColors.primaryLight,
                borderWidth: 0,
                marginRight: idx === 0 ? 0 : 0,
                marginLeft: idx === 1 ? -2 : 0,
                opacity: pressed ? 0.8 : 1,
              } : {
                width: 24, // reduced from 32
                height: 24, // reduced from 32
                borderRadius: 12, // reduced from 16
                justifyContent: 'center',
                alignItems: 'center',
                borderWidth: 1,
                borderColor: currentColors.border,
                marginRight: idx === 0 ? 0 : 0,
                marginLeft: idx === 1 ? -2 : 0,
                opacity: pressed ? 0.7 : 1,
                backgroundColor: 'transparent',
              }
            ]}
            onPress={() => {
              setShowLabel(true);
              handleModePress(mode);
            }}
            disabled={disabled}
            android_ripple={{ color: 'rgba(0,0,0,0.08)', borderless: true }}
          >
            {mode === 'ask' ? (
              <Ionicons name="chatbubble-outline" size={14} color={showLabel && isSelected ? currentColors.primary : '#000'} />
            ) : (
              <Feather name="search" size={14} color={showLabel && isSelected ? currentColors.primary : '#000'} />
            )}
            {showLabel && isSelected && (
              <Text style={{ color: currentColors.primary, fontWeight: '600', marginLeft: 6, fontSize: 12 }}>
                {mode === 'ask' ? 'Ask' : 'Research'}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    alignItems: 'center',
    gap: 8,
  },
  selectorTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: currentColors.foregroundSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  container: {
    borderRadius: 24,
    position: 'relative',
    alignItems: 'center',
    ...Shadows.sm,
  },
  indicator: {
    position: 'absolute',
    top: 6,
    left: 6,
    bottom: 6,
    borderRadius: 18,
    zIndex: 1,
  },
  indicatorGradient: {
    flex: 1,
    borderRadius: 18,
  },
  buttonsContainer: {
    flexDirection: 'row',
    width: '100%',
    zIndex: 2,
  },
  modeButton: {
    flex: 1,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modeText: {
    ...Typography.body,
    fontWeight: '500',
  },
  descriptionContainer: {
    marginTop: 8,
    alignItems: 'center',
  },
  descriptionText: {
    ...Typography.caption,
    fontSize: 11,
    textAlign: 'center',
  },
});
