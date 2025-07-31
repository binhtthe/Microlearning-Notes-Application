import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Modal,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Components
import { ThemedView, ThemedText } from '@/src/components/shared/common';

// Hooks
import { useThemeColor } from '@/src/hooks';

interface EmptyTrashModalProps {
  visible: boolean;
  atomCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

const { width: screenWidth } = Dimensions.get('window');

export function EmptyTrashModal({
  visible,
  atomCount,
  onConfirm,
  onCancel,
}: EmptyTrashModalProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const borderColor = useThemeColor({}, 'border');
  const dangerColor = '#dc2626';
  const overlayColor = useThemeColor({ light: 'rgba(0,0,0,0.5)', dark: 'rgba(0,0,0,0.7)' }, 'overlay');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={[styles.overlay, { backgroundColor: overlayColor }]}>
        <View style={[styles.modalContainer, { backgroundColor }]}>
          {/* Warning Icon */}
          <View style={[styles.iconContainer, { backgroundColor: `${dangerColor}20` }]}>
            <Ionicons name="warning" size={32} color={dangerColor} />
          </View>

          {/* Title */}
          <ThemedText style={[styles.title, { color: textColor }]}>
            Empty Trash
          </ThemedText>

          {/* Warning Message */}
          <ThemedText style={[styles.message, { color: mutedColor }]}>
            {atomCount === 0 
              ? 'Trash is already empty.'
              : `Are you sure you want to permanently delete all ${atomCount} atom(s) in trash? This action cannot be undone.`
            }
          </ThemedText>

          {/* Warning Details */}
          {atomCount > 0 && (
            <View style={[styles.warningBox, { backgroundColor: `${dangerColor}10`, borderColor: `${dangerColor}30` }]}>
              <View style={styles.warningHeader}>
                <Ionicons name="alert-circle" size={16} color={dangerColor} />
                <Text style={[styles.warningTitle, { color: dangerColor }]}>
                  Permanent Action
                </Text>
              </View>
              <Text style={[styles.warningText, { color: mutedColor }]}>
                • All atoms will be permanently removed from your account{'\n'}
                • This action cannot be undone{'\n'}
                • No recovery will be possible
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[
                styles.button,
                styles.cancelButton,
                { borderColor, backgroundColor: 'transparent' }
              ]}
              onPress={onCancel}
            >
              <Text style={[styles.cancelButtonText, { color: textColor }]}>
                Cancel
              </Text>
            </TouchableOpacity>

            {atomCount > 0 && (
              <TouchableOpacity
                style={[styles.button, styles.confirmButton, { backgroundColor: dangerColor }]}
                onPress={onConfirm}
              >
                <Ionicons name="trash" size={16} color="white" />
                <Text style={styles.confirmButtonText}>
                  Empty Trash
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContainer: {
    width: Math.min(screenWidth - 40, 400),
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  message: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  warningBox: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
    marginBottom: 24,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  warningText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  cancelButton: {
    borderWidth: 1,
  },
  confirmButton: {
    // backgroundColor set dynamically
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '500',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: 'white',
    marginLeft: 6,
  },
});