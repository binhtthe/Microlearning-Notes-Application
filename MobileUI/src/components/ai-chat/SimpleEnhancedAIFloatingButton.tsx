/**
 * Simple Enhanced AI Floating Button
 * 
 * A simplified version of the enhanced floating button that avoids complex animations
 * to prevent native driver conflicts while still providing a premium experience.
 */

import React, { useRef, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Platform,
  Text,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { currentColors, Shadows } from '@/src/constants/Colors';
import { FontAwesome5 } from '@expo/vector-icons';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface SimpleEnhancedAIFloatingButtonProps {
  onPress: () => void;
  hasUnreadMessages?: boolean;
  isActive?: boolean;
  size?: 'small' | 'medium' | 'large';
}

export function SimpleEnhancedAIFloatingButton({
  onPress,
  hasUnreadMessages = false,
  isActive = false,
  size = 'medium',
}: SimpleEnhancedAIFloatingButtonProps) {
  // Animation values
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  // Size configurations
  const sizeConfig = {
    small: { size: 50, iconSize: 20 },
    medium: { size: 60, iconSize: 24 },
    large: { size: 70, iconSize: 28 },
  };

  const config = sizeConfig[size];

  // Pulse animation for attention
  useEffect(() => {
    if (hasUnreadMessages && !isActive) {
      const pulseAnimation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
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
      pulseAnimation.start();
      return () => pulseAnimation.stop();
    }
  }, [hasUnreadMessages, isActive]);

  // Glow animation when active
  useEffect(() => {
    if (isActive) {
      const glowAnimation = Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0,
            duration: 1500,
            useNativeDriver: true,
          }),
        ])
      );
      glowAnimation.start();
      return () => glowAnimation.stop();
    } else {
      glowAnim.setValue(0);
    }
  }, [isActive]);

  /**
   * Handle button press
   */
  const handlePress = () => {
    // ✅ DEBUG: Log button press
    console.log('[SimpleEnhancedAIFloatingButton] Button pressed!');

    // Haptic feedback
    if (Platform.OS === 'ios') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch (error) {
        // Haptics not available
      }
    }

    // ✅ DEBUG: Log before calling onPress
    console.log('[SimpleEnhancedAIFloatingButton] Calling onPress callback');
    onPress();
    console.log('[SimpleEnhancedAIFloatingButton] onPress callback completed');
  };

  return (
    <View style={[
      styles.container,
      {
        right: 20,
        bottom: 100,
      }
    ]}>
      {/* Glow effect */}
      <Animated.View style={[
        styles.glowContainer,
        {
          width: config.size + 20,
          height: config.size + 20,
          borderRadius: (config.size + 20) / 2,
          opacity: glowAnim,
        },
      ]}>
        <LinearGradient
          colors={[
            'rgba(139, 92, 246, 0.3)',
            'rgba(139, 92, 246, 0.2)',
            'transparent'
          ]}
          style={styles.glow}
        />
      </Animated.View>

      {/* Main button */}
      <Animated.View style={[
        {
          transform: [{ scale: pulseAnim }],
        },
      ]}>
        <TouchableOpacity
          style={[
            styles.button,
            {
              width: config.size,
              height: config.size,
              borderRadius: config.size / 2,
            },
          ]}
          onPress={handlePress}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={isActive ? currentColors.gradientPink : currentColors.gradientPurple}
            style={[
              styles.gradient,
              {
                width: config.size,
                height: config.size,
                borderRadius: config.size / 2,
              }
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {/* Icon */}
            <View style={styles.iconContainer}>
              <FontAwesome5 name="robot" size={config.iconSize} color="white" />
            </View>

            {/* Unread indicator */}
            {hasUnreadMessages && !isActive && (
              <View style={styles.unreadIndicator}>
                <View style={styles.unreadDot} />
              </View>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 1000,
  },
  glowContainer: {
    position: 'absolute',
    top: -10,
    left: -10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  glow: {
    width: '100%',
    height: '100%',
    borderRadius: 50,
  },
  button: {
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },
  gradient: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  emoji: {
    color: 'white',
  },
  unreadIndicator: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ef4444',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  unreadDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'white',
  },
});
