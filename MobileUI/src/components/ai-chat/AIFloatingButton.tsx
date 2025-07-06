/**
 * AI Floating Button Component
 * 
 * Cute AI emoji floating action button positioned above the existing '+' button.
 * Follows the mobile UI design patterns and provides visual feedback.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  TouchableOpacity,
  StyleSheet,
  Text,
  Animated,
  View,
  Dimensions,
  PanResponder,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Shadows } from '@/src/constants/Colors';

interface AIFloatingButtonProps {
  onPress: () => void;
  disabled?: boolean;
  isActive?: boolean;
}

export function AIFloatingButton({ 
  onPress, 
  disabled = false,
  isActive = false 
}: AIFloatingButtonProps) {
  // Theme colors
  const primaryColor = useThemeColor({}, 'tint');
  
  // Screen dimensions
  const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
  
  // Position state
  const [position, setPosition] = useState({ x: screenWidth - 68, y: screenHeight - 200 });
  
  // Animation values
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const pan = useRef(new Animated.ValueXY()).current;

  // Pan responder for dragging
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pan.setOffset({
          x: pan.x._value,
          y: pan.y._value,
        });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (evt, gestureState) => {
        pan.flattenOffset();
        
        // Get final position
        const finalX = Math.max(0, Math.min(screenWidth - 48, position.x + gestureState.dx));
        const finalY = Math.max(50, Math.min(screenHeight - 150, position.y + gestureState.dy));
        
        // Update position state
        setPosition({ x: finalX, y: finalY });
        
        // Reset pan values
        pan.setValue({ x: 0, y: 0 });
        
        // If it's a tap (minimal movement), trigger onPress
        if (Math.abs(gestureState.dx) < 10 && Math.abs(gestureState.dy) < 10) {
          handlePress();
        }
      },
    })
  ).current;

  /**
   * Create subtle pulsing animation to attract attention
   */
  useEffect(() => {
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    );

    pulseAnimation.start();

    return () => {
      pulseAnimation.stop();
    };
  }, [pulseAnim]);

  /**
   * Handle button press with animation feedback
   */
  const handlePress = () => {
    if (disabled) return;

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

    // Rotation animation for fun effect
    Animated.timing(rotateAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      rotateAnim.setValue(0);
    });

    onPress();
  };

  /**
   * Get rotation interpolation
   */
  const rotateInterpolate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '15deg'],
  });

  /**
   * Get button background color based on state
   */
  const getBackgroundColor = () => {
    return 'transparent';
  };

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.container,
        {
          left: position.x,
          top: position.y,
          transform: [
            { translateX: pan.x },
            { translateY: pan.y },
            { scale: Animated.multiply(scaleAnim, pulseAnim) },
            { rotate: rotateInterpolate },
          ],
        },
      ]}
    >
      <View
        style={[
          styles.button,
          {
            backgroundColor: getBackgroundColor(),
          },
          disabled && styles.disabledButton,
        ]}
      >
        {/* AI Icon Container */}
        <View style={styles.iconContainer}>
          {/* AI emoji */}
          <Text style={styles.aiEmoji}>🤖</Text>
        </View>

        {/* Active indicator */}
        {isActive && (
          <View style={[styles.activeIndicator, { backgroundColor: currentColors.secondary }]}>
            <View style={styles.activeDot} />
          </View>
        )}
      </View>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    alignItems: 'center',
  },
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.6,
  },
  iconContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiEmoji: {
    fontSize: 24,
  },
  activeIndicator: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 12,
    height: 12,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: currentColors.card,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: currentColors.card,
  },
  tooltip: {
    marginTop: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
  },
  tooltipText: {
    fontSize: 10,
    fontWeight: '500',
    textAlign: 'center',
    color: 'white',
  },
});
