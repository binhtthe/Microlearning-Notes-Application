import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import CompletionChoice from '../CompletionChoice';

// Language detection utility
function detectLanguage(text: string): string {
  if (!text || !text.trim()) return 'english';

  const normalizedText = text.toLowerCase().trim();

  // Vietnamese characters
  const vietnameseChars = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/g;
  const vietnameseCharCount = (text.match(vietnameseChars) || []).length;
  const totalAlphaChars = (text.match(/[a-zA-ZàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]/g) || []).length;
  const vietnameseCharRatio = totalAlphaChars > 0 ? vietnameseCharCount / totalAlphaChars : 0;

  // Vietnamese words
  const vietnameseWords = ['là', 'của', 'và', 'với', 'trong', 'cho', 'từ', 'có', 'được', 'này', 'đó', 'một', 'các', 'những', 'khi', 'nếu', 'để', 'về', 'theo', 'như', 'sẽ', 'đã', 'đang', 'không', 'cũng', 'rất', 'nhiều'];
  const words = normalizedText.split(/\s+/);
  const vietnameseWordCount = words.filter(word => vietnameseWords.includes(word)).length;
  const vietnameseWordRatio = words.length > 0 ? vietnameseWordCount / words.length : 0;

  // Vietnamese sentence patterns
  const vietnamesePatterns = ['là một', 'của việc', 'trong việc', 'để có thể', 'có thể', 'cần phải'];
  const patternCount = vietnamesePatterns.filter(pattern => normalizedText.includes(pattern)).length;

  if (vietnameseCharRatio > 0.04 || vietnameseWordRatio > 0.2 || patternCount > 0) {
    return 'vietnamese';
  }

  if (vietnameseCharRatio > 0.015 || vietnameseWordRatio > 0.1) {
    return 'vietnamese';
  }

  return 'english';
}

