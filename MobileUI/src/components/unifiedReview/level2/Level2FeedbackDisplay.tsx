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

// Level 2 Constants
const LEVEL2_CONSTANTS = {
  PASSING_SCORE: 70,
  EXCELLENT_SCORE: 90,
};

// Level 2 Evaluation Levels
type Level2EvaluationLevel =
  | 'Excellent'
  | 'Good'
  | 'Satisfactory'
  | 'Needs Improvement'
  | 'Poor';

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
  // Level-specific fields
  shouldRetry?: boolean;
  shouldProgress?: boolean;
  hasAchievedMastery?: boolean;
  strengths?: string[];
  areasForImprovement?: string[];
  nextSteps?: string[];
  // Level 2 specific fields
  semanticSimilarity?: number;
  conceptCoverage?: number;
  identifiedConcepts?: string[];
  missingConcepts?: string[];
  criterionScores?: unknown[];
  conceptualUnderstanding?: number;
  applicationSkill?: number;
  practicalRelevance?: number;
  confidenceScore?: number;
  detailedAnalysis?: {
    qualityMetrics?: {
      clarity: number;
      completeness: number;
      accuracy: number;
    };
    recommendations?: string[];
  };
}

// Helper functions
function getEvaluationLevelColors(level: Level2EvaluationLevel): {
  text: string;
  background: string;
  border: string;
} {
  switch (level) {
    case 'Excellent':
      return { text: '#059669', background: '#ecfdf5', border: '#bbf7d0' };
    case 'Good':
      return { text: '#2563eb', background: '#eff6ff', border: '#bfdbfe' };
    case 'Satisfactory':
      return { text: '#d97706', background: '#fffbeb', border: '#fed7aa' };
    case 'Needs Improvement':
      return { text: '#ea580c', background: '#fff7ed', border: '#fdba74' };
    case 'Poor':
      return { text: '#dc2626', background: '#fef2f2', border: '#fecaca' };
    default:
      return { text: '#6b7280', background: '#f9fafb', border: '#d1d5db' };
  }
}

function getScoreColor(score: number): string {
  if (score >= LEVEL2_CONSTANTS.EXCELLENT_SCORE) {
    return '#059669';
  } else if (score >= LEVEL2_CONSTANTS.PASSING_SCORE) {
    return '#2563eb';
  } else {
    return '#dc2626';
  }
}

interface Level2FeedbackDisplayProps {
  feedback: UnifiedEvaluationResult;
  onNext: () => void;
  isLoading: boolean;
  atomTitle?: string;
  onContinueToNextAtom?: () => void;
  onPauseSession?: () => void;
  currentAction?: string; // Main response nextAction
  onCloseCompletionChoice?: () => void;
  level2PopupClosed?: boolean; // Track if popup was closed
}

