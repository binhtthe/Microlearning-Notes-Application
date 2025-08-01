import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { ReviewQuestion } from '@/src/types/unifiedReviewSession';
import { Level2QuestionDisplay } from './Level2QuestionDisplay';
import { Level2FeedbackDisplay } from './Level2FeedbackDisplay';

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
  level2PopupClosed
}: Level2SessionOrchestratorProps) {

  // Loading state
  if (state.isLoading && !state.currentAtom) {
    return (
      <View style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={[styles.iconContainer, styles.loadingIconContainer]}>
            <ActivityIndicator size="large" color="#7c3aed" />
          </View>
          <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
            Loading understanding session...
          </Text>
          <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
            Preparing comprehension challenges
          </Text>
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
            <Ionicons name="close-circle" size={32} color="#dc2626" />
          </View>
          <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
            Error Loading Level 2
          </Text>
          <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
            {state.error}
          </Text>
          <TouchableOpacity
            onPress={onBackToReview}
            style={[styles.actionButton, styles.primaryButton]}
            activeOpacity={0.8}
          >
            <Text style={styles.actionButtonText}>Back to Review</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // No session data
  if (!state.currentAtom) {
    return (
      <View style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={[styles.iconContainer, styles.warningIconContainer]}>
            <Ionicons name="alert-circle" size={32} color="#f59e0b" />
          </View>
          <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
            No Session Data
          </Text>
          <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
            Unable to load Level 2 session data. Please try starting a new session.
          </Text>
          <TouchableOpacity
            onPress={onBackToReview}
            style={[styles.actionButton, styles.primaryButton]}
            activeOpacity={0.8}
          >
            <Text style={styles.actionButtonText}>Back to Review</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Session complete
  if (state.sessionComplete) {
    return (
      <View style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={[styles.iconContainer, styles.successIconContainer]}>
            <Ionicons name="checkmark-circle" size={32} color="#16a34a" />
          </View>
          <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
            Session Complete!
          </Text>
          <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
            You've completed your Level 2 review session. Great work!
          </Text>
          <TouchableOpacity
            onPress={onBackToReview}
            style={[styles.actionButton, styles.primaryButton]}
            activeOpacity={0.8}
          >
            <Text style={styles.actionButtonText}>Back to Review</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Show celebration screen when Level 2 is unlocked
  if (state.showCelebration) {
    return (
      <View style={styles.fullScreenContainer}>
        <View style={styles.centerContent}>
          <View style={[styles.iconContainer, styles.celebrationIconContainer]}>
            <MaterialCommunityIcons name="trophy" size={32} color="#7c3aed" />
          </View>
          <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
            Level 2 Unlocked!
          </Text>
          <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
            {(state.currentAtom as { title?: string })?.title || 'Unknown Atom'}
          </Text>
          <Text style={[styles.celebrationText, { color: currentColors.muted }]}>
            Atom {atomIndex + 1} of {totalAtoms}
          </Text>
          <View style={styles.celebrationActions}>
            <TouchableOpacity
              onPress={onStartLevel2}
              style={[styles.actionButton, styles.primaryButton]}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="arrow-right" size={16} color="white" />
              <Text style={styles.actionButtonText}>Continue to Level 2</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onBackToReview}
              style={[styles.actionButton, styles.secondaryButton]}
              activeOpacity={0.8}
            >
              <Text style={[styles.actionButtonText, { color: currentColors.foreground }]}>
                Back to Review
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // Main session interface
  return (
    <View style={styles.mainContainer}>
      <View style={styles.contentContainer}>
        {!state.currentQuestion ? (
          // Loading question
          <View style={styles.loadingQuestionContainer}>
            <View style={styles.centerContent}>
              <View style={[styles.iconContainer, styles.loadingIconContainer]}>
                <ActivityIndicator size="large" color="#7c3aed" />
              </View>
              <Text style={[styles.primaryText, { color: currentColors.foreground }]}>
                Generating understanding question...
              </Text>
              <Text style={[styles.secondaryText, { color: currentColors.muted }]}>
                Preparing your comprehension test
              </Text>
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
          />
        ) : (
          // Show question
          <Level2QuestionDisplay
            question={state.currentQuestion as ReviewQuestion}
            currentAtom={state.currentAtom}
            userAnswer={state.userAnswer}
            onAnswerChange={onAnswerChange}
            onSubmit={onSubmitAnswer}
            isSubmitting={state.isSubmitting}
            showContentPreview={state.showContentPreview}
            contentPreviewTimeLeft={state.contentPreviewTimeLeft}
            canStartTyping={state.canStartTyping}
            previewPhase={state.previewPhase}
            config={{
              previewDurationSeconds: 8,
              waitDurationSeconds: 3,
              showProgressBar: true,
              allowSkipPreview: false,
              allowSkipWait: false,
            }}
          />
        )}
      </View>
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
  loadingIconContainer: {
    backgroundColor: '#f3f4f6',
  },
  errorIconContainer: {
    backgroundColor: '#fef2f2',
  },
  warningIconContainer: {
    backgroundColor: '#fffbeb',
  },
  successIconContainer: {
    backgroundColor: '#f0fdf4',
  },
  celebrationIconContainer: {
    backgroundColor: '#faf5ff',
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
  celebrationText: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 32,
  },

  // Action buttons
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
    minWidth: 160,
    gap: 8,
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

  // Celebration actions
  celebrationActions: {
    gap: 12,
    width: '100%',
  },

  // Main session interface
  mainContainer: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  contentContainer: {
    flex: 1,
    paddingTop: 8,
  },

  // Loading question
  loadingQuestionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 400,
  },
});