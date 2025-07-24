/**
 * Enhanced Typing Indicator Component
 * 
 * Professional animated typing indicator with smooth animations and modern design.
 * Features: gradient dots, staggered animations, and better visual feedback.
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Shadows, Typography } from '@/src/constants/Colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface EnhancedTypingIndicatorProps {
  message?: string;
  showAvatar?: boolean;
}

export function EnhancedTypingIndicator({ 
  message = 'AI is thinking...',
  showAvatar = true 
}: EnhancedTypingIndicatorProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');

  // Animation values for dots
  const dot1Anim = useRef(new Animated.Value(0)).current;
  const dot2Anim = useRef(new Animated.Value(0)).current;
  const dot3Anim = useRef(new Animated.Value(0)).current;
  
  // Animation values for container
  const containerOpacity = useRef(new Animated.Value(0)).current;
  const containerScale = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(containerOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.spring(containerScale, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    // Staggered dot animations
    const createDotAnimation = (animValue: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(animValue, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(animValue, {
            toValue: 0,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      );
    };

    const dot1Animation = createDotAnimation(dot1Anim, 0);
    const dot2Animation = createDotAnimation(dot2Anim, 200);
    const dot3Animation = createDotAnimation(dot3Anim, 400);

    dot1Animation.start();
    dot2Animation.start();
    dot3Animation.start();

    return () => {
      dot1Animation.stop();
      dot2Animation.stop();
      dot3Animation.stop();
    };
  }, []);

  /**
   * Get dot opacity based on animation value
   */
  const getDotOpacity = (animValue: Animated.Value) => {
    return animValue.interpolate({
      inputRange: [0, 1],
      outputRange: [0.3, 1],
    });
  };

  /**
   * Get dot scale based on animation value
   */
  const getDotScale = (animValue: Animated.Value) => {
    return animValue.interpolate({
      inputRange: [0, 1],
      outputRange: [0.8, 1.2],
    });
  };

  return (
    <Animated.View style={[
      styles.container,
      {
        opacity: containerOpacity,
        transform: [{ scale: containerScale }],
      }
    ]}>
      {/* Message row */}
      <View style={styles.messageRow}>
        {/* Avatar */}
        {showAvatar && (
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <MaterialCommunityIcons name="robot-angry-outline" size={24} color="black" />
            </View>
          </View>
        )}

        {/* Typing bubble */}
        <View style={[
          styles.typingBubble,
          { backgroundColor: cardColor },
          Shadows.sm,
        ]}>
          {/* Animated dots */}
          <View style={styles.dotsContainer}>
            <Animated.View style={[
              styles.dot,
              {
                opacity: getDotOpacity(dot1Anim),
                transform: [{ scale: getDotScale(dot1Anim) }],
              }
            ]}>
              <LinearGradient
                colors={currentColors.gradientPurple}
                style={styles.dotGradient}
              />
            </Animated.View>

            <Animated.View style={[
              styles.dot,
              {
                opacity: getDotOpacity(dot2Anim),
                transform: [{ scale: getDotScale(dot2Anim) }],
              }
            ]}>
              <LinearGradient
                colors={currentColors.gradientPurple}
                style={styles.dotGradient}
              />
            </Animated.View>

            <Animated.View style={[
              styles.dot,
              {
                opacity: getDotOpacity(dot3Anim),
                transform: [{ scale: getDotScale(dot3Anim) }],
              }
            ]}>
              <LinearGradient
                colors={currentColors.gradientPurple}
                style={styles.dotGradient}
              />
            </Animated.View>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  avatarContainer: {
    marginRight: 8,
    marginBottom: 4,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
  },
  avatarEmoji: {
    fontSize: 16,
  },
  typingBubble: {
    maxWidth: '75%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    borderColor: currentColors.border,
    borderWidth: 0.5,
  },
  messageText: {
    ...Typography.caption,
    fontSize: 12,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotGradient: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