export function Level2FeedbackDisplay({
  feedback,
  onNext,
  isLoading,
  atomTitle,
  onContinueToNextAtom,
  onPauseSession,
  currentAction,
  onCloseCompletionChoice,
  level2PopupClosed
}: Level2FeedbackDisplayProps) {
  // Debug logging to track feedback data
  console.log('🔍 Level2FeedbackDisplay - Full Feedback Object:', feedback);
  console.log('🔍 Level2FeedbackDisplay - Score:', feedback.score, 'IsCorrect:', feedback.isCorrect);
  console.log('🔍 Level2FeedbackDisplay - SemanticSimilarity:', feedback.semanticSimilarity);
  console.log('🔍 Level2FeedbackDisplay - ConceptCoverage:', feedback.conceptCoverage);
  console.log('🔍 Level2FeedbackDisplay - IdentifiedConcepts:', feedback.identifiedConcepts);
  console.log('🔍 Level2FeedbackDisplay - MissingConcepts:', feedback.missingConcepts);
  console.log('🔍 Level2FeedbackDisplay - DetailedAnalysis:', feedback.detailedAnalysis);

  const getScoreIcon = () => {
    if (feedback.score >= LEVEL2_CONSTANTS.EXCELLENT_SCORE) {
      return <MaterialCommunityIcons name="trophy" size={24} color="#059669" />;
    } else if (feedback.score >= LEVEL2_CONSTANTS.PASSING_SCORE) {
      return <Ionicons name="checkmark-circle" size={24} color="#2563eb" />;
    } else {
      return <Ionicons name="close-circle" size={24} color="#dc2626" />;
    }
  };

  const getNextActionIcon = () => {
    switch (feedback.nextAction) {
      case 'continue':
      case 'move_to_level3':
        return <Ionicons name="arrow-forward" size={16} color="white" />;
      case 'level_2_failed_user_choice':
        return <Ionicons name="arrow-forward" size={16} color="white" />;
      case 'review_concepts':
        return <Ionicons name="book" size={16} color="white" />;
      default:
        return <Ionicons name="arrow-forward" size={16} color="white" />;
    }
  };

  const getNextActionText = () => {
    switch (feedback.nextAction) {
      case 'continue':
        return 'Continue to Level 3';
      case 'move_to_level3':
        return 'Continue to Level 3';
      case 'level_2_failed_user_choice':
        return 'Choose Next Action';
      case 'review_concepts':
        return 'Review Concepts';
      case 'schedule_review':
        return 'Schedule Review';
      default:
        return 'Continue to Level 3';
    }
  };

  // Extract actual values from the response with detailed debugging
  const semanticSimilarity = feedback.semanticSimilarity ? Math.round(feedback.semanticSimilarity * 100) : feedback.score;
  const conceptCoverage = feedback.conceptCoverage ? Math.round(feedback.conceptCoverage * 100) : feedback.score;

  console.log('🔍 Calculated semanticSimilarity:', semanticSimilarity, 'from raw:', feedback.semanticSimilarity);
  console.log('🔍 Calculated conceptCoverage:', conceptCoverage, 'from raw:', feedback.conceptCoverage);

  const evaluationColors = getEvaluationLevelColors(feedback.evaluationLevel as Level2EvaluationLevel);

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        {/* Main Header Card - Compact */}
        <View style={[styles.headerCard, { backgroundColor: currentColors.card }]}>
          <View style={styles.headerContent}>
            <View style={styles.headerLeft}>
              {getScoreIcon()}
              <View style={styles.headerText}>
                <Text style={[styles.headerTitle, { color: currentColors.foreground }]}>
                  {feedback.isCorrect ? 'Well Done!' : 'Keep Improving!'}
                </Text>
                <Text style={[styles.headerSubtitle, { color: currentColors.muted }]}>
                  AI Evaluation Complete
                </Text>
              </View>
            </View>

            <View style={styles.headerRight}>
              <Text style={[styles.scoreText, { color: getScoreColor(feedback.score) }]}>
                {feedback.score}%
              </Text>
              <View style={[
                styles.evaluationBadge,
                {
                  backgroundColor: evaluationColors.background,
                  borderColor: evaluationColors.border,
                }
              ]}>
                <Text style={[styles.evaluationBadgeText, { color: evaluationColors.text }]}>
                  {feedback.evaluationLevel}
                </Text>
              </View>
            </View>
          </View>

          {/* Level 3 Unlock - Inline */}
          {feedback.shouldProgress && (
            <View style={styles.level3UnlockCard}>
              <View style={styles.level3UnlockContent}>
                <MaterialCommunityIcons name="star" size={20} color="#7c3aed" />
                <View style={styles.level3UnlockText}>
                  <Text style={styles.level3UnlockTitle}>Level 3 Unlocked!</Text>
                  <Text style={styles.level3UnlockMessage}>
                    Excellent work! You've demonstrated mastery and unlocked Level 3 for this atom.
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Main Content - Mobile Layout */}
        <View style={styles.mainContent}>
          {/* Quick Feedback */}
          <View style={[styles.feedbackCard, { backgroundColor: currentColors.card }]}>
            <Text style={[styles.cardTitle, { color: currentColors.foreground }]}>Quick Feedback</Text>
            <View style={[styles.feedbackContent, { backgroundColor: currentColors.accent }]}>
              <Text style={[styles.feedbackText, { color: currentColors.foreground }]}>
                {feedback.feedback}
              </Text>
            </View>
          </View>

          {/* Performance Metrics - Compact */}
          <View style={[styles.metricsCard, { backgroundColor: currentColors.card }]}>
            <View style={styles.metricsHeader}>
              <MaterialCommunityIcons name="trending-up" size={16} color="#2563eb" />
              <Text style={[styles.cardTitle, { color: currentColors.foreground }]}>
                Performance Metrics
              </Text>
            </View>

            {/* Core Metrics */}
            <View style={styles.coreMetrics}>
              {/* Semantic Similarity */}
              <View style={styles.semanticCard}>
                <View style={styles.metricHeader}>
                  <MaterialCommunityIcons name="brain" size={12} color="#2563eb" />
                  <Text style={styles.metricLabel}>Semantic Similarity</Text>
                </View>
                <View style={styles.progressContainer}>
                  <View style={styles.progressBackground}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: '#2563eb',
                          width: `${semanticSimilarity}%`,
                        }
                      ]}
                    />
                  </View>
                  <Text style={styles.progressText}>
                    {semanticSimilarity.toFixed(1)}%
                  </Text>
                </View>
              </View>

              {/* Concept Coverage */}
              <View style={styles.conceptCard}>
                <View style={styles.metricHeader}>
                  <MaterialCommunityIcons name="target" size={12} color="#059669" />
                  <Text style={styles.metricLabel}>Concept Coverage</Text>
                </View>
                <View style={styles.progressContainer}>
                  <View style={styles.progressBackground}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: '#059669',
                          width: `${conceptCoverage}%`,
                        }
                      ]}
                    />
                  </View>
                  <Text style={styles.progressText}>
                    {conceptCoverage.toFixed(1)}%
                  </Text>
                </View>
              </View>
            </View>

            {/* Additional Metrics */}
            <View style={styles.additionalMetrics}>
              <View style={styles.metricItem}>
                <Text style={[styles.metricValue, { color: '#2563eb' }]}>
                  {feedback.score.toFixed(1)}%
                </Text>
                <Text style={[styles.metricName, { color: currentColors.muted }]}>Score</Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={[styles.metricValue, { color: '#2563eb' }]}>
                  {feedback.responseTimeMs ? (feedback.responseTimeMs / 1000).toFixed(0) : '0'}s
                </Text>
                <Text style={[styles.metricName, { color: currentColors.muted }]}>Time</Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={[styles.metricValue, { color: '#2563eb' }]}>
                  {conceptCoverage.toFixed(1)}%
                </Text>
                <Text style={[styles.metricName, { color: currentColors.muted }]}>Mastery</Text>
              </View>
            </View>

            {/* Quality Metrics */}
            {feedback.detailedAnalysis?.qualityMetrics && (
              <View style={styles.qualityMetrics}>
                <Text style={[styles.qualityTitle, { color: currentColors.foreground }]}>
                  Quality Analysis
                </Text>
                <View style={styles.qualityGrid}>
                  <View style={styles.clarityMetric}>
                    <Text style={styles.qualityValue}>
                      {(feedback.detailedAnalysis.qualityMetrics.clarity * 100).toFixed(0)}%
                    </Text>
                    <Text style={styles.qualityLabel}>Clarity</Text>
                  </View>
                  <View style={styles.completenessMetric}>
                    <Text style={styles.qualityValue}>
                      {(feedback.detailedAnalysis.qualityMetrics.completeness * 100).toFixed(0)}%
                    </Text>
                    <Text style={styles.qualityLabel}>Complete</Text>
                  </View>
                  <View style={styles.accuracyMetric}>
                    <Text style={styles.qualityValue}>
                      {(feedback.detailedAnalysis.qualityMetrics.accuracy * 100).toFixed(0)}%
                    </Text>
                    <Text style={styles.qualityLabel}>Accuracy</Text>
                  </View>
                </View>
              </View>
            )}
          </View>

          {/* Concepts Analysis - Compact */}
          {(feedback.identifiedConcepts?.length || feedback.missingConcepts?.length) && (
            <View style={[styles.conceptsCard, { backgroundColor: currentColors.card }]}>
              <View style={styles.conceptsHeader}>
                <MaterialCommunityIcons name="lightbulb" size={16} color="#7c3aed" />
                <Text style={[styles.cardTitle, { color: currentColors.foreground }]}>
                  Concept Analysis
                </Text>
              </View>

              {/* Identified Concepts */}
              {feedback.identifiedConcepts && feedback.identifiedConcepts.length > 0 && (
                <View style={styles.identifiedSection}>
                  <View style={styles.conceptSectionHeader}>
                    <Ionicons name="checkmark-circle" size={12} color="#059669" />
                    <Text style={styles.conceptSectionTitle}>Identified ({feedback.identifiedConcepts.length})</Text>
                  </View>
                  <View style={styles.conceptsList}>
                    {feedback.identifiedConcepts.slice(0, 6).map((concept, index) => (
                      <View key={index} style={styles.identifiedConcept}>
                        <Text style={styles.identifiedConceptText}>{concept}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Missing Concepts */}
              {feedback.missingConcepts && feedback.missingConcepts.length > 0 && (
                <View style={styles.missingSection}>
                  <View style={styles.conceptSectionHeader}>
                    <Ionicons name="alert-circle" size={12} color="#ea580c" />
                    <Text style={styles.conceptSectionTitle}>Missing ({feedback.missingConcepts.length})</Text>
                  </View>
                  <View style={styles.conceptsList}>
                    {feedback.missingConcepts.slice(0, 6).map((concept, index) => (
                      <View key={index} style={styles.missingConcept}>
                        <Text style={styles.missingConceptText}>{concept}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Detailed Feedback */}
          {feedback.detailedFeedback && (
            <View style={[styles.detailedFeedbackCard, { backgroundColor: currentColors.card }]}>
              <View style={styles.detailedFeedbackHeader}>
                <MaterialCommunityIcons name="message-text" size={16} color="#6366f1" />
                <Text style={[styles.cardTitle, { color: currentColors.foreground }]}>
                  Detailed Analysis
                </Text>
              </View>
              <View style={[styles.detailedFeedbackContent, { backgroundColor: currentColors.accent }]}>
                <Text style={[styles.detailedFeedbackText, { color: currentColors.foreground }]}>
                  {feedback.detailedFeedback}
                </Text>
              </View>
            </View>
          )}

          {/* Strengths and Improvements - Compact */}
          {(feedback.strengths?.length || feedback.areasForImprovement?.length) && (
            <View style={[styles.improvementCard, { backgroundColor: currentColors.card }]}>
              <View style={styles.improvementHeader}>
                <MaterialCommunityIcons name="trending-up" size={16} color="#059669" />
                <Text style={[styles.cardTitle, { color: currentColors.foreground }]}>
                  Growth Insights
                </Text>
              </View>

              {/* Strengths */}
              {feedback.strengths && feedback.strengths.length > 0 && (
                <View style={styles.strengthsSection}>
                  <View style={styles.strengthsHeader}>
                    <Ionicons name="checkmark-circle" size={12} color="#059669" />
                    <Text style={styles.strengthsTitle}>Strengths</Text>
                  </View>
                  <View style={styles.strengthsList}>
                    {feedback.strengths.slice(0, 3).map((strength, index) => (
                      <View key={index} style={styles.strengthItem}>
                        <View style={styles.strengthBullet} />
                        <Text style={styles.strengthText}>{strength}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Areas for Improvement */}
              {feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
                <View style={styles.improvementsSection}>
                  <View style={styles.improvementsHeader}>
                    <Ionicons name="bulb" size={12} color="#ea580c" />
                    <Text style={styles.improvementsTitle}>Areas to Improve</Text>
                  </View>
                  <View style={styles.improvementsList}>
                    {feedback.areasForImprovement.slice(0, 3).map((improvement, index) => (
                      <View key={index} style={styles.improvementItem}>
                        <View style={styles.improvementBullet} />
                        <Text style={styles.improvementText}>{improvement}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Next Steps */}
          {feedback.nextSteps && feedback.nextSteps.length > 0 && (
            <View style={[styles.nextStepsCard, { backgroundColor: currentColors.card }]}>
              <View style={styles.nextStepsHeader}>
                <Ionicons name="arrow-forward" size={16} color="#7c3aed" />
                <Text style={[styles.cardTitle, { color: currentColors.foreground }]}>
                  Next Steps
                </Text>
              </View>
              <View style={styles.nextStepsList}>
                {feedback.nextSteps.slice(0, 4).map((step, index) => (
                  <View key={index} style={styles.nextStepItem}>
                    <View style={styles.nextStepNumber}>
                      <Text style={styles.nextStepNumberText}>{index + 1}</Text>
                    </View>
                    <Text style={styles.nextStepText}>{step}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Action Button */}
        <View style={styles.actionContainer}>
          <TouchableOpacity
            onPress={onNext}
            disabled={isLoading}
            style={[
              styles.actionButton,
              {
                backgroundColor: isLoading ? '#9ca3af' : '#3b82f6',
                opacity: isLoading ? 0.7 : 1,
              }
            ]}
            activeOpacity={0.8}
          >
            <View style={styles.actionButtonContent}>
              {isLoading ? (
                <>
                  <View style={styles.loadingSpinner} />
                  <Text style={styles.actionButtonText}>Loading...</Text>
                </>
              ) : (
                <>
                  {getNextActionIcon()}
                  <Text style={styles.actionButtonText}>{getNextActionText()}</Text>
                </>
              )}
            </View>
          </TouchableOpacity>
        </View>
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
  },

  // Header Card
  headerCard: {
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.md,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerText: {
    marginLeft: 12,
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  scoreText: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  evaluationBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 50,
    borderWidth: 1,
  },
  evaluationBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Level 3 Unlock
  level3UnlockCard: {
    backgroundColor: '#f3f4f6',
    borderRadius: BorderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  level3UnlockContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  level3UnlockText: {
    marginLeft: 12,
    flex: 1,
  },
  level3UnlockTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#7c3aed',
    marginBottom: 2,
  },
  level3UnlockMessage: {
    fontSize: 12,
    color: '#6b7280',
  },

  // Main Content
  mainContent: {
    gap: 16,
  },

  // Card Components
  feedbackCard: {
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  metricsCard: {
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  conceptsCard: {
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  detailedFeedbackCard: {
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  improvementCard: {
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  nextStepsCard: {
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },

  // Card Titles
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },

  // Feedback Content
  feedbackContent: {
    borderRadius: BorderRadius.md,
    padding: 12,
    marginTop: 12,
  },
  feedbackText: {
    fontSize: 14,
    lineHeight: 20,
  },

  // Metrics
  metricsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  coreMetrics: {
    gap: 12,
    marginBottom: 16,
  },
  semanticCard: {
    backgroundColor: '#eff6ff',
    borderRadius: BorderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  conceptCard: {
    backgroundColor: '#ecfdf5',
    borderRadius: BorderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
    color: '#374151',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressBackground: {
    flex: 1,
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    minWidth: 40,
  },

  // Additional Metrics
  additionalMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  metricName: {
    fontSize: 12,
  },

  // Quality Metrics
  qualityMetrics: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
  },
  qualityTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  qualityGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  clarityMetric: {
    alignItems: 'center',
  },
  completenessMetric: {
    alignItems: 'center',
  },
  accuracyMetric: {
    alignItems: 'center',
  },
  qualityValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#2563eb',
    marginBottom: 4,
  },
  qualityLabel: {
    fontSize: 12,
    color: currentColors.muted,
  },

  // Concepts
  conceptsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  identifiedSection: {
    marginBottom: 16,
  },
  missingSection: {
    marginBottom: 0,
  },
  conceptSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  conceptSectionTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
    color: '#374151',
  },
  conceptsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  identifiedConcept: {
    backgroundColor: '#ecfdf5',
    borderColor: '#bbf7d0',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  identifiedConceptText: {
    fontSize: 12,
    color: '#047857',
    fontWeight: '500',
  },
  missingConcept: {
    backgroundColor: '#fff7ed',
    borderColor: '#fdba74',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  missingConceptText: {
    fontSize: 12,
    color: '#c2410c',
    fontWeight: '500',
  },

  // Detailed Feedback
  detailedFeedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailedFeedbackContent: {
    borderRadius: BorderRadius.md,
    padding: 12,
  },
  detailedFeedbackText: {
    fontSize: 14,
    lineHeight: 20,
  },

  // Improvement
  improvementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  strengthsSection: {
    marginBottom: 16,
  },
  improvementsSection: {
    marginBottom: 0,
  },
  strengthsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  strengthsTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
    color: '#047857',
  },
  strengthsList: {
    gap: 6,
  },
  strengthItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  strengthBullet: {
    width: 4,
    height: 4,
    backgroundColor: '#059669',
    borderRadius: 2,
    marginTop: 8,
    marginRight: 8,
  },
  strengthText: {
    fontSize: 14,
    color: '#047857',
    flex: 1,
  },
  improvementsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  improvementsTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
    color: '#c2410c',
  },
  improvementsList: {
    gap: 6,
  },
  improvementItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  improvementBullet: {
    width: 4,
    height: 4,
    backgroundColor: '#ea580c',
    borderRadius: 2,
    marginTop: 8,
    marginRight: 8,
  },
  improvementText: {
    fontSize: 14,
    color: '#c2410c',
    flex: 1,
  },

  // Next Steps
  nextStepsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  nextStepsList: {
    gap: 12,
  },
  nextStepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  nextStepNumber: {
    width: 24,
    height: 24,
    backgroundColor: '#7c3aed',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  nextStepNumberText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: 'white',
  },
  nextStepText: {
    fontSize: 14,
    color: currentColors.foreground,
    flex: 1,
    marginTop: 2,
  },

  // Action Button
  actionContainer: {
    alignItems: 'center',
    marginTop: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: BorderRadius.lg,
    ...Shadows.lg,
  },
  actionButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  loadingSpinner: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderTopColor: 'white',
    borderRadius: 10,
  },
});