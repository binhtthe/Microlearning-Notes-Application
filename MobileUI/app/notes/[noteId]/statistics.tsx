import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, ScrollView, View, Text, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { currentColors, Shadows } from '@/src/constants';
import { notesService, NoteStatisticsResponse, AtomStatisticsResponse } from '@/src/services/api/notesService';
import { useAuth } from '@/src/context/AuthContext';
import { useThemeColor } from '@/src/hooks';
import { unifiedReviewService } from '@/src/services/api/unifiedReviewService';
import { usePauseSessionNotification } from '@/src/components/unifiedReview/PauseSessionNotification';
import { useToastContext } from '@/src/contexts/ToastContext';
import RestartReviewConfirmationModal from '@/src/components/notes/RestartReviewConfirmationModal';

// Custom Progress Ring Chart Component (simplified donut chart for React Native)
interface ProgressRingChartProps {
  data: NoteStatisticsResponse;
}

const ProgressRingChart: React.FC<ProgressRingChartProps> = ({ data }) => {
  const total = data.totalAtoms;
  const progressPercentage = total > 0 ? Math.round((data.reviewedAtoms / total) * 100) : 0;

  // If no data, show empty state
  if (total === 0) {
    return (
      <View style={styles.progressRingChart}>
        <View style={styles.emptyRing}>
          <Text style={styles.ringPercentage}>0%</Text>
          <Text style={styles.ringLabel}>Complete</Text>
        </View>
      </View>
    );
  }

  // Calculate exact proportions for each status
  const completedPercentage = (data.completedAtoms / total) * 100;
  const inProgressPercentage = (data.inProgressAtoms / total) * 100;
  const failedPercentage = (data.failedAtoms / total) * 100;
  const notReviewedPercentage = (data.notReviewedAtoms / total) * 100;

  console.log('🔍 Ring Chart Proportions:', {
    total,
    completed: `${data.completedAtoms} atoms (${completedPercentage.toFixed(1)}%)`,
    inProgress: `${data.inProgressAtoms} atoms (${inProgressPercentage.toFixed(1)}%)`,
    failed: `${data.failedAtoms} atoms (${failedPercentage.toFixed(1)}%)`,
    notReviewed: `${data.notReviewedAtoms} atoms (${notReviewedPercentage.toFixed(1)}%)`,
  });

  // Create segments for each atom with proper colors
  const segments = [];

  // Add completed atoms
  for (let i = 0; i < data.completedAtoms; i++) {
    segments.push({ color: '#10b981', status: 'completed' });
  }

  // Add in-progress atoms
  for (let i = 0; i < data.inProgressAtoms; i++) {
    segments.push({ color: '#f59e0b', status: 'inProgress' });
  }

  // Add failed atoms
  for (let i = 0; i < data.failedAtoms; i++) {
    segments.push({ color: '#ef4444', status: 'failed' });
  }

  // Add not reviewed atoms
  for (let i = 0; i < data.notReviewedAtoms; i++) {
    segments.push({ color: '#e5e7eb', status: 'notReviewed' });
  }

  return (
    <View style={styles.progressRingChart}>
      <View style={styles.ringContainer}>
        {/* Colored segments filling portions of the circle */}
        {segments.map((segment, index) => {
          const segmentAngle = 360 / total; // Each atom gets equal portion (e.g., 360/7 = 51.4 degrees)
          const startAngle = (index * segmentAngle) - 90; // Start from top (-90 degrees)

          // Create multiple small rectangles to approximate the arc segment
          const numRects = Math.max(8, Math.ceil(segmentAngle / 5)); // More rectangles for smoother curves
          const rectAngle = segmentAngle / numRects;

          return (
            <View key={index}>
              {Array.from({ length: numRects }, (_, rectIndex) => {
                const angle = startAngle + (rectIndex * rectAngle) + (rectAngle / 2);
                const angleRad = (angle * Math.PI) / 180;
                const radius = 54; // Distance from center
                const x = radius * Math.cos(angleRad);
                const y = radius * Math.sin(angleRad);

                return (
                  <View
                    key={`${index}-${rectIndex}`}
                    style={{
                      position: 'absolute',
                      left: x - 3, // x offset - half width (removed the 60 offset)
                      top: y - 6,  // y offset - half height (removed the 60 offset)
                      width: 6,
                      height: 12,
                      backgroundColor: segment.color,
                      borderRadius: 3,
                      transform: [{ rotate: `${angle + 90}deg` }], // Rotate to align with circle
                    }}
                  />
                );
              })}
            </View>
          );
        })}

        {/* Center content */}
        <View style={styles.donutCenter}>
          <Text style={styles.ringPercentage}>{progressPercentage}%</Text>
          <Text style={styles.ringLabel}>Complete</Text>
        </View>

        {/* Status indicators as dots */}
        <View style={styles.segmentIndicators}>
          {data.completedAtoms > 0 && (
            <View style={[styles.segmentDot, { backgroundColor: '#10b981' }]} />
          )}
          {data.inProgressAtoms > 0 && (
            <View style={[styles.segmentDot, { backgroundColor: '#f59e0b' }]} />
          )}
          {data.failedAtoms > 0 && (
            <View style={[styles.segmentDot, { backgroundColor: '#ef4444' }]} />
          )}
          {data.notReviewedAtoms > 0 && (
            <View style={[styles.segmentDot, { backgroundColor: '#e5e7eb' }]} />
          )}
        </View>
      </View>
    </View>
  );
};

