import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';

// UnifiedEvaluationResult interface (matching web version)
interface UnifiedEvaluationResult {
  isCorrect: boolean;
  score: number;
  level: number;
  evaluationLevel: string;
  feedback: string;
  detailedFeedback?: string;
  explanation?: string;
  correctAnswer?: string;
  nextAction: string;
  reviewIntervalDays: number;
  responseTimeMs?: number;
  shouldRetry?: boolean;
  shouldProgress?: boolean;
  hasAchievedMastery?: boolean;
  strengths?: string[];
  areasForImprovement?: string[];
  nextSteps?: string[];
  // Level 3 specific fields
  correctAspects?: string[];
  incorrectAspects?: string[];
  missingAspects?: string[];
  knowledgeGaps?: string[];
  improvements?: string[];
  teacherComment?: string;
  conceptualUnderstanding?: number;
  appliedThinking?: number;
  depthAndQuality?: number;
  communication?: number;
  evaluationReasoning?: string;
  studyRecommendations?: string[];
  conceptsToReview?: string[];
  practiceActivities?: string[];
}

interface Level3FeedbackDisplayProps {
  feedback: UnifiedEvaluationResult;
  onNext: () => void;
  isLoading?: boolean;
  showActionButtons?: boolean;
  onContinueToNextAtom?: () => void;
  onPauseSession?: () => void;
  onResetCurrentAction?: () => void;
  isSubmitting?: boolean;
  isPausing?: boolean;
}

// Application level specific constants
const LEVEL3_CONSTANTS = {
  EXCELLENT_SCORE: 85,
  GOOD_SCORE: 75,
  PASSING_SCORE: 50,
  MASTERY_SCORE: 80
};

