'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

// Unified types - embedded from individual level types
export interface UnifiedSessionState {
  sessionId: string | null;
  status: 'loading' | 'active' | 'completed' | 'error';
  currentAtomIndex: number;
  currentAtom: UnifiedAtomProgress | null;
  currentQuestion: UnifiedQuestionData | null;
  userAnswer: string;
  hasAnswered: boolean;
  isSubmitting: boolean;
  feedback: UnifiedEvaluationResult | null;
  sessionMetrics: UnifiedSessionMetrics | null;
  error: string | null;
  responseStartTime: number | null;
  // Level 1 specific state
  selectedAnswer: string;
  showFlashcardBack: boolean;
  isWaitingForQuestionTypeSelection: boolean;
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
  // Level 1 fields
  question?: string;
  options?: string[];
  correctAnswer?: string;
  hints?: string[];
  // Level 2 fields
  noteParagraph?: string;
  keyConcepts?: string[];
  questionStyle?: string;
  // Level 3 fields
  scenario?: string;
  task?: string;
  constraints?: string[];
  expectedOutput?: string;
  evaluationCriteria?: EvaluationCriterion[];
  difficultyLevel?: string;
  estimatedTimeMinutes?: number;
  sampleAnswerOutline?: string;
  // Common metadata
  generatedAt: string;
  metadata: Record<string, any>;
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
  // Level-specific fields
  shouldRetry?: boolean;
  shouldProgress?: boolean;
  hasAchievedMastery?: boolean;
  strengths?: string[];
  areasForImprovement?: string[];
  nextSteps?: string[];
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
  allAtoms: UnifiedAtomProgress[]; // All atoms in the session for preview
}

// Unified API service - embedded from individual level services
class UnifiedReviewApiService {
  private baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

  async startSession(userId: string, maxAtoms: number = 15): Promise<UnifiedSessionResponse> {
    const response = await fetch(`${this.baseUrl}/reviews/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId: userId,
        maxAtoms,
        settings: {
          showHints: true,
          useAIEvaluation: true,
          useRAGContext: true,
          enableDetailedFeedback: true,
          trackResponseTime: true
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to start session: ${response.statusText}`);
    }

