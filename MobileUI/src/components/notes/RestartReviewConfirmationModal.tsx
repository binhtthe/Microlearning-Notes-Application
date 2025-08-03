import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius } from '@/src/constants';

interface RestartReviewModalProps {
  visible: boolean;
  noteTitle: string;
  hasReviewedAtoms: boolean;
  onCancel: () => void;
  onConfirm: (clearAllData: boolean) => void;
  isLoading?: boolean;
}

const { width: screenWidth } = Dimensions.get('window');

export default function RestartReviewConfirmationModal({
  visible,
  noteTitle,
  hasReviewedAtoms,
  onCancel,
  onConfirm,
  isLoading = false,
}: RestartReviewModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      {/* Blurred Backdrop */}
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={styles.backdropTouchable}
          activeOpacity={1}
          onPress={onCancel}
        />

        {/* Modal Content */}
        <View style={styles.modalContainer}>
          <View style={styles.modal}>
            {/* Header with Icon */}
            <View style={styles.header}>
              <View style={styles.iconContainer}>
                <Ionicons name="refresh" size={24} color="#2563eb" />
              </View>
              <Text style={styles.title}>Restart Review Session</Text>
            </View>

            {/* Note Title */}
            <View style={styles.noteContainer}>
              <View style={styles.noteCard}>
                <Text style={styles.noteTitle}>"{noteTitle}"</Text>
              </View>
            </View>

            {/* Description */}
            <View style={styles.descriptionContainer}>
              <Text style={styles.description}>
                How would you like to restart your review session?
              </Text>
            </View>

            {/* Action Buttons */}
            <View style={styles.buttonContainer}>
              {/* Continue with current progress */}
              <TouchableOpacity
                style={[styles.button, styles.primaryButton]}
                onPress={() => onConfirm(false)}
                disabled={isLoading}
                activeOpacity={0.8}
              >
                {isLoading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color="white" />
                    <Text style={styles.primaryButtonText}>Starting...</Text>
                  </View>
                ) : (
                  <View style={styles.buttonContent}>
                    <Ionicons name="play" size={16} color="white" />
                    <Text style={styles.primaryButtonText}>Continue with Current Progress</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Clear all progress - only show if there are reviewed atoms */}
              {hasReviewedAtoms && (
                <TouchableOpacity
                  style={[styles.button, styles.destructiveButton]}
                  onPress={() => onConfirm(true)}
                  disabled={isLoading}
                  activeOpacity={0.8}
                >
                  {isLoading ? (
                    <View style={styles.loadingContainer}>
                      <ActivityIndicator size="small" color="white" />
                      <Text style={styles.destructiveButtonText}>Clearing Progress...</Text>
                    </View>
                  ) : (
                    <View style={styles.buttonContent}>
                      <Ionicons name="warning" size={16} color="white" />
                      <Text style={styles.destructiveButtonText}>Clear All Progress & Start Fresh</Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}

              {/* Cancel Button */}
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={onCancel}
                disabled={isLoading}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>

            {/* Warning for clear all progress option */}
            {hasReviewedAtoms && (
              <View style={styles.warningContainer}>
                <View style={styles.warningCard}>
                  <Text style={styles.warningText}>
                    <Text style={styles.warningBold}>⚠️ Warning:</Text> "Clear All Progress" will permanently delete all your review data, scores, and learning progress for this note.
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdropTouchable: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContainer: {
    width: Math.min(400, screenWidth * 0.85), // Reduced from 480 to 400
    maxHeight: '75%', // Reduced from 80% to 75%
  },
  modal: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24, // Reduced from 32 to 24
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20, // Reduced from 24 to 20
  },
  iconContainer: {
    width: 48, // Reduced from 64 to 48
    height: 48, // Reduced from 64 to 48
    borderRadius: 24, // Reduced from 32 to 24
    backgroundColor: '#dbeafe',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10, // Reduced from 12 to 10
  },
  title: {
    fontSize: 15, // Reduced from 16 to 15
    fontWeight: '600',
    color: '#1d4ed8',
    textAlign: 'center',
  },
  noteContainer: {
    width: '100%',
    marginBottom: 20, // Reduced from 24 to 20
  },
  noteCard: {
    backgroundColor: '#f9fafb',
    padding: 14, // Reduced from 16 to 14
    borderRadius: BorderRadius.md,
    borderLeftWidth: 4,
    borderLeftColor: '#3b82f6',
  },
  noteTitle: {
    fontSize: 13, // Reduced from 14 to 13
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
  },
  descriptionContainer: {
    marginBottom: 20, // Reduced from 28 to 20
  },
  description: {
    fontSize: 13, // Reduced from 15 to 13
    color: '#374151',
    textAlign: 'center',
    lineHeight: 18, // Reduced from 22 to 18
    marginTop: 0, // Added explicit margin top
    marginBottom: 0, // Added explicit margin bottom
  },
  buttonContainer: {
    width: '100%',
    gap: 10, // Reduced from 12 to 10
  },
  button: {
    paddingVertical: 10, // Reduced from 12 to 10
    paddingHorizontal: 20, // Reduced from 24 to 20
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44, // Reduced from 48 to 44
  },
  primaryButton: {
    backgroundColor: '#2563eb',
  },
  destructiveButton: {
    backgroundColor: '#dc2626',
  },
  cancelButton: {
    backgroundColor: '#f3f4f6',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6, // Reduced from 8 to 6
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6, // Reduced from 8 to 6
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 13, // Reduced from 14 to 13
    fontWeight: '500',
  },
  destructiveButtonText: {
    color: 'white',
    fontSize: 13, // Reduced from 14 to 13
    fontWeight: '500',
  },
  cancelButtonText: {
    color: '#374151',
    fontSize: 13, // Reduced from 14 to 13
    fontWeight: '500',
  },
  warningContainer: {
    width: '100%',
    marginTop: 14, // Reduced from 16 to 14
  },
  warningCard: {
    backgroundColor: '#fef2f2',
    padding: 10, // Reduced from 12 to 10
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  warningText: {
    color: '#991b1b',
    fontSize: 11, // Reduced from 12 to 11
    textAlign: 'center',
    lineHeight: 15, // Reduced from 16 to 15
  },
  warningBold: {
    fontWeight: '700',
  },
});
