// Unified Session Hook - Mobile Implementation
// Migrated from web frontend with React Native compatibility

import { useState, useEffect, useCallback, useRef } from 'react';
import { unifiedReviewService } from '../../services/api/unifiedReviewService';

// Unified types - embedded from individual level types
export interface UnifiedSessionState {
  sessionId: string | null;
  status: 'loading' | 'active' | 'completed' | 'error' | 'paused';
  currentAtomIndex: number;
  currentAtom: UnifiedAtomProgress | null;
  currentQuestion: UnifiedQuestionData | null;
  userAnswer: string;
  hasAnswered: boolean;
  isSubmitting: boolean;
  isSwappingQuestion: boolean;
  questionSwapCount: number;
  feedback: UnifiedEvaluationResult | null;
  sessionMetrics: UnifiedSessionMetrics | null;
  error: string | null;
  responseStartTime: number | null;
  // Level 1 specific state
  selectedAnswer: string;
  showFlashcardBack: boolean;
  isWaitingForQuestionTypeSelection: boolean;
  // Level 3 difficulty selection state
  selectedDifficulty: 'easy' | 'medium' | 'hard' | null;
  showDifficultySelection: boolean;
  // Pending progression state
  pendingProgression: UnifiedSessionResponse | null;
  // Current action from backend
  currentAction: string | null;
}

export interface UnifiedAtomProgress {
  atomId: string;
  title: string;
  content: string;
  noteId: string;
  noteTitle?: string;
  startingLevel: number;
  currentLevel: number;
  maxLevelReached: number;
  isCompleted: boolean;
  difficultyScore?: number;
  importanceScore?: number;
  level1Attempts: UnifiedAttempt[];
  level2Attempts: UnifiedAttempt[];
  level3Attempts: UnifiedAttempt[];
  currentQuestion: UnifiedQuestionData | null;
  level1Passed: boolean;
  level2Passed: boolean;
  level3Passed: boolean;
  finalScore: number;
  completionStatus: string;
}

export interface UnifiedQuestionData {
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
  questionStyle?: string;
  scenario?: string;
  task?: string;
  constraints?: string[];
  expectedOutput?: string;
  evaluationCriteria?: EvaluationCriterion[];
  difficultyLevel?: string;
  estimatedTimeMinutes?: number;
  sampleAnswerOutline?: string;
  primaryQuestion?: string;
  aiThinking?: string;
  approachReasoning?: string;
  deepeningQuestions?: string[];
  successIndicators?: string;
  challengeLevel?: string;
  generatedAt: string;
  metadata: Record<string, unknown>;
}

export interface UnifiedAttempt {
  attemptId: string;
  attemptNumber: number;
  level: number;
  timestamp: string;
  questionType: string;
  userAnswer: string;
  isCorrect: boolean;
  score: number;
  responseTimeMs: number;
  evaluationResult: UnifiedEvaluationResult;
}

export interface UnifiedEvaluationResult {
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
  appliedThinking?: number;
  depthAndQuality?: number;
  communication?: number;
  reviewIntervalDescription?: string;
  correctAspects?: string[];
  incorrectAspects?: string[];
  missingAspects?: string[];
  knowledgeGaps?: string[];
  teacherComment?: string;
  studyRecommendations?: string[];
  conceptsToReview?: string[];
  practiceActivities?: string[];
  evaluationReasoning?: string;
  metadata?: Record<string, unknown>;
}

export interface UnifiedSessionMetrics {
  totalAtoms: number;
  completedAtoms: number;
  atomsPassedLevel1: number;
  atomsPassedLevel2: number;
  atomsPassedLevel3: number;
  totalAttempts: number;
  totalCorrectAttempts: number;
  averageScore: number;
  sessionDurationMinutes: number;
  atomsAchievingMastery: number;
}

export interface EvaluationCriterion {
  criterion: string;
  description: string;
  maxPoints: number;
  weight: number;
}

export interface UnifiedSessionResponse {
  sessionId: string;
  status: string;
  currentAtom: UnifiedAtomProgress;
  currentQuestion: UnifiedQuestionData;
  metrics: UnifiedSessionMetrics;
  isSessionComplete: boolean;
  nextAction: string;
  messages: string[];
  allAtoms: UnifiedAtomProgress[];
}

// Unified session hook - native state management for React Native
export function useUnifiedSession(sessionId?: string) {
  const initRef = useRef(false);

  const [state, setState] = useState<UnifiedSessionState>({
    sessionId: null,
    status: 'loading',
    currentAtomIndex: 0,
    currentAtom: null,
    currentQuestion: null,
    userAnswer: '',
    hasAnswered: false,
    isSubmitting: false,
    isSwappingQuestion: false,
    questionSwapCount: 0,
    feedback: null,
    sessionMetrics: null,
    error: null,
    responseStartTime: null,
    selectedAnswer: '',
    showFlashcardBack: false,
    isWaitingForQuestionTypeSelection: false,
    selectedDifficulty: null,
    showDifficultySelection: false,
    pendingProgression: null,
    currentAction: null
  });

  // Initialize session
  const initializeSession = useCallback(async () => {
    if (initRef.current) return;
    initRef.current = true;

    try {
      let sessionResponse: UnifiedSessionResponse;
      const userId = 'test-user'; // Replace with actual user ID from auth

      if (sessionId) {
        try {
          sessionResponse = await unifiedReviewService.getSessionState(sessionId, userId);
        } catch {
          sessionResponse = await unifiedReviewService.startUnifiedSession(userId);
        }
      } else {
        sessionResponse = await unifiedReviewService.startUnifiedSession(userId);
      }

      const isWaitingForQuestionTypeSelection = sessionResponse.nextAction === 'select_question_type';
      const currentQuestion = sessionResponse.currentQuestion;

      setState(prev => ({
        ...prev,
        sessionId: sessionResponse.sessionId,
        status: 'active' as const,
        currentAtom: sessionResponse.currentAtom,
        currentQuestion: currentQuestion,
        sessionMetrics: sessionResponse.metrics,
        responseStartTime: Date.now(),
        isWaitingForQuestionTypeSelection,
        currentAction: sessionResponse.nextAction
      }));

    } catch (error) {
      console.error('Failed to initialize session:', error);
      setState(prev => ({
        ...prev,
        status: 'error',
        error: 'Failed to initialize session'
      }));
    }
  }, [sessionId]);

  // Initialize on mount
  useEffect(() => {
    initializeSession();
  }, [initializeSession]);

  return {
    // State
    ...state,

    // Utilities
    getCurrentAttemptNumber: () => {
      if (!state.currentAtom) return 1;

      if (state.currentQuestion) {
        switch (state.currentQuestion.level) {
          case 1:
            return state.currentAtom.level1Attempts.length + 1;
          case 2:
            return state.currentAtom.level2Attempts.length + 1;
          case 3:
            return state.currentAtom.level3Attempts.length + 1;
          default:
            return 1;
        }
      }

      if (state.currentAtom.currentLevel) {
        switch (state.currentAtom.currentLevel) {
          case 1:
            return state.currentAtom.level1Attempts.length + 1;
          case 2:
            return state.currentAtom.level2Attempts.length + 1;
          case 3:
            return state.currentAtom.level3Attempts.length + 1;
          default:
            return 1;
        }
      }

      return 1;
    },

    getMaxAttempts: () => {
      if (state.currentQuestion) {
        return state.currentQuestion.level === 1 ? 3 : 1;
      }

      if (state.currentAtom?.currentLevel) {
        return state.currentAtom.currentLevel === 1 ? 3 : 1;
      }

      return 1;
    }
  };
}