export default function NoteStatisticsPage() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    noteId: string;
    fromPause?: string;
    fromCompletion?: string;
    sessionId?: string;
    atomTitle?: string;
    currentLevel?: string;
  }>();
  const { noteId } = params;
  const { isAuthenticated, user } = useAuth();

  // Pause session notification hook
  const { showNotification, NotificationContainer } = usePauseSessionNotification();

  // Toast context for success/error messages
  const { success: showSuccessToast, error: showErrorToast } = useToastContext();

  // Ref to track if notification has been shown to prevent duplicate notifications
  const notificationShownRef = useRef(false);

  // Theme colors
  const textColor = useThemeColor({}, 'text');

  // State management
  const [statisticsData, setStatisticsData] = useState<NoteStatisticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Session state for review functionality
  const [hasExistingSession, setHasExistingSession] = useState<string | null>(null);
  const [isStartingReview, setIsStartingReview] = useState(false);

  // Modal state for restart confirmation
  const [showRestartModal, setShowRestartModal] = useState(false);
  const [isClearingData, setIsClearingData] = useState(false);

  // Pagination state for atoms list
  const [currentPage, setCurrentPage] = useState(1);
  const atomsPerPage = 5;

  // Fetch statistics data
  useEffect(() => {
    const fetchStatistics = async () => {
      if (!noteId || !isAuthenticated || !user) {
        setError('Note ID or authentication required');
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError(null);

        console.log('📊 Fetching statistics for note:', noteId);
        const data = await notesService.getNoteStatistics(noteId);

        if (!data) {
          setError('No statistics available for this note');
          return;
        }

        setStatisticsData(data);
        console.log('✅ Statistics loaded successfully');

        // Check for existing session after loading statistics
        await checkExistingSession();
      } catch (err) {
        console.error('❌ Error fetching statistics:', err);
        setError('Failed to load statistics data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchStatistics();
  }, [noteId, isAuthenticated, user]);

  // Handle completion and pause notifications
  useEffect(() => {
    // Prevent duplicate notifications
    if (notificationShownRef.current) {
      return;
    }

    const { fromCompletion, fromPause, sessionId, atomTitle, currentLevel } = params;

    if (fromCompletion === 'true' && sessionId) {
      console.log('🎉 Detected note-specific session completion');

      // Mark notification as shown
      notificationShownRef.current = true;

      Alert.alert(
        'Session Complete!',
        'Great job! You have completed your note review session.',
        [{ text: 'OK' }]
      );
    } else if (fromPause === 'true' && sessionId && atomTitle && currentLevel) {
      console.log('🔄 Detected note-specific session pause, showing notification');

      // Mark notification as shown
      notificationShownRef.current = true;

      // Show the pause session notification (same as daily review)
      showNotification(
        sessionId,
        decodeURIComponent(atomTitle),
        parseInt(currentLevel, 10) || 1
      );
    }
  }, [params, showNotification]);

  // Check for existing session
  const checkExistingSession = async () => {
    if (!noteId || !user?.userid) return;

    try {
      console.log('🔍 Checking for existing note-specific session');
      const sessionCheck = await unifiedReviewService.checkForExistingNoteSpecificSession(user.userid, noteId);

      if (sessionCheck.hasSession && sessionCheck.sessionData?.sessionId) {
        console.log('✅ Found existing note-specific session:', sessionCheck.sessionData.sessionId);
        setHasExistingSession(sessionCheck.sessionData.sessionId);
      } else {
        console.log('📭 No existing note-specific session found');
        setHasExistingSession(null);
      }
    } catch (error) {
      console.error('❌ Error checking for existing session:', error);
      setHasExistingSession(null);
    }
  };

  // Handle start/pause review navigation
  const handleStartReview = async () => {
    if (!statisticsData || statisticsData.totalAtoms === 0) {
      Alert.alert('No Atoms', 'This note has no atoms to review.');
      return;
    }

    if (!noteId || !user?.userid) {
      Alert.alert('Error', 'Missing required information to start review session.');
      return;
    }

    setIsStartingReview(true);

    try {
      // Always check for existing session right before starting to ensure consistency
      console.log('🔍 Double-checking for existing session before starting...');
      const sessionCheck = await unifiedReviewService.checkForExistingNoteSpecificSession(user.userid, noteId);

      if (sessionCheck.hasSession && sessionCheck.sessionData?.sessionId) {
        // Continue existing session - navigate to unified session page
        console.log('🔗 Continuing existing note-specific session:', sessionCheck.sessionData.sessionId);
        router.push(`/unifiedReview/session?sessionId=${sessionCheck.sessionData.sessionId}`);
      } else {
        // Create new note-specific session (backend will handle deduplication)
        console.log('🚀 Creating new note-specific session for note:', noteId);
        console.log('📋 Backend will check for existing sessions and return existing one if found');

        const sessionResponse = await unifiedReviewService.startNoteSpecificSession(user.userid, noteId);

        if (!sessionResponse.sessionId) {
          throw new Error('No session ID returned from startNoteSpecificSession');
        }

        // Update state to reflect session (could be new or existing from backend)
        setHasExistingSession(sessionResponse.sessionId);

        console.log('✅ Note-specific session ready:', sessionResponse.sessionId);
        console.log('📋 Session type:', sessionResponse.sessionType || 'note-specific');

        // Navigate to unified session page with sessionId
        router.push(`/unifiedReview/session?sessionId=${sessionResponse.sessionId}`);
      }
    } catch (error) {
      console.error('❌ Error starting note-specific review session:', error);
      Alert.alert(
        'Error Starting Review',
        'Failed to start review session. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsStartingReview(false);
    }
  };

  // Handle refresh/clear review data - show modal
  const handleRestartReview = () => {
    if (!noteId || !user?.userid || !statisticsData) {
      showErrorToast('Unable to refresh review data at this time.');
      return;
    }

    setShowRestartModal(true);
  };

  // Handle modal confirmation
  const handleRestartConfirm = async (clearAllData: boolean) => {
    if (!noteId || !user?.userid || !statisticsData) return;

    setIsClearingData(true);
    try {
      if (clearAllData) {
        console.log('🗑️ Clearing all review data for note:', noteId);

        const result = await notesService.clearNoteReviewData(noteId);

        if (result.success) {
          console.log('✅ Review data cleared successfully:', result.data);

          // Refresh statistics to show the cleared state
          const refreshedData = await notesService.getNoteStatistics(noteId);
          if (refreshedData) {
            setStatisticsData(refreshedData);
            setCurrentPage(1);
          }

          // Clear existing session state
          setHasExistingSession(null);

          console.log('📊 Statistics refreshed after clearing review data');

          // Force re-check session state to update UI buttons
          setTimeout(() => {
            checkExistingSession();
          }, 500);

          // Show success toast
          showSuccessToast(
            `All review progress for "${statisticsData.noteTitle}" has been permanently cleared. You can now start fresh with this note.`
          );

          setShowRestartModal(false);
          return; // Exit the function after handling clear data
        } else {
          console.error('❌ Failed to clear review data:', result.message);
          showErrorToast(`Failed to clear review data: ${result.message}`);
          return;
        }
      } else {
        // Continue with current progress - start new session
        console.log('🚀 Starting new review session with current progress');

        const sessionResponse = await unifiedReviewService.startNoteSpecificSession(user.userid, noteId);

        if (sessionResponse.sessionId) {
          console.log('✅ New review session started:', sessionResponse.sessionId);
          setHasExistingSession(sessionResponse.sessionId);
          setShowRestartModal(false);
          router.push(`/unifiedReview/session?sessionId=${sessionResponse.sessionId}`);
        } else {
          console.error('❌ Failed to start new review session');
          showErrorToast('Failed to start review session. Please try again.');
        }
      }
    } catch (error) {
      console.error('❌ Error in restart process:', error);
      showErrorToast('An error occurred while processing your request. Please try again.');
    } finally {
      setIsClearingData(false);
    }
  };

  // Handle modal cancel
  const handleRestartCancel = () => {
    setShowRestartModal(false);
  };

  // Custom header component
  const StatisticsHeader = () => (
    <View style={styles.headerContainer}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => router.back()}
      >
        <Ionicons name="chevron-back" size={24} color={textColor} />
      </TouchableOpacity>

      <View style={styles.titleContainer}>
        <Text style={[styles.headerTitle, { color: textColor }]}>
          Note Statistics
        </Text>
        {statisticsData && (
          <Text style={[styles.headerSubtitle, { color: textColor + '80' }]} numberOfLines={1}>
            {statisticsData.noteTitle}
          </Text>
        )}
      </View>

      <View style={styles.headerActions}>
        {/* Start/Pause Review Button */}
        {statisticsData && statisticsData.totalAtoms > 0 && statisticsData.notReviewedAtoms > 0 && (
          <TouchableOpacity
            style={{ padding: 8 }}
            onPress={handleStartReview}
            disabled={isStartingReview}
          >
            {isStartingReview ? (
              <ActivityIndicator size="small" color={currentColors.primary} />
            ) : (
              <Ionicons
                name={hasExistingSession ? "pause-circle" : "play-circle"}
                size={24}
                color={currentColors.primary}
              />
            )}
          </TouchableOpacity>
        )}

        {/* Refresh/Clear Progress Button - show when there's review data to clear */}
        {statisticsData && statisticsData.reviewedAtoms > 0 && (
          <TouchableOpacity
            style={styles.restartButton}
            onPress={handleRestartReview}
            disabled={isClearingData || isStartingReview}
          >
            <Ionicons
              name="refresh"
              size={14}
              color={(isClearingData || isStartingReview) ? currentColors.muted : 'white'}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  // Pagination calculations
  const totalAtoms = statisticsData?.atoms.length || 0;
  const totalPages = Math.ceil(totalAtoms / atomsPerPage);
  const startIndex = (currentPage - 1) * atomsPerPage;
  const endIndex = startIndex + atomsPerPage;
  const currentAtoms = statisticsData?.atoms.slice(startIndex, endIndex) || [];

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top, backgroundColor: currentColors.card }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={currentColors.primary} />
          <ThemedText style={styles.loadingText}>Loading statistics...</ThemedText>
        </View>
      </ThemedView>
    );
  }

  // Error state
  if (error) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top, backgroundColor: currentColors.card }]}>
        <StatisticsHeader />

        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={currentColors.error} />
          <ThemedText style={styles.errorTitle}>Error Loading Statistics</ThemedText>
          <ThemedText style={styles.errorMessage}>{error}</ThemedText>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              setError(null);
              setIsLoading(true);
              // Trigger refetch by changing a dependency
              setCurrentPage(1);
            }}
          >
            <ThemedText style={styles.retryButtonText}>Try Again</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  // No data state
  if (!statisticsData) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top, backgroundColor: currentColors.card }]}>
        <StatisticsHeader />

        <View style={styles.errorContainer}>
          <Ionicons name="bar-chart-outline" size={48} color={currentColors.muted} />
          <ThemedText style={styles.errorTitle}>No Statistics Available</ThemedText>
          <ThemedText style={styles.errorMessage}>Unable to load statistics for this note.</ThemedText>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top, backgroundColor: currentColors.card }]}>
      <StatisticsHeader />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>

        {/* Progress Overview - Web Frontend Style */}
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <View style={styles.progressIconContainer}>
              <Ionicons name="pie-chart-outline" size={14} color="#3b82f6" />
            </View>
            <View style={styles.progressHeaderText}>
              <ThemedText style={styles.progressTitle}>Progress Overview</ThemedText>
              <ThemedText style={styles.progressSubtitle}>Completion status breakdown</ThemedText>
            </View>
          </View>

          <View style={styles.progressContent}>
            {/* Progress Ring Chart - Web Frontend Style */}
            <View style={styles.progressRingContainer}>
              <ProgressRingChart data={statisticsData} />
            </View>

            {/* Status Grid - Web Frontend Style */}
            <View style={styles.statusGrid}>
              <View style={[styles.statusItem, { backgroundColor: '#f0fdf4' }]}>
                <View style={styles.statusHeader}>
                  <View style={[styles.statusDot, { backgroundColor: '#10b981' }]} />
                  <ThemedText style={[styles.statusLabel, { color: '#059669' }]}>Completed</ThemedText>
                </View>
                <ThemedText style={[styles.statusValue, { color: '#10b981' }]}>
                  {statisticsData.completedAtoms}
                </ThemedText>
              </View>

              <View style={[styles.statusItem, { backgroundColor: '#fffbeb' }]}>
                <View style={styles.statusHeader}>
                  <View style={[styles.statusDot, { backgroundColor: '#f59e0b' }]} />
                  <ThemedText style={[styles.statusLabel, { color: '#d97706' }]}>In Progress</ThemedText>
                </View>
                <ThemedText style={[styles.statusValue, { color: '#f59e0b' }]}>
                  {statisticsData.inProgressAtoms}
                </ThemedText>
              </View>

              <View style={[styles.statusItem, { backgroundColor: '#fef2f2' }]}>
                <View style={styles.statusHeader}>
                  <View style={[styles.statusDot, { backgroundColor: '#ef4444' }]} />
                  <ThemedText style={[styles.statusLabel, { color: '#dc2626' }]}>Failed</ThemedText>
                </View>
                <ThemedText style={[styles.statusValue, { color: '#ef4444' }]}>
                  {statisticsData.failedAtoms}
                </ThemedText>
              </View>

              <View style={[styles.statusItem, { backgroundColor: '#f9fafb' }]}>
                <View style={styles.statusHeader}>
                  <View style={[styles.statusDot, { backgroundColor: '#6b7280' }]} />
                  <ThemedText style={[styles.statusLabel, { color: '#6b7280' }]}>Unreviewed</ThemedText>
                </View>
                <ThemedText style={[styles.statusValue, { color: '#6b7280' }]}>
                  {statisticsData.notReviewedAtoms}
                </ThemedText>
              </View>
            </View>
          </View>
        </View>

        {/* Atoms List */}
        <View style={styles.atomsCard}>
          <View style={styles.atomsHeader}>
            <ThemedText style={styles.cardTitle}>
              Atoms ({totalAtoms})
            </ThemedText>
            {totalPages > 1 && (
              <ThemedText style={styles.paginationInfo}>
                {startIndex + 1}-{Math.min(endIndex, totalAtoms)} of {totalAtoms}
              </ThemedText>
            )}
          </View>

          {statisticsData.atoms.length === 0 ? (
            <View style={styles.emptyAtomsContainer}>
              <Ionicons name="library-outline" size={48} color={currentColors.muted} />
              <ThemedText style={styles.emptyAtomsTitle}>No Atoms Yet</ThemedText>
              <ThemedText style={styles.emptyAtomsMessage}>
                This note doesn't have any atoms yet. Edit the note to add content.
              </ThemedText>
            </View>
          ) : (
            <>
              <View style={styles.atomsList}>
                {currentAtoms.map((atom) => (
                  <TouchableOpacity
                    key={atom.atomId}
                    style={styles.atomItem}
                    onPress={() => router.push(`/notes/${noteId}/${atom.atomId}/atomReviewDetail`)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.atomContent}>
                      <ThemedText style={styles.atomTitle} numberOfLines={2}>
                        {atom.title}
                      </ThemedText>
                      <ThemedText style={styles.atomPreview} numberOfLines={1}>
                        {atom.content}
                      </ThemedText>
                      <View style={styles.atomMeta}>
                        <ThemedText style={styles.atomMetaText}>
                          Level {atom.currentLevel}
                        </ThemedText>
                        <ThemedText style={styles.atomMetaText}>
                          {atom.totalAttempts} attempts
                        </ThemedText>
                        <ThemedText style={styles.atomMetaText}>
                          {atom.successfulAttempts} successful
                        </ThemedText>
                      </View>
                    </View>
                    <View style={styles.atomStatus}>
                      {atom.reviewStatus === 'completed' && (
                        <View style={[styles.statusBadge, { backgroundColor: '#10b981' + '15' }]}>
                          <Ionicons name="checkmark-circle" size={16} color="#10b981" />
                          <ThemedText style={[styles.statusText, { color: '#10b981' }]}>
                            Mastered
                          </ThemedText>
                        </View>
                      )}
                      {atom.reviewStatus === 'in_progress' && (
                        <View style={[styles.statusBadge, { backgroundColor: '#f59e0b' + '15' }]}>
                          <Ionicons name="time" size={16} color="#f59e0b" />
                          <ThemedText style={[styles.statusText, { color: '#f59e0b' }]}>
                            In Progress
                          </ThemedText>
                        </View>
                      )}
                      {atom.reviewStatus === 'failed' && (
                        <View style={[styles.statusBadge, { backgroundColor: '#ef4444' + '15' }]}>
                          <Ionicons name="close-circle" size={16} color="#ef4444" />
                          <ThemedText style={[styles.statusText, { color: '#ef4444' }]}>
                            Failed
                          </ThemedText>
                        </View>
                      )}
                      {atom.reviewStatus === 'not_started' && (
                        <View style={[styles.statusBadge, { backgroundColor: currentColors.muted + '15' }]}>
                          <Ionicons name="ellipse-outline" size={16} color={currentColors.muted} />
                          <ThemedText style={[styles.statusText, { color: currentColors.muted }]}>
                            Not Started
                          </ThemedText>
                        </View>
                      )}
                    </View>

                    {/* Navigation indicator */}
                    <View style={styles.navigationIndicator}>
                      <Ionicons name="chevron-forward" size={16} color={currentColors.muted} />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Pagination - Closer to atoms list */}
              {totalPages > 1 && (
                <View style={styles.paginationCompact}>
                  <TouchableOpacity
                    style={[
                      styles.paginationButton,
                      currentPage === 1 && styles.paginationButtonDisabled
                    ]}
                    onPress={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                  >
                    <Ionicons
                      name="chevron-back"
                      size={16}
                      color={currentPage === 1 ? currentColors.muted : currentColors.text}
                    />
                  </TouchableOpacity>

                  <ThemedText style={styles.paginationText}>
                    {currentPage} of {totalPages}
                  </ThemedText>

                  <TouchableOpacity
                    style={[
                      styles.paginationButton,
                      currentPage === totalPages && styles.paginationButtonDisabled
                    ]}
                    onPress={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={currentPage === totalPages ? currentColors.muted : currentColors.text}
                    />
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* Pause Session Notification - Same as daily review */}
      <NotificationContainer />

      {/* Restart Review Confirmation Modal */}
      <RestartReviewConfirmationModal
        visible={showRestartModal}
        noteTitle={statisticsData?.noteTitle || 'Unknown Note'}
        hasReviewedAtoms={(statisticsData?.reviewedAtoms || 0) > 0}
        onConfirm={handleRestartConfirm}
        onCancel={handleRestartCancel}
        isLoading={isClearingData}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: currentColors.foregroundSecondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: currentColors.text,
    marginTop: 16,
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: currentColors.foregroundSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: currentColors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  // Custom Header Styles
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: currentColors.card,
  },
  titleContainer: {
    flex: 1,
    marginLeft: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4, // Reduced gap to bring buttons closer together
  },
  reviewButtonDisabled: {
    opacity: 0.6,
  },
  restartButton: {
    width: 21,
    height: 21,
    borderRadius: 16,
    backgroundColor: '#7c3aed', // Purple background to match theme
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: currentColors.card,
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: currentColors.text,
  },
  headerSubtitle: {
    fontSize: 14,
    color: currentColors.foregroundSecondary,
    marginTop: 2,
  },
  reviewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: currentColors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  reviewButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  iconButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  overviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: currentColors.card,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    ...Shadows.sm,
  },
  statIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: currentColors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: currentColors.text,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: currentColors.foregroundSecondary,
    textAlign: 'center',
  },
  // Progress Overview Styles - Web Frontend Style
  progressCard: {
    backgroundColor: currentColors.card,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingBottom: 12,
    gap: 8,
  },
  progressIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#dbeafe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressHeaderText: {
    flex: 1,
  },
  progressTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.text,
  },
  progressSubtitle: {
    fontSize: 12,
    color: currentColors.foregroundSecondary,
    marginTop: 1,
  },
  progressContent: {
    paddingHorizontal: 20, // Increased from 16 to give more space
    paddingBottom: 16,
    paddingTop: 8, // Added top padding for ring
  },
  progressRingContainer: {
    alignItems: 'center',
    marginBottom: 12,
    paddingVertical: 8, // Added vertical padding to prevent clipping
  },
  // Progress Ring Chart Styles
  progressRingChart: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyRing: {
    width: 120, // Reduced from 160 to fit better in card
    height: 120, // Reduced from 160 to fit better in card
    borderRadius: 60, // Reduced from 80
    backgroundColor: currentColors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 8, // Reduced from 10
    borderColor: '#e5e7eb',
  },
  donutOuter: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: currentColors.card,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  segmentIndicators: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    gap: 4,
  },
  segmentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'white',
  },
  ringContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 120, // Ensure container matches ring size
    height: 120, // Ensure container matches ring size
  },
  baseRing: {
    position: 'absolute',
    backgroundColor: 'transparent',
  },
  backgroundRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 12,
    borderColor: '#f3f4f6',
    backgroundColor: 'transparent',
  },

  circularProgressContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 120, // Reduced from 160
    height: 120, // Reduced from 160
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  progressBarsContainer: {
    width: '100%',
    gap: 4,
  },
  progressBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    minWidth: 20,
  },
  progressBarLabel: {
    fontSize: 10,
    color: currentColors.foregroundSecondary,
  },
  mainRing: {
    position: 'absolute',
    width: 120, // Reduced from 160
    height: 120, // Reduced from 160
    borderRadius: 60, // Reduced from 80
    borderWidth: 12, // Reduced from 16
    backgroundColor: 'transparent',
  },
  coloredSegment: {
    position: 'absolute',
    width: 120, // Reduced from 160
    height: 120, // Reduced from 160
    borderRadius: 60, // Reduced from 80
    borderWidth: 12, // Reduced from 16
    backgroundColor: 'transparent',
  },
  proportionalRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 12,
    backgroundColor: 'transparent',
  },
  ringSegment: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 12,
    backgroundColor: 'transparent',
  },

  centerPercentage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },

  proportionBreakdown: {
    gap: 4,
    marginBottom: 8,
  },
  proportionText: {
    fontSize: 11,
    color: currentColors.foregroundSecondary,
    textAlign: 'center',
  },
  donutCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ringPercentage: {
    fontSize: 18,
    fontWeight: '700',
    color: currentColors.text,
  },
  ringLabel: {
    fontSize: 11,
    color: currentColors.foregroundSecondary,
    marginTop: 4,
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusItem: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#f0fdf4',
    padding: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  // Atoms List Styles
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
  },
  atomsCard: {
    backgroundColor: currentColors.card,
    borderRadius: 12,
    ...Shadows.sm,
  },
  atomsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  paginationInfo: {
    fontSize: 12,
    color: currentColors.foregroundSecondary,
  },
  emptyAtomsContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyAtomsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
    marginTop: 12,
    marginBottom: 8,
  },
  emptyAtomsMessage: {
    fontSize: 14,
    color: currentColors.foregroundSecondary,
    textAlign: 'center',
  },
  atomsList: {
    padding: 20,
    gap: 16,
  },
  atomItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  atomContent: {
    flex: 1,
  },
  atomTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.text,
    marginBottom: 4,
  },
  atomPreview: {
    fontSize: 12,
    color: currentColors.foregroundSecondary,
    marginBottom: 8,
  },
  atomMeta: {
    flexDirection: 'row',
    gap: 12,
  },
  atomMetaText: {
    fontSize: 11,
    color: currentColors.muted,
  },
  atomStatus: {
    justifyContent: 'center',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  navigationIndicator: {
    marginLeft: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    gap: 16,
  },
  paginationCompact: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 16,
  },
  paginationButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: currentColors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  paginationButtonDisabled: {
    opacity: 0.5,
  },
  paginationText: {
    fontSize: 14,
    color: currentColors.text,
    fontWeight: '500',
  },
});
