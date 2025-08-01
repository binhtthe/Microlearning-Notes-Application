import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';

interface NextAtomInfo {
  title: string;
  currentLevel: number;
}

interface SkipAtomConfirmationProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  atomTitle?: string;
  currentLevel?: number;
  nextAtom?: NextAtomInfo;
  isLastAtom?: boolean;
}

const SkipAtomConfirmation: React.FC<SkipAtomConfirmationProps> = ({
  isOpen,
  onConfirm,
  onCancel,
  atomTitle,
  currentLevel,
  nextAtom,
  isLastAtom
}) => {
  const getLevelName = (level: number) => {
    switch (level) {
      case 1: return 'Recognition';
      case 2: return 'Expression';
      case 3: return 'Application';
      default: return 'Review';
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      visible={isOpen}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: currentColors.card }]}>
          {/* Close Button */}
          <TouchableOpacity
            onPress={onCancel}
            style={styles.closeButton}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={20} color={currentColors.muted} />
          </TouchableOpacity>

          <View style={styles.content}>
            {/* Header - Skip Warning */}
            <View style={styles.header}>
              <View style={[styles.iconContainer, { backgroundColor: '#dbeafe' }]}>
                <Ionicons name="play-skip-forward" size={20} color="#2563eb" />
              </View>

              <View style={styles.titleContainer}>
                <Ionicons name="play-skip-forward" size={16} color="#1e40af" style={styles.titleIcon} />
                <Text style={[styles.title, { color: '#1e40af' }]}>
                  Skip Current Atom
                </Text>
              </View>

              <Text style={[styles.subtitle, { color: '#1d4ed8' }]}>
                You're about to skip "{atomTitle}" at Level {currentLevel}: {getLevelName(currentLevel || 1)}
              </Text>

              <View style={[styles.noteContainer, {
                backgroundColor: '#eff6ff',
                borderColor: '#bfdbfe'
              }]}>
                <Text style={[styles.noteText, { color: '#1d4ed8' }]}>
                  <Text style={styles.noteLabel}>ℹ️ Note:</Text> This atom will be marked as incomplete and you'll move to the next atom.
                </Text>
                <Text style={[styles.noteText, { color: '#1d4ed8' }]}>
                  You can review skipped atoms in future sessions.
                </Text>
              </View>
            </View>

            {/* Next Atom Information */}
            {!isLastAtom && nextAtom && (
              <View style={[styles.nextAtomContainer, {
                backgroundColor: '#fefce8',
                borderColor: '#fde047'
              }]}>
                <View style={styles.nextAtomHeader}>
                  <MaterialCommunityIcons name="book-open" size={16} color="#a16207" />
                  <Text style={[styles.nextAtomTitle, { color: '#a16207' }]}>
                    Next Atom
                  </Text>
                </View>
                <Text style={[styles.nextAtomText, { color: '#a16207' }]}>
                  <Text style={styles.nextAtomLabel}>Title:</Text> {nextAtom.title}
                </Text>
                <Text style={[styles.nextAtomText, { color: '#a16207' }]}>
                  <Text style={styles.nextAtomLabel}>Level:</Text> {nextAtom.currentLevel} - {getLevelName(nextAtom.currentLevel)}
                </Text>
              </View>
            )}

            {isLastAtom && (
              <View style={[styles.lastAtomContainer, {
                backgroundColor: '#f0fdf4',
                borderColor: '#bbf7d0'
              }]}>
                <Text style={[styles.lastAtomTitle, { color: '#166534' }]}>
                  🎉 Last Atom in Session
                </Text>
                <Text style={[styles.lastAtomText, { color: '#15803d' }]}>
                  This is the last atom in your current session. Skipping will complete the session.
                </Text>
              </View>
            )}

            {/* Choice Section */}
            <Text style={[styles.choiceTitle, { color: currentColors.foreground }]}>
              What would you like to do?
            </Text>

            <View style={[styles.choiceContainer, { backgroundColor: currentColors.accent }]}>
              <View style={styles.buttonGrid}>
                {/* Cancel Option */}
                <TouchableOpacity
                  onPress={onCancel}
                  style={[styles.choiceButton, {
                    backgroundColor: currentColors.card,
                    borderColor: currentColors.primary + '40'
                  }]}
                  activeOpacity={0.8}
                >
                  <View style={styles.choiceContent}>
                    <View style={[styles.choiceIconContainer, {
                      backgroundColor: currentColors.primary + '20'
                    }]}>
                      <Ionicons name="close" size={16} color={currentColors.primary} />
                    </View>
                    <Text style={[styles.choiceButtonTitle, { color: currentColors.foreground }]}>
                      Keep Learning
                    </Text>
                    <Text style={[styles.choiceButtonText, { color: currentColors.muted }]}>
                      Continue with this atom and complete the level
                    </Text>
                    <View style={styles.choiceAction}>
                      <Ionicons name="location" size={12} color={currentColors.primary} />
                      <Text style={[styles.choiceActionText, { color: currentColors.primary }]}>
                        Stay Here
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>

                {/* Skip Option */}
                <TouchableOpacity
                  onPress={onConfirm}
                  style={[styles.choiceButton, {
                    backgroundColor: currentColors.card,
                    borderColor: '#60a5fa'
                  }]}
                  activeOpacity={0.8}
                >
                  <View style={styles.choiceContent}>
                    <View style={[styles.choiceIconContainer, { backgroundColor: '#dbeafe' }]}>
                      <Ionicons name="play-skip-forward" size={16} color="#2563eb" />
                    </View>
                    <Text style={[styles.choiceButtonTitle, { color: currentColors.foreground }]}>
                      Skip Atom
                    </Text>
                    <Text style={[styles.choiceButtonText, { color: currentColors.muted }]}>
                      {isLastAtom ? 'Complete session' : 'Move to next atom and continue learning'}
                    </Text>
                    <View style={styles.choiceAction}>
                      <Ionicons name="arrow-forward" size={12} color="#2563eb" />
                      <Text style={[styles.choiceActionText, { color: '#2563eb' }]}>
                        {isLastAtom ? 'End Session' : 'Next Atom'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            {/* Progress Indicator */}
            <View style={styles.progressIndicator}>
              <Text style={[styles.progressText, { color: currentColors.muted }]}>
                {isLastAtom
                  ? "You're at the end of your session. Great progress!"
                  : "Skipped atoms will be prioritized in future review sessions."
                }
              </Text>
            </View>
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
  },
  header: {
    alignItems: 'center',
    marginBottom: 8,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  titleIcon: {
    marginRight: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
  },
  noteContainer: {
    borderRadius: BorderRadius.md,
    padding: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  noteText: {
    fontSize: 12,
    marginBottom: 4,
  },
  noteLabel: {
    fontWeight: 'bold',
  },
  nextAtomContainer: {
    borderRadius: BorderRadius.md,
    padding: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  nextAtomHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  nextAtomTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  nextAtomText: {
    fontSize: 12,
    marginBottom: 4,
  },
  nextAtomLabel: {
    fontWeight: 'bold',
  },
  lastAtomContainer: {
    borderRadius: BorderRadius.md,
    padding: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  lastAtomTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  lastAtomText: {
    fontSize: 14,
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
  buttonGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  choiceButton: {
    flex: 1,
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 2,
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
  },
});

export default SkipAtomConfirmation;