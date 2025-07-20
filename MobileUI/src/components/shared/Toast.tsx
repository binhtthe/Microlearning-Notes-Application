import React, { useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  Animated, 
  View, 
  TouchableOpacity, 
  Dimensions,
  Platform,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from './common';
import { currentColors } from '@/src/constants';

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const SCREEN_WIDTH = Dimensions.get('window').width;
const TOAST_MARGIN = 16;
const TOAST_WIDTH = SCREEN_WIDTH - (TOAST_MARGIN * 2);

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  visible: boolean;
  type?: ToastType;
  message: string;
  duration?: number;
  onHide?: () => void;
  showIcon?: boolean;
}

const getToastConfig = (type: ToastType) => {
  switch (type) {
    case 'success':
      return {
        backgroundColor: '#F0FDF4', // Super light green background
        iconColor: '#16A34A', // Vibrant green
        textColor: '#15803D', // Dark green text
        icon: 'checkmark-circle',
        gradientColor: 'rgba(22, 163, 74, 0.05)', // Subtle gradient for depth
      };
    case 'error':
      return {
        backgroundColor: '#FEF2F2', // Super light red background
        iconColor: '#DC2626', // Vibrant red
        textColor: '#B91C1C', // Dark red text
        icon: 'alert-circle',
        gradientColor: 'rgba(220, 38, 38, 0.05)', // Subtle gradient for depth
      };
    case 'warning':
      return {
        backgroundColor: '#FFFBEB', // Super light yellow background
        iconColor: '#D97706', // Vibrant yellow/orange
        textColor: '#B45309', // Dark orange text
        icon: 'warning',
        gradientColor: 'rgba(217, 119, 6, 0.05)', // Subtle gradient for depth
      };
    case 'info':
    default:
      return {
        backgroundColor: '#EFF6FF', // Super light blue background
        iconColor: '#2563EB', // Vibrant blue
        textColor: '#1E40AF', // Dark blue text
        icon: 'information-circle',
        gradientColor: 'rgba(37, 99, 235, 0.05)', // Subtle gradient for depth
      };
  }
};

export const Toast: React.FC<ToastProps> = ({
  visible,
  type = 'success',
  message,
  duration = 3000,
  onHide,
  showIcon = true,
}) => {
  const translateY = useRef(new Animated.Value(-100)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    let hideTimeout: ReturnType<typeof setTimeout>;

    if (visible) {
      // Show animation
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: Platform.OS === 'ios' ? 50 : 20,
          useNativeDriver: true,
          tension: 50,
          friction: 10,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          useNativeDriver: true,
          tension: 50,
          friction: 8,
        }),
      ]).start();

      // Auto hide after duration
      hideTimeout = setTimeout(() => {
        hideToast();
      }, duration);
    }

    return () => {
      if (hideTimeout) {
        clearTimeout(hideTimeout);
      }
    };
  }, [visible]);

  const hideToast = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -100,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 0.8,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (onHide) {
        onHide();
      }
    });
  };

  const config = getToastConfig(type);

  // Progress bar animation
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      progressAnim.setValue(0);
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: duration,
        useNativeDriver: false,
      }).start();
    }
  }, [visible, duration]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [
            { translateY },
            { scale },
          ],
          opacity,
          backgroundColor: config.backgroundColor,
        },
      ]}
    >
      {/* Subtle gradient overlay for depth */}
      <View style={[
        styles.gradientOverlay,
        { backgroundColor: config.gradientColor }
      ]} />
      
      <View style={styles.content}>
        {showIcon && (
          <View style={[styles.iconContainer, { backgroundColor: `${config.iconColor}12` }]}>
            <Ionicons
              name={config.icon as any}
              size={22}
              color={config.iconColor}
            />
          </View>
        )}
        <View style={styles.textContainer}>
          <ThemedText 
            style={[
              styles.message,
              { color: config.textColor }
            ]} 
            numberOfLines={2}
          >
            {message}
          </ThemedText>
        </View>
        <TouchableOpacity 
          onPress={hideToast} 
          style={[styles.closeButton, { backgroundColor: `${config.iconColor}08` }]}
        >
          <Ionicons name="close" size={16} color={config.iconColor} />
        </TouchableOpacity>
      </View>

      {/* Progress bar */}
      <View style={styles.progressBarContainer}>
        <Animated.View 
          style={[
            styles.progressBar,
            { 
              backgroundColor: config.iconColor,
              width: progressWidth,
            }
          ]} 
        />
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: TOAST_MARGIN,
    right: TOAST_MARGIN,
    zIndex: 9999,
    borderRadius: 16,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 16,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  gradientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 1,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14, // Slightly increased padding
    paddingHorizontal: 16,
    minHeight: 68, // Slightly increased height
  },
  iconContainer: {
    width: 38, // Slightly larger
    height: 38, // Slightly larger
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressBarContainer: {
    height: 3, // Slightly thicker
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.03)', // More subtle
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    opacity: 0.5, // More subtle
  },
}); 