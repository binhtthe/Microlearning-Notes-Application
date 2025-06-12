import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, Image, ActivityIndicator, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { currentColors } from '@/constants/Colors';
import { useAuth } from '@/src/context/AuthContext';
import { userService, UserProfile, UserPreference } from '@/src/api/userService';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { getToken, logout } = useAuth();
  
  // State for user data
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userPreferences, setUserPreferences] = useState<UserPreference | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDetailedStats, setShowDetailedStats] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Function to decode JWT token (basic decode, not verification)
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

        const token = await getToken();
        if (!token) {
          setError('No authentication token found');
          return;
        }

        const decoded = decodeJWT(token);
        if (!decoded) {
          setError('Invalid authentication token');
          return;
        }

        const userId = decoded.sub || decoded.userId || decoded.id;
        if (!userId) {
          setError('User ID not found in token');
          return;
        }

        console.log('📡 Fetching user profile for:', userId);

        // Fetch user profile
        const profileResponse = await userService.getUserProfile(userId);
        if (profileResponse.success && profileResponse.data) {
          const profile = userService.convertToUserProfile(profileResponse.data);
          setUserProfile(profile);
          console.log('✅ User profile loaded:', profile);
        } else {
          console.error('❌ Failed to fetch user profile:', profileResponse.message);
          setError(profileResponse.message || 'Failed to load user profile');
        }

        // Fetch user preferences
        const preferencesResponse = await userService.getUserPreferences(userId);
        if (preferencesResponse.success && preferencesResponse.data) {
          const preferences = userService.convertToUserPreference(preferencesResponse.data);
          setUserPreferences(preferences);
          console.log('✅ User preferences loaded:', preferences);
        } else {
          console.log('⚠️ Failed to fetch user preferences (might not exist yet):', preferencesResponse.message);
          // Don't set error for preferences as they might not exist yet
        }

      } catch (error) {
        console.error('❌ Error fetching user data:', error);
        setError('Network error occurred');
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserData();
  }, [getToken]);

  // Handle logout with confirmation
  const handleLogout = async () => {
    Alert.alert(
      'Confirm Logout',
      'Are you sure you want to log out?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: performLogout,
        },
      ]
    );
  };

  // Perform the actual logout
  const performLogout = async () => {
    try {
      setIsLoggingOut(true);
      console.log('🚪 User initiated logout from profile page');
      
      await logout();
      
      console.log('✅ Logout completed successfully');
    } catch (error) {
      console.error('❌ Error during logout:', error);
      
      // Show error alert but still try to clear session
      Alert.alert(
        'Logout Error', 
        'There was an issue logging out. You have been logged out locally.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Handle edit profile
  const handleEditProfile = () => {
    if (userProfile) {
      router.push(`/profile/edit?userId=${userProfile.userId}`);
    }
  };

  // Handle view full profile
  const handleViewProfile = () => {
    if (userProfile) {
      router.push(`/profile/details?userId=${userProfile.userId}`);
    }
  };

  // Mock data for stats that aren't yet available from backend
  const mockStats = {
    streak: 12,
    totalNotes: 47,
    knowledgeItems: 183,
    retention: 82,
  };
  
  

  // Mock detailed learning stats data
  const detailedStats = {
    optimalStudyTime: "7:30 AM",
    atomsCreated: 247,
    retentionRate: 83,
    knowledgeHealth: 78,
    totalStudyTime: "42h 15m",
    averageDailyStudy: "45m",
    streak: 12,
    topicsMastered: 8,
    topicsInProgress: 5,
    topicsToReview: 2,
  };

  // Mock topic stats
  const topicStats = [
    { name: "Biology", progress: 85, atoms: 42 },
    { name: "Economics", progress: 76, atoms: 38 },
    { name: "Programming", progress: 92, atoms: 65 },
    { name: "History", progress: 63, atoms: 31 },
    { name: "Mathematics", progress: 71, atoms: 45 },
  ];

  // Get health color based on percentage
  const getHealthColor = (percentage: number) => {
    if (percentage >= 80) return '#4CAF50'; // Green
    if (percentage >= 60) return '#FFC107'; // Yellow
    return '#F44336'; // Red
  };

  // Loading state
  if (isLoading) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={currentColors.primary} />
        <ThemedText style={styles.loadingText}>Loading your profile...</ThemedText>
      </View>
    );
  }

  // Error state
  if (error || !userProfile) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <Ionicons name="alert-circle-outline" size={48} color={currentColors.error} />
        <ThemedText style={styles.errorText}>{error || 'Failed to load profile'}</ThemedText>
        <TouchableOpacity style={styles.retryButton} onPress={() => {
          // Trigger a re-fetch of data
          setIsLoading(true);
          setError(null);
        }}>
          <ThemedText style={styles.retryText}>Retry</ThemedText>
        </TouchableOpacity>
      </View>
    );
  }

  // Get subscription status
  const subscriptionStatus = userService.getSubscriptionStatus(
    userProfile.subscriptionTier, 
    userProfile.subscriptionExpiry
  );

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <ThemedText type="title">Profile</ThemedText>
        <TouchableOpacity style={styles.headerButton} onPress={handleViewProfile}>
          <Ionicons name="person-outline" size={24} color={currentColors.primary} />
        </TouchableOpacity>
      </View>
      
      {/* User Info Card */}
      <ThemedView style={styles.userCard}>
        <TouchableOpacity style={styles.userInfo} onPress={handleViewProfile}>
          <View style={styles.avatarContainer}>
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
            {userProfile.isVerified && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
              </View>
            )}
          </View>
          <View style={styles.userDetails}>
            <ThemedText type="subtitle">{userProfile.fullName}</ThemedText>
            <ThemedText style={styles.email}>{userProfile.email}</ThemedText>
            <View style={styles.subscriptionContainer}>
              <View style={[styles.subscriptionBadge, { backgroundColor: subscriptionStatus.color + '20' }]}>
                <ThemedText style={[styles.subscriptionText, { color: subscriptionStatus.color }]}>
                  {subscriptionStatus.status}
                </ThemedText>
              </View>
            </View>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.editProfileButton} onPress={handleEditProfile}>
          <ThemedText style={styles.editProfileText}>Edit Profile</ThemedText>
        </TouchableOpacity>
      </ThemedView>
      
      {/* Stats Card */}
      <ThemedView style={styles.statsCard}>
        <View style={styles.statsHeader}>
          <ThemedText type="subtitle">Your Statistics</ThemedText>
          <TouchableOpacity 
            style={styles.viewStatsButton}
            onPress={() => setShowDetailedStats(!showDetailedStats)}
          >
            <ThemedText style={styles.viewStatsText}>
              {showDetailedStats ? 'Hide Details' : 'View Details'}
            </ThemedText>
            <Ionicons 
              name={showDetailedStats ? 'chevron-up' : 'chevron-down'} 
              size={16} 
              color={currentColors.primary} 
            />
          </TouchableOpacity>
        </View>
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <ThemedText style={styles.statValue}>{mockStats.totalNotes}</ThemedText>
            <ThemedText style={styles.statLabel}>Notes</ThemedText>
          </View>
          <View style={styles.statItem}>
            <ThemedText style={styles.statValue}>{mockStats.knowledgeItems}</ThemedText>
            <ThemedText style={styles.statLabel}>Knowledge Items</ThemedText>
          </View>
          <View style={styles.statItem}>
            <ThemedText style={styles.statValue}>{mockStats.retention}%</ThemedText>
            <ThemedText style={styles.statLabel}>Retention</ThemedText>
          </View>
          <View style={styles.statItem}>
            <ThemedText style={styles.statValue}>{topicStats.length}</ThemedText>
            <ThemedText style={styles.statLabel}>Topics</ThemedText>
          </View>
        </View>
      </ThemedView>
      
      
      
      {/* Detailed Learning Statistics Section - Conditionally Rendered */}
      {showDetailedStats && (
        <View style={styles.detailedStatsContainer}>
          {/* Knowledge Health Card */}
          <ThemedView style={styles.card}>
            <ThemedText type="subtitle">Knowledge Health</ThemedText>
            <View style={styles.healthContainer}>
              <View style={styles.progressContainer}>
                <View 
                  style={[
                    styles.progressBar, 
                    { width: `${detailedStats.knowledgeHealth}%`, backgroundColor: getHealthColor(detailedStats.knowledgeHealth) }
                  ]} 
                />
              </View>
              <ThemedText type="defaultSemiBold" style={styles.percentage}>{detailedStats.knowledgeHealth}%</ThemedText>
            </View>
            <View style={styles.healthStatsRow}>
              <View style={styles.healthStatItem}>
                <View style={[styles.indicator, { backgroundColor: '#4CAF50' }]} />
                <ThemedText style={styles.healthStatText}>
                  {detailedStats.topicsMastered} Topics Mastered
                </ThemedText>
              </View>
              <View style={styles.healthStatItem}>
                <View style={[styles.indicator, { backgroundColor: '#FFC107' }]} />
                <ThemedText style={styles.healthStatText}>
                  {detailedStats.topicsInProgress} In Progress
                </ThemedText>
              </View>
              <View style={styles.healthStatItem}>
                <View style={[styles.indicator, { backgroundColor: '#F44336' }]} />
                <ThemedText style={styles.healthStatText}>
                  {detailedStats.topicsToReview} Need Review
                </ThemedText>
              </View>
            </View>
          </ThemedView>

          {/* Topics Progress Card */}
          <ThemedView style={styles.card}>
            <ThemedText type="subtitle">Topics Progress</ThemedText>
            {topicStats.map((topic, index) => (
              <View key={index} style={styles.topicItem}>
                <View style={styles.topicHeader}>
                  <ThemedText style={styles.topicName}>{topic.name}</ThemedText>
                  <View style={styles.topicHeaderRight}>
                    <ThemedText style={styles.topicPercentage}>{topic.progress}%</ThemedText>
                    <ThemedText style={styles.topicAtoms}>{topic.atoms} atoms</ThemedText>
                  </View>
                </View>
                <View style={styles.topicProgressContainer}>
                  <View 
                    style={[
                      styles.topicProgressBar, 
                      { width: `${topic.progress}%`, backgroundColor: getHealthColor(topic.progress) }
                    ]} 
                  />
                </View>
              </View>
            ))}
          </ThemedView>

          {/* Study Habits Card */}
          <ThemedView style={styles.card}>
            <ThemedText type="subtitle">Study Habits</ThemedText>
            <View style={styles.studyHabitsContainer}>
              <View style={styles.studyHabitItem}>
                <Ionicons name="alarm-outline" size={24} color={currentColors.primary} />
                <View style={styles.studyHabitContent}>
                  <ThemedText style={styles.studyHabitLabel}>Optimal study time</ThemedText>
                  <ThemedText style={styles.studyHabitValue}>{detailedStats.optimalStudyTime}</ThemedText>
                </View>
              </View>
              <View style={styles.studyHabitItem}>
                <Ionicons name="time-outline" size={24} color={currentColors.primary} />
                <View style={styles.studyHabitContent}>
                  <ThemedText style={styles.studyHabitLabel}>Average daily study</ThemedText>
                  <ThemedText style={styles.studyHabitValue}>{detailedStats.averageDailyStudy}</ThemedText>
                </View>
              </View>
              <View style={styles.studyHabitItem}>
                <Ionicons name="hourglass-outline" size={24} color={currentColors.primary} />
                <View style={styles.studyHabitContent}>
                  <ThemedText style={styles.studyHabitLabel}>Total study time</ThemedText>
                  <ThemedText style={styles.studyHabitValue}>{detailedStats.totalStudyTime}</ThemedText>
                </View>
              </View>
            </View>
          </ThemedView>
        </View>
      )}
      
      {/* Account Options */}
      <ThemedView style={styles.optionsCard}>
        <ThemedText type="subtitle">Account</ThemedText>
        
        <TouchableOpacity style={styles.optionItem}>
          <View style={styles.optionIcon}>
            <Ionicons name="cloud-upload-outline" size={20} color={currentColors.primary} />
          </View>
          <ThemedText style={styles.optionText}>Sync Settings</ThemedText>
          <Ionicons name="chevron-forward" size={20} color={currentColors.muted} />
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.optionItem}>
          <View style={styles.optionIcon}>
            <Ionicons name="notifications-outline" size={20} color={currentColors.primary} />
          </View>
          <ThemedText style={styles.optionText}>Notifications</ThemedText>
          <Ionicons name="chevron-forward" size={20} color={currentColors.muted} />
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.optionItem}>
          <View style={styles.optionIcon}>
            <Ionicons name="lock-closed-outline" size={20} color={currentColors.primary} />
          </View>
          <ThemedText style={styles.optionText}>Privacy</ThemedText>
          <Ionicons name="chevron-forward" size={20} color={currentColors.muted} />
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.optionItem}>
          <View style={styles.optionIcon}>
            <Ionicons name="help-circle-outline" size={20} color={currentColors.primary} />
          </View>
          <ThemedText style={styles.optionText}>Help & Support</ThemedText>
          <Ionicons name="chevron-forward" size={20} color={currentColors.muted} />
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.optionItem, styles.logoutButton, isLoggingOut && styles.logoutButtonDisabled]} 
          onPress={handleLogout}
          disabled={isLoggingOut}
        >
          {isLoggingOut ? (
            <ActivityIndicator size="small" color="#F44336" />
          ) : (
            <Ionicons name="log-out-outline" size={20} color="#F44336" />
          )}
          <ThemedText style={[styles.logoutText, isLoggingOut && styles.logoutTextDisabled]}>
            {isLoggingOut ? 'Logging out...' : 'Log Out'}
          </ThemedText>
        </TouchableOpacity>
      </ThemedView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerButton: {
    padding: 4,
  },
  userCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: 'white',
    borderRadius: 10,
  },
  userDetails: {
    flex: 1,
  },
  email: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
  },
  subscriptionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  subscriptionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  subscriptionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  editProfileButton: {
    backgroundColor: 'rgba(10, 126, 164, 0.1)',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  editProfileText: {
    color: '#0a7ea4',
    fontWeight: '600',
  },
  statsCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  statsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  viewStatsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(10, 126, 164, 0.1)',
  },
  viewStatsText: {
    color: '#0a7ea4',
    fontSize: 14,
    fontWeight: '600',
    marginRight: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  detailedStatsContainer: {
    marginBottom: 16,
  },
  statItem: {
    width: '50%',
    marginBottom: 16,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    opacity: 0.7,
  },
  
  progressBar: {
    height: 8,
    borderRadius: 4,
  },
  
  optionsCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0, 0, 0, 0.1)',
  },
  optionIcon: {
    marginRight: 16,
  },
  optionText: {
    flex: 1,
    fontSize: 16,
  },
  logoutButton: {
    borderBottomWidth: 0,
    justifyContent: 'center',
  },
  logoutButtonDisabled: {
    opacity: 0.6,
  },
  logoutText: {
    color: '#F44336',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 16,
  },
  logoutTextDisabled: {
    opacity: 0.6,
  },
  // Added styles for detailed learning stats
  card: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  healthContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 12,
  },
  progressContainer: {
    flex: 1,
    height: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: 6,
    marginRight: 10,
  },
  percentage: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  healthStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  healthStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  indicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 6,
  },
  healthStatText: {
    fontSize: 12,
    opacity: 0.7,
  },
  topicItem: {
    marginTop: 12,
    marginBottom: 8,
  },
  topicHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  topicName: {
    fontWeight: '500',
  },
  topicHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topicPercentage: {
    fontSize: 14,
    fontWeight: '600',
    marginRight: 10,
    color: '#2196F3',
  },
  topicAtoms: {
    fontSize: 12,
    opacity: 0.7,
  },
  topicProgressContainer: {
    height: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: 4,
    marginBottom: 4,
  },
  topicProgressBar: {
    height: 8,
    borderRadius: 4,
  },
  studyHabitsContainer: {
    marginTop: 12,
  },
  studyHabitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  studyHabitContent: {
    marginLeft: 12,
  },
  studyHabitLabel: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 2,
  },
  studyHabitValue: {
    fontSize: 16,
    fontWeight: '500',
  },
}); 