// Language-aware UI labels
const getUILabels = (language: string) => {
  if (language === 'vietnamese') {
    return {
      wellDone: 'Làm tốt lắm!',
      keepImproving: 'Tiếp tục cải thiện!',
      level2Complete: 'Cấp độ 2 hoàn tất',
      aiFeedback: 'Phản hồi AI',
      understanding: 'Hiểu biết',
      conceptCoverage: 'Độ bao phủ khái niệm',
      growthTips: 'Mẹo phát triển',
      whatYouDidWell: 'Điều bạn làm tốt',
      focusNextTime: 'Tập trung lần sau'
    };
  }

  return {
    wellDone: 'Well Done!',
    keepImproving: 'Keep Improving!',
    level2Complete: 'Level 2 Complete',
    aiFeedback: 'AI Feedback',
    understanding: 'Understanding',
    conceptCoverage: 'Concept Coverage',
    growthTips: 'Growth Tips',
    whatYouDidWell: 'What You Did Well',
    focusNextTime: 'Focus Next Time'
  };
};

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
  onResetCurrentAction?: () => void; // Function to reset current action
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
  level2PopupClosed,
  onResetCurrentAction
}: Level2FeedbackDisplayProps) {
  // Debug logging to track feedback data
  console.log('🔍 Level2FeedbackDisplay - Full Feedback Object:', feedback);
  console.log('🔍 Level2FeedbackDisplay - Score:', feedback.score, 'IsCorrect:', feedback.isCorrect);
  console.log('🔍 Level2FeedbackDisplay - SemanticSimilarity:', feedback.semanticSimilarity);
  console.log('🔍 Level2FeedbackDisplay - ConceptCoverage:', feedback.conceptCoverage);
  console.log('🔍 Level2FeedbackDisplay - IdentifiedConcepts:', feedback.identifiedConcepts);
  console.log('🔍 Level2FeedbackDisplay - MissingConcepts:', feedback.missingConcepts);
  console.log('🔍 Level2FeedbackDisplay - DetailedAnalysis:', feedback.detailedAnalysis);

  // Detect language from feedback content for UI consistency
  const detectedLanguage = detectLanguage(feedback.feedback || feedback.detailedFeedback || '');
  const uiLabels = getUILabels(detectedLanguage);
  console.log('🔍 Level2FeedbackDisplay - Detected Language:', detectedLanguage);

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
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {/* Main Header Card - Mobile Optimized */}
          <ThemedView style={[styles.headerCard, { backgroundColor: currentColors.card }]}>
            <View style={styles.headerContent}>
              <View style={styles.headerLeft}>
                {getScoreIcon()}
                <View style={styles.headerText}>
                  <ThemedText style={styles.headerTitle}>
                    {feedback.isCorrect ? uiLabels.wellDone : uiLabels.keepImproving}
                  </ThemedText>
                  <ThemedText style={[styles.headerSubtitle, { color: currentColors.muted }]}>
                    {uiLabels.level2Complete}
                  </ThemedText>
                </View>
              </View>

              <View style={styles.headerRight}>
                <ThemedText style={[styles.scoreText, { color: getScoreColor(feedback.score) }]}>
                  {feedback.score}%
                </ThemedText>
                <View style={[
                  styles.evaluationBadge,
                  {
                    backgroundColor: evaluationColors.background,
                    borderColor: evaluationColors.border,
                  }
                ]}>
                  <ThemedText style={[styles.evaluationBadgeText, { color: evaluationColors.text }]}>
                    {feedback.evaluationLevel}
                  </ThemedText>
                </View>
              </View>
            </View>

          {/* Level 3 Unlock - Inline */}
          {feedback.shouldProgress && (
            <View style={styles.level3UnlockCard}>
              <View style={styles.level3UnlockContent}>
                <MaterialCommunityIcons name="star" size={20} color={currentColors.primary} />
                <View style={styles.level3UnlockText}>
                  <ThemedText style={styles.level3UnlockTitle}>Level 3 Unlocked!</ThemedText>
                  <ThemedText style={styles.level3UnlockMessage}>
                    Great! You've unlocked Level 3 for this atom.
                  </ThemedText>
                </View>
              </View>
            </View>
          )}
          </ThemedView>

          {/* Main Content - Mobile Optimized */}
          <View style={styles.mainContent}>
          {/* Essential Feedback - Simplified */}
          <ThemedView style={[styles.feedbackCard, { backgroundColor: currentColors.card }]}>
            <View style={styles.feedbackHeader}>
              <MaterialCommunityIcons name="message-text" size={16} color="#2563eb" />
              <ThemedText style={styles.cardTitle}>{uiLabels.aiFeedback}</ThemedText>
            </View>
            <View style={[styles.feedbackContent, { backgroundColor: currentColors.accent }]}>
              <ThemedText style={styles.feedbackText}>
                {feedback.feedback}
              </ThemedText>
            </View>
          </ThemedView>

          {/* Key Metrics - Mobile Focused */}
          <View style={[styles.metricsCard, { backgroundColor: currentColors.card }]}>
            <View style={styles.metricsHeader}>
              <MaterialCommunityIcons name="chart-line" size={16} color="#2563eb" />
              <ThemedText style={styles.cardTitle}>Your Performance</ThemedText>
            </View>

            {/* Core Metrics - Simplified */}
            <View style={styles.coreMetricsSimplified}>
              <View style={styles.metricRow}>
                <View style={styles.metricInfo}>
                  <MaterialCommunityIcons name="lightbulb-on" size={14} color="#2563eb" />
                  <ThemedText style={styles.metricLabel}>{uiLabels.understanding}</ThemedText>
                </View>
                <ThemedText style={[styles.metricValue, { color: '#2563eb' }]}>
                  {semanticSimilarity.toFixed(0)}%
                </ThemedText>
              </View>

              <View style={styles.metricRow}>
                <View style={styles.metricInfo}>
                  <MaterialCommunityIcons name="target" size={14} color="#059669" />
                  <ThemedText style={styles.metricLabel}>{uiLabels.conceptCoverage}</ThemedText>
                </View>
                <ThemedText style={[styles.metricValue, { color: '#059669' }]}>
                  {conceptCoverage.toFixed(0)}%
                </ThemedText>
              </View>

              <View style={styles.metricRow}>
                <View style={styles.metricInfo}>
                  <MaterialCommunityIcons name="clock" size={14} color="#7c3aed" />
                  <ThemedText style={styles.metricLabel}>Response Time</ThemedText>
                </View>
                <ThemedText style={[styles.metricValue, { color: '#7c3aed' }]}>
                  {feedback.responseTimeMs ? (feedback.responseTimeMs / 1000).toFixed(0) : '0'}s
                </ThemedText>
              </View>
            </View>
          </View>

          {/* Key Concepts - Mobile Simplified */}
          {(feedback.identifiedConcepts?.length || feedback.missingConcepts?.length) && (
            <View style={[styles.conceptsCard, { backgroundColor: currentColors.card }]}>
              <View style={styles.conceptsHeader}>
                <MaterialCommunityIcons name="lightbulb" size={16} color="#7c3aed" />
                <ThemedText style={[styles.cardTitle, { color: currentColors.foreground }]}>
                  Key Concepts
                </ThemedText>
              </View>

              {/* Identified Concepts - Top 3 only */}
              {feedback.identifiedConcepts && feedback.identifiedConcepts.length > 0 && (
                <View style={styles.identifiedSection}>
                  <View style={styles.conceptSectionHeader}>
                    <Ionicons name="checkmark-circle" size={12} color="#059669" />
                    <ThemedText style={styles.conceptSectionTitle}>You Covered</ThemedText>
                  </View>
                  <View style={styles.conceptsList}>
                    {feedback.identifiedConcepts.slice(0, 3).map((concept, index) => (
                      <View key={index} style={styles.identifiedConcept}>
                        <ThemedText style={styles.identifiedConceptText}>{concept}</ThemedText>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Missing Concepts - Top 3 only */}
              {feedback.missingConcepts && feedback.missingConcepts.length > 0 && (
                <View style={styles.missingSection}>
                  <View style={styles.conceptSectionHeader}>
                    <Ionicons name="alert-circle" size={12} color="#ea580c" />
                    <ThemedText style={styles.conceptSectionTitle}>To Review</ThemedText>
                  </View>
                  <View style={styles.conceptsList}>
                    {feedback.missingConcepts.slice(0, 3).map((concept, index) => (
                      <View key={index} style={styles.missingConcept}>
                        <ThemedText style={styles.missingConceptText}>{concept}</ThemedText>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Growth Tips - Mobile Focused */}
          {(feedback.strengths?.length || feedback.areasForImprovement?.length) && (
            <View style={[styles.improvementCard, { backgroundColor: currentColors.card }]}>
              <View style={styles.improvementHeader}>
                <MaterialCommunityIcons name="trending-up" size={16} color="#059669" />
                <ThemedText style={[styles.cardTitle, { color: currentColors.foreground }]}>
                  {uiLabels.growthTips}
                </ThemedText>
              </View>

              {/* Top Strength */}
              {feedback.strengths && feedback.strengths.length > 0 && (
                <View style={styles.strengthsSection}>
                  <View style={styles.strengthsHeader}>
                    <Ionicons name="checkmark-circle" size={12} color="#059669" />
                    <ThemedText style={styles.strengthsTitle}>{uiLabels.whatYouDidWell}</ThemedText>
                  </View>
                  <View style={styles.strengthItem}>
                    <View style={styles.strengthBullet} />
                    <ThemedText style={styles.strengthText}>{feedback.strengths[0]}</ThemedText>
                  </View>
                </View>
              )}

              {/* Top Improvement Area */}
              {feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
                <View style={styles.improvementsSection}>
                  <View style={styles.improvementsHeader}>
                    <Ionicons name="bulb" size={12} color="#ea580c" />
                    <ThemedText style={styles.improvementsTitle}>{uiLabels.focusNextTime}</ThemedText>
                  </View>
                  <View style={styles.improvementItem}>
                    <View style={styles.improvementBullet} />
                    <ThemedText style={styles.improvementText}>{feedback.areasForImprovement[0]}</ThemedText>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Action Button - only show if Level 2 passed */}
        {feedback.isCorrect && (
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
                    <ThemedText style={styles.actionButtonText}>Loading...</ThemedText>
                  </>
                ) : (
                  <>
                    {getNextActionIcon()}
                    <ThemedText style={styles.actionButtonText}>{getNextActionText()}</ThemedText>
                  </>
                )}
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* Show Continue Learning and Take a Break buttons when Level 2 failed and popup is closed */}
        {!feedback.isCorrect && currentAction === 'show_level2_failure_feedback' && level2PopupClosed && (
          <View style={styles.fallbackButtonsContainer}>
            <View style={styles.fallbackButtonsRow}>
              <TouchableOpacity
                onPress={() => {
                  onResetCurrentAction?.();
                  onContinueToNextAtom?.();
                }}
                disabled={isLoading}
                style={[styles.fallbackButton, styles.continueButton]}
                activeOpacity={0.8}
              >
                <View style={styles.fallbackButtonContent}>
                  <Ionicons name="arrow-forward" size={16} color="white" />
                  <ThemedText style={styles.fallbackButtonText}>Continue Learning</ThemedText>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  onResetCurrentAction?.();
                  onPauseSession?.();
                }}
                disabled={isLoading}
                style={[styles.fallbackButton, styles.pauseButton]}
                activeOpacity={0.8}
              >
                <View style={styles.fallbackButtonContent}>
                  <Ionicons name="pause" size={16} color="white" />
                  <ThemedText style={styles.fallbackButtonText}>Take a Break</ThemedText>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        )}
        </View>
      </ScrollView>

      {/* Show completion choice when Level 2 failed */}
      <CompletionChoice
        onContinue={onContinueToNextAtom || onNext}
        onPause={onPauseSession || onNext}
        onClose={onCloseCompletionChoice || (() => {})}
        isSubmitting={isLoading}
        atomTitle={atomTitle || 'Unknown Atom'}
        score={feedback.score}
        level={2}
        isSuccess={false}
        failureReason="You didn't achieve the passing score for Level 2. This atom has been scheduled for review with adjusted priority."
        isOpen={Boolean(currentAction === 'show_level2_failure_feedback' && !level2PopupClosed)}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 6,
    paddingTop: 1,
    paddingBottom: 12,
    gap: 8,
  },

  // Header Card
  headerCard: {
    borderRadius: BorderRadius.lg,
    padding: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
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
    marginBottom: 2,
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
    marginBottom: 2,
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
    padding: 6,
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
    gap: 8,
  },

  // Card Components
  feedbackCard: {
    borderRadius: BorderRadius.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  metricsCard: {
    borderRadius: BorderRadius.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  conceptsCard: {
    borderRadius: BorderRadius.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  improvementCard: {
    borderRadius: BorderRadius.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },

  // Card Titles
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },

  // Feedback Header
  feedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },

  // Feedback Content
  feedbackContent: {
    borderRadius: BorderRadius.md,
    padding: 10,
    marginTop: 8,
  },
  feedbackText: {
    fontSize: 14,
    lineHeight: 20,
  },

  // Simplified Core Metrics
  coreMetricsSimplified: {
    gap: 8,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  metricInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  // Metrics
  metricsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  metricLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  metricValue: {
    fontSize: 16,
    fontWeight: 'bold',
  },

  // Concepts
  conceptsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  identifiedSection: {
    marginBottom: 12,
  },
  missingSection: {
    marginBottom: 0,
  },
  conceptSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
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
    gap: 6,
  },
  identifiedConcept: {
    backgroundColor: '#ecfdf5',
    borderColor: '#bbf7d0',
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 3,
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
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: BorderRadius.sm,
  },
  missingConceptText: {
    fontSize: 12,
    color: '#c2410c',
    fontWeight: '500',
  },



  // Improvement
  improvementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  strengthsSection: {
    marginBottom: 12,
  },
  improvementsSection: {
    marginBottom: 0,
  },
  strengthsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  strengthsTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
    color: '#047857',
  },
  strengthItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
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
    marginBottom: 6,
  },
  improvementsTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
    color: '#c2410c',
  },
  improvementItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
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



  // Action Button
  actionContainer: {
    alignItems: 'center',
    marginTop: 6,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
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

  // Fallback buttons styles
  fallbackButtonsContainer: {
    marginTop: 16,
    paddingHorizontal: 16,
  },
  fallbackButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  fallbackButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueButton: {
    backgroundColor: '#7c3aed', // purple-600
  },
  pauseButton: {
    backgroundColor: '#f59e0b', // amber-500
  },
  fallbackButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fallbackButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'white',
  },
});