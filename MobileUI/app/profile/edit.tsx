import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, Image, ActivityIndicator, Alert, Platform, Modal } from 'react-native';
// Import ImagePicker with error handling
let ImagePicker: any = null;
try {
  ImagePicker = require('expo-image-picker');
} catch (error) {
  console.warn('ImagePicker not available:', error);
}
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { Input, Button, SizedAvatar } from '@/src/components/shared/ui';
import { currentColors } from '@/src/constants';
import { useAuth } from '@/src/context/AuthContext';
import { userService } from '@/src/services/api/userService';
import type { UserProfile, UserPreference, UserUpdateRequest } from '@/src/services/api/userService';

export default function EditProfileScreen() {
  console.log('🔧 [EDIT_PROFILE] Screen component loaded');
  const insets = useSafeAreaInsets();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { getToken, user, logout } = useAuth();

  console.log('🔧 [EDIT_PROFILE] Params userId:', userId);
  console.log('🔧 [EDIT_PROFILE] Auth user:', user?.userid);
  
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userPreferences, setUserPreferences] = useState<UserPreference | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bio, setBio] = useState('');

  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const [isCancelModalVisible, setIsCancelModalVisible] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Fetch user data
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Get user ID from params or AuthContext
        let targetUserId = userId;
        if (!targetUserId && user) {
          targetUserId = user.userid;
        }

        if (!targetUserId) {
          setError('User ID not found');
          return;
        }

        console.log('📡 Fetching user profile for editing:', targetUserId);

        // Fetch user profile
        const profileResponse = await userService.getUserProfile(targetUserId);
        if (profileResponse.success && profileResponse.data) {
          const profile = userService.convertToUserProfile(profileResponse.data);
          setUserProfile(profile);
          
          // Populate form fields
          setFirstName(profile.firstName || '');
          setLastName(profile.lastName || '');
          setBio(profile.bio || '');
        } else {
          setError(profileResponse.message || 'Failed to load user profile');
        }

      } catch (error) {
        console.error('❌ Error fetching user data:', error);
        setError('Network error occurred');
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserData();
  }, [userId, getToken]);

  const handleSave = async () => {
    if (!userProfile) return;

    try {
      setIsSaving(true);
      setError(null);

      // Update profile
      const profileUpdates: UserUpdateRequest = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        bio: bio.trim(),
      };

      console.log('📡 Updating profile for user:', userProfile.userId);
      console.log('📡 Profile updates:', profileUpdates);

      const profileResponse = await userService.updateUserProfile(userProfile.userId, profileUpdates);
      console.log('📥 Profile update response:', profileResponse);
      
      if (!profileResponse.success) {
        throw new Error(profileResponse.message || 'Failed to update profile');
      }

      console.log('✅ Profile updated successfully');

      Alert.alert(
        'Success',
        'Your profile has been updated successfully.',
        [{ text: 'OK', onPress: () => router.back() }]
      );

    } catch (error) {
      console.error('❌ Error saving profile:', error);
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Failed to save changes. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setIsCancelModalVisible(true);
  };

  // Add handleConfirmCancel function
  const handleConfirmCancel = () => {
    setIsCancelModalVisible(false);
    router.back();
  };

  // Custom Delete Confirmation Modal
  const DeleteConfirmationModal = ({ visible, onCancel, onConfirm, isDeleting }: {
    visible: boolean;
    onCancel: () => void;
    onConfirm: () => void;
    isDeleting: boolean;
  }) => {
    return (
      <Modal
        visible={visible}
        transparent={true}
        animationType="fade"
        onRequestClose={onCancel}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { backgroundColor: currentColors.card }]}>
            {/* Warning Icon */}
            <View style={styles.modalIconContainer}>
              <View style={[styles.iconCircle, { backgroundColor: `${currentColors.error}15` }]}>
                <Ionicons name="warning" size={32} color={currentColors.error} />
              </View>
            </View>

            {/* Title */}
            <ThemedText style={styles.modalTitle}>Delete Account</ThemedText>

            {/* Description */}
            <ThemedText style={styles.modalDescription}>
              Are you sure you want to delete your account? This action cannot be undone and will delete:
            </ThemedText>

            {/* List of what will be deleted */}
            <View style={styles.deletionList}>
              <View style={styles.deletionItem}>
                <View style={styles.deletionIcon}>
                  <Ionicons name="document-text" size={18} color={currentColors.error} />
                </View>
                <ThemedText style={styles.deletionText}>All your notes</ThemedText>
              </View>
              <View style={styles.deletionItem}>
                <View style={styles.deletionIcon}>
                  <Ionicons name="book" size={18} color={currentColors.error} />
                </View>
                <ThemedText style={styles.deletionText}>All your atoms</ThemedText>
              </View>
              <View style={styles.deletionItem}>
                <View style={styles.deletionIcon}>
                  <Ionicons name="settings" size={18} color={currentColors.error} />
                </View>
                <ThemedText style={styles.deletionText}>All your preferences</ThemedText>
              </View>
            </View>

            {/* Warning message */}
            <View style={styles.warningContainer}>
              <Ionicons name="alert-circle" size={20} color={currentColors.warning} />
              <ThemedText style={styles.warningText}>
                This action is permanent and cannot be reversed
              </ThemedText>
            </View>

            {/* Buttons */}
            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.deleteModalCancelButton]} 
                onPress={onCancel}
                disabled={isDeleting}
              >
                <ThemedText style={styles.deleteModalCancelText}>Cancel</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalButton, styles.confirmDeleteButton, isDeleting && styles.disabledButton]} 
                onPress={onConfirm}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color={currentColors.card} />
                ) : (
                  <>
                    <Ionicons name="trash" size={20} color={currentColors.card} style={styles.buttonIcon} />
                    <ThemedText style={styles.confirmDeleteText}>Delete</ThemedText>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // Update handleDeleteAccount function
  const handleDeleteAccount = () => {
    setIsDeleteModalVisible(true);
  };

  // Handle avatar change
  const handleChangeAvatar = async () => {
    try {
      // Check if ImagePicker is available
      if (!ImagePicker) {
        Alert.alert(
          'Feature Unavailable',
          'Image picker is not available. Please restart the app or reinstall to use this feature.',
          [{ text: 'OK' }]
        );
        return;
      }

      // Show options for camera or photo library
      Alert.alert(
        'Change Avatar',
        'Choose how you want to update your profile photo',
        [
          {
            text: 'Camera',
            onPress: () => openCamera(),
          },
          {
            text: 'Photo Library',
            onPress: () => openImagePicker(),
          },
          {
            text: 'Cancel',
            style: 'cancel',
          },
        ]
      );
    } catch (error) {
      console.error('Error changing avatar:', error);
      Alert.alert('Error', 'An error occurred while selecting an image');
    }
  };

  // Open camera
  const openCamera = async () => {
    try {
      // Check if ImagePicker is available
      if (!ImagePicker) {
        Alert.alert('Error', 'Image picker is not available');
        return;
      }

      // Request camera permission
      const cameraPermission = await ImagePicker.requestCameraPermissionsAsync();

      if (cameraPermission.granted === false) {
        Alert.alert(
          'Permission Required',
          'Permission to access camera is required to take a new photo.',
          [{ text: 'OK' }]
        );
        return;
      }

      // Launch camera
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions?.Images || 'Images',
        allowsEditing: true,
        aspect: [1, 1], // Square aspect ratio
        quality: 0.8,
        base64: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        await uploadAvatar(result.assets[0]);
      }
    } catch (error) {
      console.error('Error opening camera:', error);
      Alert.alert('Error', 'An error occurred while opening the camera');
    }
  };

  // Open image picker
  const openImagePicker = async () => {
    try {
      // Check if ImagePicker is available
      if (!ImagePicker) {
        Alert.alert('Error', 'Image picker is not available');
        return;
      }

      // Request permission to access media library
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (permissionResult.granted === false) {
        Alert.alert(
          'Permission Required',
          'Permission to access photo library is required to change your avatar.',
          [{ text: 'OK' }]
        );
        return;
      }

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions?.Images || 'Images',
        allowsEditing: true,
        aspect: [1, 1], // Square aspect ratio
        quality: 0.8,
        base64: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        await uploadAvatar(result.assets[0]);
      }
    } catch (error) {
      console.error('Error opening image picker:', error);
      Alert.alert('Error', 'An error occurred while selecting an image');
    }
  };

  // Upload avatar helper
  const uploadAvatar = async (asset: any) => {
    if (!userProfile) {
      Alert.alert('Error', 'User profile not loaded');
      return;
    }

    setIsUploadingAvatar(true);

    try {
      console.log('🖼️ [EDIT_PROFILE] Starting avatar upload for user:', userProfile.userId);

      // Upload avatar
      const uploadResponse = await userService.uploadUserAvatar(userProfile.userId, asset.uri);

      console.log('🖼️ [EDIT_PROFILE] Upload response:', {
        success: uploadResponse.success,
        hasUrl: !!uploadResponse.data?.url,
        url: uploadResponse.data?.url,
        message: uploadResponse.message
      });

      if (uploadResponse.success && uploadResponse.data?.url) {
        const newAvatarUrl = uploadResponse.data.url;

        // Update local state immediately
        setUserProfile({
          ...userProfile,
          avatar: newAvatarUrl
        });

        console.log('🖼️ [EDIT_PROFILE] Updating profile with new avatar URL:', newAvatarUrl);

        // Update profile in backend with the new avatar URL
        const updateResponse = await userService.updateUserProfile(userProfile.userId, {
          firstName: userProfile.firstName,
          lastName: userProfile.lastName,
          bio: userProfile.bio,
          avatar: newAvatarUrl,
          timezone: userProfile.timezone,
          language: userProfile.language
        });

        console.log('🖼️ [EDIT_PROFILE] Profile update response:', {
          success: updateResponse.success,
          message: updateResponse.message
        });

        if (updateResponse.success) {
          Alert.alert('Success', 'Avatar updated successfully!');
        } else {
          console.error('❌ [EDIT_PROFILE] Failed to update profile with new avatar');
          Alert.alert('Warning', 'Avatar uploaded but failed to save to profile. Please try saving your profile.');
        }
      } else {
        console.error('❌ [EDIT_PROFILE] Avatar upload failed:', uploadResponse.message);
        Alert.alert('Error', uploadResponse.message || 'Failed to upload avatar');
      }
    } catch (error) {
      console.error('❌ [EDIT_PROFILE] Error uploading avatar:', error);
      Alert.alert('Error', 'An error occurred while uploading your avatar');
    } finally {
      setIsUploadingAvatar(false);
    }
  };



  // Add handleConfirmDelete function
  const handleConfirmDelete = async () => {
    try {
      setIsDeleting(true);
      
      if (!user?.userid) {
        Alert.alert('Error', 'User ID not found. Please try logging in again.');
        return;
      }

      const response = await userService.deleteAccount(user.userid);
      
      if (response.success) {
        setIsDeleteModalVisible(false);
        Alert.alert(
          'Account Deleted',
          'Your account has been successfully deleted.',
          [
            {
              text: 'OK',
              onPress: async () => {
                await logout();
                router.replace('/(auth)/login');
              }
            }
          ]
        );
      } else {
        Alert.alert(
          'Error',
          response.message || 'Failed to delete account. Please try again.'
        );
      }
    } catch (error) {
      console.error('Error deleting account:', error);
      Alert.alert(
        'Error',
        'An unexpected error occurred while deleting your account. Please try again later.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  // Custom Cancel Confirmation Modal
  const CancelConfirmationModal = ({ visible, onCancel, onConfirm }: {
    visible: boolean;
    onCancel: () => void;
    onConfirm: () => void;
  }) => {
    return (
      <Modal
        visible={visible}
        transparent={true}
        animationType="fade"
        onRequestClose={onCancel}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { backgroundColor: currentColors.card }]}>
            {/* Warning Icon */}
            <View style={styles.modalIconContainer}>
              <View style={[styles.iconCircle, { backgroundColor: `${currentColors.warning}15` }]}>
                <Ionicons name="alert-circle" size={32} color={currentColors.warning} />
              </View>
            </View>

            {/* Title */}
            <ThemedText style={styles.modalTitle}>Discard Changes</ThemedText>

            {/* Description */}
            <ThemedText style={styles.modalDescription}>
              Are you sure you want to discard your changes? Any unsaved changes will be lost.
            </ThemedText>

            {/* Buttons */}
            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.keepEditingButton]} 
                onPress={onCancel}
              >
                <ThemedText style={styles.keepEditingText}>Keep Editing</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalButton, styles.discardButton]} 
                onPress={onConfirm}
              >
                <Ionicons name="close-circle" size={20} color={currentColors.card} style={styles.buttonIcon} />
                <ThemedText style={styles.discardButtonText}>Discard</ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // Loading state
  if (isLoading) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={currentColors.primary} />
        <ThemedText style={styles.loadingText}>Loading profile...</ThemedText>
      </View>
    );
  }

  // Error state
  if (error || !userProfile) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <Ionicons name="alert-circle-outline" size={48} color={currentColors.error} />
        <ThemedText style={styles.errorText}>{error || 'Failed to load profile'}</ThemedText>
        <TouchableOpacity style={styles.retryButton} onPress={() => router.back()}>
          <ThemedText style={styles.retryText}>Go Back</ThemedText>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: currentColors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
          <ThemedText style={styles.cancelText}>Cancel</ThemedText>
        </TouchableOpacity>
        <ThemedText style={styles.headerTitle}>Edit Profile</ThemedText>
        <TouchableOpacity 
          style={[styles.saveButton]} 
          onPress={handleSave}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <ThemedText style={styles.saveText}>Save</ThemedText>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.scrollContainer}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Photo Section */}
        <View style={[styles.section, { backgroundColor: currentColors.card }]}>
          <ThemedText style={[styles.sectionTitle, { color: currentColors.foreground }]}>
            Profile Photo
          </ThemedText>
          
          <View style={styles.avatarSection}>
            <SizedAvatar
              size="xlarge"
              uri={userProfile?.avatar}
              fallbackText={userService.getUserInitials(userProfile)}
            />
            <TouchableOpacity
              style={[
                styles.changePhotoButton,
                {
                  backgroundColor: currentColors.muted + '15',
                  opacity: (!ImagePicker || isUploadingAvatar) ? 0.5 : 1
                }
              ]}
              onPress={handleChangeAvatar}
              disabled={isUploadingAvatar || !ImagePicker}
            >
              {isUploadingAvatar ? (
                <ActivityIndicator size="small" color={currentColors.muted} />
              ) : (
                <Ionicons name="camera-outline" size={20} color={currentColors.muted} />
              )}
              <ThemedText style={[styles.changePhotoText, { color: currentColors.muted }]}>
                {isUploadingAvatar ? 'Uploading...' : !ImagePicker ? 'Photo Unavailable' : 'Change Photo'}
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        {/* Basic Information */}
        <View style={[styles.section, { backgroundColor: currentColors.card }]}>
          <ThemedText style={[styles.sectionTitle, { color: currentColors.foreground }]}>
            Basic Information
          </ThemedText>
          
          <View style={styles.formRow}>
            <View style={styles.halfWidth}>
              <ThemedText style={[styles.fieldLabel, { color: currentColors.muted }]}>First Name</ThemedText>
              <Input
                value={firstName}
                onChangeText={setFirstName}
                placeholder="Enter first name"
                style={styles.input}
              />
            </View>
            <View style={styles.halfWidth}>
              <ThemedText style={[styles.fieldLabel, { color: currentColors.muted }]}>Last Name</ThemedText>
              <Input
                value={lastName}
                onChangeText={setLastName}
                placeholder="Enter last name"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.formGroup}>
            <ThemedText style={[styles.fieldLabel, { color: currentColors.muted }]}>Bio</ThemedText>
            <Input
              value={bio}
              onChangeText={setBio}
              placeholder="Tell us about yourself..."
              multiline
              numberOfLines={3}
              style={[styles.input, styles.textArea]}
            />
          </View>


        </View>

        {/* Change Password Button */}
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={() => router.push('/(auth)/change-password')}
        >
          <View style={styles.buttonContent}>
            <View style={[styles.iconContainer, { backgroundColor: currentColors.primary + '15' }]}>
              <Ionicons name="key-outline" size={20} color={currentColors.primary} />
            </View>
            <View style={styles.buttonTextContainer}>
              <ThemedText style={[styles.buttonTitle, { color: currentColors.foreground }]}>Change Password</ThemedText>
              <ThemedText style={[styles.buttonSubtitle, { color: currentColors.muted }]}>Update your account security</ThemedText>
            </View>
          </View>
        </TouchableOpacity>

        {/* Delete Account Button */}
        <TouchableOpacity 
          style={styles.deleteButton}
          onPress={handleDeleteAccount}
          disabled={isDeleting}
        >
          <View style={styles.buttonContent}>
            <View style={[styles.iconContainer, { backgroundColor: currentColors.error + '15' }]}>
              {isDeleting ? (
                <ActivityIndicator size="small" color={currentColors.error} />
              ) : (
                <Ionicons name="trash-outline" size={20} color={currentColors.error} />
              )}
            </View>
            <View style={styles.buttonTextContainer}>
              <ThemedText style={[styles.buttonTitle, { color: currentColors.foreground }]}>
                {isDeleting ? 'Deleting Account...' : 'Delete Account'}
              </ThemedText>
              <ThemedText style={[styles.buttonSubtitle, { color: currentColors.muted }]}>
                {isDeleting ? 'This may take a moment' : 'Permanently remove your account'}
              </ThemedText>
            </View>
          </View>
        </TouchableOpacity>
      </ScrollView>

      {/* Cancel Confirmation Modal */}
      <CancelConfirmationModal
        visible={isCancelModalVisible}
        onCancel={() => setIsCancelModalVisible(false)}
        onConfirm={handleConfirmCancel}
      />

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        visible={isDeleteModalVisible}
        onCancel={() => setIsDeleteModalVisible(false)}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeleting}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    opacity: 0.7,
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.7,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: 'rgba(10, 126, 164, 0.1)',
    borderRadius: 8,
  },
  retryText: {
    color: '#0a7ea4',
    fontWeight: '600',
  },
  
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: currentColors.text,
    textAlign: 'center',
    flex: 1,
  },
  cancelButton: {
    padding: 8,
  },
  cancelText: {
    fontSize: 17,
    color: currentColors.muted,
  },
  saveButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: currentColors.primary,
    borderRadius: 8,
  },
  saveText: {
    fontSize: 17,
    color: currentColors.card,
    fontWeight: '600',
  },
  
  // Content
  scrollContainer: {
    flex: 1,
  },
  contentContainer: {
    padding: 12,
    gap: 8,
  },
  section: {
    padding: 12,
    backgroundColor: currentColors.card,
    borderRadius: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    color: currentColors.text,
  },

  // Avatar Section
  avatarSection: {
    alignItems: 'center',
    gap: 16,
  },

  changePhotoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 8,
  },
  changePhotoText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // Form Elements
  formGroup: {
    marginBottom: 8,
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  halfWidth: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    marginBottom: 0,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  buttonSection: {
    marginTop: 0,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: currentColors.card,
    borderRadius: 12,
    marginBottom: 6,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  buttonTextContainer: {
    flex: 1,
  },
  buttonTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  buttonSubtitle: {
    fontSize: 14,
    opacity: 0.8,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: currentColors.card,
    borderRadius: 12,
    marginTop: 4,
  },
  label: {
    fontSize: 16,
  },
  value: {
    fontSize: 16,
    color: currentColors.primary,
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    width: '90%',
    maxWidth: 400,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  modalIconContainer: {
    marginBottom: 16,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  modalDescription: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
    opacity: 0.8,
    lineHeight: 22,
  },
  deletionList: {
    width: '100%',
    marginBottom: 20,
  },
  deletionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 8,
    backgroundColor: currentColors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: `${currentColors.error}30`,
  },
  deletionText: {
    marginLeft: 12,
    fontSize: 16,
    color: currentColors.text,
    opacity: 0.8,
  },
  deletionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: `${currentColors.error}10`,
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${currentColors.warning}15`,
    padding: 12,
    borderRadius: 8,
    marginBottom: 24,
  },
  warningText: {
    marginLeft: 8,
    fontSize: 14,
    color: currentColors.warning,
    flex: 1,
  },
  modalButtons: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  // Cancel modal specific styles
  keepEditingButton: {
    backgroundColor: `${currentColors.muted}15`,
  },
  keepEditingText: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
  },
  discardButton: {
    backgroundColor: currentColors.warning,
  },
  discardButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.card,
  },
  // Delete modal specific styles
  deleteModalCancelButton: {
    backgroundColor: currentColors.border,
  },
  deleteModalCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
  },
  confirmDeleteButton: {
    backgroundColor: currentColors.error,
  },
  confirmDeleteText: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.card,
  },
  buttonIcon: {
    marginRight: 8,
  },
  disabledButton: {
    backgroundColor: currentColors.border,
  },
});