export function Level3FeedbackDisplay({
  feedback,
  onNext,
  isLoading = false,
  showActionButtons = false,
  onContinueToNextAtom,
  onPauseSession,
  onResetCurrentAction,
  isSubmitting = false,
  isPausing = false
}: Level3FeedbackDisplayProps) {

  const getScoreColor = () => {
    if (feedback.score >= LEVEL3_CONSTANTS.EXCELLENT_SCORE) {
      return '#16a34a';
    } else if (feedback.score >= LEVEL3_CONSTANTS.GOOD_SCORE) {
      return '#3b82f6';
    } else if (feedback.score >= LEVEL3_CONSTANTS.PASSING_SCORE) {
      return '#f59e0b';
    } else {
      return '#dc2626';
    }
  };

  const getScoreIcon = (size: number = 32) => {
    const color = getScoreColor();
    if (feedback.score >= LEVEL3_CONSTANTS.EXCELLENT_SCORE) {
      return <MaterialCommunityIcons name="trophy" size={size} color={color} />;
    } else if (feedback.score >= LEVEL3_CONSTANTS.PASSING_SCORE) {
      return <Ionicons name="checkmark-circle" size={size} color={color} />;
    } else {
      return <Ionicons name="close-circle" size={size} color={color} />;
    }
  };

  const getScoreLabel = () => {
    if (feedback.score >= LEVEL3_CONSTANTS.EXCELLENT_SCORE) {
      return 'Excellent Application';
    } else if (feedback.score >= LEVEL3_CONSTANTS.GOOD_SCORE) {
      return 'Good Application';
    } else if (feedback.score >= LEVEL3_CONSTANTS.PASSING_SCORE) {
      return 'Satisfactory';
    } else {
      return 'Needs Improvement';
    }
  };

  const getNextActionText = () => {
    switch (feedback.nextAction) {
      case 'complete_atom':
        return 'Complete Atom';
      case 'move_to_next_atom':
        return 'Continue to Next Atom';
      case 'retry_level3':
        return 'Retry Application';
      case 'fail_atom':
        return 'Review & Try Again';
      default:
        return 'Continue';
    }
  };

  const getNextActionIcon = () => {
    switch (feedback.nextAction) {
      case 'complete_atom':
      case 'move_to_next_atom':
        return <Ionicons name="arrow-forward" size={16} color="white" />;
      case 'retry_level3':
        return <MaterialCommunityIcons name="target" size={16} color="white" />;
      case 'fail_atom':
        return <Ionicons name="book" size={16} color="white" />;
      default:
        return <Ionicons name="arrow-forward" size={16} color="white" />;
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        {/* Compact Header */}
        <View style={styles.headerCard}>
          <View style={styles.headerContent}>
            <View style={styles.headerIcon}>
              {getScoreIcon(16)}
            </View>
            <Text style={styles.headerTitle}>Application Results</Text>
          </View>

          <View style={styles.scoreSection}>
            <Text style={[styles.scoreText, { color: getScoreColor() }]}>
              {feedback.score}%
            </Text>
            <View style={styles.scoreLabelContainer}>
              <Text style={[styles.scoreLabel, { color: getScoreColor() }]}>
                {getScoreLabel()}
              </Text>
              <Text style={styles.scoreSubtitle}>Application Score</Text>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <MaterialCommunityIcons name="target" size={12} color="#7c3aed" />
              <Text style={styles.metricText}>Real-world application</Text>
            </View>
            <View style={styles.metricItem}>
              <Ionicons name="checkmark-circle" size={12} color="#7c3aed" />
              <Text style={styles.metricText}>Concept mastery</Text>
            </View>
            {feedback.responseTimeMs && (
              <View style={styles.metricItem}>
                <Ionicons name="time" size={12} color="#7c3aed" />
                <Text style={styles.metricText}>
                  {Math.round(feedback.responseTimeMs / 1000)}s response time
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Feedback Sections */}
        <View style={styles.feedbackGrid}>
          {/* Overall Feedback */}
          {feedback.feedback && (
            <View style={[styles.feedbackCard, styles.overallFeedbackCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons name="message-text" size={16} color="#2563eb" />
                </View>
                <Text style={styles.cardTitle}>Overall Assessment</Text>
              </View>
              <View style={styles.feedbackContent}>
                <Text style={styles.feedbackText}>{feedback.feedback}</Text>
              </View>
            </View>
          )}

          {/* Detailed Feedback */}
          {feedback.detailedFeedback && (
            <View style={[styles.feedbackCard, styles.detailedFeedbackCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <Ionicons name="bulb" size={16} color="#6366f1" />
                </View>
                <Text style={styles.cardTitle}>Detailed Analysis</Text>
              </View>
              <View style={styles.feedbackContent}>
                <Text style={styles.feedbackText}>{feedback.detailedFeedback}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Main Feedback Grid */}
        <View style={styles.mainFeedbackGrid}>
          {/* What You Got Right - Level 3 Specific */}
          {feedback.correctAspects && feedback.correctAspects.length > 0 && (
            <View style={[styles.aspectCard, styles.correctAspectsCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <Ionicons name="checkmark-circle" size={16} color="#059669" />
                </View>
                <Text style={styles.cardTitle}>What You Got Right</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.correctAspects.map((aspect, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#059669' }]} />
                    <Text style={[styles.aspectText, { color: '#047857' }]}>{aspect}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* What Needs Correction - Level 3 Specific */}
          {feedback.incorrectAspects && feedback.incorrectAspects.length > 0 && (
            <View style={[styles.aspectCard, styles.incorrectAspectsCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <Ionicons name="close-circle" size={16} color="#dc2626" />
                </View>
                <Text style={styles.cardTitle}>What Needs Correction</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.incorrectAspects.map((aspect, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#dc2626' }]} />
                    <Text style={[styles.aspectText, { color: '#b91c1c' }]}>{aspect}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* What Was Missing - Level 3 Specific */}
          {feedback.missingAspects && feedback.missingAspects.length > 0 && (
            <View style={[styles.aspectCard, styles.missingAspectsCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons name="trending-up" size={16} color="#d97706" />
                </View>
                <Text style={styles.cardTitle}>What Was Missing</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.missingAspects.map((aspect, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#d97706' }]} />
                    <Text style={[styles.aspectText, { color: '#b45309' }]}>{aspect}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Knowledge Gaps - Level 3 Specific */}
          {feedback.knowledgeGaps && feedback.knowledgeGaps.length > 0 && (
            <View style={[styles.aspectCard, styles.knowledgeGapsCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <Ionicons name="book" size={16} color="#ea580c" />
                </View>
                <Text style={styles.cardTitle}>Knowledge Gaps to Address</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.knowledgeGaps.map((gap, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#ea580c' }]} />
                    <Text style={[styles.aspectText, { color: '#c2410c' }]}>{gap}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Improvement Suggestions - Enhanced Level 3 Specific */}
          {feedback.improvements && feedback.improvements.length > 0 && (
            <View style={[styles.aspectCard, styles.improvementsCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons name="trending-up" size={16} color="#7c3aed" />
                </View>
                <Text style={styles.cardTitle}>Improvement Suggestions</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.improvements.map((improvement, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#7c3aed' }]} />
                    <Text style={[styles.aspectText, { color: '#6d28d9' }]}>{improvement}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Teacher's Personal Comment - Level 3 Specific */}
          {feedback.teacherComment && (
            <View style={[styles.teacherCommentCard, styles.fullWidthCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <Ionicons name="bulb" size={16} color="#2563eb" />
                </View>
                <Text style={styles.cardTitle}>Teacher's Comment</Text>
              </View>
              <View style={styles.teacherCommentContent}>
                <Text style={styles.teacherCommentText}>"{feedback.teacherComment}"</Text>
              </View>
            </View>
          )}

          {/* Fallback to generic feedback if Level 3 specific fields are not available */}
          {(!feedback.correctAspects || feedback.correctAspects.length === 0) &&
           feedback.strengths && feedback.strengths.length > 0 && (
            <View style={[styles.aspectCard, styles.correctAspectsCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <Ionicons name="checkmark-circle" size={16} color="#059669" />
                </View>
                <Text style={styles.cardTitle}>Strengths</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.strengths.map((strength, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#059669' }]} />
                    <Text style={[styles.aspectText, { color: '#047857' }]}>{strength}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {(!feedback.incorrectAspects || feedback.incorrectAspects.length === 0) &&
           (!feedback.missingAspects || feedback.missingAspects.length === 0) &&
           feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
            <View style={[styles.aspectCard, styles.missingAspectsCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons name="trending-up" size={16} color="#d97706" />
                </View>
                <Text style={styles.cardTitle}>Areas for Improvement</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.areasForImprovement.map((area, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#d97706' }]} />
                    <Text style={[styles.aspectText, { color: '#b45309' }]}>{area}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {feedback.nextSteps && feedback.nextSteps.length > 0 && (
            <View style={[styles.aspectCard, styles.nextStepsCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons name="target" size={16} color="#8b5cf6" />
                </View>
                <Text style={styles.cardTitle}>Next Steps</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.nextSteps.map((step, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#8b5cf6' }]} />
                    <Text style={[styles.aspectText, { color: '#7c3aed' }]}>{step}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Performance Metrics */}
        {(feedback.conceptualUnderstanding || feedback.appliedThinking || feedback.depthAndQuality || feedback.communication) && (
          <View style={styles.performanceSection}>
            <View style={styles.performanceHeader}>
              <View style={styles.cardIcon}>
                <MaterialCommunityIcons name="target" size={16} color="#7c3aed" />
              </View>
              <Text style={styles.cardTitle}>Performance Analysis</Text>
            </View>

            <View style={styles.performanceGrid}>
              {feedback.conceptualUnderstanding !== undefined && (
                <View style={[styles.performanceCard, styles.conceptualCard]}>
                  <Text style={styles.performanceScore}>
                    {feedback.conceptualUnderstanding}%
                  </Text>
                  <Text style={styles.performanceLabel}>Conceptual Understanding</Text>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: '#2563eb',
                          width: `${feedback.conceptualUnderstanding}%`,
                        }
                      ]}
                    />
                  </View>
                </View>
              )}

              {feedback.appliedThinking !== undefined && (
                <View style={[styles.performanceCard, styles.appliedCard]}>
                  <Text style={styles.performanceScore}>
                    {feedback.appliedThinking}%
                  </Text>
                  <Text style={styles.performanceLabel}>Applied Thinking</Text>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: '#059669',
                          width: `${feedback.appliedThinking}%`,
                        }
                      ]}
                    />
                  </View>
                </View>
              )}

              {feedback.depthAndQuality !== undefined && (
                <View style={[styles.performanceCard, styles.depthCard]}>
                  <Text style={styles.performanceScore}>
                    {feedback.depthAndQuality}%
                  </Text>
                  <Text style={styles.performanceLabel}>Depth & Quality</Text>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: '#d97706',
                          width: `${feedback.depthAndQuality}%`,
                        }
                      ]}
                    />
                  </View>
                </View>
              )}

              {feedback.communication !== undefined && (
                <View style={[styles.performanceCard, styles.communicationCard]}>
                  <Text style={styles.performanceScore}>
                    {feedback.communication}%
                  </Text>
                  <Text style={styles.performanceLabel}>Communication</Text>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: '#8b5cf6',
                          width: `${feedback.communication}%`,
                        }
                      ]}
                    />
                  </View>
                </View>
              )}
            </View>

            {/* Evaluation Reasoning */}
            {feedback.evaluationReasoning && (
              <View style={styles.evaluationReasoningCard}>
                <View style={styles.evaluationReasoningHeader}>
                  <Ionicons name="bulb" size={12} color="#6b7280" />
                  <Text style={styles.evaluationReasoningTitle}>Evaluation Reasoning</Text>
                </View>
                <Text style={styles.evaluationReasoningText}>{feedback.evaluationReasoning}</Text>
              </View>
            )}
          </View>
        )}

        {/* Study Resources Grid */}
        <View style={styles.studyResourcesGrid}>
          {/* Study Recommendations - Level 3 Specific */}
          {feedback.studyRecommendations && feedback.studyRecommendations.length > 0 && (
            <View style={[styles.aspectCard, styles.studyRecommendationsCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <Ionicons name="book" size={16} color="#6366f1" />
                </View>
                <Text style={styles.cardTitle}>Study Recommendations</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.studyRecommendations.map((recommendation, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#6366f1' }]} />
                    <Text style={[styles.aspectText, { color: '#4f46e5' }]}>{recommendation}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Concepts to Review - Level 3 Specific */}
          {feedback.conceptsToReview && feedback.conceptsToReview.length > 0 && (
            <View style={[styles.aspectCard, styles.conceptsToReviewCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons name="target" size={16} color="#7c3aed" />
                </View>
                <Text style={styles.cardTitle}>Concepts to Review</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.conceptsToReview.map((concept, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#7c3aed' }]} />
                    <Text style={[styles.aspectText, { color: '#6d28d9' }]}>{concept}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Practice Activities - Level 3 Specific */}
          {feedback.practiceActivities && feedback.practiceActivities.length > 0 && (
            <View style={[styles.aspectCard, styles.practiceActivitiesCard]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIcon}>
                  <MaterialCommunityIcons name="trending-up" size={16} color="#059669" />
                </View>
                <Text style={styles.cardTitle}>Practice Activities</Text>
              </View>
              <View style={styles.aspectsList}>
                {feedback.practiceActivities.map((activity, index) => (
                  <View key={index} style={styles.aspectItem}>
                    <View style={[styles.aspectBullet, { backgroundColor: '#059669' }]} />
                    <Text style={[styles.aspectText, { color: '#047857' }]}>{activity}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Enhanced Action Buttons - Hidden for Level 3 as choices are shown separately */}
        {feedback.level !== 3 && (
          <View style={styles.actionButtonsContainer}>
            {feedback.shouldRetry && !feedback.isCorrect && (
              <TouchableOpacity
                onPress={onNext}
                disabled={isLoading}
                style={[styles.actionButton, styles.retryButton]}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="target" size={20} color="white" />
                <Text style={styles.actionButtonText}>Try Again</Text>
              </TouchableOpacity>
            )}

            {(feedback.isCorrect || !feedback.shouldRetry) && (
              <TouchableOpacity
                onPress={onNext}
                disabled={isLoading}
                style={[styles.actionButton, styles.continueButton]}
                activeOpacity={0.8}
              >
                {getNextActionIcon()}
                <Text style={styles.actionButtonText}>{getNextActionText()}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Mastery Achievement */}
        {feedback.hasAchievedMastery && (
          <View style={styles.masteryCard}>
            <View style={styles.masteryHeader}>
              <View style={styles.masteryIcon}>
                <MaterialCommunityIcons name="trophy" size={20} color="#059669" />
              </View>
              <Text style={styles.masteryTitle}>🎉 Mastery Achieved!</Text>
            </View>
            <Text style={styles.masteryDescription}>
              Congratulations! You've demonstrated mastery of this concept through practical application.
              This atom will be reviewed less frequently going forward.
            </Text>
            <View style={styles.masteryMetrics}>
              <View style={styles.masteryMetricItem}>
                <Ionicons name="checkmark-circle" size={12} color="#059669" />
                <Text style={styles.masteryMetricText}>Concept mastered</Text>
              </View>
              <View style={styles.masteryMetricItem}>
                <MaterialCommunityIcons name="target" size={12} color="#059669" />
                <Text style={styles.masteryMetricText}>Application successful</Text>
              </View>
            </View>
          </View>
        )}

        {/* Action Buttons */}
        {showActionButtons && onContinueToNextAtom && onPauseSession && (
          <View style={styles.finalActionButtons}>
            <TouchableOpacity
              onPress={() => {
                onResetCurrentAction?.();
                onContinueToNextAtom?.();
              }}
              disabled={isSubmitting}
              style={[styles.finalActionButton, styles.continueButton]}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-forward" size={16} color="white" />
              <Text style={styles.finalActionButtonText}>Continue Learning</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                onResetCurrentAction?.();
                onPauseSession?.();
              }}
              disabled={isPausing}
              style={[styles.finalActionButton, styles.pauseButton]}
              activeOpacity={0.8}
            >
              <Ionicons name="pause" size={16} color="white" />
              <Text style={styles.finalActionButtonText}>Take a Break</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const { width: screenWidth } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },

  // Header Card
  headerCard: {
    backgroundColor: '#f3f4f6',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#7c3aed',
    padding: 16,
    ...Shadows.sm,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerIcon: {
    width: 32,
    height: 32,
    backgroundColor: '#e9d5ff',
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#7c3aed',
  },
  scoreSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    gap: 16,
  },
  scoreText: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  scoreLabelContainer: {
    alignItems: 'flex-start',
  },
  scoreLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  scoreSubtitle: {
    fontSize: 12,
    color: '#7c3aed',
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricText: {
    fontSize: 12,
    color: '#7c3aed',
  },

  // Feedback Grid
  feedbackGrid: {
    gap: 16,
  },
  feedbackCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: 16,
    ...Shadows.sm,
  },
  overallFeedbackCard: {
    borderColor: '#bfdbfe',
  },
  detailedFeedbackCard: {
    borderColor: '#c7d2fe',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardIcon: {
    width: 24,
    height: 24,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: currentColors.foreground,
  },
  feedbackContent: {
    backgroundColor: '#f8fafc',
    borderRadius: BorderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  feedbackText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#1e293b',
  },

  // Main Feedback Grid
  mainFeedbackGrid: {
    gap: 16,
  },
  aspectCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: 16,
    ...Shadows.sm,
  },
  correctAspectsCard: {
    backgroundColor: '#ecfdf5',
    borderColor: '#bbf7d0',
  },
  incorrectAspectsCard: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  missingAspectsCard: {
    backgroundColor: '#fffbeb',
    borderColor: '#fed7aa',
  },
  knowledgeGapsCard: {
    backgroundColor: '#fff7ed',
    borderColor: '#fdba74',
  },
  improvementsCard: {
    backgroundColor: '#faf5ff',
    borderColor: '#d8b4fe',
  },
  nextStepsCard: {
    backgroundColor: '#f5f3ff',
    borderColor: '#c4b5fd',
  },
  studyRecommendationsCard: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  conceptsToReviewCard: {
    backgroundColor: '#faf5ff',
    borderColor: '#d8b4fe',
  },
  practiceActivitiesCard: {
    backgroundColor: '#ecfdf5',
    borderColor: '#bbf7d0',
  },
  aspectsList: {
    gap: 8,
  },
  aspectItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  aspectBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
    marginRight: 8,
    flexShrink: 0,
  },
  aspectText: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },

  // Teacher Comment
  teacherCommentCard: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  fullWidthCard: {
    // Full width styling if needed
  },
  teacherCommentContent: {
    backgroundColor: '#f0f9ff',
    borderRadius: BorderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  teacherCommentText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#0c4a6e',
    fontStyle: 'italic',
  },

  // Performance Section
  performanceSection: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: currentColors.border,
    padding: 16,
    ...Shadows.sm,
  },
  performanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  performanceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  performanceCard: {
    flex: 1,
    minWidth: (screenWidth - 64) / 2 - 6, // 2 columns with gap
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    ...Shadows.sm,
  },
  conceptualCard: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  appliedCard: {
    backgroundColor: '#ecfdf5',
    borderColor: '#bbf7d0',
  },
  depthCard: {
    backgroundColor: '#fffbeb',
    borderColor: '#fed7aa',
  },
  communicationCard: {
    backgroundColor: '#f5f3ff',
    borderColor: '#c4b5fd',
  },
  performanceScore: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  performanceLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  progressBar: {
    width: '100%',
    height: 6,
    backgroundColor: '#e5e7eb',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },

  // Evaluation Reasoning
  evaluationReasoningCard: {
    backgroundColor: '#f9fafb',
    borderRadius: BorderRadius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  evaluationReasoningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  evaluationReasoningTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  evaluationReasoningText: {
    fontSize: 12,
    color: '#6b7280',
    lineHeight: 16,
  },

  // Study Resources Grid
  studyResourcesGrid: {
    gap: 16,
  },

  // Action Buttons
  actionButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: BorderRadius.lg,
    gap: 12,
    ...Shadows.lg,
  },
  retryButton: {
    backgroundColor: '#d97706',
  },
  continueButton: {
    backgroundColor: '#7c3aed',
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },

  // Mastery Card
  masteryCard: {
    backgroundColor: '#ecfdf5',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    padding: 16,
    alignItems: 'center',
    ...Shadows.sm,
  },
  masteryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  masteryIcon: {
    width: 32,
    height: 32,
    backgroundColor: '#d1fae5',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  masteryTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#065f46',
  },
  masteryDescription: {
    fontSize: 14,
    color: '#047857',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 12,
  },
  masteryMetrics: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
  },
  masteryMetricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  masteryMetricText: {
    fontSize: 12,
    color: '#047857',
  },

  // Final Action Buttons
  finalActionButtons: {
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
    paddingTop: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  finalActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
    gap: 8,
    ...Shadows.lg,
  },
  pauseButton: {
    backgroundColor: '#f59e0b',
  },
  finalActionButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
  },
});