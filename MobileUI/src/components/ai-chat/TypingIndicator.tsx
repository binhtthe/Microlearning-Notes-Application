/**
 * Typing Indicator Component
 * 
 * Animated indicator to show when the AI Agent is processing a response.
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
} from 'react-native';
import { useThemeColor } from '@/src/hooks';
import { currentColors } from '@/src/constants/Colors';

export function TypingIndicator() {
  // Theme colors
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');

  // Animation values for the three dots
  const dot1Opacity = useRef(new Animated.Value(0.3)).current;
  const dot2Opacity = useRef(new Animated.Value(0.3)).current;
  const dot3Opacity = useRef(new Animated.Value(0.3)).current;

  /**
   * Create pulsing animation for typing dots
   */
  useEffect(() => {
    const createPulseAnimation = (animatedValue: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.timing(animatedValue, {
            toValue: 1,
            duration: 600,
            delay,
            useNativeDriver: true,
          }),
          Animated.timing(animatedValue, {
            toValue: 0.3,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      );
    };

    // Start animations with staggered delays
    const animation1 = createPulseAnimation(dot1Opacity, 0);
    const animation2 = createPulseAnimation(dot2Opacity, 200);
    const animation3 = createPulseAnimation(dot3Opacity, 400);

    animation1.start();
    animation2.start();
    animation3.start();

    // Cleanup function
    return () => {
      animation1.stop();
      animation2.stop();
      animation3.stop();
    };
  }, [dot1Opacity, dot2Opacity, dot3Opacity]);

  return (
    <View style={styles.container}>
      {/* AI Avatar */}
      <View style={styles.avatarContainer}>
        <View style={[styles.avatar, { backgroundColor: currentColors.primaryLight }]}>
          <Text style={[styles.avatarText, { color: currentColors.primary }]}>
            AI
          </Text>
        </View>
      </View>

      {/* Typing bubble */}
      <View style={[
        styles.bubble,
        {
          backgroundColor: cardColor,
          borderColor: currentColors.border,
        }
      ]}>
        <View style={styles.typingContainer}>
          <Text style={[styles.typingText, { color: mutedColor }]}>
            AI is thinking
          </Text>
          <View style={styles.dotsContainer}>
            <Animated.View
              style={[
                styles.dot,
                {
                  backgroundColor: currentColors.primary,
                  opacity: dot1Opacity,
                }
              ]}
            />
            <Animated.View
              style={[
                styles.dot,
                {
                  backgroundColor: currentColors.primary,
                  opacity: dot2Opacity,
                }
              ]}
            />
            <Animated.View
              style={[
                styles.dot,
                {
                  backgroundColor: currentColors.primary,
                  opacity: dot3Opacity,
                }
              ]}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: 4,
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
    borderWidth: 1,
    borderColor: currentColors.primary,
  },
  avatarText: {
    fontSize: 10,
    fontWeight: '600',
  },
  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 1,
    maxWidth: '80%',
  },
  typingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typingText: {
    fontSize: 14,
    fontStyle: 'italic',
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
