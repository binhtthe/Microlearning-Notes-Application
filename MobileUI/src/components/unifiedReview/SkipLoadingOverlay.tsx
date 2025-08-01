import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Animated,
  Dimensions,
  Easing,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';

interface SkipLoadingOverlayProps {
  isOpen: boolean;
  progress: {
    current: number;
    total: number;
    message: string;
  };
  atomTitle?: string;
  currentLevel?: number;
}

const SkipLoadingOverlay: React.FC<SkipLoadingOverlayProps> = ({
  isOpen,
  progress,
  atomTitle,
  currentLevel
}) => {
  // Animation values
  const spinValue = useRef(new Animated.Value(0)).current;
  const bounceValue1 = useRef(new Animated.Value(0)).current;
  const bounceValue2 = useRef(new Animated.Value(0)).current;
  const bounceValue3 = useRef(new Animated.Value(0)).current;
  const progressValue = useRef(new Animated.Value(0)).current;

  // Start animations when component mounts
  useEffect(() => {
    if (isOpen) {
      // Spinning animation for rings and loading icons
      const spinAnimation = Animated.loop(
        Animated.timing(spinValue, {
          toValue: 1,
          duration: 1000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );

      // Bouncing dots animation
      const bounceAnimation = Animated.loop(
        Animated.sequence([
          Animated.timing(bounceValue1, {
            toValue: 1,
            duration: 600,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(bounceValue1, {
            toValue: 0,
            duration: 600,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ])
      );

      const bounceAnimation2 = Animated.loop(
        Animated.sequence([
          Animated.delay(100),
          Animated.timing(bounceValue2, {
            toValue: 1,
            duration: 600,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(bounceValue2, {
            toValue: 0,
            duration: 600,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ])
      );

      const bounceAnimation3 = Animated.loop(
        Animated.sequence([
          Animated.delay(200),
          Animated.timing(bounceValue3, {
            toValue: 1,
            duration: 600,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(bounceValue3, {
            toValue: 0,
            duration: 600,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ])
      );

      spinAnimation.start();
      bounceAnimation.start();
      bounceAnimation2.start();
      bounceAnimation3.start();

      return () => {
        spinAnimation.stop();
        bounceAnimation.stop();
        bounceAnimation2.stop();
        bounceAnimation3.stop();
      };
    }
  }, [isOpen, spinValue, bounceValue1, bounceValue2, bounceValue3]);

  // Animate progress bar
  useEffect(() => {
    const progressPercentage = progress.total > 0 ? (progress.current / progress.total) : 0;
    Animated.timing(progressValue, {
      toValue: progressPercentage,
      duration: 300,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [progress.current, progress.total, progressValue]);

  const getLevelName = (level: number) => {
    switch (level) {
      case 1: return 'Recognition';
      case 2: return 'Expression';
      case 3: return 'Application';
      default: return 'Review';
    }
  };

  // Convert technical messages to user-friendly ones
  const getUserFriendlyMessage = (message: string) => {
    if (message.includes('Starting skip process') || message.includes('Preparing to skip')) {
      return 'Preparing your study session...';
    }
    if (message.includes('Processing attempt') || message.includes('Submitting answer')) {
      return 'Processing your request...';
    }
    if (message.includes('Generating question')) {
      return 'Preparing next learning item...';
    }
    if (message.includes('Attempt') && message.includes('completed')) {
      return 'Updating your progress...';
    }
    if (message.includes('Submitting skip request') || message.includes('Skip completed')) {
      return 'Moving to next item...';
    }
    if (message.includes('Skipping atom')) {
      return 'Preparing your study session...';
    }
    // Default fallback for any other technical messages
    return 'Preparing your study session...';
  };

  if (!isOpen) return null;

  const progressPercentage = progress.total > 0 ? (progress.current / progress.total) * 100 : 0;
  const friendlyMessage = getUserFriendlyMessage(progress.message);

  // Animation interpolations
  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const bounce1 = bounceValue1.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  const bounce2 = bounceValue2.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  const bounce3 = bounceValue3.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  const progressWidth = progressValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Modal
      visible={isOpen}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}
    >
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: currentColors.card }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={[styles.iconContainer, { backgroundColor: currentColors.primary + '10' }]}>
              {/* Rotating outer ring */}
              <View style={[styles.outerRing, { borderColor: currentColors.primary + '20' }]} />
              <Animated.View
                style={[
                  styles.spinningRing,
                  {
                    borderColor: currentColors.primary,
                    borderTopColor: 'transparent',
                    transform: [{ rotate: spin }]
                  }
                ]}
              />

              {/* Inner icon */}
              <Ionicons
                name="play-skip-forward"
                size={20}
                color={currentColors.primary}
                style={styles.innerIcon}
              />
            </View>

            <Text style={[styles.title, { color: currentColors.foreground }]}>
              Moving to Next Item
            </Text>

            <Text style={[styles.atomTitle, { color: currentColors.muted }]}>
              "{atomTitle}"
            </Text>

            <Text style={[styles.levelText, { color: currentColors.primary }]}>
              Level {currentLevel}: {getLevelName(currentLevel || 1)}
            </Text>
          </View>

          {/* Progress Message */}
          <View style={styles.progressMessage}>
            <View style={styles.messageRow}>
              <Animated.View style={{ transform: [{ rotate: spin }] }}>
                <MaterialCommunityIcons
                  name="loading"
                  size={16}
                  color={currentColors.primary}
                  style={styles.spinningIcon}
                />
              </Animated.View>
              <Text style={[styles.messageText, { color: currentColors.foreground }]}>
                {friendlyMessage}
              </Text>
            </View>
          </View>

          {/* Progress Bar */}
          {progress.total > 0 && (
            <View style={styles.progressBarContainer}>
              <View style={[styles.progressBarBackground, { backgroundColor: currentColors.mutedLight }]}>
                <Animated.View
                  style={[
                    styles.progressBarFill,
                    {
                      backgroundColor: currentColors.primary,
                      width: progressWidth
                    }
                  ]}
                />
              </View>
              <Text style={[styles.progressText, { color: currentColors.muted }]}>
                {Math.round(progressPercentage)}% Complete
              </Text>
            </View>
          )}

          {/* Status Steps */}
          <View style={styles.statusSteps}>
            <View style={styles.statusStep}>
              <View style={[styles.stepIcon, { backgroundColor: currentColors.primary + '20' }]}>
                <Animated.View style={{ transform: [{ rotate: spin }] }}>
                  <MaterialCommunityIcons
                    name="loading"
                    size={12}
                    color={currentColors.primary}
                    style={styles.spinningIcon}
                  />
                </Animated.View>
              </View>
              <Text style={[styles.stepText, { color: currentColors.foreground }]}>
                Preparing your study session
              </Text>
            </View>

            <View style={styles.statusStep}>
              <View style={[styles.stepIcon, { backgroundColor: currentColors.mutedLight }]}>
                <View style={[styles.stepDot, { backgroundColor: currentColors.muted }]} />
              </View>
              <Text style={[styles.stepText, { color: currentColors.muted }]}>
                Moving to next learning item
              </Text>
            </View>

            <View style={styles.statusStep}>
              <View style={[styles.stepIcon, { backgroundColor: currentColors.mutedLight }]}>
                <View style={[styles.stepDot, { backgroundColor: currentColors.muted }]} />
              </View>
              <Text style={[styles.stepText, { color: currentColors.muted }]}>
                Updating your progress
              </Text>
            </View>
          </View>

          {/* Info */}
          <View style={[styles.infoContainer, {
            backgroundColor: currentColors.primary + '10',
            borderColor: currentColors.primary + '30'
          }]}>
            <Text style={[styles.infoText, { color: currentColors.primary }]}>
              Taking a moment to prepare your next learning experience...
            </Text>
          </View>

          {/* Animated dots */}
          <View style={styles.animatedDots}>
            <Animated.View style={[styles.dot, { backgroundColor: currentColors.primary, transform: [{ translateY: bounce1 }] }]} />
            <Animated.View style={[styles.dot, { backgroundColor: currentColors.primary, transform: [{ translateY: bounce2 }] }]} />
            <Animated.View style={[styles.dot, { backgroundColor: currentColors.primary, transform: [{ translateY: bounce3 }] }]} />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const { width: screenWidth } = Dimensions.get('window');

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  container: {
    width: Math.min(screenWidth - 32, 400),
    borderRadius: BorderRadius.lg,
    padding: 20,
    ...Shadows.lg,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  outerRing: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
  },
  spinningRing: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
  },
  innerIcon: {
    zIndex: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  atomTitle: {
    fontSize: 14,
    marginBottom: 4,
    textAlign: 'center',
  },
  levelText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  progressMessage: {
    alignItems: 'center',
    marginBottom: 24,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  spinningIcon: {
    marginRight: 8,
  },
  messageText: {
    fontSize: 14,
    fontWeight: '500',
  },
  progressBarContainer: {
    marginBottom: 24,
  },
  progressBarBackground: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    marginBottom: 8,
  },
  progressBarFill: {
    height: 8,
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    textAlign: 'center',
  },
  statusSteps: {
    marginBottom: 24,
  },
  statusStep: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  stepIcon: {
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stepText: {
    fontSize: 14,
    flex: 1,
  },
  infoContainer: {
    padding: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: 16,
  },
  infoText: {
    fontSize: 12,
    textAlign: 'center',
  },
  animatedDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 2,
  },
});

export default SkipLoadingOverlay;