    const data = await response.json();
    return data.data;
  }

  async getSessionState(sessionId: string, userId: string): Promise<UnifiedSessionResponse> {
    const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${sessionId}?userId=${encodeURIComponent(userId)}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to get session state: ${response.statusText}`);
    }

    const data = await response.json();
    return data.data;
  }

  async regenerateQuestion(sessionId: string, atomId: string, userId: string, questionType: string): Promise<UnifiedSessionResponse> {
    const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${sessionId}/regenerate-question`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        atomId,
        userId,
        questionType,
        preferredQuestionTypes: [questionType]
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to regenerate question: ${response.statusText}`);
    }

    const data = await response.json();
    return data.data;
  }

  async submitAnswer(sessionId: string, atomId: string, level: number, userAnswer: string, responseTimeMs: number, userId: string): Promise<UnifiedSessionResponse> {
    const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${sessionId}/answers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId: userId,
        atomId,
        level,
        userAnswer,
        responseTimeMs
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to submit answer: ${response.statusText}`);
    }

    const data = await response.json();
    return data.data;
  }

  async generateLevel1Question(atomId: string, atomContent: string, questionType: string): Promise<any> {
    // Use the existing Level 1 question generation API endpoint
    const response = await fetch(`${this.baseUrl}/level1/generate-question`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        atomId: atomId,
        content: atomContent,
        level: 1,
        preferredQuestionTypes: [questionType],
        lastQuestionType: null,
        avoidRepetition: true
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to generate Level 1 question: ${response.statusText}`);
    }

    const data = await response.json();
    return data; // Return the question data directly from Level 1 service
  }
}

const unifiedApiService = new UnifiedReviewApiService();

// Unified session hook - native state management without bridging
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
    feedback: null,
    sessionMetrics: null,
    error: null,
    responseStartTime: null,
    selectedAnswer: '',
    showFlashcardBack: false,
    isWaitingForQuestionTypeSelection: false
  });

  // Initialize session
  const initializeSession = useCallback(async () => {
    if (initRef.current) return;
    initRef.current = true;

    try {
      let sessionResponse: UnifiedSessionResponse;

      // Get authenticated user ID
      const { getCurrentUserId } = await import('@/utils/auth');
      const userId = getCurrentUserId();

      if (sessionId) {
        // Try to get existing session
        try {
          sessionResponse = await unifiedApiService.getSessionState(sessionId, userId);
        } catch {
          // If session not found, start new one
          sessionResponse = await unifiedApiService.startSession(userId);
        }
      } else {
        // Start new session
        sessionResponse = await unifiedApiService.startSession(userId);
      }

      // Check if we need to wait for Level 1 question type selection
      const isWaitingForQuestionTypeSelection = sessionResponse.nextAction === 'select_question_type';

      setState(prev => ({
        ...prev,
        sessionId: sessionResponse.sessionId,
        status: 'active',
        currentAtom: sessionResponse.currentAtom,
        currentQuestion: sessionResponse.currentQuestion,
        sessionMetrics: sessionResponse.metrics,
        responseStartTime: Date.now(),
        isWaitingForQuestionTypeSelection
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

  // Submit answer - unified for all levels
  const submitAnswer = useCallback(async () => {
    if (!state.currentAtom || !state.currentQuestion || !state.sessionId) return;

    setState(prev => ({ ...prev, isSubmitting: true }));

    try {
      const responseTime = state.responseStartTime ? Date.now() - state.responseStartTime : 0;
      const answer = state.currentQuestion.level === 1 ? state.selectedAnswer : state.userAnswer;

      // Get authenticated user ID
      const { getCurrentUserId } = await import('@/utils/auth');
      const userId = getCurrentUserId();

      const response = await unifiedApiService.submitAnswer(
        state.sessionId,
        state.currentAtom.atomId,
        state.currentQuestion.level,
        answer,
        responseTime,
        userId
      );

      // Extract feedback from the latest attempt
      const feedback = response.currentAtom?.level1Attempts?.[response.currentAtom.level1Attempts.length - 1]?.evaluationResult ||
                     response.currentAtom?.level2Attempts?.[response.currentAtom.level2Attempts.length - 1]?.evaluationResult ||
                     response.currentAtom?.level3Attempts?.[response.currentAtom.level3Attempts.length - 1]?.evaluationResult ||
                     null;

      setState(prev => ({
        ...prev,
        hasAnswered: true,
        isSubmitting: false,
        feedback,
        currentAtom: response.currentAtom,
        currentQuestion: response.currentQuestion,
        sessionMetrics: response.metrics
      }));

      // Auto-progress after showing feedback
      setTimeout(() => {
        if (response.nextAction === 'next_question' || response.nextAction === 'next_atom') {
          setState(prev => ({
            ...prev,
            hasAnswered: false,
            userAnswer: '',
            selectedAnswer: '',
            showFlashcardBack: false,
            feedback: null,
            responseStartTime: Date.now(),
            currentAtom: response.currentAtom,
            currentQuestion: response.currentQuestion
          }));
        } else if (response.nextAction === 'session_complete') {
          setState(prev => ({ ...prev, status: 'completed' }));
        }
      }, 3000);

    } catch (error) {
      console.error('Failed to submit answer:', error);
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        error: 'Failed to submit answer'
      }));
    }
  }, [state.sessionId, state.currentAtom, state.currentQuestion, state.userAnswer, state.selectedAnswer, state.responseStartTime]);

  // Handle flashcard answer (Level 1 specific)
  const handleFlashcardAnswer = useCallback((remembered: boolean) => {
    setState(prev => ({ ...prev, selectedAnswer: remembered ? 'correct' : 'incorrect' }));
    submitAnswer();
  }, [submitAnswer]);

  // Update user answer
  const setUserAnswer = useCallback((answer: string) => {
    setState(prev => ({ ...prev, userAnswer: answer }));
  }, []);

  // Update selected answer (Level 1)
  const setSelectedAnswer = useCallback((answer: string) => {
    setState(prev => ({ ...prev, selectedAnswer: answer }));
  }, []);

  // Update flashcard state (Level 1)
  const setShowFlashcardBack = useCallback((show: boolean) => {
    setState(prev => ({ ...prev, showFlashcardBack: show }));
  }, []);

  // Regenerate question with specific type
  const regenerateQuestion = useCallback(async (questionType: string) => {
    if (!state.currentAtom || !state.sessionId) return;

    setState(prev => ({ ...prev, isSubmitting: true }));

    try {
      const { getCurrentUserId } = await import('@/utils/auth');
      const userId = getCurrentUserId();

      const response = await unifiedApiService.regenerateQuestion(
        state.sessionId,
        state.currentAtom.atomId,
        userId,
        questionType
      );

      setState(prev => ({
        ...prev,
        currentQuestion: response.currentQuestion,
        isSubmitting: false,
        hasAnswered: false,
        feedback: null,
        userAnswer: '',
        selectedAnswer: '',
        showFlashcardBack: false,
        responseStartTime: Date.now()
      }));

    } catch (error) {
      console.error('Failed to regenerate question:', error);
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        error: 'Failed to regenerate question'
      }));
    }
  }, [state.currentAtom, state.sessionId]);

  // Generate Level 1 question based on selected question type
  const generateLevel1Question = useCallback(async (questionType: string) => {
    if (!state.currentAtom) return;

    setState(prev => ({ ...prev, isSubmitting: true }));

    try {
      // Call the existing Level 1 question generation API
      const questionData = await unifiedApiService.generateLevel1Question(
        state.currentAtom.atomId,
        state.currentAtom.content,
        questionType
      );

      // Convert the Level 1 API response to unified question format
      const unifiedQuestion = {
        questionId: `${state.currentAtom.atomId}-${Date.now()}`,
        atomId: state.currentAtom.atomId,
        level: 1,
        questionType: questionData.questionType || questionData.question_type,
        question: questionData.questionText || questionData.question,
        text: questionData.text || questionData.questionText || questionData.question,
        options: questionData.options || [],
        correctAnswer: questionData.correctAnswer || questionData.correct_answer,
        hints: questionData.hints ? [questionData.hints] : [],
        hint: questionData.hints,
        guidance: questionData.guidance,
        front: questionData.front,
        back: questionData.back,
        pairs: questionData.pairs,
        generatedAt: new Date().toISOString(),
        metadata: {
          questionType: questionData.questionType || questionData.question_type,
          source: 'level1_api'
        }
      };

      setState(prev => ({
        ...prev,
        currentQuestion: unifiedQuestion,
        isWaitingForQuestionTypeSelection: false,
        isSubmitting: false,
        responseStartTime: Date.now()
      }));

    } catch (error) {
      console.error('Failed to generate Level 1 question:', error);
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        error: 'Failed to generate question'
      }));
    }
  }, [state.currentAtom]);

  // Initialize on mount
  useEffect(() => {
    initializeSession();
  }, [initializeSession]);

  return {
    // State
    ...state,

    // Actions
    submitAnswer,
    handleFlashcardAnswer,
    setUserAnswer,
    setSelectedAnswer,
    setShowFlashcardBack,
    regenerateQuestion,
    generateLevel1Question,

    // Utilities
    getCurrentAttemptNumber: () => {
      if (!state.currentAtom || !state.currentQuestion) return 1;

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
    },

    getMaxAttempts: () => {
      if (!state.currentQuestion) return 1;
      return state.currentQuestion.level === 1 ? 3 : 1;
    }
  };
}
