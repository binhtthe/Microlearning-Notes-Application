import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { ThemedView, ThemedText } from '@/src/components/shared/common';
import { Level2QuestionDisplay } from './Level2QuestionDisplay';
import { Level2FeedbackDisplay } from './Level2FeedbackDisplay';
import { ReviewQuestion } from '@/src/types/unifiedReviewSession';

// UnifiedQuestionData interface (matching web version)
interface UnifiedQuestionData {
  questionId: string;
  atomId: string;
  level: number;
  questionType: string;
  question?: string;
  text?: string;
  options?: string[];
  correctAnswer?: string;
  hints?: string[];
  hint?: string;
  guidance?: string;
  front?: string;
  back?: string;
  pairs?: Array<{ term: string; description: string }>;
  noteParagraph?: string;
  keyConcepts?: string[];
  scenario?: string;
  task?: string;
  constraints?: string[];
  expectedOutput?: string;
  evaluationCriteria?: Array<{
    criterion: string;
    description: string;
    maxPoints: number;
    weight: number;
  }>;
  primaryQuestion?: string;
  aiThinking?: string;
  approachReasoning?: string;
  deepeningQuestions?: string[];
  successIndicators?: string;
  challengeLevel?: string;
  metadata?: Record<string, any>;
}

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

interface Level2SessionState {
  isLoading: boolean;
  error: string | null;
  currentAtom: unknown;
  currentQuestion: UnifiedQuestionData | null;
  userAnswer: string;
  hasAnswered: boolean;
  feedback: UnifiedEvaluationResult | null;
  showFeedback: boolean;
  showCelebration: boolean;
  sessionComplete: boolean;
  isSubmitting: boolean;
  // Preview state
  showContentPreview: boolean;
  contentPreviewTimeLeft: number;
  canStartTyping: boolean;
  previewPhase: 'showing' | 'waiting' | 'ready' | 'completed';
  // Main response action
  currentAction?: string;
}

interface Level2SessionOrchestratorProps {
  state: Level2SessionState;
  atomIndex: number;
  totalAtoms: number;
  onAnswerChange: (answer: string) => void;
  onSubmitAnswer: () => void;
  onContinueAfterFeedback: () => void;
  onBackToReview: () => void;
  onEndSession: () => void;
  onStartLevel2: () => void;
  onContinueToNextAtom?: () => void;
  onPauseSession?: () => void;
  onCloseCompletionChoice?: () => void;
  level2PopupClosed?: boolean;
  onResetCurrentAction?: () => void;
}

