import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';

interface PauseSessionNotificationProps {
  sessionId: string;
  atomTitle: string;
  currentLevel: number;
  onClose: () => void;
  onResume: () => void;
  isVisible: boolean;
  autoHideDuration?: number; // in milliseconds
}

export default function PauseSessionNotification({
  sessionId,
  atomTitle,
  currentLevel,
  onClose,
  onResume,
  isVisible,
  autoHideDuration = 15000 // 15 seconds default
}: PauseSessionNotificationProps) {
  const [show, setShow] = useState(isVisible);
  const [timeLeft, setTimeLeft] = useState(Math.floor(autoHideDuration / 1000));
  const [hasAnimatedIn, setHasAnimatedIn] = useState(false);
  const timerRef = useRef<number | null>(null);

  // Animation values for centered popup
  const scaleAnim = useRef(new Animated.Value(0.8)).current; // Start slightly smaller
  const opacityAnim = useRef(new Animated.Value(0)).current;

  // Memoize handlers to prevent recreation on every render
  const handleAutoClose = useCallback(() => {
    setShow(false);
    // Animate out
    Animated.parallel([
      Animated.timing(scaleAnim, {
        toValue: 0.8,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  }, [onClose, scaleAnim, opacityAnim]);

  const handleManualClose = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setShow(false);
    // Animate out
    Animated.parallel([
      Animated.timing(scaleAnim, {
        toValue: 0.8,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  }, [onClose, scaleAnim, opacityAnim]);

  const handleResumeSession = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setShow(false);
    onResume();

    // Navigate to the session to resume
    console.log('🎯 Navigating to resume session:', sessionId);
    router.push(`/unifiedReview/session?sessionId=${sessionId}`);
  }, [onResume, sessionId]);

  // Handle visibility changes and timer
  useEffect(() => {
    if (isVisible) {
      // Show immediately and start timer
      setShow(true);
      setTimeLeft(Math.floor(autoHideDuration / 1000));

      // Animate in only once when first shown
      if (!hasAnimatedIn) {
        setHasAnimatedIn(true);
        Animated.parallel([
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(opacityAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start();
      }

      // Clear any existing timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      // Start countdown timer
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            if (timerRef.current) {
              clearInterval(timerRef.current);
              timerRef.current = null;
            }
            handleAutoClose();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      // Hide when not visible
      setShow(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    // Cleanup on unmount or visibility change
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isVisible, autoHideDuration, handleAutoClose, scaleAnim, opacityAnim]);

  const getLevelInfo = (level: number) => {
    switch (level) {
      case 1:
        return { name: 'Recognition', color: '#3b82f6', description: 'Basic understanding and recall' };
      case 2:
        return { name: 'Expression', color: '#8b5cf6', description: 'Explain concepts in your own words' };
      case 3:
        return { name: 'Application', color: '#ec4899', description: 'Apply knowledge to real scenarios' };
      default:
        return { name: 'Review', color: '#6b7280', description: 'Learning session' };
    }
  };

  // Don't render if not visible, but keep the component mounted to prevent re-creation
  if (!isVisible) {
    return null;
  }

  const levelInfo = React.useMemo(() => getLevelInfo(currentLevel), [currentLevel]);
  const progressPercentage = React.useMemo(() => 
    (timeLeft / (autoHideDuration / 1000)) * 100, 
    [timeLeft, autoHideDuration]
  );

  return (
    <View style={styles.overlay}>
      <Animated.View
        style={[
          styles.container,
          {
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
          }
        ]}
      >
        <View style={[styles.notification, { backgroundColor: currentColors.card }]}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <Ionicons name="pause" size={20} color="#d97706" />
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: currentColors.foreground }]}>
              🎯 Session Paused
            </Text>
            <Text style={styles.subtitle}>
              Ready to continue when you are!
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleManualClose}
            style={styles.closeButton}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={16} color={currentColors.muted} />
          </TouchableOpacity>
        </View>

        {/* Session Info */}
        <View style={styles.sessionInfo}>
          <View style={styles.sessionInfoRow}>
            <MaterialCommunityIcons name="book-open" size={16} color="#d97706" />
            <Text style={[styles.atomTitle, { color: '#92400e' }]}>
              "{atomTitle}"
            </Text>
          </View>
          <View style={styles.levelInfo}>
            <View style={[styles.levelDot, { backgroundColor: levelInfo.color }]} />
            <Text style={[styles.levelText, { color: '#92400e' }]}>
              Level {currentLevel}: {levelInfo.name}
            </Text>
          </View>
        </View>

        {/* Message */}
        <Text style={[styles.message, { color: currentColors.muted }]}>
          Session paused successfully. Resume anytime to continue learning!
        </Text>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            onPress={handleResumeSession}
            style={styles.resumeButton}
            activeOpacity={0.8}
          >
            <View style={styles.buttonContent}>
              <Ionicons name="play" size={16} color="white" />
              <Text style={styles.resumeButtonText}>Resume Session</Text>
              <Ionicons name="arrow-forward" size={12} color="white" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleManualClose}
            style={[styles.continueButton, { backgroundColor: currentColors.accent }]}
            activeOpacity={0.8}
          >
            <Text style={[styles.continueButtonText, { color: currentColors.foreground }]}>
              Continue Browsing
            </Text>
          </TouchableOpacity>
        </View>

        {/* Auto-hide countdown */}
        <View style={styles.footer}>
          <View style={styles.countdownInfo}>
            <Ionicons name="time" size={12} color={currentColors.muted} />
            <Text style={[styles.countdownText, { color: currentColors.muted }]}>
              Auto-hide in {timeLeft}s
            </Text>
          </View>
          <Text style={[styles.sessionId, { color: currentColors.mutedLight }]}>
            Session ID: {sessionId.slice(-8)}
          </Text>
        </View>

        {/* Progress bar for auto-hide */}
        <View style={[styles.progressBarBackground, { backgroundColor: currentColors.mutedLight }]}>
          <Animated.View
            style={[
              styles.progressBarFill,
              {
                width: `${progressPercentage}%`,
              }
            ]}
          />
        </View>
        </View>
      </Animated.View>
    </View>
  );
}

// Hook for managing pause session notifications
export function usePauseSessionNotification() {
  const [notification, setNotification] = useState<{
    sessionId: string;
    atomTitle: string;
    currentLevel: number;
  } | null>(null);

  const showNotification = useCallback((sessionId: string, atomTitle: string, currentLevel: number) => {
    console.log('🎯 Showing pause notification for session:', sessionId);
    setNotification({ sessionId, atomTitle, currentLevel });
  }, []);

  const hideNotification = useCallback(() => {
    console.log('🎯 Hiding pause notification');
    setNotification(null);
  }, []);

  const resumeSession = useCallback(() => {
    console.log('🎯 Resume session called');
    // This will be handled by the component's navigation
  }, []);

  // Create a stable component that doesn't change on every render
  const NotificationContainer = () => {
    if (!notification) return null;

    return (
      <PauseSessionNotification
        sessionId={notification.sessionId}
        atomTitle={notification.atomTitle}
        currentLevel={notification.currentLevel}
        onClose={hideNotification}
        onResume={resumeSession}
        isVisible={true}
        autoHideDuration={15000}
      />
    );
  };

  return {
    showNotification,
    hideNotification,
    NotificationContainer,
    hasNotification: !!notification
  };
}

const { width: screenWidth } = Dimensions.get('window');

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 50,
    paddingHorizontal: 20,
  },
  container: {
    width: '100%',
    maxWidth: Math.min(screenWidth - 40, 360),
  },
  notification: {
    borderRadius: BorderRadius.lg,
    ...Shadows.lg,
    padding: 16,
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  iconContainer: {
    padding: 8,
    borderRadius: BorderRadius.md,
    backgroundColor: '#fef3c7',
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12,
    color: '#d97706',
    fontWeight: '500',
  },
  closeButton: {
    padding: 4,
  },
  sessionInfo: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fbbf24',
    borderRadius: BorderRadius.md,
    padding: 10,
    marginBottom: 12,
  },
  sessionInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  atomTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
    flex: 1,
  },
  levelInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  levelDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  levelText: {
    fontSize: 12,
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  actionButtons: {
    marginBottom: 12,
  },
  resumeButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: BorderRadius.md,
    marginBottom: 8,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
    marginHorizontal: 8,
  },
  continueButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: BorderRadius.md,
  },
  continueButtonText: {
    fontSize: 14,
    textAlign: 'center',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  countdownInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countdownText: {
    fontSize: 12,
    marginLeft: 4,
  },
  sessionId: {
    fontSize: 12,
  },
  progressBarBackground: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: 4,
    backgroundColor: '#f59e0b',
    borderRadius: 2,
  },
});