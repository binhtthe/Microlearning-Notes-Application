/**
 * Draggable Floating Action Button Component
 * 
 * A reusable draggable FAB that can be moved anywhere on screen
 */

import React, { useRef, useState, useEffect, ReactNode } from 'react';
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
import { currentColors, Shadows } from '@/src/constants/Colors';

interface DraggableFABProps {
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  emoji?: string;
  size?: number;
  initialPosition?: { x: number; y: number };
  backgroundColor?: string;
  iconColor?: string;
  iconComponent?: ReactNode;
}

export function DraggableFAB({ 
  onPress,
  icon,
  emoji,
  size = 48,
  initialPosition,
  backgroundColor,
  iconColor = currentColors.primary,
  iconComponent
}: DraggableFABProps) {
  // Screen dimensions
  const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
  
  // Default position (bottom right)
  const defaultPosition = { 
    x: screenWidth - size - 20, 
    y: screenHeight - 200 
  };
  
  // Position state
  const [position, setPosition] = useState(initialPosition || defaultPosition);
  
  // Cập nhật lại position khi initialPosition thay đổi
  useEffect(() => {
    if (initialPosition) {
      setPosition(initialPosition);
    }
  }, [initialPosition]);
  
  // Animation values
  const pan = useRef(new Animated.ValueXY()).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  // Pan responder for dragging
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        // Scale down slightly when grabbed
        Animated.spring(scaleAnim, {
          toValue: 0.95,
          useNativeDriver: true,
        }).start();
        
        pan.setOffset({
          x: (pan.x as any).__getValue(),
          y: (pan.y as any).__getValue(),
        });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (evt, gestureState) => {
        // Scale back to normal
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
        }).start();
        
        pan.flattenOffset();
        
        // Calculate final position with bounds checking
        const finalX = Math.max(0, Math.min(screenWidth - size, position.x + gestureState.dx));
        const finalY = Math.max(50, Math.min(screenHeight - 150, position.y + gestureState.dy));
        
        // Update position state
        setPosition({ x: finalX, y: finalY });
        
        // Reset pan values
        pan.setValue({ x: 0, y: 0 });
        
        // If it's a tap (minimal movement), trigger onPress
        if (Math.abs(gestureState.dx) < 10 && Math.abs(gestureState.dy) < 10) {
          onPress();
        }
      },
    })
  ).current;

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
            { scale: scaleAnim },
          ],
        },
      ]}
    >
      <View
        style={[
          styles.button,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: backgroundColor,
          },
        ]}
      >
        {iconComponent ? (
          iconComponent
        ) : emoji ? (
          <Text style={[styles.emoji, { fontSize: size * 0.5 }]}>{emoji}</Text>
        ) : (
          <Ionicons name={icon || 'add'} size={size * 0.5} color={iconColor} />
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
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8, // Android shadow
    shadowColor: '#000', // iOS shadow
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
  },
  emoji: {
    textAlign: 'center',
  },
});