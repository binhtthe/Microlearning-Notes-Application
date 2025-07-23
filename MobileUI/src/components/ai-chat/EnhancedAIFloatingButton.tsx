/**
 * Enhanced AI Floating Button Component
 * 
 * Professional floating action button with gradient design, smooth animations, and modern interactions.
 * Features: draggable positioning, pulse animations, haptic feedback, and premium visual effects.
 */

import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Animated,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Platform,
  Text,
} from 'react-native';
import {
  PanGestureHandler,
  State,
} from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { currentColors, Shadows } from '@/src/constants/Colors';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface EnhancedAIFloatingButtonProps {
  onPress: () => void;
  hasUnreadMessages?: boolean;
  isActive?: boolean;
  size?: 'small' | 'medium' | 'large';
}

export function EnhancedAIFloatingButton({
  onPress,
  hasUnreadMessages = false,
  isActive = false,
  size = 'medium',
}: EnhancedAIFloatingButtonProps) {
  // Animation values - Initialize with simple values
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  // Set initial position
  useEffect(() => {
    translateX.setValue(screenWidth - 80);
    translateY.setValue(screenHeight - 200);
  }, []);

  // State
  const [isDragging, setIsDragging] = useState(false);

  // Size configurations
  const sizeConfig = {
    small: { size: 48, iconSize: 20, fontSize: 10 },
    medium: { size: 56, iconSize: 24, fontSize: 12 },
    large: { size: 64, iconSize: 28, fontSize: 14 },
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

  // Rotation animation
  useEffect(() => {
    const rotateAnimation = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 20000,
        useNativeDriver: true,
      })
    );
    rotateAnimation.start();
    return () => rotateAnimation.stop();
  }, []);

  /**
   * Handle pan gesture
   */
  const onGestureEvent = (event: any) => {
    if (isDragging) {
      translateX.setValue(event.nativeEvent.translationX);
      translateY.setValue(event.nativeEvent.translationY);
    }
  };

  /**
   * Handle gesture state changes
   */
  const onHandlerStateChange = (event: any) => {
    if (event.nativeEvent.oldState === State.ACTIVE) {
      setIsDragging(false);

      // Snap to edges
      const { translationX, translationY } = event.nativeEvent;
      const finalX = translationX < screenWidth / 2 ? 20 : screenWidth - config.size - 20;
      const finalY = Math.max(100, Math.min(screenHeight - 200, translationY));

      // Reset to final position
      translateX.setValue(finalX);
      translateY.setValue(finalY);

      // Scale back to normal
      Animated.spring(scale, {
        toValue: 1,
        tension: 150,
        friction: 8,
        useNativeDriver: true,
      }).start();
    } else if (event.nativeEvent.state === State.BEGAN) {
      setIsDragging(true);
      Animated.spring(scale, {
        toValue: 1.1,
        tension: 150,
        friction: 8,
        useNativeDriver: true,
      }).start();
    }
  };

  /**
   * Handle button press
   */
  const handlePress = async () => {
    // Add haptic feedback
    if (Platform.OS === 'ios') {
      try {
        const { impactAsync, ImpactFeedbackStyle } = require('expo-haptics');
        await impactAsync(ImpactFeedbackStyle.Medium);
      } catch (error) {
        // Haptics not available
      }
    }

    // Press animation
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        tension: 150,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    onPress();
  };

  /**
   * Get rotation transform
   */
  const getRotation = () => {
    return rotateAnim.interpolate({
      inputRange: [0, 1],
      outputRange: ['0deg', '360deg'],
    });
  };

  /**
   * Get glow opacity
   */
  const getGlowOpacity = () => {
    return glowAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 0.6],
    });
  };

  return (
    <PanGestureHandler
      onGestureEvent={onGestureEvent}
      onHandlerStateChange={onHandlerStateChange}
    >
      <Animated.View style={[
        styles.container,
        {
          transform: [
            { translateX },
            { translateY },
            { scale: Animated.multiply(scale, pulseAnim) },
          ],
        },
      ]}>
        {/* Glow effect */}
        <Animated.View style={[
          styles.glowContainer,
          {
            width: config.size + 20,
            height: config.size + 20,
            borderRadius: (config.size + 20) / 2,
            opacity: getGlowOpacity(),
          }
        ]}>
          <LinearGradient
            colors={[
              'rgba(124, 58, 237, 0.4)',
              'rgba(139, 92, 246, 0.2)',
              'transparent'
            ]}
            style={styles.glow}
          />
        </Animated.View>

        {/* Main button */}
        <TouchableOpacity
          style={[
            styles.button,
            {
              width: config.size,
              height: config.size,
              borderRadius: config.size / 2,
            }
          ]}
          onPress={handlePress}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={currentColors.gradientPurple}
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
            {/* Rotating background */}
            <Animated.View style={[
              styles.rotatingBackground,
              {
                transform: [{ rotate: getRotation() }],
              }
            ]}>
              <LinearGradient
                colors={['rgba(255,255,255,0.1)', 'transparent']}
                style={styles.rotatingGradient}
              />
            </Animated.View>

            {/* Icon */}
            <View style={styles.iconContainer}>
              <Text style={[styles.emoji, { fontSize: config.iconSize }]}>
                🤖
              </Text>
            </View>

            {/* Unread indicator */}
            {hasUnreadMessages && !isActive && (
              <View style={styles.unreadIndicator}>
                <LinearGradient
                  colors={currentColors.gradientError}
                  style={styles.unreadDot}
                />
              </View>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </PanGestureHandler>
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
    flex: 1,
    borderRadius: 50,
  },
  button: {
    ...Shadows.lg,
    elevation: 8,
  },
  gradient: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  rotatingBackground: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  rotatingGradient: {
    flex: 1,
    borderRadius: 50,
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  emoji: {
    textAlign: 'center',
  },
  unreadIndicator: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  unreadDot: {
    flex: 1,
    borderRadius: 6,
  },
});
