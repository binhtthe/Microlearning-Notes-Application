import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, Text, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { currentColors, Shadows } from '@/src/constants';
import { atomService } from '@/src/services/api/atomService';

import { useAuth } from '@/src/context/AuthContext';
import { useThemeColor } from '@/src/hooks';

// Interface definitions matching the web frontend
interface AtomData {
  id: string;
  title: string;
  content: string;
  difficulty: number;
  importance: number;
  tags: string[];
  noteId: string;
  noteTitle: string;
  reviewStatus: 'not_started' | 'in_progress' | 'completed' | 'failed';
  currentLevel: number;
  totalAttempts: number;
  successfulAttempts: number;
  lastReviewDate?: string;
  nextReviewLevel: number;
  level1Attempts: AttemptDetail[];
  level2Attempts: AttemptDetail[];
  level3Attempts: AttemptDetail[];
  recentSessions: SessionSummary[];
  performance: {
    accuracyRate: number;
    averageResponseTime: number;
    totalReviewSessions: number;
    longestStreak: number;
    firstReviewDate?: string;
    lastReviewDate?: string;
    consecutiveCorrectAnswers: number;
    levelPerformance: Record<number, number>;
  };
  failureDetails?: {
    level: number;
    reason: string;
    timestamp: string;
  };
  scores: {
    level1: number[];
    level2: number[];
    level3: number[];
  };
  questionHistory?: any[];
}

interface AttemptDetail {
  attemptId: string;
  questionId?: string;
  sessionId: string;
  attemptNumber: number;
  level: number;
  timestamp: string;
  questionType: string;
  userAnswer: string;
  isCorrect: boolean;
  score: number;
  responseTime: number;
  questionContent: string;
  correctAnswer: string;
  questionData?: string; // JSON string with additional question data
  feedback?: string;
}

interface SessionSummary {
  sessionId: string;
  startTime: string;
  endTime?: string;
  status: string;
  totalQuestions: number;
  correctAnswers: number;
  averageScore: number;
  totalResponseTime: number;
}



// Helper function to convert data to AtomData interface (matching web frontend)
const convertToAtomData = (
  atom: any,
  reviewData: any
): AtomData | null => {
  if (!atom) return null;

  // Group attempts by level
  const level1Attempts = reviewData?.detailedAttempts?.filter((a: AttemptDetail) => a.level === 1) || [];
  const level2Attempts = reviewData?.detailedAttempts?.filter((a: AttemptDetail) => a.level === 2) || [];
  const level3Attempts = reviewData?.detailedAttempts?.filter((a: AttemptDetail) => a.level === 3) || [];

  return {
    id: atom.atomId,
    title: atom.title,
    content: atom.content,
    difficulty: atom.difficultyScore || 3,
    importance: atom.importanceScore || 3,
    tags: atom.tags || [],
    noteId: atom.noteId || '',
    noteTitle: atom.noteTitle || 'Unknown Note',
    reviewStatus: reviewData?.reviewStatus || 'not_started',
    currentLevel: reviewData?.currentLevel || 1,
    totalAttempts: reviewData?.totalAttempts || 0,
    successfulAttempts: reviewData?.successfulAttempts || 0,
    lastReviewDate: reviewData?.lastReviewDate,
    nextReviewLevel: reviewData?.nextReviewLevel || 1,
    level1Attempts,
    level2Attempts,
    level3Attempts,
    recentSessions: reviewData?.recentSessions || [],
    performance: {
      accuracyRate: reviewData?.performance?.accuracyRate || 0,
      averageResponseTime: reviewData?.performance?.averageResponseTime || 0,
      totalReviewSessions: reviewData?.performance?.totalReviewSessions || 0,
      longestStreak: reviewData?.performance?.longestStreak || 0,
      firstReviewDate: reviewData?.performance?.firstReviewDate,
      lastReviewDate: reviewData?.performance?.lastReviewDate,
      consecutiveCorrectAnswers: reviewData?.performance?.consecutiveCorrectAnswers || 0,
      levelPerformance: reviewData?.performance?.levelPerformance || {}
    },
    failureDetails: reviewData?.failureDetails,
    scores: reviewData?.scores || { level1: [], level2: [], level3: [] },
    questionHistory: reviewData?.questionHistory || []
  };
};

