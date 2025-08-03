import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { Level3IntegratedInterface } from './Level3IntegratedInterface';
import { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
import CompletionChoice from '../CompletionChoice';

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
  difficultyLevel?: string;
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

interface Level3SessionState {
  isLoading: boolean;
  error: string | null;
  currentAtom: { title?: string } | null;
  currentQuestion: UnifiedQuestionData | null;
  userAnswer: string;
  hasAnswered: boolean;
  feedback: UnifiedEvaluationResult | null;
  showFeedback: boolean;
  isSubmitting: boolean;
  isPausing: boolean;
  ragContextLoading: boolean;
  isSwappingQuestion?: boolean;
  questionSwapCount?: number;
  selectedDifficulty?: 'easy' | 'medium' | 'hard' | null;
  showDifficultySelection?: boolean;
  showCompletionChoice?: boolean;
}

interface Level3SessionOrchestratorProps {
  state: Level3SessionState;
  atomIndex: number;
  totalAtoms: number;
  onAnswerChange: (answer: string) => void;
  onSubmitAnswer: () => void;
  onContinueAfterFeedback: () => void;
  onBackToReview: () => void;
  onEndSession: () => void;
  onGenerateLevel3Question?: () => void;
  onSwapQuestion?: () => void;
  onContinueToNextAtom?: () => void;
  onPauseSession?: () => void;
  onDifficultySelect?: (difficulty: 'easy' | 'medium' | 'hard') => void;
  onCloseCompletionChoice?: () => void;
  onResetCurrentAction?: () => void;
  currentAction?: string | null;
  level3PopupClosed?: boolean;
}

export function Level3SessionOrchestrator({
  state,
  onAnswerChange,
  onSubmitAnswer,
  onContinueAfterFeedback,
  onBackToReview,
  onGenerateLevel3Question,
  onSwapQuestion,
  onContinueToNextAtom,
  onPauseSession,
  onDifficultySelect,
  onCloseCompletionChoice,
  onResetCurrentAction,
  currentAction,
  level3PopupClosed
}: Level3SessionOrchestratorProps) {
  const spinValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const startRotation = () => {
      Animated.loop(
        Animated.timing(spinValue, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        })
      ).start();
    };

    if (state.isLoading || state.ragContextLoading || state.isSwappingQuestion) {
      startRotation();
    } else {
      spinValue.setValue(0);
    }
  }, [state.isLoading, state.ragContextLoading, state.isSwappingQuestion, spinValue]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // Loading state for initial setup
  if (state.isLoading && !state.currentAtom && !state.isSubmitting) {
    return (
      <View style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={styles.loadingContainer}>
            <View style={styles.loadingIconContainer}>
              <Animated.View style={{
                transform: [{ rotate: spin }]
              }}>
                <MaterialCommunityIcons
                  name="refresh"
                  size={32}
                  color="#7c3aed"
                />
              </Animated.View>
            </View>
            <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
              Loading application session...
            </Text>
            <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
              Preparing challenge scenarios
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // Error state
  if (state.error) {
    return (
      <View style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={[styles.iconContainer, styles.errorIconContainer]}>
            <Ionicons name="alert-circle" size={32} color="#dc2626" />
          </View>
          <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
            Session Error
          </Text>
          <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
            {state.error}
          </Text>
          <View style={styles.errorActions}>
            <TouchableOpacity
              onPress={onBackToReview}
              style={[styles.actionButton, styles.secondaryButton]}
              activeOpacity={0.8}
            >
              <Text style={[styles.actionButtonText, { color: currentColors.foreground }]}>
                Back to Review
              </Text>
            </TouchableOpacity>
            {onGenerateLevel3Question && (
              <TouchableOpacity
                onPress={onGenerateLevel3Question}
                style={[styles.actionButton, styles.primaryButton]}
                activeOpacity={0.8}
              >
                <Text style={styles.actionButtonText}>Retry</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  }

  // RAG Context Loading state
  if (state.ragContextLoading && !state.isSubmitting) {
    return (
      <View style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={styles.loadingContainer}>
            <View style={styles.loadingIconContainer}>
              <Animated.View style={{
                transform: [{ rotate: spin }]
              }}>
                <MaterialCommunityIcons
                  name="refresh"
                  size={32}
                  color="#7c3aed"
                />
              </Animated.View>
            </View>
            <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
              Finding relevant context...
            </Text>
            <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
              Analyzing your notes to provide context
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // Question Loading state - for initial generation
  if (state.isLoading && !state.currentQuestion && !state.isSubmitting) {
    return (
      <View style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={styles.loadingContainer}>
            <View style={styles.loadingIconContainer}>
              <Animated.View style={{
                transform: [{ rotate: spin }]
              }}>
                <MaterialCommunityIcons
                  name="refresh"
                  size={32}
                  color="#7c3aed"
                />
              </Animated.View>
            </View>
            <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
              Generating challenge question...
            </Text>
            <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
              Creating a practical scenario for you
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // Question Swapping Loading state - for New Question button
  if (state.isSwappingQuestion && !state.isSubmitting) {
    return (
      <View style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={styles.loadingContainer}>
            <View style={styles.loadingIconContainer}>
              <Animated.View style={{
                transform: [{ rotate: spin }]
              }}>
                <MaterialCommunityIcons
                  name="refresh"
                  size={32}
                  color="#7c3aed"
                />
              </Animated.View>
            </View>
            <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
              Generating new question...
            </Text>
            <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
              Creating a different challenge scenario
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // Main session interface - use integrated interface for professional layout
  return (
    <View style={styles.mainContainer}>
      {/* Check if we need to show completion choice after feedback */}
      {state.showFeedback && state.feedback ? (
        <View style={styles.feedbackContainer}>
          <Level3FeedbackDisplay
            feedback={state.feedback}
            onNext={onContinueAfterFeedback}
            isLoading={state.isSubmitting}
            showActionButtons={Boolean(currentAction === 'show_level3_feedback' && level3PopupClosed)}
            onContinueToNextAtom={onContinueToNextAtom}
            onPauseSession={onPauseSession}
            onResetCurrentAction={onResetCurrentAction}
            isSubmitting={state.isSubmitting}
            isPausing={state.isPausing}
          />

          {/* Show completion choices after feedback */}
          <CompletionChoice
            onContinue={onContinueToNextAtom || onContinueAfterFeedback}
            onPause={onPauseSession || onContinueAfterFeedback}
            onClose={onCloseCompletionChoice || (() => {})}
            isSubmitting={state.isSubmitting}
            atomTitle={state.currentAtom?.title || 'Unknown Atom'}
            score={state.feedback.score}
            level={3}
            isSuccess={state.feedback.score >= 50}
            isOpen={Boolean((currentAction === 'show_level3_feedback' || state.showCompletionChoice) && !level3PopupClosed)}
          />
        </View>
      ) : (
        /* Main integrated interface for difficulty selection and question display */
        <Level3IntegratedInterface
          currentAtom={state.currentAtom}
          currentQuestion={state.currentQuestion}
          userAnswer={state.userAnswer}
          hasAnswered={state.hasAnswered}
          feedback={state.feedback}
          showFeedback={state.showFeedback}
          isSubmitting={state.isSubmitting}
          isSwappingQuestion={state.isSwappingQuestion}
          questionSwapCount={state.questionSwapCount}
          selectedDifficulty={state.selectedDifficulty}
          showDifficultySelection={state.showDifficultySelection || false}
          isLoading={state.isLoading}
          onDifficultySelect={onDifficultySelect || (() => {})}
          onAnswerChange={onAnswerChange}
          onSubmitAnswer={onSubmitAnswer}
          onSwapQuestion={onSwapQuestion}
          onContinueAfterFeedback={onContinueAfterFeedback}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Full screen containers
  fullScreenContainer: {
    flex: 1,
    backgroundColor: currentColors.background,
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
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },

  errorIconContainer: {
    backgroundColor: '#fef2f2',
  },
  contextLoadingIconContainer: {
    backgroundColor: '#eff6ff',
  },
  questionLoadingIconContainer: {
    backgroundColor: '#f3f4f6',
  },
  swappingIconContainer: {
    backgroundColor: '#f3f4f6',
  },

  // Text styles
  primaryText: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  secondaryText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },

  // Error actions
  errorActions: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },

  // Action buttons
  actionButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
    minWidth: 120,
    alignItems: 'center',
    ...Shadows.sm,
  },
  primaryButton: {
    backgroundColor: '#3b82f6',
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

  // Main container
  mainContainer: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  feedbackContainer: {
    flex: 1,
  },

  // Loading states
  loadingContainer: {
    alignItems: 'center',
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

});