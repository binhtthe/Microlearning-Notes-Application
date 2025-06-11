import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, Image, ActivityIndicator, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Input } from '@/components/ui/Input';
import { currentColors } from '@/constants/Colors';
import { useAuth } from '@/src/context/AuthContext';
import { userService, UserProfile, UserPreference, UserUpdateRequest, UserPreferenceUpdateRequest } from '@/src/api/userService';

export default function ProfileEditScreen() {
  const insets = useSafeAreaInsets();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { getToken } = useAuth();
  
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userPreferences, setUserPreferences] = useState<UserPreference | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bio, setBio] = useState('');
  const [timezone, setTimezone] = useState('');
  const [language, setLanguage] = useState('');
  const [dailyReviewGoal, setDailyReviewGoal] = useState('10');
  const [reviewDifficulty, setReviewDifficulty] = useState('medium');
  const [learningStyle, setLearningStyle] = useState('visual');
  const [reviewMode, setReviewMode] = useState('spaced');
  const [autoExtractAtoms, setAutoExtractAtoms] = useState(true);

  // Function to decode JWT token
  const decodeJWT = (token: string) => {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload);
    } catch (error) {
      console.error('Error decoding JWT:', error);
      return null;
    }
  };

  // Fetch user data
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Get user ID from params or token
        let targetUserId = userId;
        if (!targetUserId) {
          const token = await getToken();
          if (token) {
            const decoded = decodeJWT(token);
            targetUserId = decoded?.sub || decoded?.userId || decoded?.id;
          }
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
          setTimezone(profile.timezone || 'UTC');
          setLanguage(profile.language || 'en-US');
        } else {
          setError(profileResponse.message || 'Failed to load user profile');
        }

        // Fetch user preferences
        const preferencesResponse = await userService.getUserPreferences(targetUserId);
        if (preferencesResponse.success && preferencesResponse.data) {
          const preferences = userService.convertToUserPreference(preferencesResponse.data);
          setUserPreferences(preferences);
          
          // Populate form fields
          setDailyReviewGoal(preferences.dailyReviewGoal.toString());
          setReviewDifficulty(preferences.reviewDifficulty);
          setLearningStyle(preferences.learningStyle);
          setReviewMode(preferences.reviewMode);
          setAutoExtractAtoms(preferences.autoExtractAtoms);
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
        timezone,
        language,
      };

      console.log('📡 Updating profile for user:', userProfile.userId);
      console.log('📡 Profile updates:', profileUpdates);

      const profileResponse = await userService.updateUserProfile(userProfile.userId, profileUpdates);
      console.log('📥 Profile update response:', profileResponse);
      
      if (!profileResponse.success) {
        throw new Error(profileResponse.message || 'Failed to update profile');
      }

      console.log('✅ Profile updated successfully');

      // Update preferences if they exist, but don't fail if preferences don't exist
      if (userPreferences) {
        const preferencesUpdates: UserPreferenceUpdateRequest = {
          dailyReviewGoal: parseInt(dailyReviewGoal) || 10,
          reviewDifficulty,
          learningStyle,
          reviewMode,
          autoExtractAtoms,
        };

        console.log('📡 Updating preferences for user:', userProfile.userId);
        console.log('📡 Preferences updates:', preferencesUpdates);

        const preferencesResponse = await userService.updateUserPreferences(userProfile.userId, preferencesUpdates);
        console.log('📥 Preferences update response:', preferencesResponse);
        
        if (!preferencesResponse.success) {
          console.warn('⚠️ Failed to update preferences (this is optional):', preferencesResponse.message);
          // Don't throw error for preferences failure since they might not exist yet
        } else {
          console.log('✅ Preferences updated successfully');
        }
      } else {
        console.log('ℹ️ No user preferences to update (they might not exist yet)');
      }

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
    Alert.alert(
      'Discard Changes',
      'Are you sure you want to discard your changes?',
      [
        { text: 'Keep Editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => router.back() }
      ]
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
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: currentColors.card }]}>
        <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
          <ThemedText style={[styles.cancelText, { color: currentColors.error }]}>Cancel</ThemedText>
        </TouchableOpacity>
        <ThemedText style={[styles.headerTitle, { color: currentColors.foreground }]}>Edit Profile</ThemedText>
        <TouchableOpacity 
          style={[styles.saveButton, { backgroundColor: currentColors.primary }]} 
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
            {userProfile.avatar ? (
              <Image 
                source={{ uri: userProfile.avatar }} 
                style={styles.avatar}
              />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder, { backgroundColor: currentColors.primary }]}>
                <ThemedText style={styles.avatarText}>
                  {userProfile.firstName?.charAt(0)?.toUpperCase() || 'U'}
                </ThemedText>
              </View>
            )}
            <TouchableOpacity style={[styles.changePhotoButton, { backgroundColor: currentColors.muted + '15' }]}>
              <Ionicons name="camera-outline" size={20} color={currentColors.muted} />
              <ThemedText style={[styles.changePhotoText, { color: currentColors.muted }]}>
                Change Photo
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

          <View style={styles.formRow}>
            <View style={styles.halfWidth}>
              <ThemedText style={[styles.fieldLabel, { color: currentColors.muted }]}>Timezone</ThemedText>
              <Input
                value={timezone}
                onChangeText={setTimezone}
                placeholder="UTC"
                style={styles.input}
              />
            </View>
            <View style={styles.halfWidth}>
              <ThemedText style={[styles.fieldLabel, { color: currentColors.muted }]}>Language</ThemedText>
              <Input
                value={language}
                onChangeText={setLanguage}
                placeholder="en-US"
                style={styles.input}
              />
            </View>
          </View>
        </View>

        {/* Study Preferences */}
        <View style={[styles.section, { backgroundColor: currentColors.card }]}>
          <ThemedText style={[styles.sectionTitle, { color: currentColors.foreground }]}>
            Study Preferences
          </ThemedText>
          
          <View style={styles.formGroup}>
            <ThemedText style={[styles.fieldLabel, { color: currentColors.muted }]}>Daily Review Goal</ThemedText>
            <Input
              value={dailyReviewGoal}
              onChangeText={setDailyReviewGoal}
              placeholder="10"
              keyboardType="numeric"
              style={styles.input}
            />
          </View>

          <View style={styles.formGroup}>
            <ThemedText style={[styles.fieldLabel, { color: currentColors.muted }]}>Review Difficulty</ThemedText>
            <View style={styles.optionGroup}>
              {['easy', 'medium', 'hard'].map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.optionButton,
                    { 
                      backgroundColor: reviewDifficulty === option 
                        ? currentColors.primary + '20' 
                        : currentColors.muted + '10',
                      borderColor: reviewDifficulty === option 
                        ? currentColors.primary 
                        : 'transparent'
                    }
                  ]}
                  onPress={() => setReviewDifficulty(option)}
                >
                  <ThemedText style={[
                    styles.optionText,
                    { color: reviewDifficulty === option ? currentColors.primary : currentColors.muted }
                  ]}>
                    {option.charAt(0).toUpperCase() + option.slice(1)}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.formGroup}>
            <ThemedText style={[styles.fieldLabel, { color: currentColors.muted }]}>Learning Style</ThemedText>
            <View style={styles.optionGroup}>
              {['visual', 'auditory', 'kinesthetic', 'reading'].map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.optionButton,
                    { 
                      backgroundColor: learningStyle === option 
                        ? currentColors.primary + '20' 
                        : currentColors.muted + '10',
                      borderColor: learningStyle === option 
                        ? currentColors.primary 
                        : 'transparent'
                    }
                  ]}
                  onPress={() => setLearningStyle(option)}
                >
                  <ThemedText style={[
                    styles.optionText,
                    { color: learningStyle === option ? currentColors.primary : currentColors.muted }
                  ]}>
                    {option.charAt(0).toUpperCase() + option.slice(1)}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.formGroup}>
            <ThemedText style={[styles.fieldLabel, { color: currentColors.muted }]}>Review Mode</ThemedText>
            <View style={styles.optionGroup}>
              {['spaced', 'cram', 'mixed'].map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.optionButton,
                    { 
                      backgroundColor: reviewMode === option 
                        ? currentColors.primary + '20' 
                        : currentColors.muted + '10',
                      borderColor: reviewMode === option 
                        ? currentColors.primary 
                        : 'transparent'
                    }
                  ]}
                  onPress={() => setReviewMode(option)}
                >
                  <ThemedText style={[
                    styles.optionText,
                    { color: reviewMode === option ? currentColors.primary : currentColors.muted }
                  ]}>
                    {option.charAt(0).toUpperCase() + option.slice(1)}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.toggleGroup}>
            <View style={styles.toggleContent}>
              <ThemedText style={[styles.toggleLabel, { color: currentColors.foreground }]}>
                Auto-extract Atoms
              </ThemedText>
              <ThemedText style={[styles.toggleDescription, { color: currentColors.muted }]}>
                Automatically extract key concepts from your notes
              </ThemedText>
            </View>
            <TouchableOpacity 
              style={[
                styles.toggleSwitch,
                { backgroundColor: autoExtractAtoms ? currentColors.primary : currentColors.muted + '30' }
              ]}
              onPress={() => setAutoExtractAtoms(!autoExtractAtoms)}
            >
              <View style={[
                styles.toggleKnob,
                { 
                  backgroundColor: 'white',
                  transform: [{ translateX: autoExtractAtoms ? 20 : 2 }]
                }
              ]} />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
    paddingHorizontal: 20,
    paddingBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  cancelButton: {
    padding: 8,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  saveButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 60,
    alignItems: 'center',
  },
  saveText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },

  // Content
  scrollContainer: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 32,
  },

  // Sections
  section: {
    marginBottom: 16,
    paddingHorizontal: 20,
    paddingVertical: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },

  // Avatar Section
  avatarSection: {
    alignItems: 'center',
    gap: 16,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: 'white',
    fontSize: 28,
    fontWeight: 'bold',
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
    marginBottom: 16,
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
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

  // Option Groups
  optionGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // Toggle Switch
  toggleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  toggleContent: {
    flex: 1,
  },
  toggleLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  toggleDescription: {
    fontSize: 14,
  },
  toggleSwitch: {
    width: 44,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleKnob: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
});