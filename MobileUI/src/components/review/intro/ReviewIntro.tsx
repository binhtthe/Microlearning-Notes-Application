import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  Text,
  Dimensions,
  SafeAreaView,
  Platform,
  Alert,
  RefreshControl
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { currentColors, Shadows, Typography } from '@/src/constants';
import { reviewService } from '@/src/services/api/unifiedReviewService';
import { useAuth } from '@/src/context/AuthContext';
import { convertReviewAtomToAtom } from '@/src/utils/atomConversion';
import { storage } from '@/src/utils/storage';

const { width, height } = Dimensions.get('window');

export const ReviewIntro = () => {
  const { getToken, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [startingSession, setStartingSession] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reviewAtoms, setReviewAtoms] = useState<any[]>([]);
  const [reviewMetadata, setReviewMetadata] = useState<any>(null);
  const [hasExistingSession, setHasExistingSession] = useState(false);
  const [isExistingSessionPaused, setIsExistingSessionPaused] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pauseNotification, setPauseNotification] = useState<{
    sessionId: string;
    atomTitle: string;
    currentLevel: number;
  } | null>(null);

  // Animation values
  const bounceAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const notificationShownRef = useRef(false);
  
  const atomsPerPage = 6;
  const totalAtoms = reviewMetadata?.totalCount || reviewAtoms.length;
  const learnedToday = Math.max(0, totalAtoms - reviewAtoms.length);

  // Check for pause session notification on component mount
  useEffect(() => {
    // Prevent duplicate notifications
    if (notificationShownRef.current) {
      return;
    }

    // In mobile, we can check if we came from a pause via route params
    // For now, we'll just check AsyncStorage for pause info
    const checkPauseInfo = async () => {
      try {
        const pauseInfo = await storage.async.getItem<{
          sessionId: string;
          atomTitle: string;
          currentLevel: number;
        }>('pauseSessionInfo');
        
        if (pauseInfo) {
          console.log('🎯 Detected pause session, showing notification');
          
          notificationShownRef.current = true;
          setPauseNotification(pauseInfo);
          
          // Clean up
          await storage.async.removeItem('pauseSessionInfo');
        }
      } catch (error) {
        console.error('Error parsing pause info:', error);
      }
    };
    
    checkPauseInfo();
  }, []);

  // Check for existing sessions
  useEffect(() => {
    const checkExistingSession = async () => {
      try {
        const token = await getToken();
        if (!token || !user?.userid) {
          console.log('⚠️ No user ID available, skipping session check');
          return;
        }

        console.log('🔍 Checking for existing session...');
        const sessionCheck = await reviewService.checkForExistingSession(user.userid);
        
        setHasExistingSession(sessionCheck.hasSession);
        setIsExistingSessionPaused(sessionCheck.isPaused || false);
        
        console.log('🔍 Session check result:', {
          hasSession: sessionCheck.hasSession,
          isPaused: sessionCheck.isPaused,
          sessionId: sessionCheck.sessionData?.sessionId
        });
      } catch (error) {
        console.error('❌ Error checking for existing session:', error);
        setHasExistingSession(false);
        setIsExistingSessionPaused(false);
      }
    };

    checkExistingSession();
  }, [getToken, user]);

  // Fetch note titles for atoms that don't have noteTitle
  const fetchNoteTitlesForAtoms = async (atoms: any[]) => {
    console.log('🔄 Fetching note titles for atoms...');
    
    const noteTitleCache = new Map<string, string>();
    const noteIdsToFetch = atoms
      .filter(atom => atom.noteId && !atom.noteTitle)
      .map(atom => atom.noteId)
      .filter((noteId, index, arr) => arr.indexOf(noteId) === index);
    
    if (noteIdsToFetch.length === 0) {
      console.log('✅ All atoms already have note titles');
      return atoms;
    }
    
    const { notesService } = await import('@/src/services/api/notesService');
    const notePromises = noteIdsToFetch.map(async (noteId) => {
      if (!noteId) return;

      try {
        const timeoutPromise = new Promise<null>((_, reject) =>
          setTimeout(() => reject(new Error('Timeout')), 3000)
        );

        const notePromise = notesService.getNoteById(noteId);
        const note = await Promise.race([notePromise, timeoutPromise]);

        if (note) {
          noteTitleCache.set(noteId, note.title);
        } else {
          noteTitleCache.set(noteId, 'Unknown Note');
        }
      } catch (error) {
        console.warn(`❌ Failed to fetch note title for ${noteId}:`, error);
        noteTitleCache.set(noteId, 'Unknown Note');
      }
    });
    
    await Promise.allSettled(notePromises);
    
    const updatedAtoms = atoms.map(atom => ({
      ...atom,
      noteTitle: atom.noteTitle || (atom.noteId ? noteTitleCache.get(atom.noteId) : null) || 'Unknown Note'
    }));
    
    console.log('✅ Updated atoms with note titles');
    return updatedAtoms;
  };

  // Fetch review atoms
  const fetchReviewAtoms = async () => {
    try {
      console.log('🚀 Starting to fetch review atoms...');
      setLoading(true);
      setError(null);

      const token = await getToken();
      if (!token || !user?.userid) {
        setError('Authentication required. Please log in.');
        setReviewAtoms([]);
        setLoading(false);
        return;
      }

      console.log('📡 Getting due review atoms...');
      const metadata = await reviewService.getTodayReviewAtoms(user.userid, 20);
      
      if (metadata && metadata.dueAtoms && metadata.dueAtoms.length > 0) {
        console.log('✅ Due atoms retrieved successfully');
        setReviewMetadata(metadata);
        
        console.log('📊 Total Atoms:', metadata.totalCount);
        console.log('📊 Due Atoms:', metadata.dueAtoms?.length || 0);
        console.log('📊 Estimated Time:', metadata.estimatedReviewTimeMinutes);
        
        const atomsWithTitles = await fetchNoteTitlesForAtoms(metadata.dueAtoms);
        const convertedAtoms = atomsWithTitles.map((atom, index) => convertReviewAtomToAtom(atom, index));
        setReviewAtoms(convertedAtoms);
        
        console.log('✅ Successfully loaded review atoms:', convertedAtoms.length);
      } else {
        console.warn('❌ No review atoms data received');
        setReviewAtoms([]);
        setError('No atoms available for review. Check back tomorrow!');
      }
    } catch (err) {
      console.error('❌ Error fetching review atoms:', err);
      setError('Failed to load review atoms. Please try again.');
      setReviewAtoms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviewAtoms();
  }, [getToken, user]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchReviewAtoms();
    setRefreshing(false);
  };

  // Animations
  useEffect(() => {
    // Bounce animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(bounceAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Fade in animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Get button content based on session state
  const getButtonContent = () => {
    if (startingSession) {
      return {
        icon: 'refresh',
        text: hasExistingSession ? 'Resuming...' : 'Starting...',
        color: currentColors.primary
      };
    }

    if (hasExistingSession) {
      return {
        icon: 'play',
        text: 'Continue Unified Session',
        color: '#3b82f6' // Blue
      };
    }

    return {
      icon: 'play',
      text: 'Start Unified Session',
      color: '#10b981' // Green
    };
  };

  const handleStartReview = async () => {
    setStartingSession(true);
    try {
      const token = await getToken();
      if (!token || !user?.userid) {
        throw new Error('User not authenticated');
      }

      console.log('🚀 Starting review session...');
      
      // Check if we have an existing session to resume
      const existingSessionCheck = await reviewService.checkForExistingSession(user.userid);
      
      if (existingSessionCheck.hasSession && existingSessionCheck.sessionData) {
        console.log('✅ Found existing session to resume:', existingSessionCheck.sessionData.sessionId);
        router.push(`/unifiedReview/session?sessionId=${existingSessionCheck.sessionData.sessionId}`);
        return;
      }

      // No existing session, create new one
      if (reviewAtoms.length === 0) {
        throw new Error('No atoms available for review');
      }

      console.log('📝 Creating new unified session...');
      const sessionResponse = await reviewService.getTodaysSession(user.userid, 15);
      
      console.log('✅ Session created:', sessionResponse.sessionId);
      
      if (sessionResponse.atoms.length === 0) {
        throw new Error('No atoms found in the session');
      }

      router.push(`/unifiedReview/session?sessionId=${sessionResponse.sessionId}`);
    } catch (error) {
      console.error('❌ Error starting review session:', error);
      Alert.alert(
        'Error',
        `Failed to start review session: ${error instanceof Error ? error.message : 'Unknown error'}`,
        [{ text: 'OK' }]
      );
    } finally {
      setStartingSession(false);
    }
  };

  const handlePauseNotificationClose = () => {
    setPauseNotification(null);
  };

  const handlePauseNotificationResume = () => {
    if (pauseNotification) {
      router.push(`/unifiedReview/session?sessionId=${pauseNotification.sessionId}`);
    }
    setPauseNotification(null);
  };

  // Pagination logic
  const totalPages = Math.ceil(reviewAtoms.length / atomsPerPage);
  const startIndex = (currentPage - 1) * atomsPerPage;
  const endIndex = startIndex + atomsPerPage;
  const currentAtoms = reviewAtoms.slice(startIndex, endIndex);

  const buttonContent = getButtonContent();

  return (
    <SafeAreaView style={styles.container}>
      {/* Pause Session Notification */}
      {pauseNotification && (
        <View style={styles.pauseNotification}>
          <View style={styles.pauseNotificationContent}>
            <View style={styles.pauseHeader}>
              <View style={styles.pauseIconContainer}>
                <Ionicons name="pause" size={24} color={currentColors.warning} />
              </View>
              <View style={styles.pauseInfo}>
                <Text style={styles.pauseTitle}>🎯 Session Paused</Text>
                <Text style={styles.pauseSubtitle}>Ready to continue when you are!</Text>
              </View>
              <TouchableOpacity onPress={handlePauseNotificationClose}>
                <Ionicons name="close" size={20} color={currentColors.secondary} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.pauseSessionInfo}>
              <Text style={styles.pauseAtomTitle}>"{pauseNotification.atomTitle}"</Text>
              <Text style={styles.pauseLevel}>Level {pauseNotification.currentLevel}</Text>
            </View>
            
            <View style={styles.pauseActions}>
              <TouchableOpacity
                style={styles.resumeButton}
                onPress={handlePauseNotificationResume}
              >
                <Ionicons name="play" size={16} color="white" />
                <Text style={styles.resumeButtonText}>Resume Session</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.continueButton}
                onPress={handlePauseNotificationClose}
              >
                <Text style={styles.continueButtonText}>Continue Browsing</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Header */}
      <Animated.View style={[styles.header, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
        <View style={styles.headerContent}>
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>Today's Learning</Text>
            <Text style={styles.headerSubtitle}>
              Your session will contain {Math.min(15, totalAtoms - learnedToday)} priority atoms • 
              ~{Math.ceil((reviewMetadata?.estimatedReviewTimeMinutes || 15) / (totalAtoms || 1) * Math.min(15, totalAtoms - learnedToday))} min session
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.startButton,
              { backgroundColor: buttonContent.color },
              (startingSession || totalAtoms === 0) && styles.startButtonDisabled
            ]}
            onPress={handleStartReview}
            disabled={startingSession || totalAtoms === 0}
          >
            {startingSession ? (
              <ActivityIndicator size="small" color="white" style={styles.buttonIcon} />
            ) : (
              <Ionicons name={buttonContent.icon as any} size={16} color="white" style={styles.buttonIcon} />
            )}
            <Text style={styles.startButtonText}>{buttonContent.text}</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* Progress Bar */}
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

      {/* Main Content */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Loading State */}
        {loading && (
          <View style={styles.stateContainer}>
            <ActivityIndicator size="large" color={currentColors.primary} />
            <Text style={styles.stateText}>Loading your review atoms...</Text>
          </View>
        )}

        {/* Error State */}
        {error && !loading && (
          <View style={styles.stateContainer}>
            <Ionicons name="warning" size={48} color={currentColors.error} />
            <Text style={styles.stateTitle}>Failed to Load Review Atoms</Text>
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={fetchReviewAtoms}>
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Empty State */}
        {!loading && !error && reviewAtoms.length === 0 && (
          <View style={styles.stateContainer}>
            <Ionicons name="checkmark-circle" size={48} color={currentColors.success} />
            <Text style={styles.stateTitle}>No Review Atoms Due</Text>
            <Text style={styles.stateText}>Great job! You're all caught up with your reviews.</Text>
          </View>
        )}

        {/* Atoms Grid */}
        {!loading && !error && reviewAtoms.length > 0 && (
          <View style={styles.atomsGrid}>
            {currentAtoms.map((atom) => (
              <TouchableOpacity
                key={atom.id}
                style={styles.atomCard}
                onPress={() => router.push(`/atoms/${atom.id}`)}
              >
                <View style={styles.atomHeader}>
                  <View style={styles.atomBadges}>
                    <View style={[styles.categoryBadge, { backgroundColor: getCategoryColor(atom.category) }]}>
                      <Text style={styles.categoryText}>{atom.category}</Text>
                    </View>
                    <View style={[styles.levelBadge, { backgroundColor: getLevelColor(atom.reviewLevel) }]}>
                      <Text style={styles.levelText}>Level {atom.reviewLevel}</Text>
                    </View>
                    {atom.reviewedToday && (
                      <View style={styles.reviewedBadge}>
                        <Text style={styles.reviewedText}>✓ Reviewed</Text>
                      </View>
                    )}
                  </View>
                  <View style={[styles.masteryBadge, { backgroundColor: getMasteryColor(atom.masteryLevel) }]}>
                    <Text style={styles.masteryText}>{atom.masteryLevel}%</Text>
                  </View>
                </View>

                <View style={styles.atomContent}>
                  <Text style={styles.atomTitle} numberOfLines={2}>{atom.title}</Text>
                  <Text style={styles.atomPreview} numberOfLines={2}>{atom.preview}</Text>
                  <View style={styles.atomSource}>
                    <Ionicons name="book" size={12} color={currentColors.secondary} />
                    <Text style={styles.atomSourceText}>{atom.source}</Text>
                  </View>
                </View>

                <View style={styles.atomFooter}>
                  <View style={styles.atomMetrics}>
                    <View style={styles.difficultyIndicator}>
                      <Ionicons name="bulb" size={16} color={currentColors.primary} />
                      <Text style={styles.metricText}>{atom.difficulty}/5</Text>
                    </View>
                    <View style={styles.importanceIndicator}>
                      <Ionicons name="star" size={16} color={currentColors.warning} />
                      <Text style={styles.metricText}>{atom.importance}/5</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Pagination Controls */}
        {!loading && !error && reviewAtoms.length > 0 && totalPages > 1 && (
          <View style={styles.paginationContainer}>
            <Text style={styles.paginationInfo}>
              Showing {startIndex + 1}-{Math.min(endIndex, reviewAtoms.length)} of {reviewAtoms.length} atoms
            </Text>
            <View style={styles.paginationControls}>
              <TouchableOpacity
                style={[styles.paginationButton, currentPage === 1 && styles.paginationButtonDisabled]}
                onPress={() => setCurrentPage(Math.max(currentPage - 1, 1))}
                disabled={currentPage === 1}
              >
                <Ionicons name="chevron-back" size={16} color={currentPage === 1 ? currentColors.disabled : currentColors.primary} />
              </TouchableOpacity>

              {Array.from({ length: Math.min(3, totalPages) }, (_, i) => {
                const pageNum = Math.max(1, Math.min(totalPages - 2, currentPage - 1)) + i;
                return (
                  <TouchableOpacity
                    key={pageNum}
                    style={[
                      styles.paginationNumber,
                      currentPage === pageNum && styles.paginationNumberActive
                    ]}
                    onPress={() => setCurrentPage(pageNum)}
                  >
                    <Text style={[
                      styles.paginationNumberText,
                      currentPage === pageNum && styles.paginationNumberTextActive
                    ]}>
                      {pageNum}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[styles.paginationButton, currentPage === totalPages && styles.paginationButtonDisabled]}
                onPress={() => setCurrentPage(Math.min(currentPage + 1, totalPages))}
                disabled={currentPage === totalPages}
              >
                <Ionicons name="chevron-forward" size={16} color={currentPage === totalPages ? currentColors.disabled : currentColors.primary} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

// Helper functions
function getCategoryColor(category: string): string {
  const colors: Record<string, string> = {
    'javascript': '#f7df1e',
    'react': '#61dafb',
    'typescript': '#3178c6',
    'python': '#3776ab',
    'general': '#6b7280',
    'default': '#8b5cf6'
  };
  return colors[category?.toLowerCase()] || colors.default;
}

function getLevelColor(level: number): string {
  const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6'];
  return colors[Math.min(level - 1, 4)] || colors[0];
}

function getMasteryColor(mastery: number): string {
  if (mastery >= 80) return '#22c55e';
  if (mastery >= 60) return '#eab308';
  if (mastery >= 40) return '#f97316';
  return '#ef4444';
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  // Pause Notification Styles
  pauseNotification: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    zIndex: 1000,
    elevation: 10,
  },
  pauseNotificationContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#fbbf24',
    ...Shadows.medium,
  },
  pauseHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  pauseIconContainer: {
    padding: 8,
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    marginRight: 12,
  },
  pauseInfo: {
    flex: 1,
  },
  pauseTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
  },
  pauseSubtitle: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.warning,
    fontWeight: Typography.fontWeight.medium,
  },
  pauseSessionInfo: {
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  pauseAtomTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: '#92400e',
    marginBottom: 4,
  },
  pauseLevel: {
    fontSize: Typography.fontSize.xs,
    color: '#a16207',
  },
  pauseActions: {
    gap: 8,
  },
  resumeButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  resumeButtonText: {
    color: 'white',
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
  },
  continueButton: {
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  continueButtonText: {
    color: currentColors.secondary,
    fontSize: Typography.fontSize.sm,
  },
  // Header Styles
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
    backgroundColor: currentColors.background,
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
    opacity: 0.5,
  },
  buttonIcon: {
    marginRight: 6,
  },
  startButtonText: {
    color: 'white',
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
  },
  // Progress Bar Styles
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
  // Content Styles
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  // State Styles
  stateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  stateTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  stateText: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: currentColors.primary,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  retryButtonText: {
    color: 'white',
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
  },
  // Atoms Grid Styles
  atomsGrid: {
    gap: 16,
  },
  atomCard: {
    backgroundColor: currentColors.card,
    borderRadius: 12,
    padding: 16,
    ...Shadows.medium,
  },
  atomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  atomBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoryText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.medium,
    color: 'white',
  },
  levelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  levelText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.medium,
    color: 'white',
  },
  reviewedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#dcfce7',
  },
  reviewedText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.medium,
    color: '#166534',
  },
  masteryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 8,
  },
  masteryText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.bold,
    color: 'white',
  },
  atomContent: {
    marginBottom: 12,
  },
  atomTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginBottom: 6,
    lineHeight: 22,
  },
  atomPreview: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
    lineHeight: 20,
    marginBottom: 8,
  },
  atomSource: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  atomSourceText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.secondary,
  },
  atomFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  atomMetrics: {
    flexDirection: 'row',
    gap: 16,
  },
  difficultyIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  importanceIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.secondary,
  },
  // Pagination Styles
  paginationContainer: {
    marginTop: 24,
    alignItems: 'center',
  },
  paginationInfo: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
    marginBottom: 12,
  },
  paginationControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  paginationButton: {
    padding: 8,
    borderWidth: 1,
    borderColor: currentColors.border,
    borderRadius: 6,
  },
  paginationButtonDisabled: {
    opacity: 0.5,
  },
  paginationNumber: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  paginationNumberActive: {
    backgroundColor: currentColors.primary,
  },
  paginationNumberText: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
  },
  paginationNumberTextActive: {
    color: 'white',
  },
});

export default ReviewIntro; 