export default function AtomReviewDetailPage() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    noteId: string;
    atomId: string;
  }>();
  const { atomId } = params;
  const { isAuthenticated, user } = useAuth();

  // Theme colors
  const textColor = useThemeColor({}, 'text');

  // State management
  const [atomData, setAtomData] = useState<AtomData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // UI state
  const [expandedLevel, setExpandedLevel] = useState<number | null>(null);

  // Helper functions
  const getLevelConfig = (level: number) => {
    const configs = {
      1: {
        name: 'Recognition',
        icon: 'eye' as const,
        color: '#3b82f6',
        bgColor: '#dbeafe',
        description: 'Identify and recall key concepts'
      },
      2: {
        name: 'Understanding',
        icon: 'bulb' as const,
        color: '#8b5cf6',
        bgColor: '#ede9fe',
        description: 'Comprehend and explain relationships'
      },
      3: {
        name: 'Application',
        icon: 'rocket' as const,
        color: '#10b981',
        bgColor: '#dcfce7',
        description: 'Apply knowledge in real scenarios'
      },
    };
    return configs[level as keyof typeof configs] || configs[1];
  };

  const formatTime = (ms: number) => {
    // Handle invalid or zero values
    if (!ms || isNaN(ms) || ms <= 0) return 'N/A';

    if (ms < 1000) return `${Math.round(ms)}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const parseQuestionData = (questionData?: string) => {
    try {
      if (!questionData) return {};
      return JSON.parse(questionData);
    } catch {
      return {};
    }
  };

  const formatUserAnswer = (userAnswer: string, questionType: string) => {
    try {
      if (questionType === 'matching') {
        const parsed = JSON.parse(userAnswer);
        if (Array.isArray(parsed)) {
          return parsed.map((match, index) => (
            `${index + 1}. ${match.term} → ${match.description}`
          )).join('\n');
        }
      }
      return userAnswer;
    } catch {
      return userAnswer;
    }
  };

  // Data fetching function (matching web frontend logic)
  const loadAtomData = async () => {
    if (!atomId || !isAuthenticated || !user) {
      setError('Atom ID or authentication required');
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      console.log('📊 Fetching atom details for:', atomId);

      // Get comprehensive atom data including review statistics (matching web frontend)
      const result = await atomService.getAtomDetailWithReviewData(atomId);

      if (!result.atom) {
        setError('Atom not found');
        return;
      }

      // Convert to AtomData interface
      const atomData = convertToAtomData(result.atom, result.reviewData);

      // Handle case where atom exists but has no review data
      if (atomData && !result.reviewData) {
        console.warn(`Atom ${atomId} found but no review data available`);
      }

      setAtomData(atomData);
      console.log('✅ Atom details loaded successfully');
    } catch (err) {
      console.error('❌ Error fetching atom details:', err);
      setError('Failed to load atom details');
    } finally {
      setIsLoading(false);
    }
  };

  // Load data on component mount
  useEffect(() => {
    loadAtomData();
  }, [atomId, isAuthenticated, user]);



  // Custom header component
  const AtomDetailHeader = () => (
    <View style={styles.headerContainer}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => router.back()}
      >
        <Ionicons name="chevron-back" size={24} color={textColor} />
      </TouchableOpacity>

      <View style={styles.titleContainer}>
        <Text style={[styles.headerTitle, { color: textColor }]}>
          Atom Details
        </Text>
        {atomData && (
          <Text style={[styles.headerSubtitle, { color: textColor + '80' }]} numberOfLines={1}>
            {atomData.title}
          </Text>
        )}
      </View>

      <View style={styles.headerActions}>
        {/* Placeholder for future actions */}
      </View>
    </View>
  );

  // Loading state
  if (isLoading) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top, backgroundColor: currentColors.card }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={currentColors.primary} />
          <ThemedText style={styles.loadingText}>Loading atom details...</ThemedText>
        </View>
      </ThemedView>
    );
  }

  // Error state
  if (error) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top, backgroundColor: currentColors.card }]}>
        <AtomDetailHeader />

        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={currentColors.error} />
          <ThemedText style={styles.errorTitle}>Error Loading Atom</ThemedText>
          <ThemedText style={styles.errorMessage}>{error}</ThemedText>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={loadAtomData}
          >
            <ThemedText style={styles.retryButtonText}>Try Again</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  // No data state
  if (!atomData) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top, backgroundColor: currentColors.card }]}>
        <AtomDetailHeader />

        <View style={styles.errorContainer}>
          <Ionicons name="document-outline" size={48} color={currentColors.muted} />
          <ThemedText style={styles.errorTitle}>Atom Not Found</ThemedText>
          <ThemedText style={styles.errorMessage}>Unable to load atom details.</ThemedText>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top, backgroundColor: currentColors.card }]}>
      <AtomDetailHeader />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Level Performance Details Section */}
        <View style={styles.levelPerformanceCard}>
          <View style={styles.levelPerformanceHeader}>
            <View style={styles.levelPerformanceIconContainer}>
              <Ionicons name="bar-chart-outline" size={14} color="#6366f1" />
            </View>
            <View style={styles.levelPerformanceHeaderText}>
              <ThemedText style={styles.levelPerformanceTitle}>Level Performance Details</ThemedText>
              <ThemedText style={styles.levelPerformanceSubtitle}>Performance breakdown by review level</ThemedText>
            </View>
          </View>

          <View style={styles.levelPerformanceContent}>
            {[1, 2, 3].map((level) => {
              const levelConfig = getLevelConfig(level);
              const attempts = level === 1 ? atomData.level1Attempts :
                             level === 2 ? atomData.level2Attempts : atomData.level3Attempts;
              const isUnlocked = level === 1 || (level === 2 && atomData.currentLevel >= 2) || (level === 3 && atomData.currentLevel >= 3);

              // Calculate level statistics
              // For Level 3, count attempts with score >= 50 as successful
              const successfulAttempts = level === 3
                ? attempts.filter(a => a.score >= 50).length
                : attempts.filter(a => a.isCorrect).length;
              const successRate = attempts.length > 0 ? Math.round((successfulAttempts / attempts.length) * 100) : 0;
              // Calculate average response time, filtering out invalid values
              const validResponseTimes = attempts.filter(a => a.responseTime && !isNaN(a.responseTime) && a.responseTime > 0);
              const avgResponseTime = validResponseTimes.length > 0 ?
                Math.round(validResponseTimes.reduce((sum, a) => sum + a.responseTime, 0) / validResponseTimes.length) : 0;

              // Determine level status
              // For Level 3, check score >= 50 instead of just isCorrect
              const hasSuccessfulAttempt = level === 3
                ? attempts.some(a => a.score >= 50)
                : attempts.some(a => a.isCorrect);
              // A level is completed if it has successful attempts and is at or below current level
              const isCompleted = hasSuccessfulAttempt && level <= atomData.currentLevel;
              // A level is current if it's the current level and hasn't been completed yet
              const isCurrent = level === atomData.currentLevel && !hasSuccessfulAttempt;
              const allFailed = attempts.length > 0 && !hasSuccessfulAttempt;

              return (
                <View key={level} style={[
                  styles.levelCard,
                  !isUnlocked && styles.levelCardLocked,
                  isCompleted && styles.levelCardCompleted,
                  isCurrent && styles.levelCardCurrent,
                  allFailed && styles.levelCardFailed
                ]}>
                  {/* Level Header */}
                  <View style={styles.levelHeader}>
                    <View style={[styles.levelIconContainer, { backgroundColor: levelConfig.bgColor }]}>
                      <Ionicons name={levelConfig.icon} size={14} color={levelConfig.color} />
                    </View>
                    <View style={styles.levelHeaderText}>
                      <ThemedText style={styles.levelTitle}>
                        Level {level}: {levelConfig.name}
                      </ThemedText>
                      <ThemedText style={styles.levelSubtitle}>
                        {attempts.length} attempts • {levelConfig.description}
                      </ThemedText>
                    </View>
                  </View>

                  {/* Level Statistics */}
                  {attempts.length > 0 && (
                    <View style={styles.levelStats}>
                      <View style={styles.levelStatItem}>
                        <ThemedText style={styles.levelStatLabel}>Success Rate</ThemedText>
                        <ThemedText style={styles.levelStatValue}>{successRate}%</ThemedText>
                      </View>
                      <View style={styles.levelStatItem}>
                        <ThemedText style={styles.levelStatLabel}>Avg Time</ThemedText>
                        <ThemedText style={styles.levelStatValue}>{formatTime(avgResponseTime)}</ThemedText>
                      </View>
                      <View style={styles.levelStatItem}>
                        <ThemedText style={styles.levelStatLabel}>Best Score</ThemedText>
                        <ThemedText style={styles.levelStatValue}>
                          {attempts.length > 0 ? Math.max(...attempts.map(a => a.score)) : 0}%
                        </ThemedText>
                      </View>
                    </View>
                  )}

                  {/* Expand Button */}
                  {attempts.length > 0 && (
                    <TouchableOpacity
                      style={styles.expandButton}
                      onPress={() => setExpandedLevel(expandedLevel === level ? null : level)}
                    >
                      <ThemedText style={styles.expandButtonText}>
                        {expandedLevel === level ? 'Hide Details' : 'Show Details'}
                      </ThemedText>
                      <Ionicons
                        name={expandedLevel === level ? "chevron-up" : "chevron-down"}
                        size={16}
                        color={currentColors.text}
                      />
                    </TouchableOpacity>
                  )}

                  {/* No attempts message */}
                  {attempts.length === 0 && isUnlocked && (
                    <View style={styles.noAttemptsContainer}>
                      <ThemedText style={styles.noAttemptsText}>No attempts yet</ThemedText>
                    </View>
                  )}

                  {/* Locked level message */}
                  {!isUnlocked && (
                    <View style={styles.lockedContainer}>
                      <Ionicons name="lock-closed" size={16} color={currentColors.muted} />
                      <ThemedText style={styles.lockedText}>Complete previous level to unlock</ThemedText>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Detailed Attempt History Section */}
        {expandedLevel && (
          <View style={styles.attemptHistoryCard}>
            <View style={styles.attemptHistoryHeader}>
              <View style={styles.attemptHistoryIconContainer}>
                <Ionicons name="list-outline" size={14} color="#f59e0b" />
              </View>
              <View style={styles.attemptHistoryHeaderText}>
                <ThemedText style={styles.attemptHistoryTitle}>
                  Level {expandedLevel} - Detailed Attempt History
                </ThemedText>
                <ThemedText style={styles.attemptHistorySubtitle}>
                  Chronological review attempts with detailed feedback
                </ThemedText>
              </View>
            </View>

            <View style={styles.attemptHistoryContent}>
              {(() => {
                const attempts = expandedLevel === 1 ? atomData.level1Attempts :
                               expandedLevel === 2 ? atomData.level2Attempts : atomData.level3Attempts;

                if (attempts.length === 0) {
                  return (
                    <View style={styles.noAttemptsHistoryContainer}>
                      <Ionicons name="document-outline" size={32} color={currentColors.muted} />
                      <ThemedText style={styles.noAttemptsHistoryText}>
                        No attempts recorded for Level {expandedLevel}
                      </ThemedText>
                    </View>
                  );
                }

                return attempts
                  .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                  .map((attempt) => {
                    const questionData = parseQuestionData(attempt.questionData);

                    return (
                      <View key={attempt.attemptId} style={[
                        styles.attemptCard,
                        attempt.isCorrect ? styles.attemptCardCorrect : styles.attemptCardIncorrect
                      ]}>
                        {/* Attempt Header */}
                        <View style={styles.attemptHeader}>
                          <View style={styles.attemptHeaderLeft}>
                            <View style={[
                              styles.attemptStatusIcon,
                              attempt.isCorrect ? styles.attemptStatusIconCorrect : styles.attemptStatusIconIncorrect
                            ]}>
                              <Ionicons
                                name={attempt.isCorrect ? "checkmark-circle" : "close-circle"}
                                size={16}
                                color={attempt.isCorrect ? "#10b981" : "#ef4444"}
                              />
                            </View>
                            <View style={styles.attemptHeaderInfo}>
                              <ThemedText style={styles.attemptTitle}>
                                Attempt #{attempt.attemptNumber} - {attempt.score}%
                              </ThemedText>
                              <ThemedText style={styles.attemptSubtitle}>
                                {new Date(attempt.timestamp).toLocaleString()} • {formatTime(attempt.responseTime)}
                              </ThemedText>
                            </View>
                          </View>
                          <View style={[
                            styles.attemptStatusBadge,
                            attempt.isCorrect ? styles.attemptStatusBadgeCorrect : styles.attemptStatusBadgeIncorrect
                          ]}>
                            <ThemedText style={[
                              styles.attemptStatusText,
                              attempt.isCorrect ? styles.attemptStatusTextCorrect : styles.attemptStatusTextIncorrect
                            ]}>
                              {attempt.isCorrect ? 'CORRECT' : 'INCORRECT'}
                            </ThemedText>
                          </View>
                        </View>

                        {/* Question Details */}
                        <View style={styles.attemptDetails}>
                          {/* Question */}
                          <View style={styles.attemptDetailSection}>
                            <ThemedText style={styles.attemptDetailLabel}>Question:</ThemedText>
                            <View style={styles.attemptDetailContent}>
                              <ThemedText style={styles.attemptDetailText}>
                                {questionData.question || attempt.questionContent || 'Question not available'}
                              </ThemedText>
                            </View>
                          </View>

                          {/* Question Type */}
                          <View style={styles.attemptDetailSection}>
                            <ThemedText style={styles.attemptDetailLabel}>Type:</ThemedText>
                            <View style={styles.questionTypeContainer}>
                              <ThemedText style={styles.questionTypeText}>{attempt.questionType}</ThemedText>
                            </View>
                          </View>

                          {/* User Answer */}
                          <View style={styles.attemptDetailSection}>
                            <ThemedText style={styles.attemptDetailLabel}>Your Answer:</ThemedText>
                            <View style={styles.attemptDetailContent}>
                              <ThemedText style={styles.attemptDetailText}>
                                {formatUserAnswer(attempt.userAnswer, attempt.questionType)}
                              </ThemedText>
                            </View>
                          </View>

                          {/* Correct Answer / Feedback */}
                          {attempt.correctAnswer && (
                            <View style={styles.attemptDetailSection}>
                              <ThemedText style={styles.attemptDetailLabel}>
                                {expandedLevel === 1 ? 'Correct Answer:' : 'Feedback:'}
                              </ThemedText>
                              <View style={styles.attemptDetailContent}>
                                <ThemedText style={styles.attemptDetailText}>
                                  {attempt.correctAnswer}
                                </ThemedText>
                              </View>
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  });
              })()}
            </View>
          </View>
        )}
      </ScrollView>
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
  // Header Styles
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
    gap: 4,
  },
  backButton: {
    padding: 8,
    marginRight: 12,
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
  content: {
    flex: 1,
    padding: 16,
  },
  // Level Performance Card Styles
  levelPerformanceCard: {
    backgroundColor: currentColors.card,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  levelPerformanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingBottom: 12,
    gap: 8,
  },
  levelPerformanceIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#e0e7ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  levelPerformanceHeaderText: {
    flex: 1,
  },
  levelPerformanceTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.text,
  },
  levelPerformanceSubtitle: {
    fontSize: 12,
    color: currentColors.foregroundSecondary,
    marginTop: 1,
  },
  levelPerformanceContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
  },
  // Level Card Styles
  levelCard: {
    backgroundColor: currentColors.accent,
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  levelCardLocked: {
    opacity: 0.6,
    backgroundColor: '#f9fafb',
  },
  levelCardCompleted: {
    backgroundColor: '#f0fdf4',
    borderColor: '#10b981',
  },
  levelCardCurrent: {
    backgroundColor: '#fef3c7',
    borderColor: '#f59e0b',
  },
  levelCardFailed: {
    backgroundColor: '#fef2f2',
    borderColor: '#ef4444',
  },
  levelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  levelIconContainer: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  levelHeaderText: {
    flex: 1,
  },
  levelTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: currentColors.text,
  },
  levelSubtitle: {
    fontSize: 11,
    color: currentColors.foregroundSecondary,
    marginTop: 1,
  },
  levelStats: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  levelStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  levelStatLabel: {
    fontSize: 10,
    color: currentColors.foregroundSecondary,
    marginBottom: 2,
  },
  levelStatValue: {
    fontSize: 12,
    fontWeight: '600',
    color: currentColors.text,
  },
  expandButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
    gap: 4,
  },
  expandButtonText: {
    fontSize: 11,
    color: currentColors.text,
    fontWeight: '500',
  },
  noAttemptsContainer: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  noAttemptsText: {
    fontSize: 11,
    color: currentColors.foregroundSecondary,
  },
  lockedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 4,
  },
  lockedText: {
    fontSize: 11,
    color: currentColors.muted,
  },
  // Attempt History Card Styles
  attemptHistoryCard: {
    backgroundColor: currentColors.card,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  attemptHistoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingBottom: 12,
    gap: 8,
  },
  attemptHistoryIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#fef3c7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  attemptHistoryHeaderText: {
    flex: 1,
  },
  attemptHistoryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.text,
  },
  attemptHistorySubtitle: {
    fontSize: 12,
    color: currentColors.foregroundSecondary,
    marginTop: 1,
  },
  attemptHistoryContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
  },
  noAttemptsHistoryContainer: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  noAttemptsHistoryText: {
    fontSize: 14,
    color: currentColors.foregroundSecondary,
    textAlign: 'center',
  },
  // Attempt Card Styles
  attemptCard: {
    backgroundColor: currentColors.accent,
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  attemptCardCorrect: {
    backgroundColor: '#f0fdf4',
    borderColor: '#10b981',
  },
  attemptCardIncorrect: {
    backgroundColor: '#fef2f2',
    borderColor: '#ef4444',
  },
  attemptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  attemptHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  attemptStatusIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  attemptStatusIconCorrect: {
    backgroundColor: '#dcfce7',
  },
  attemptStatusIconIncorrect: {
    backgroundColor: '#fee2e2',
  },
  attemptHeaderInfo: {
    flex: 1,
  },
  attemptTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: currentColors.text,
  },
  attemptSubtitle: {
    fontSize: 11,
    color: currentColors.foregroundSecondary,
    marginTop: 1,
  },
  attemptStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  attemptStatusBadgeCorrect: {
    backgroundColor: '#10b981',
  },
  attemptStatusBadgeIncorrect: {
    backgroundColor: '#ef4444',
  },
  attemptStatusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  attemptStatusTextCorrect: {
    color: 'white',
  },
  attemptStatusTextIncorrect: {
    color: 'white',
  },
  attemptDetails: {
    gap: 8,
  },
  attemptDetailSection: {
    gap: 4,
  },
  attemptDetailLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: currentColors.foregroundSecondary,
  },
  attemptDetailContent: {
    backgroundColor: 'white',
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  attemptDetailText: {
    fontSize: 12,
    color: currentColors.text,
    lineHeight: 16,
  },
  questionTypeContainer: {
    backgroundColor: currentColors.primary + '15',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  questionTypeText: {
    fontSize: 11,
    color: currentColors.primary,
    fontWeight: '500',
  },

});