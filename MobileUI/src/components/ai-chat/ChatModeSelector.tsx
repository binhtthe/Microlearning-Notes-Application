/**
 * Chat Mode Selector Component
 * 
 * Toggle component for switching between 'ask' and 'research' chat modes.
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { ChatMode } from '@/src/types/aiChat';
import { currentColors } from '@/src/constants/Colors';

interface ChatModeSelectorProps {
  currentMode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  disabled?: boolean;
}

export function ChatModeSelector({
  currentMode,
  onModeChange,
  disabled = false,
}: ChatModeSelectorProps) {
  // Theme colors
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const backgroundColor = useThemeColor({}, 'background');

  /**
   * Handle mode selection
   */
  const handleModePress = (mode: ChatMode) => {
    if (!disabled && mode !== currentMode) {
      onModeChange(mode);
    }
  };

  /**
   * Get button style based on selection state
   */
  const getButtonStyle = (mode: ChatMode) => {
    const isSelected = currentMode === mode;
    return [
      styles.modeButton,
      {
        backgroundColor: isSelected ? currentColors.primary : backgroundColor,
        borderColor: isSelected ? currentColors.primary : currentColors.border,
      },
      disabled && styles.disabledButton,
    ];
  };

  /**
   * Get text style based on selection state
   */
  const getTextStyle = (mode: ChatMode) => {
    const isSelected = currentMode === mode;
    return [
      styles.modeText,
      {
        color: isSelected ? '#FFFFFF' : textColor,
      },
      disabled && { color: mutedColor },
    ];
  };

  /**
   * Get icon color based on selection state
   */
  const getIconColor = (mode: ChatMode) => {
    const isSelected = currentMode === mode;
    if (disabled) return mutedColor;
    return isSelected ? '#FFFFFF' : mutedColor;
  };

  return (
    <View style={styles.container}>
      {/* Mode selector title */}
      <Text style={[styles.title, { color: textColor }]}>
        Chat Mode
      </Text>

      {/* Mode buttons */}
      <View style={styles.buttonsContainer}>
        {/* Ask Mode */}
        <TouchableOpacity
          style={getButtonStyle('ask')}
          onPress={() => handleModePress('ask')}
          disabled={disabled}
          activeOpacity={0.7}
        >
          <Ionicons 
            name="help-circle" 
            size={16} 
            color={getIconColor('ask')} 
          />
          <Text style={getTextStyle('ask')}>
            Ask
          </Text>
        </TouchableOpacity>

        {/* Research Mode */}
        <TouchableOpacity
          style={getButtonStyle('research')}
          onPress={() => handleModePress('research')}
          disabled={disabled}
          activeOpacity={0.7}
        >
          <Ionicons 
            name="search" 
            size={16} 
            color={getIconColor('research')} 
          />
          <Text style={getTextStyle('research')}>
            Research
          </Text>
        </TouchableOpacity>
      </View>

      {/* Mode descriptions */}
      <View style={styles.descriptionContainer}>
        {currentMode === 'ask' ? (
          <Text style={[styles.description, { color: mutedColor }]}>
            Quick answers about your notes and study materials
          </Text>
        ) : (
          <Text style={[styles.description, { color: mutedColor }]}>
            Deep research and analysis of your content
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  buttonsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  disabledButton: {
    opacity: 0.6,
  },
  modeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  descriptionContainer: {
    minHeight: 20,
    justifyContent: 'center',
  },
  description: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
});
