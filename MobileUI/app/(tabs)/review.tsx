import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { currentColors, Shadows } from '@/src/constants';
import { useAuth } from '@/src/context/AuthContext';
import { unifiedReviewService, ReviewAtom, GetDueReviewsResponse } from '@/src/services/api/unifiedReviewService';
import { atomService } from '@/src/services/api/atomService';
import { usePauseSessionNotification } from '@/src/components/unifiedReview/PauseSessionNotification';

// Score indicator component that fills a single icon in parts (same as notes page)
const ScoreIndicator = ({
  score,
  icon,
  filledColor,
  emptyColor = currentColors.muted + '40'
}: {
  score: number,
  icon: 'bug' | 'star',
  filledColor: string,
  emptyColor?: string
}) => {
  const iconSize = 16;
  const fillPercentage = (score / 5) * 100;
  const displayScore = Number(score.toFixed(1));

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {/* Icon with fill effect */}
      <View style={{ position: 'relative', width: iconSize, height: iconSize }}>
        {/* Empty icon background */}
        {icon === 'bug' ? (
          <MaterialCommunityIcons
            name="bug-outline"
            size={iconSize}
            color={emptyColor}
            style={{ position: 'absolute' }}
          />
        ) : (
          <Ionicons
            name={`${icon}-outline`}
            size={iconSize}
            color={emptyColor}
            style={{ position: 'absolute' }}
          />
        )}
        {/* Filled icon overlay */}
        <View style={{
          position: 'absolute',
          width: `${fillPercentage}%`,
          height: '100%',
          overflow: 'hidden'
        }}>
          {icon === 'bug' ? (
            <MaterialCommunityIcons
              name="bug"
              size={iconSize}
              color={filledColor}
              style={{ position: 'absolute' }}
            />
          ) : (
            <Ionicons
              name={icon}
              size={iconSize}
              color={filledColor}
              style={{ position: 'absolute' }}
            />
          )}
        </View>
      </View>

      {/* Score text with one decimal place */}
      <Text style={[styles.scoreText, { color: currentColors.muted + '99' }]}>
        {displayScore}/5
      </Text>
    </View>
  );
};

// Helper function to strip HTML tags (same as notes page)
const stripHtmlTags = (html: string): string => {
  return html.replace(/<[^>]*>/g, '');
};

// Empty State Component
const EmptyState = ({ onRefresh }: { onRefresh: () => void }) => (
  <View style={styles.emptyState}>
    <Ionicons name="checkmark-circle-outline" size={80} color={currentColors.primary} />
    <ThemedText style={styles.emptyStateTitle}>All Caught Up!</ThemedText>
    <ThemedText style={styles.emptyStateDescription}>
      No atoms are due for review right now. Great job staying on top of your learning!
    </ThemedText>
    <TouchableOpacity
      style={[styles.refreshButton, { backgroundColor: currentColors.primary }]}
      onPress={onRefresh}
    >
      <Ionicons name="refresh" size={16} color={currentColors.card} />
      <ThemedText style={[styles.refreshButtonText, { color: currentColors.card }]}>
        Check Again
      </ThemedText>
    </TouchableOpacity>
  </View>
);

// Loading State Component
const LoadingState = () => (
  <View style={styles.loadingState}>
    <ActivityIndicator size="large" color={currentColors.primary} />
    <ThemedText style={styles.loadingText}>Loading review atoms...</ThemedText>
  </View>
);

// Error State Component
const ErrorState = ({ error, onRetry }: { error: string; onRetry: () => void }) => (
  <View style={styles.errorState}>
    <Ionicons name="alert-circle-outline" size={60} color={currentColors.error} />
    <ThemedText style={styles.errorTitle}>Something went wrong</ThemedText>
    <ThemedText style={styles.errorDescription}>{error}</ThemedText>
    <TouchableOpacity
      style={[styles.retryButton, { backgroundColor: currentColors.primary }]}
      onPress={onRetry}
    >
      <Ionicons name="refresh" size={16} color={currentColors.card} />
      <ThemedText style={[styles.retryButtonText, { color: currentColors.card }]}>
        Try Again
      </ThemedText>
    </TouchableOpacity>
  </View>
);

