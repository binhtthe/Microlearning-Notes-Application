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

interface ConfirmationModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  type?: 'default' | 'danger' | 'warning' | 'success';
  icon?: string;
}

const { width: screenWidth } = Dimensions.get('window');

export function ConfirmationModal({
  visible,
  title,
  message,
  confirmText,
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  type = 'default',
  icon,
}: ConfirmationModalProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const borderColor = useThemeColor({}, 'border');
  const overlayColor = useThemeColor({ light: 'rgba(0,0,0,0.5)', dark: 'rgba(0,0,0,0.7)' }, 'overlay');

  // Get colors based on type
  const getTypeColors = () => {
    switch (type) {
      case 'danger':
        return {
          primary: '#dc2626',
          background: '#fef2f2',
          border: '#fecaca',
        };
      case 'warning':
        return {
          primary: '#d97706',
          background: '#fffbeb',
          border: '#fed7aa',
        };
      case 'success':
        return {
          primary: '#16a34a',
          background: '#f0fdf4',
          border: '#bbf7d0',
        };
      default:
        return {
          primary: '#7c3aed',
          background: '#f3f0ff',
          border: '#e9d5ff',
        };
    }
  };

  const typeColors = getTypeColors();

  // Get default icon based on type
  const getDefaultIcon = () => {
    switch (type) {
      case 'danger':
        return 'warning';
      case 'warning':
        return 'alert-circle';
      case 'success':
        return 'checkmark-circle';
      default:
        return 'help-circle';
    }
  };

  const iconName = icon || getDefaultIcon();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={[styles.overlay, { backgroundColor: overlayColor }]}>
        <View style={[styles.modalContainer, { backgroundColor }]}>
          {/* Icon */}
          <View style={[
            styles.iconContainer, 
            { backgroundColor: typeColors.background, borderColor: typeColors.border }
          ]}>
            <Ionicons name={iconName as any} size={32} color={typeColors.primary} />
          </View>

          {/* Title */}
          <ThemedText style={[styles.title, { color: textColor }]}>
            {title}
          </ThemedText>

          {/* Message */}
          <ThemedText style={[styles.message, { color: mutedColor }]}>
            {message}
          </ThemedText>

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
                {cancelText}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.confirmButton, { backgroundColor: typeColors.primary }]}
              onPress={onConfirm}
            >
              <Text style={styles.confirmButtonText}>
                {confirmText}
              </Text>
            </TouchableOpacity>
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
    borderWidth: 2,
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
    marginBottom: 24,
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
  },
});