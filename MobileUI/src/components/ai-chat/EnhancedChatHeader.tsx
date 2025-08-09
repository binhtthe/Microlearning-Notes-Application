/**
 * Enhanced Chat Header Component
 * 
 * Professional header with gradient background, improved typography, and smooth animations.
 * Features: status indicator, better action buttons, and modern design.
 */

import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Typography } from '@/src/constants/Colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface EnhancedChatHeaderProps {
  onClose: () => void;
  onChatHistory?: () => void;
  onNewChat?: () => void;
  isLoading: boolean;
}

export function EnhancedChatHeader({
  onClose,
  onChatHistory,
  onNewChat,
  isLoading,
}: EnhancedChatHeaderProps) {
  // Theme colors
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');

  // Animation values
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Animate AI indicator pulse
  useEffect(() => {
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );

    if (isLoading) {
      pulseAnimation.start();
    } else {
      pulseAnimation.stop();
      pulseAnim.setValue(1);
    }

    return () => pulseAnimation.stop();
  }, [isLoading]);



  return (
    <View style={styles.container}>
      {/* Left side - Hamburger menu button */}
      <View style={styles.leftContainer}>
        {onChatHistory && (
          <Pressable
            style={({ pressed }) => ({
              ...styles.menuButton,
              borderColor: '#7c3aed', // Add purple border
              borderWidth: 2, // Make border visible
              opacity: pressed ? 0.7 : 1,
            })}
            onPress={onChatHistory}
            android_ripple={{ color: 'rgba(0,0,0,0.08)', borderless: true }}
          >
            <Ionicons name="menu-outline" size={24} color="#6b7280" />
          </Pressable>
        )}
      </View>

      {/* Center - Title and status */}
      <View style={styles.centerContainer}>
        <View style={styles.titleContainer}>
          <View style={styles.titleRow}>
            <Animated.View style={[
              styles.aiIndicator,
              styles.aiDot,
              { transform: [{ scale: pulseAnim }] }
            ]}>
              <Pressable
                onPress={() => {}}
                hitSlop={10}
                style={{
                  alignItems: 'center' as const,
                  justifyContent: 'center' as const,
                }}
              >
                <MaterialCommunityIcons name="robot-excited" size={24} color="black" />
              </Pressable>
            </Animated.View>
            
            <Text style={[styles.title, { color: textColor }]}>MicroNotes AI</Text>
          </View>
        </View>
      </View>

      {/* Right side - Action buttons and Close button */}
      <View style={styles.rightContainer}>
        {/* New Chat button - Always visible */}
        {onNewChat && (
          <Pressable
            style={({ pressed }) => {
              const baseStyle = styles.actionButton || {};
              const pressedStyle = { opacity: pressed ? 0.7 : 1 };

              return {
                ...baseStyle,
                ...pressedStyle,
              };
            }}
            onPress={onNewChat}
            android_ripple={{ color: 'rgba(0,0,0,0.1)', borderless: true }}
          >
            <Ionicons
              name="add-outline"
              size={20}
              color={mutedColor}
            />
          </Pressable>
        )}

        {/* Close button */}
        <Pressable
          style={({ pressed }) => {
            // ✅ CRITICAL FIX: Return merged object instead of array
            const baseStyle = styles.closeButton || {};
            const pressedStyle = { opacity: pressed ? 0.5 : 1 };

            return {
              ...baseStyle,
              ...pressedStyle,
            };
          }}
          onPress={onClose}
          android_ripple={{ color: 'rgba(0,0,0,0.05)', borderless: true }}
        >
          <Ionicons name="close" size={20} color={mutedColor} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: 20,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  actionButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  centerContainer: {
    flex: 1,
    marginHorizontal: 16,
    alignItems: 'center',
  },
  titleContainer: {
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    ...Typography.heading,
    fontSize: 18,
    fontWeight: '600',
  },
  aiIndicator: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiEmoji: {
    fontSize: 14,
  },
  statusContainer: {
    marginTop: 4,
    alignItems: 'center',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusText: {
    ...Typography.caption,
    fontSize: 12,
  },
  rightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyButton: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  historyButtonGradient: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  leftContainer: {
    width: 50,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
});