export function Level2SessionOrchestrator({
  state,
  atomIndex,
  totalAtoms,
  onAnswerChange,
  onSubmitAnswer,
  onContinueAfterFeedback,
  onBackToReview,
  onStartLevel2,
  onContinueToNextAtom,
  onPauseSession,
  onCloseCompletionChoice,
  level2PopupClosed,
  onResetCurrentAction
}: Level2SessionOrchestratorProps) {

  // Rotation animation for loading icon
  const rotationValue = useRef(new Animated.Value(0)).current;

  // Start rotation animation when loading
  useEffect(() => {
    if (state.isLoading) {
      const startRotation = () => {
        rotationValue.setValue(0);
        Animated.loop(
          Animated.timing(rotationValue, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          })
        ).start();
      };
      startRotation();
    } else {
      rotationValue.stopAnimation();
    }
  }, [state.isLoading, rotationValue]);

  // Loading state
  if (state.isLoading && !state.currentAtom) {
    return (
      <ThemedView style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={styles.loadingContainer}>
            <View style={styles.loadingIconContainer}>
              <Animated.View style={{
                transform: [{
                  rotate: rotationValue.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg']
                  })
                }]
              }}>
                <MaterialCommunityIcons
                  name="refresh"
                  size={32}
                  color="#7c3aed"
                />
              </Animated.View>
            </View>
            <ThemedText style={styles.primaryText}>
              Loading understanding session...
            </ThemedText>
            <ThemedText style={[styles.secondaryText, { color: currentColors.muted }]}>
              Preparing comprehension challenges
            </ThemedText>
          </View>
        </View>
      </ThemedView>
    );
  }

  // Error state
  if (state.error) {
    return (
      <ThemedView style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={[styles.iconContainer, styles.errorIconContainer]}>
            <Ionicons name="close-circle" size={32} color={currentColors.error} />
          </View>
          <ThemedText style={styles.primaryText}>
            Error Loading Level 2
          </ThemedText>
          <ThemedText style={[styles.secondaryText, { color: currentColors.muted }]}>
            {state.error}
          </ThemedText>
          <TouchableOpacity
            onPress={onBackToReview}
            style={[styles.actionButton, styles.primaryButton]}
            activeOpacity={0.8}
          >
            <ThemedText style={styles.actionButtonText}>Back to Review</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  // No session data
  if (!state.currentAtom) {
    return (
      <ThemedView style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={[styles.iconContainer, styles.warningIconContainer]}>
            <Ionicons name="alert-circle" size={32} color={currentColors.warning} />
          </View>
          <ThemedText style={styles.primaryText}>
            No Session Data
          </ThemedText>
          <ThemedText style={[styles.secondaryText, { color: currentColors.muted }]}>
            Unable to load Level 2 session data. Please try starting a new session.
          </ThemedText>
          <TouchableOpacity
            onPress={onBackToReview}
            style={[styles.actionButton, styles.primaryButton]}
            activeOpacity={0.8}
          >
            <ThemedText style={styles.actionButtonText}>Back to Review</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  // Session complete
  if (state.sessionComplete) {
    return (
      <ThemedView style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={[styles.iconContainer, styles.successIconContainer]}>
            <Ionicons name="checkmark-circle" size={32} color={currentColors.success} />
          </View>
          <ThemedText style={styles.primaryText}>
            Session Complete!
          </ThemedText>
          <ThemedText style={[styles.secondaryText, { color: currentColors.muted }]}>
            You've completed your Level 2 review session. Great work!
          </ThemedText>
          <TouchableOpacity
            onPress={onBackToReview}
            style={[styles.actionButton, styles.primaryButton]}
            activeOpacity={0.8}
          >
            <ThemedText style={styles.actionButtonText}>Back to Review</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  // Show celebration screen when Level 2 is unlocked
  if (state.showCelebration) {
    return (
      <ThemedView style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={[styles.iconContainer, styles.celebrationIconContainer]}>
            <MaterialCommunityIcons name="trophy" size={32} color={currentColors.primary} />
          </View>
          <ThemedText style={styles.primaryText}>
            Level 2 Unlocked!
          </ThemedText>
          <ThemedText style={[styles.secondaryText, { color: currentColors.muted }]}>
            {(state.currentAtom as { title?: string })?.title || 'Unknown Atom'}
          </ThemedText>
          <ThemedText style={[styles.celebrationText, { color: currentColors.muted }]}>
            Atom {atomIndex + 1} of {totalAtoms}
          </ThemedText>
          <View style={styles.celebrationActions}>
            <TouchableOpacity
              onPress={onStartLevel2}
              style={[styles.actionButton, styles.primaryButton]}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="arrow-right" size={16} color="white" />
              <ThemedText style={styles.actionButtonText}>Continue to Level 2</ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onBackToReview}
              style={[styles.actionButton, styles.secondaryButton]}
              activeOpacity={0.8}
            >
              <ThemedText style={[styles.actionButtonText, { color: currentColors.text }]}>
                Back to Review
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>
      </ThemedView>
    );
  }

  // Main session interface
  return (
    <ThemedView style={styles.mainContainer}>
      <View style={styles.contentContainer}>
        {!state.currentQuestion ? (
          // Loading question
          <View style={styles.loadingQuestionContainer}>
            <View style={styles.centerContent}>
              <View style={styles.loadingContainer}>
                <View style={styles.loadingIconContainer}>
                  <Animated.View style={{
                    transform: [{
                      rotate: rotationValue.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '360deg']
                      })
                    }]
                  }}>
                    <MaterialCommunityIcons
                      name="refresh"
                      size={32}
                      color="#7c3aed"
                    />
                  </Animated.View>
                </View>
                <ThemedText style={styles.primaryText}>
                  Generating understanding question...
                </ThemedText>
                <ThemedText style={[styles.secondaryText, { color: currentColors.muted }]}>
                  Preparing your comprehension test
                </ThemedText>
              </View>
            </View>
          </View>
        ) : state.showFeedback && state.feedback ? (
          // Show feedback
          <Level2FeedbackDisplay
            feedback={state.feedback}
            onNext={onContinueAfterFeedback}
            isLoading={state.isLoading}
            atomTitle={(state.currentAtom as { title?: string })?.title || 'Unknown Atom'}
            onContinueToNextAtom={onContinueToNextAtom}
            onPauseSession={onPauseSession}
            currentAction={state.currentAction}
            onCloseCompletionChoice={onCloseCompletionChoice}
            level2PopupClosed={level2PopupClosed}
            onResetCurrentAction={onResetCurrentAction}
          />
        ) : (
          // Show question
          <Level2QuestionDisplay
            question={state.currentQuestion as ReviewQuestion}
            currentAtom={state.currentAtom}
            userAnswer={state.userAnswer}
            onAnswerChange={onAnswerChange}
            onSubmitAnswer={onSubmitAnswer}
            isSubmitting={state.isSubmitting}
            showContentPreview={state.showContentPreview}
            contentPreviewTimeLeft={state.contentPreviewTimeLeft}
            canStartTyping={state.canStartTyping}
            previewPhase={state.previewPhase === 'completed' ? 'ready' : state.previewPhase}
          />
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  // Full screen containers
  fullScreenContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerContent: {
    alignItems: 'center',
    paddingHorizontal: 24,
    maxWidth: 400,
  },

  // Icon containers
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    ...Shadows.sm,
  },
  loadingIconContainer: {
    width: 64,
    height: 64,
    backgroundColor: '#f3e8ff', // purple-50 - lighter purple background
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  errorIconContainer: {
    backgroundColor: currentColors.errorLight,
  },
  warningIconContainer: {
    backgroundColor: currentColors.warningLight,
  },
  successIconContainer: {
    backgroundColor: currentColors.successLight,
  },
  celebrationIconContainer: {
    backgroundColor: currentColors.primaryLight,
  },

  // Text styles
  primaryText: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 22,
  },
  secondaryText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 18,
  },
  celebrationText: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 16,
  },

  // Action buttons
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: BorderRadius.lg,
    minWidth: 160,
    gap: 8,
    ...Shadows.sm,
  },
  primaryButton: {
    backgroundColor: currentColors.primary,
  },
  secondaryButton: {
    backgroundColor: currentColors.card,
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },

  // Celebration actions
  celebrationActions: {
    gap: 16,
    width: '100%',
  },

  // Main session interface
  mainContainer: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
    paddingTop: 16,
  },

  // Loading question
  loadingQuestionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 400,
    paddingHorizontal: 24,
  },

  // Loading states
  loadingContainer: {
    alignItems: 'center',
  },
});