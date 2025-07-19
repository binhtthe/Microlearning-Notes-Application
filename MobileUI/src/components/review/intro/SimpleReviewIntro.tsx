import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  ScrollView,
  Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { currentColors, Typography, Shadows } from '@/src/constants';
import { reviewService } from '@/src/services/api/unifiedReviewService';
import { useAuth } from '@/src/context/AuthContext';

const { width } = Dimensions.get('window');

export const SimpleReviewIntro = () => {
  const { getToken, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [startingSession, setStartingSession] = useState(false);
  const [reviewMetadata, setReviewMetadata] = useState<any>(null);
  const [hasExistingSession, setHasExistingSession] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalAtoms = reviewMetadata?.totalCount || 0;
  const learnedToday = Math.max(0, totalAtoms - (reviewMetadata?.dueAtoms?.length || 0));
  const estimatedTime = reviewMetadata?.estimatedReviewTimeMinutes || 15;

  // Fetch review data
  useEffect(() => {
    const fetchReviewData = async () => {
      try {
        setLoading(true);
        const token = await getToken();
        if (!token || !user?.userid) return;

        // Get review metadata
        const metadata = await reviewService.getTodayReviewAtoms(user.userid, 15);
        setReviewMetadata(metadata);

        // Check for existing session
        const sessionCheck = await reviewService.checkForExistingSession(user.userid);
        setHasExistingSession(sessionCheck.hasSession);
      } catch (error) {
        console.error('Error fetching review data:', error);
        setError('Failed to load review data');
      } finally {
        setLoading(false);
      }
    };

    fetchReviewData();
  }, [getToken, user]);

  const handleStartReview = async () => {
    setStartingSession(true);
    try {
      const token = await getToken();
      if (!token || !user?.userid) {
        throw new Error('User not authenticated');
      }

      // Check if we have an existing session to resume
      const existingSessionCheck = await reviewService.checkForExistingSession(user.userid);
      
      if (existingSessionCheck.hasSession && existingSessionCheck.sessionData) {
        router.push(`/unifiedReview/session?sessionId=${existingSessionCheck.sessionData.sessionId}`);
        return;
      }

      // Create new session
      const sessionResponse = await reviewService.getTodaysSession(user.userid, 15);
      router.push(`/unifiedReview/session?sessionId=${sessionResponse.sessionId}`);
    } catch (error) {
      console.error('Error starting review session:', error);
      setError('Failed to start review session');
    } finally {
      setStartingSession(false);
    }
  };

  const getButtonContent = () => {
    if (startingSession) {
      return {
        text: hasExistingSession ? 'Resuming...' : 'Starting...',
        color: currentColors.primary,
        disabled: true
      };
    }

    if (hasExistingSession) {
      return {
        text: 'Continue Unified Session',
        color: '#3b82f6',
        disabled: false
      };
    }

    return {
      text: 'Start Unified Session',
      color: '#10b981',
      disabled: false
    };
  };

  const buttonContent = getButtonContent();

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={currentColors.primary} />
          <Text style={styles.loadingText}>Loading your review session...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="warning" size={48} color={currentColors.error} />
          <Text style={styles.errorTitle}>Failed to Load Review</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity 
            style={styles.retryButton}
            onPress={() => {
              setError(null);
              setLoading(true);
              // Trigger a re-fetch
              setTimeout(() => {
                setLoading(false);
              }, 1000);
            }}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Section - Inspired by web ReviewHeader */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>Today's Learning</Text>
            <Text style={styles.headerSubtitle}>
              Your unified session will contain {Math.min(15, totalAtoms - learnedToday)} priority atoms • ~{Math.ceil(estimatedTime / (totalAtoms || 1) * Math.min(15, totalAtoms - learnedToday))} min session
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.startButton,
              { backgroundColor: buttonContent.color },
              buttonContent.disabled && styles.startButtonDisabled
            ]}
            onPress={handleStartReview}
            disabled={buttonContent.disabled}
          >
            {startingSession ? (
              <ActivityIndicator size="small" color="white" style={styles.buttonIcon} />
            ) : (
              <Ionicons name="play" size={16} color="white" style={styles.buttonIcon} />
            )}
            <Text style={styles.startButtonText}>{buttonContent.text}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Progress Bar Section - Inspired by web ReviewProgressBar */}
      <View style={styles.progressBarContainer}>
        <View style={styles.progressBar}>
          <LinearGradient
            colors={['#a855f7', '#ec4899', '#a855f7']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[
              styles.progressFill,
              { width: `${totalAtoms > 0 ? (learnedToday / totalAtoms) * 100 : 0}%` }
            ]}
          >
            {learnedToday > 0 && (
              <Text style={styles.progressText}>{learnedToday}</Text>
            )}
          </LinearGradient>
        </View>
      </View>

      {/* Main Content Area */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <View style={styles.statIconContainer}>
              <Ionicons name="library" size={24} color={currentColors.primary} />
            </View>
            <Text style={styles.statNumber}>{totalAtoms}</Text>
            <Text style={styles.statLabel}>Total Atoms</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIconContainer}>
              <Ionicons name="checkmark-circle" size={24} color="#10b981" />
            </View>
            <Text style={styles.statNumber}>{learnedToday}</Text>
            <Text style={styles.statLabel}>Learned Today</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIconContainer}>
              <Ionicons name="time" size={24} color="#f59e0b" />
            </View>
            <Text style={styles.statNumber}>{estimatedTime}</Text>
            <Text style={styles.statLabel}>Min Session</Text>
          </View>
        </View>

        {/* Learning System Overview */}
        <View style={styles.overviewCard}>
          <Text style={styles.overviewTitle}>3-Level Learning System</Text>
          <Text style={styles.overviewDescription}>
            Master your knowledge through our scientifically-designed review system
          </Text>
          
          <View style={styles.levelsContainer}>
            <View style={styles.levelCard}>
              <LinearGradient
                colors={['#3b82f6', '#1d4ed8']}
                style={styles.levelIconGradient}
              >
                <Text style={styles.levelNumber}>1</Text>
              </LinearGradient>
              <View style={styles.levelInfo}>
                <Text style={styles.levelTitle}>Recognition</Text>
                <Text style={styles.levelDescription}>Multiple choice, true/false, and matching questions</Text>
              </View>
            </View>
            
            <View style={styles.levelCard}>
              <LinearGradient
                colors={['#8b5cf6', '#7c3aed']}
                style={styles.levelIconGradient}
              >
                <Text style={styles.levelNumber}>2</Text>
              </LinearGradient>
              <View style={styles.levelInfo}>
                <Text style={styles.levelTitle}>Expression</Text>
                <Text style={styles.levelDescription}>Explain concepts in your own words</Text>
              </View>
            </View>
            
            <View style={styles.levelCard}>
              <LinearGradient
                colors={['#ec4899', '#db2777']}
                style={styles.levelIconGradient}
              >
                <Text style={styles.levelNumber}>3</Text>
              </LinearGradient>
              <View style={styles.levelInfo}>
                <Text style={styles.levelTitle}>Application</Text>
                <Text style={styles.levelDescription}>Apply knowledge to real-world scenarios</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Ready to Start Card */}
        <View style={styles.readyCard}>
          <Text style={styles.readyTitle}>Ready to Begin?</Text>
          <Text style={styles.readyDescription}>
            Your personalized learning journey awaits. Start your review session now!
          </Text>
          
          <TouchableOpacity
            style={[
              styles.primaryButton,
              { backgroundColor: buttonContent.color },
              buttonContent.disabled && styles.primaryButtonDisabled
            ]}
            onPress={handleStartReview}
            disabled={buttonContent.disabled}
          >
            {startingSession ? (
              <ActivityIndicator size="small" color="white" style={styles.buttonIcon} />
            ) : (
              <Ionicons name="play" size={20} color="white" style={styles.buttonIcon} />
            )}
            <Text style={styles.primaryButtonText}>{buttonContent.text}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  // Loading & Error States
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  loadingText: {
    fontSize: Typography.fontSize.md,
    color: currentColors.secondary,
    marginTop: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: Typography.fontSize.md,
    color: currentColors.secondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: currentColors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: 'white',
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.medium,
  },
  // Header Section
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
    backgroundColor: currentColors.background,
    ...Shadows.small,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerInfo: {
    flex: 1,
    marginRight: 16,
  },
  headerTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
    lineHeight: 18,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    ...Shadows.small,
  },
  startButtonDisabled: {
    opacity: 0.6,
  },
  buttonIcon: {
    marginRight: 6,
  },
  startButtonText: {
    color: 'white',
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
  },
  // Progress Bar Section
  progressBarContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#e5e7eb',
    borderRadius: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  progressText: {
    fontSize: Typography.fontSize.xs,
    color: 'white',
    fontWeight: Typography.fontWeight.medium,
  },
  // Main Content
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  // Stats Cards
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    paddingTop: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: currentColors.card,
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 4,
    alignItems: 'center',
    ...Shadows.small,
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: currentColors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statNumber: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.secondary,
    textAlign: 'center',
    fontWeight: Typography.fontWeight.medium,
  },
  // Overview Card
  overviewCard: {
    backgroundColor: currentColors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    ...Shadows.medium,
  },
  overviewTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginBottom: 8,
  },
  overviewDescription: {
    fontSize: Typography.fontSize.md,
    color: currentColors.secondary,
    lineHeight: 22,
    marginBottom: 20,
  },
  // Level Cards
  levelsContainer: {
    gap: 12,
  },
  levelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: currentColors.background,
    borderRadius: 12,
    ...Shadows.small,
  },
  levelIconGradient: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  levelNumber: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: 'white',
  },
  levelInfo: {
    flex: 1,
  },
  levelTitle: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginBottom: 4,
  },
  levelDescription: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
    lineHeight: 18,
  },
  // Ready Card
  readyCard: {
    backgroundColor: currentColors.card,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    ...Shadows.medium,
  },
  readyTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginBottom: 8,
  },
  readyDescription: {
    fontSize: Typography.fontSize.md,
    color: currentColors.secondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  // Primary Button
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    minWidth: width * 0.7,
    ...Shadows.medium,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: 'white',
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.bold,
  },
});

export default SimpleReviewIntro;