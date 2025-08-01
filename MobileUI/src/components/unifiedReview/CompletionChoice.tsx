import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Dimensions,
  BackHandler,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';

interface CompletionChoiceProps {
  onContinue: () => void;
  onPause: () => void;
  onClose: () => void;
  isSubmitting: boolean;
  atomTitle: string;
  score?: number;
  level: number;
  isSuccess: boolean;
  failureReason?: string;
  isOpen: boolean;
}

export default function CompletionChoice({
  onContinue,
  onPause,
  onClose,
  isSubmitting,
  atomTitle,
  score,
  level,
  isSuccess,
  failureReason,
  isOpen
}: CompletionChoiceProps) {
  const getLevelName = (level: number) => {
    switch (level) {
      case 1: return 'Recognition';
      case 2: return 'Expression';
      case 3: return 'Application';
      default: return 'Review';
    }
  };

  useEffect(() => {
    const handleBackPress = () => {
      if (isOpen) {
        onClose();
        return true; // Prevent default back action
      }
      return false;
    };

    if (isOpen) {
      const backHandler = BackHandler.addEventListener('hardwareBackPress', handleBackPress);
      return () => backHandler.remove();
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <Modal
      visible={isOpen}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: currentColors.card }]}>
          {/* Close Button */}
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButton}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={20} color={currentColors.muted} />
          </TouchableOpacity>

          <View style={styles.content}>
            {/* Header - Success or Failure */}
            <View style={styles.header}>
              <View style={[
                styles.statusIcon,
                { backgroundColor: isSuccess ? '#dcfce7' : '#fef2f2' }
              ]}>
                {isSuccess ? (
                  <Ionicons name="checkmark-circle" size={20} color="#16a34a" />
                ) : (
                  <Ionicons name="close-circle" size={20} color="#dc2626" />
                )}
              </View>

              {isSuccess ? (
                <View style={styles.successTitle}>
                  <MaterialCommunityIcons name="trophy" size={16} color="#166534" />
                  <Text style={[styles.statusTitle, { color: '#166534' }]}>
                    {' '}Level {level} Complete!
                  </Text>
                </View>
              ) : (
                <Text style={[styles.statusTitle, { color: '#991b1b' }]}>
                  Level {level}: {getLevelName(level)} Not Completed
                </Text>
              )}

              {isSuccess ? (
                <Text style={[styles.successMessage, { color: '#15803d' }]}>
                  Great work on "{atomTitle}"! {score !== undefined ? `You scored ${score}%` : ''}
                </Text>
              ) : (
                <View style={styles.failureContainer}>
                  <Text style={[styles.failureMessage, { color: '#b91c1c' }]}>
                    You weren't able to complete Level {level} for "{atomTitle}" this time.
                  </Text>
                  {failureReason && (
                    <Text style={[styles.failureReason, { color: '#b91c1c' }]}>
                      {failureReason}
                    </Text>
                  )}
                </View>
              )}

              {!isSuccess && (
                <Text style={[styles.encouragementText, { color: currentColors.muted }]}>
                  💡 <Text style={styles.encouragementBold}>Remember:</Text> This atom will appear in future review sessions with adjusted priority so you can try again when you're ready.
                </Text>
              )}
            </View>

            {/* Choice Section */}
            <Text style={[styles.choiceTitle, { color: currentColors.foreground }]}>
              What would you like to do next?
            </Text>

            <View style={[styles.choiceContainer, { backgroundColor: currentColors.accent }]}>
              <View style={styles.choiceGrid}>
                {/* Continue Option */}
                <TouchableOpacity
                  onPress={onContinue}
                  disabled={isSubmitting}
                  style={[
                    styles.choiceButton,
                    {
                      backgroundColor: currentColors.card,
                      borderColor: '#bfdbfe',
                      opacity: isSubmitting ? 0.5 : 1,
                    }
                  ]}
                  activeOpacity={0.8}
                >
                  <View style={styles.choiceContent}>
                    <View style={[styles.choiceIconContainer, { backgroundColor: '#dbeafe' }]}>
                      <Ionicons name="arrow-forward" size={16} color="#2563eb" />
                    </View>
                    <Text style={[styles.choiceButtonTitle, { color: currentColors.foreground }]}>
                      Continue Learning
                    </Text>
                    <Text style={[styles.choiceButtonText, { color: currentColors.muted }]}>
                      Move to the next atom and keep building your knowledge
                    </Text>
                    <View style={styles.choiceAction}>
                      <Ionicons name="location" size={12} color="#2563eb" />
                      <Text style={[styles.choiceActionText, { color: '#2563eb' }]}>
                        Next Atom
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>

                {/* Pause Option */}
                <TouchableOpacity
                  onPress={onPause}
                  disabled={isSubmitting}
                  style={[
                    styles.choiceButton,
                    {
                      backgroundColor: currentColors.card,
                      borderColor: '#fcd34d',
                      opacity: isSubmitting ? 0.5 : 1,
                    }
                  ]}
                  activeOpacity={0.8}
                >
                  <View style={styles.choiceContent}>
                    <View style={[styles.choiceIconContainer, { backgroundColor: '#fef3c7' }]}>
                      <Ionicons name="pause" size={16} color="#d97706" />
                    </View>
                    <Text style={[styles.choiceButtonTitle, { color: currentColors.foreground }]}>
                      Take a Break
                    </Text>
                    <Text style={[styles.choiceButtonText, { color: currentColors.muted }]}>
                      Pause your session and resume anytime you're ready
                    </Text>
                    <View style={styles.choiceAction}>
                      <Ionicons name="time" size={12} color="#d97706" />
                      <Text style={[styles.choiceActionText, { color: '#d97706' }]}>
                        Pause Session
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            {/* Progress Indicator */}
            <View style={styles.progressIndicator}>
              <Text style={[styles.progressText, { color: currentColors.muted }]}>
                {isSuccess
                  ? "Great job mastering this concept! Your learning journey continues..."
                  : "Learning takes time and practice. Keep going - you've got this!"
                }
              </Text>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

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
    ...Shadows.lg,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    position: 'relative',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.05)',
    zIndex: 10,
  },
  content: {
    padding: 20,
    paddingTop: 48, // Account for close button
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
  },
  statusIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  successTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  successMessage: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
  },
  failureContainer: {
    backgroundColor: '#fef2f2',
    borderRadius: BorderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
    marginBottom: 8,
  },
  failureMessage: {
    fontSize: 12,
    marginBottom: 4,
  },
  failureReason: {
    fontSize: 12,
  },
  encouragementText: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
  encouragementBold: {
    fontWeight: 'bold',
  },
  choiceTitle: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  choiceContainer: {
    borderRadius: BorderRadius.lg,
    padding: 16,
    marginBottom: 16,
  },
  choiceGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  choiceButton: {
    flex: 1,
    borderWidth: 2,
    borderRadius: BorderRadius.lg,
    padding: 16,
    ...Shadows.md,
  },
  choiceContent: {
    alignItems: 'center',
  },
  choiceIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  choiceButtonTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  choiceButtonText: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 16,
  },
  choiceAction: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  choiceActionText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  progressIndicator: {
    alignItems: 'center',
  },
  progressText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
});