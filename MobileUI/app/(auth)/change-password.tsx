import React, { useState } from 'react';
import { 
  View, 
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Components
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { Input, Button } from '@/src/components/shared/ui';

// Services and Hooks
import { authService } from '@/src/services/api/authService';
import { currentColors } from '@/src/constants';
import { useToastContext } from '@/src/contexts/ToastContext';
import { SUCCESS_MESSAGES } from '@/src/constants';

export default function ChangePasswordScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToastContext();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Password requirements state
  const [requirements, setRequirements] = useState({
    length: false,
    lowercase: false,
    uppercase: false,
    number: false,
    special: false
  });

  // Check password requirements
  const checkPasswordRequirements = (password: string) => {
    setRequirements({
      length: password.length >= 8 && password.length <= 128,
      lowercase: /[a-z]/.test(password),
      uppercase: /[A-Z]/.test(password),
      number: /\d/.test(password),
      special: /[!@#$%^&*()_+\-=\[\]{};':"\\\|,.<>\/?]/.test(password)
    });
  };

  // Update password validation to include requirements check
  const handleNewPasswordChange = (text: string) => {
    setNewPassword(text);
    checkPasswordRequirements(text);
  };

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!currentPassword) {
      newErrors.currentPassword = 'Current password is required';
    }

    if (!newPassword) {
      newErrors.newPassword = 'New password is required';
    } else {
      const passwordError = validatePasswordStrength(newPassword);
      if (passwordError) {
        newErrors.newPassword = passwordError;
      }
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your new password';
    } else if (newPassword !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Validate password strength
  const validatePasswordStrength = (password: string): string | null => {
    if (password.length < 8) {
      return 'Password must be at least 8 characters long';
    }
    if (password.length > 128) {
      return 'Password must not exceed 128 characters';
    }
    if (!/[a-z]/.test(password)) {
      return 'Password must contain at least one lowercase letter';
    }
    if (!/[A-Z]/.test(password)) {
      return 'Password must contain at least one uppercase letter';
    }
    if (!/\d/.test(password)) {
      return 'Password must contain at least one number';
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\\|,.<>\/?]/.test(password)) {
      return 'Password must contain at least one special character';
    }
    return null;
  };

  // Handle password change
  const handlePasswordChange = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      const response = await authService.changePassword(currentPassword, newPassword);

      if (response.error) {
        toast.error(response.error.message || 'Failed to change password. Please try again.');
      } else {
        toast.success(SUCCESS_MESSAGES.PASSWORD_CHANGED || 'Password changed successfully!');
        router.back();
      }
    } catch (error) {
      console.error('Password change error:', error);
      toast.error('An unexpected error occurred. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Custom Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={24} color={currentColors.text} />
        </TouchableOpacity>
        <ThemedText style={styles.headerTitle}>Change Password</ThemedText>
        <View style={styles.headerRight} />
      </View>

      <ScrollView 
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formContainer}>
          <Input
            label="Current Password"
            placeholder="Enter your current password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            isPassword
            error={errors.currentPassword}
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={currentColors.primary} />}
          />

          <Input
            label="New Password"
            placeholder="Enter your new password"
            value={newPassword}
            onChangeText={handleNewPasswordChange}
            isPassword
            error={errors.newPassword}
            leftIcon={<Ionicons name="key-outline" size={20} color={currentColors.primary} />}
          />

          <Input
            label="Confirm New Password"
            placeholder="Confirm your new password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            isPassword
            error={errors.confirmPassword}
            leftIcon={<Ionicons name="checkmark-circle-outline" size={20} color={currentColors.primary} />}
          />

          {/* Password Requirements */}
          <View style={styles.requirementsContainer}>
            <ThemedText style={styles.requirementsTitle}>Password Requirements:</ThemedText>
            <View style={styles.requirementsList}>
              <View style={styles.requirementItem}>
                <Ionicons 
                  name={requirements.length ? "checkmark-circle" : "close-circle"} 
                  size={16} 
                  color={requirements.length ? currentColors.success : currentColors.error} 
                />
                <ThemedText style={[
                  styles.requirementText,
                  { color: requirements.length ? currentColors.success : currentColors.error }
                ]}>
                  At least 8 characters
                </ThemedText>
              </View>

              <View style={styles.requirementItem}>
                <Ionicons 
                  name={requirements.lowercase ? "checkmark-circle" : "close-circle"} 
                  size={16} 
                  color={requirements.lowercase ? currentColors.success : currentColors.error} 
                />
                <ThemedText style={[
                  styles.requirementText,
                  { color: requirements.lowercase ? currentColors.success : currentColors.error }
                ]}>
                  One lowercase letter
                </ThemedText>
              </View>

              <View style={styles.requirementItem}>
                <Ionicons 
                  name={requirements.uppercase ? "checkmark-circle" : "close-circle"} 
                  size={16} 
                  color={requirements.uppercase ? currentColors.success : currentColors.error} 
                />
                <ThemedText style={[
                  styles.requirementText,
                  { color: requirements.uppercase ? currentColors.success : currentColors.error }
                ]}>
                  One uppercase letter
                </ThemedText>
              </View>

              <View style={styles.requirementItem}>
                <Ionicons 
                  name={requirements.number ? "checkmark-circle" : "close-circle"} 
                  size={16} 
                  color={requirements.number ? currentColors.success : currentColors.error} 
                />
                <ThemedText style={[
                  styles.requirementText,
                  { color: requirements.number ? currentColors.success : currentColors.error }
                ]}>
                  One number
                </ThemedText>
              </View>

              <View style={styles.requirementItem}>
                <Ionicons 
                  name={requirements.special ? "checkmark-circle" : "close-circle"} 
                  size={16} 
                  color={requirements.special ? currentColors.success : currentColors.error} 
                />
                <ThemedText style={[
                  styles.requirementText,
                  { color: requirements.special ? currentColors.success : currentColors.error }
                ]}>
                  One special character
                </ThemedText>
              </View>
            </View>
          </View>

          <Button
            title="Change Password"
            onPress={handlePasswordChange}
            isLoading={isLoading}
            disabled={isLoading || Object.keys(errors).length > 0}
            fullWidth
            size="large"
            style={styles.submitButton}
          />
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: currentColors.card,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 16,
  },
  headerRight: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 24,
  },
  formContainer: {
    gap: 20,
  },
  requirementsContainer: {
    paddingHorizontal: 4,
  },
  requirementsTitle: {
    fontSize: 14,
    color: currentColors.muted,
    marginBottom: 12,
  },
  requirementsList: {
    gap: 12,
  },
  requirementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  requirementText: {
    fontSize: 14,
  },
  submitButton: {
    marginTop: 20,
  },
}); 