// Main Review Screen Component
export default function ReviewScreen() {
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const searchParams = useLocalSearchParams();

  // Pause session notification hook
  const { showNotification, NotificationContainer } = usePauseSessionNotification();

  // Ref to track if notification has been shown to prevent duplicate notifications
  const notificationShownRef = useRef(false);

  // State management
  const [reviewAtoms, setReviewAtoms] = useState<ReviewAtom[]>([]);
  const [reviewMetadata, setReviewMetadata] = useState<GetDueReviewsResponse | null>(null); // eslint-disable-line @typescript-eslint/no-unused-vars
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasExistingSession, setHasExistingSession] = useState(false);
  const [isExistingSessionPaused, setIsExistingSessionPaused] = useState(false);
  const [checkingSession, setCheckingSession] = useState(false);

  // Check for pause session notification and completion messages on page load
  useEffect(() => {
    // Prevent duplicate notifications
    if (notificationShownRef.current) {
      return;
    }

    const fromPause = searchParams.fromPause as string;
    const fromCompletion = searchParams.fromCompletion as string;
    const sessionId = searchParams.sessionId as string;
    const atomTitle = searchParams.atomTitle as string;
    const currentLevel = searchParams.currentLevel as string;

    if (fromPause === 'true' && sessionId && atomTitle && currentLevel) {
      console.log('🎯 Detected pause session redirect, showing notification');

      // Mark notification as shown
      notificationShownRef.current = true;

      // Show the pause session notification
      showNotification(
        sessionId,
        decodeURIComponent(atomTitle),
        parseInt(currentLevel, 10) || 1
      );

      // Clean up URL parameters by navigating to clean URL
      // Note: In React Native, we don't need to clean URL params like in web
      // The notification will handle the session resumption
    } else if (fromCompletion === 'true' && sessionId) {
      console.log('🎉 Detected session completion redirect');

      // Mark notification as shown
      notificationShownRef.current = true;

      // Show completion alert
      Alert.alert(
        'Session Complete!',
        'Great job! You have completed your review session.',
        [{ text: 'OK' }]
      );
    }
  }, [searchParams, showNotification]);

  // Function to check for existing sessions (similar to web frontend)
  const checkForExistingSession = useCallback(async () => {
    if (!user?.userid) return;

    try {
      setCheckingSession(true);
      console.log('🔍 [REVIEW] Checking for existing session (backend-based)...');
      console.log('🔍 [REVIEW] User ID:', user.userid);

      // This is a READ-ONLY check that queries the backend directly
      const sessionCheck = await unifiedReviewService.checkForExistingSession(user.userid);

      console.log('🔍 [REVIEW] Raw session check response:', sessionCheck);

      setHasExistingSession(sessionCheck.hasSession);
      setIsExistingSessionPaused(sessionCheck.isPaused || false);

      console.log('🔍 [REVIEW] Session check result (READ-ONLY):', {
        hasSession: sessionCheck.hasSession,
        isPaused: sessionCheck.isPaused,
        sessionId: sessionCheck.sessionData?.sessionId
      });

      console.log('🔍 [REVIEW] Button state will be:', {
        hasExistingSession: sessionCheck.hasSession,
        buttonIcon: sessionCheck.hasSession ? 'pause' : 'play',
        buttonText: sessionCheck.hasSession ? 'Continue Review Session' : 'Start Review Session'
      });
    } catch (error) {
      console.error('❌ [REVIEW] Error checking for existing session:', error);
      // Default to no existing session on error
      setHasExistingSession(false);
      setIsExistingSessionPaused(false);
    } finally {
      setCheckingSession(false);
    }
  }, [user?.userid]);

  // Function to enrich review atoms with proper note titles
  const enrichAtomsWithNoteTitles = useCallback(async (atoms: ReviewAtom[]): Promise<ReviewAtom[]> => {
    if (!user?.userid) return atoms;

    try {
      console.log('🔍 [REVIEW] Enriching atoms with note titles...');

      // Get all user atoms which have proper note titles
      const userAtoms = await atomService.getAtomsByUser(user.userid);
      console.log('📚 [REVIEW] Fetched user atoms for note titles:', userAtoms.length);

      // Create a map of atomId -> noteTitle for quick lookup
      const noteTitleMap = new Map<string, string>();
      userAtoms.forEach(atom => {
        if (atom.noteTitle && atom.noteTitle !== 'No Source Note') {
          noteTitleMap.set(atom.atomId, atom.noteTitle);
        }
      });

      console.log('🗺️ [REVIEW] Note title map created:', noteTitleMap.size, 'entries');

      // Enrich review atoms with proper note titles
      const enrichedAtoms = atoms.map(reviewAtom => ({
        ...reviewAtom,
        noteTitle: noteTitleMap.get(reviewAtom.atomId) || reviewAtom.noteTitle || 'Untitled Note'
      }));

      console.log('✅ [REVIEW] Enriched atoms with note titles');
      return enrichedAtoms;
    } catch (error) {
      console.error('❌ [REVIEW] Failed to enrich atoms with note titles:', error);
      return atoms; // Return original atoms if enrichment fails
    }
  }, [user]);

  // Fetch review atoms
  const fetchReviewAtoms = useCallback(async () => {
    try {
      console.log('🚀 [REVIEW] Starting to fetch review atoms...');
      setLoading(true);
      setError(null);

      // Check authentication
      if (!isAuthenticated || !user) {
        console.error('❌ [REVIEW] User not authenticated');
        setError('Please log in to view your review atoms');
        setReviewAtoms([]);
        return;
      }

      console.log('✅ [REVIEW] User authenticated:', user.userid);

      // Get review atoms using the unified review service
      const metadata = await unifiedReviewService.getTodayReviewAtoms(user.userid, 20);

      console.log('📦 [REVIEW] Received review metadata:', metadata);

      if (metadata && metadata.dueAtoms && metadata.dueAtoms.length > 0) {
        console.log('✅ [REVIEW] Due atoms retrieved successfully');
        setReviewMetadata(metadata);

        // Enrich atoms with proper note titles
        const enrichedAtoms = await enrichAtomsWithNoteTitles(metadata.dueAtoms);
        setReviewAtoms(enrichedAtoms);

        console.log('📊 [REVIEW] Review session info:', {
          totalCount: metadata.totalCount,
          dueAtomsCount: metadata.dueAtoms.length,
          estimatedTime: metadata.estimatedReviewTimeMinutes,
          level1Count: metadata.level1Count,
          level2Count: metadata.level2Count,
          level3Count: metadata.level3Count
        });
      } else {
        console.log('📭 [REVIEW] No review atoms found');
        setReviewAtoms([]);
        setReviewMetadata(null);
      }
    } catch (err) {
      console.error('❌ [REVIEW] Error fetching review atoms:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to load review atoms';
      setError(errorMessage);
      setReviewAtoms([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthenticated, user, enrichAtomsWithNoteTitles]);

  // Initial load
  useEffect(() => {
    if (!authLoading && isAuthenticated && user && user.userid) {
      const timer = setTimeout(() => {
        fetchReviewAtoms();
        checkForExistingSession(); // Check for existing session
      }, 100);

      return () => clearTimeout(timer);
    } else if (!authLoading && !isAuthenticated) {
      console.log('❌ [REVIEW] User not authenticated');
      setError('Please log in to view your review atoms');
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, user, fetchReviewAtoms, checkForExistingSession]);

  // Handle refresh
  const handleRefresh = () => {
    setRefreshing(true);
    fetchReviewAtoms();
    checkForExistingSession(); // Also refresh session state
  };

  // Handle start review
  const handleStartReview = async (atomId: string) => {
    try {
      console.log('🎯 [REVIEW] Starting review for atom:', atomId);

      if (!user) {
        Alert.alert('Error', 'Please log in to start reviewing');
        return;
      }

      // Start a unified review session
      const sessionData = await unifiedReviewService.startUnifiedSession(user.userid, 15);

      console.log('✅ [REVIEW] Session started:', sessionData.sessionId);

      // For now, show an alert since review session screen doesn't exist yet
      Alert.alert(
        'Review Session Started',
        `Session ${sessionData.sessionId} created for atom ${atomId}. Review session screen coming soon!`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('❌ [REVIEW] Error starting review:', error);
      Alert.alert('Error', 'Failed to start review session. Please try again.');
    }
  };

  // Handle start all reviews - Navigate to unified review session
  const handleStartAllReviews = async () => {
    try {
      if (!user) {
        Alert.alert('Error', 'Please log in to start reviewing');
        return;
      }

      if (reviewAtoms.length === 0) {
        Alert.alert('Info', 'No atoms available for review');
        return;
      }

      console.log('🎯 [REVIEW] Starting/continuing daily unified review session');

      // Check for existing session first (similar to web frontend logic)
      const existingSessionCheck = await unifiedReviewService.checkForExistingSession(user.userid);

      if (existingSessionCheck.hasSession && existingSessionCheck.sessionData) {
        console.log('✅ [REVIEW] Found existing session to resume:', existingSessionCheck.sessionData.sessionId);

        // Navigate to resume existing session
        router.push(`/unifiedReview/session?sessionId=${existingSessionCheck.sessionData.sessionId}`);
        return;
      }

      // No existing session, start a new unified review session
      console.log('🆕 [REVIEW] No existing session found, starting new session');
      const sessionData = await unifiedReviewService.startUnifiedSession(user.userid, reviewAtoms.length);

      console.log('✅ [REVIEW] New daily session started:', sessionData.sessionId);

      // Update local state to reflect new session
      setHasExistingSession(true);
      setIsExistingSessionPaused(false);

      // Navigate to the unified review session
      router.push(`/unifiedReview/session?sessionId=${sessionData.sessionId}`);

    } catch (error) {
      console.error('❌ [REVIEW] Error starting review session:', error);
      Alert.alert('Error', 'Failed to start review session. Please try again.');
    }
  };

  // Render the screen
  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Pause Session Notification */}
      <NotificationContainer />

      {/* Custom Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={24} color={currentColors.text} />
        </TouchableOpacity>

        <ThemedText type="title" style={styles.headerTitle}>
          Atom Review
        </ThemedText>

        <View style={styles.headerActions}>
          {/* Review Intro Button */}
          <TouchableOpacity
            style={styles.introButton}
            onPress={() => router.push('/unifiedReview/review-intro')}
          >
            <Ionicons name="information-circle-outline" size={24} color={currentColors.primary} />
          </TouchableOpacity>

          {reviewAtoms.length > 0 && (
            <TouchableOpacity
              style={styles.startAllButton}
              onPress={handleStartAllReviews}
              disabled={checkingSession}
            >
              {checkingSession ? (
                <ActivityIndicator size={24} color={currentColors.primary} />
              ) : hasExistingSession ? (
                <Ionicons name="pause-circle" size={24} color={currentColors.primary} />
              ) : (
                <Ionicons name="play-circle" size={24} color={currentColors.primary} />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {loading && <LoadingState />}

        {error && !loading && (
          <ErrorState error={error} onRetry={fetchReviewAtoms} />
        )}

        {!loading && !error && reviewAtoms.length === 0 && (
          <EmptyState onRefresh={handleRefresh} />
        )}

        {!loading && !error && reviewAtoms.length > 0 && (
          <ScrollView
            style={styles.atomsList}
            contentContainerStyle={styles.atomsListContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                colors={[currentColors.primary]}
                tintColor={currentColors.primary}
              />
            }
            showsVerticalScrollIndicator={false}
          >
            {reviewAtoms.map((atom, index) => (
              <TouchableOpacity
                key={atom.atomId || index}
                onPress={() => {
                  console.log('📚 [REVIEW] Atom pressed:', atom.atomId, atom.title);
                  handleStartReview(atom.atomId);
                }}
                activeOpacity={0.7}
              >
                <ThemedView style={styles.noteCard}>
                  <View style={styles.noteTitleRow}>
                    <ThemedText type="defaultSemiBold" style={styles.noteTitle}>
                      {atom.title || 'Untitled Atom'}
                    </ThemedText>
                    <View style={styles.badgesContainer}>
                      {/* Type badge */}
                      <View style={styles.typeBadge}>
                        <ThemedText style={styles.typeText}>{atom.type || 'concept'}</ThemedText>
                      </View>
                    </View>
                  </View>

                  <ThemedText style={styles.notePreview} numberOfLines={2}>
                    {stripHtmlTags(atom.content).substring(0, 100)}...
                  </ThemedText>

                  {/* Tags section */}
                  {atom.tags && atom.tags.length > 0 && (
                    <View style={styles.tagsContainer}>
                      {atom.tags.slice(0, 2).map((tag, index) => (
                        <View
                          key={index}
                          style={[styles.tag, { backgroundColor: '#F5F5F5' }]}
                        >
                          <ThemedText style={[styles.tagText, { color: '#666' }]}>{tag.toUpperCase()}</ThemedText>
                        </View>
                      ))}
                      {atom.tags.length > 2 && (
                        <ThemedText style={[styles.moreTagsText, { color: currentColors.muted }]}>
                          +{atom.tags.length - 2}
                        </ThemedText>
                      )}
                    </View>
                  )}

                  {/* Source note section */}
                  {atom.noteId && (
                    <ThemedText style={styles.sourceNoteText}>
                      Source: {atom.noteTitle && atom.noteTitle.trim() !== '' ? atom.noteTitle : 'Untitled Note'}
                    </ThemedText>
                  )}

                  <View style={styles.noteFooter}>
                    <View style={styles.scoresContainer}>
                      {/* Difficulty Indicator - Bug icon with fill */}
                      <View style={styles.scoreItem}>
                        <ScoreIndicator
                          score={atom.difficultyScore || 0}
                          icon="bug"
                          filledColor={currentColors.primary}
                        />
                      </View>

                      {/* Importance Indicator - Star icon with fill */}
                      <View style={styles.scoreItem}>
                        <ScoreIndicator
                          score={atom.importanceScore || 0}
                          icon="star"
                          filledColor="#F59E0B"
                        />
                      </View>
                    </View>

                    <View style={styles.actionButtons}>
                      {/* Edit button */}
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={(e) => {
                          e.stopPropagation();
                          // Navigate to edit atom (same as notes page)
                          console.log('📚 [REVIEW] Edit atom:', atom.atomId);
                        }}
                      >
                        <Ionicons name="pencil" size={16} color={currentColors.primary} />
                      </TouchableOpacity>

                      {/* Archive/Unarchive button */}
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={(e) => {
                          e.stopPropagation();
                          // Archive functionality would go here
                          console.log('📚 [REVIEW] Archive atom:', atom.atomId);
                        }}
                      >
                        <Ionicons
                          name="archive"
                          size={16}
                          color={currentColors.warning}
                        />
                      </TouchableOpacity>

                      {/* Delete button */}
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={(e) => {
                          e.stopPropagation();
                          // Delete functionality would go here
                          console.log('📚 [REVIEW] Delete atom:', atom.atomId);
                        }}
                      >
                        <Ionicons name="trash" size={16} color={currentColors.error} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Stats footer */}
                  <View style={styles.statsFooter}>
                    <View style={styles.footerStatItem}>
                      <ThemedText style={styles.statText}>
                        {atom.content ? atom.content.split(' ').length : 0} words
                      </ThemedText>
                    </View>

                    <View style={styles.footerStatItem}>
                      <ThemedText style={styles.statText}>
                        Level {atom.reviewLevel || 1}
                      </ThemedText>
                    </View>
                  </View>
                </ThemedView>
              </TouchableOpacity>
            ))}

            {/* Bottom spacing */}
            <View style={styles.bottomSpacing} />
          </ScrollView>
        )}
      </View>
    </ThemedView>
  );
}

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  // Header Styles (matching notes.tsx template)
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    // gap: 2,
  },
  introButton: {
    padding: 8,
  },
  startAllButton: {
    padding: 8,
  },

  content: {
    flex: 1,
  },
  atomsList: {
    flex: 1,
  },
  atomsListContent: {
    padding: 16,
    paddingBottom: 80, // Extra space for FAB (same as notes page)
  },
  bottomSpacing: {
    height: 20,
  },

  // Note Card Styles (copied exactly from notes page)
  noteCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    ...Shadows.md,
  },
  noteTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 16,
    flex: 1,
    marginRight: 8,
  },
  notePreview: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
  },
  badgesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  typeBadge: {
    backgroundColor: `${currentColors.primary}15`,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginLeft: 'auto', // Push to right
  },
  typeText: {
    fontSize: 11,
    fontWeight: '600',
    color: currentColors.primary,
    textTransform: 'capitalize',
  },

  tagsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 2,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
  },
  moreTagsText: {
    fontSize: 10,
    fontWeight: '500',
  },
  sourceNoteText: {
    fontSize: 12,
    marginTop: 8,
    marginBottom: 8,
    opacity: 0.7,
    fontStyle: 'italic',
  },
  noteFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  scoresContainer: {
    flexDirection: 'row',
    gap: 16,
  },
  scoreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scoreText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 3,
    opacity: 0.6,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionButton: {
    padding: 8,
    borderRadius: 6,
    backgroundColor: `${currentColors.muted}10`,
  },

  // Stats Footer Styles (copied exactly from notes page)
  statsFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
    paddingTop: 8,
    marginTop: 8,
  },

  footerStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    fontSize: 11,
    marginLeft: 4,
    opacity: 0.6,
  },

  // Empty State Styles
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyStateDescription: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.7,
    marginBottom: 24,
    lineHeight: 22,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    gap: 8,
  },
  refreshButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },

  // Loading State Styles
  loadingState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    fontSize: 16,
    marginTop: 16,
    opacity: 0.7,
  },

  // Error State Styles
  errorState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  errorDescription: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.7,
    marginBottom: 24,
    lineHeight: 22,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    gap: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});