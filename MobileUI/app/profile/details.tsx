import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { currentColors } from '@/constants/Colors';
import { useAuth } from '@/src/context/AuthContext';
import { userService, UserProfile, UserPreference } from '@/src/api/userService';

export default function ProfileDetailsScreen() {
  const insets = useSafeAreaInsets();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { getToken } = useAuth();
  
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userPreferences, setUserPreferences] = useState<UserPreference | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

        console.log('📡 Fetching user profile for:', targetUserId);

        // Fetch user profile
        const profileResponse = await userService.getUserProfile(targetUserId);
        if (profileResponse.success && profileResponse.data) {
          const profile = userService.convertToUserProfile(profileResponse.data);
          setUserProfile(profile);
        } else {
          setError(profileResponse.message || 'Failed to load user profile');
        }

        // Fetch user preferences
        const preferencesResponse = await userService.getUserPreferences(targetUserId);
        if (preferencesResponse.success && preferencesResponse.data) {
          const preferences = userService.convertToUserPreference(preferencesResponse.data);
          setUserPreferences(preferences);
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

  const handleEditProfile = () => {
    if (userProfile) {
      router.push(`/profile/edit?userId=${userProfile.userId}`);
    }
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

  const subscriptionStatus = userService.getSubscriptionStatus(
    userProfile.subscriptionTier, 
    userProfile.subscriptionExpiry
  );

  return (
    <View style={[styles.container, { backgroundColor: currentColors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: currentColors.card }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={currentColors.foreground} />
        </TouchableOpacity>
        <ThemedText style={[styles.headerTitle, { color: currentColors.foreground }]}>Profile</ThemedText>
        <TouchableOpacity style={styles.editButton} onPress={handleEditProfile}>
          <Ionicons name="create-outline" size={24} color={currentColors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.scrollContainer}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header */}
        <View style={[styles.profileHeader, { backgroundColor: currentColors.card }]}>
          <View style={styles.avatarSection}>
            {userProfile.avatar ? (
              <Image 
                source={{ uri: userProfile.avatar }} 
                style={styles.largeAvatar}
              />
            ) : (
              <View style={[styles.largeAvatar, styles.avatarPlaceholder, { backgroundColor: currentColors.primary }]}>
                <ThemedText style={styles.avatarText}>
                  {userProfile.firstName?.charAt(0)?.toUpperCase() || 'U'}
                </ThemedText>
              </View>
            )}
            {userProfile.isVerified && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
              </View>
            )}
          </View>
          
          <View style={styles.profileInfo}>
            <ThemedText style={[styles.fullName, { color: currentColors.foreground }]}>
              {userProfile.fullName}
            </ThemedText>
            <ThemedText style={[styles.email, { color: currentColors.muted }]}>
              {userProfile.email}
            </ThemedText>
            
            <View style={styles.subscriptionContainer}>
              <View style={[styles.subscriptionBadge, { backgroundColor: subscriptionStatus.color + '20' }]}>
                <Ionicons name="diamond-outline" size={16} color={subscriptionStatus.color} />
                <ThemedText style={[styles.subscriptionText, { color: subscriptionStatus.color }]}>
                  {userService.formatSubscriptionTier(userProfile.subscriptionTier)}
                </ThemedText>
              </View>
            </View>
            
            {userProfile.bio && (
              <ThemedText style={[styles.bio, { color: currentColors.muted }]}>
                {userProfile.bio}
              </ThemedText>
            )}
          </View>
        </View>

        {/* Account Information */}
        <View style={[styles.section, { backgroundColor: currentColors.card }]}>
          <ThemedText style={[styles.sectionTitle, { color: currentColors.foreground }]}>
            Account Information
          </ThemedText>
          
          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: currentColors.primary + '15' }]}>
              <Ionicons name="calendar-outline" size={20} color={currentColors.primary} />
            </View>
            <View style={styles.infoContent}>
              <ThemedText style={[styles.infoLabel, { color: currentColors.muted }]}>Member Since</ThemedText>
              <ThemedText style={[styles.infoValue, { color: currentColors.foreground }]}>
                {new Date(userProfile.createdAt).toLocaleDateString('en-US', { 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </ThemedText>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: currentColors.success + '15' }]}>
              <Ionicons name="time-outline" size={20} color={currentColors.success} />
            </View>
            <View style={styles.infoContent}>
              <ThemedText style={[styles.infoLabel, { color: currentColors.muted }]}>Last Active</ThemedText>
              <ThemedText style={[styles.infoValue, { color: currentColors.foreground }]}>
                {userService.formatRelativeTime(userProfile.lastLogin)}
              </ThemedText>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: currentColors.warning + '15' }]}>
              <Ionicons name="location-outline" size={20} color={currentColors.warning} />
            </View>
            <View style={styles.infoContent}>
              <ThemedText style={[styles.infoLabel, { color: currentColors.muted }]}>Timezone</ThemedText>
              <ThemedText style={[styles.infoValue, { color: currentColors.foreground }]}>
                {userProfile.timezone}
              </ThemedText>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: currentColors.secondary + '15' }]}>
              <Ionicons name="language-outline" size={20} color={currentColors.secondary} />
            </View>
            <View style={styles.infoContent}>
              <ThemedText style={[styles.infoLabel, { color: currentColors.muted }]}>Language</ThemedText>
              <ThemedText style={[styles.infoValue, { color: currentColors.foreground }]}>
                {userProfile.language}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* Subscription Details */}
        <View style={[styles.section, { backgroundColor: currentColors.card }]}>
          <ThemedText style={[styles.sectionTitle, { color: currentColors.foreground }]}>
            Subscription Details
          </ThemedText>
          
          <View style={styles.subscriptionDetails}>
            <View style={styles.subscriptionRow}>
              <ThemedText style={[styles.subscriptionLabel, { color: currentColors.muted }]}>
                Current Plan
              </ThemedText>
              <ThemedText style={[styles.subscriptionValue, { color: currentColors.foreground }]}>
                {userService.formatSubscriptionTier(userProfile.subscriptionTier)}
              </ThemedText>
            </View>
            
            <View style={styles.subscriptionRow}>
              <ThemedText style={[styles.subscriptionLabel, { color: currentColors.muted }]}>
                Status
              </ThemedText>
              <View style={[styles.statusBadge, { backgroundColor: subscriptionStatus.color + '20' }]}>
                <ThemedText style={[styles.statusText, { color: subscriptionStatus.color }]}>
                  {subscriptionStatus.status}
                </ThemedText>
              </View>
            </View>
            
            {userProfile.subscriptionTier !== 'free' && (
              <View style={styles.subscriptionRow}>
                <ThemedText style={[styles.subscriptionLabel, { color: currentColors.muted }]}>
                  Expires
                </ThemedText>
                <ThemedText style={[styles.subscriptionValue, { color: currentColors.foreground }]}>
                  {new Date(userProfile.subscriptionExpiry).toLocaleDateString('en-US', { 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </ThemedText>
              </View>
            )}
          </View>
        </View>

        {/* Study Preferences */}
        {userPreferences && (
          <View style={[styles.section, { backgroundColor: currentColors.card }]}>
            <ThemedText style={[styles.sectionTitle, { color: currentColors.foreground }]}>
              Study Preferences
            </ThemedText>
            
            <View style={styles.preferencesGrid}>
              <View style={styles.preferenceItem}>
                <View style={[styles.preferenceIcon, { backgroundColor: currentColors.primary + '15' }]}>
                  <Ionicons name="target-outline" size={20} color={currentColors.primary} />
                </View>
                <ThemedText style={[styles.preferenceLabel, { color: currentColors.muted }]}>
                  Daily Goal
                </ThemedText>
                <ThemedText style={[styles.preferenceValue, { color: currentColors.foreground }]}>
                  {userPreferences.dailyReviewGoal} reviews
                </ThemedText>
              </View>

              <View style={styles.preferenceItem}>
                <View style={[styles.preferenceIcon, { backgroundColor: currentColors.warning + '15' }]}>
                  <Ionicons name="speedometer-outline" size={20} color={currentColors.warning} />
                </View>
                <ThemedText style={[styles.preferenceLabel, { color: currentColors.muted }]}>
                  Difficulty
                </ThemedText>
                <ThemedText style={[styles.preferenceValue, { color: currentColors.foreground }]}>
                  {userPreferences.reviewDifficulty.charAt(0).toUpperCase() + userPreferences.reviewDifficulty.slice(1)}
                </ThemedText>
              </View>

              <View style={styles.preferenceItem}>
                <View style={[styles.preferenceIcon, { backgroundColor: currentColors.success + '15' }]}>
                  <Ionicons name="school-outline" size={20} color={currentColors.success} />
                </View>
                <ThemedText style={[styles.preferenceLabel, { color: currentColors.muted }]}>
                  Learning Style
                </ThemedText>
                <ThemedText style={[styles.preferenceValue, { color: currentColors.foreground }]}>
                  {userPreferences.learningStyle.charAt(0).toUpperCase() + userPreferences.learningStyle.slice(1)}
                </ThemedText>
              </View>

              <View style={styles.preferenceItem}>
                <View style={[styles.preferenceIcon, { backgroundColor: currentColors.secondary + '15' }]}>
                  <Ionicons name="refresh-outline" size={20} color={currentColors.secondary} />
                </View>
                <ThemedText style={[styles.preferenceLabel, { color: currentColors.muted }]}>
                  Review Mode
                </ThemedText>
                <ThemedText style={[styles.preferenceValue, { color: currentColors.foreground }]}>
                  {userPreferences.reviewMode.charAt(0).toUpperCase() + userPreferences.reviewMode.slice(1)}
                </ThemedText>
              </View>
            </View>
          </View>
        )}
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
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  editButton: {
    padding: 8,
  },

  // Content
  scrollContainer: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 32,
  },

  // Profile Header
  profileHeader: {
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  avatarSection: {
    position: 'relative',
    marginBottom: 16,
  },
  largeAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: 'white',
    fontSize: 36,
    fontWeight: 'bold',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'white',
    borderRadius: 12,
  },
  profileInfo: {
    alignItems: 'center',
  },
  fullName: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  email: {
    fontSize: 16,
    marginBottom: 12,
  },
  subscriptionContainer: {
    marginBottom: 12,
  },
  subscriptionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  subscriptionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  bio: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 8,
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

  // Info Rows
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 14,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
  },

  // Subscription Details
  subscriptionDetails: {
    gap: 12,
  },
  subscriptionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subscriptionLabel: {
    fontSize: 16,
  },
  subscriptionValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // Preferences Grid
  preferencesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  preferenceItem: {
    width: '47%',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  preferenceIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  preferenceLabel: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 4,
  },
  preferenceValue: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});