'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { unifiedReviewService } from '@/services/unifiedReviewService';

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
  questionSwapCount: number; // Track swaps in frontend only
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
  // Level 1 fields
  question?: string;
  text?: string; // Alternative field name for question text
  options?: string[];
  correctAnswer?: string;
  hints?: string[];
  hint?: string; // Single hint for Level 1
  guidance?: string; // Level 1 guidance text

  // Level 1 specific (flashcard)
  front?: string;
  back?: string;

  // Level 1 specific (matching)
  pairs?: Array<{ term: string; description: string }>;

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

  // Enhanced Level 3 fields (from ultra-intelligent system)
  primaryQuestion?: string;        // Main question text from AI
  aiThinking?: string;            // AI's reasoning process
  approachReasoning?: string;     // Why this approach was chosen
  deepeningQuestions?: string[];  // Follow-up questions for deeper learning
  successIndicators?: string;     // What makes a good answer
  challengeLevel?: string;        // Why this question is challenging

  // Common metadata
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
  // Level 3 detailed scoring from Python Lambda
  appliedThinking?: number;
  depthAndQuality?: number;
  communication?: number;
  reviewIntervalDescription?: string;
  // Actual Level 3 feedback fields from Python function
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
  detailedAnalysis?: {
    scoreBreakdown?: {
      overallScore: number;
      semanticSimilarity: number;
      conceptCoverage: number;
      evaluationMethod: string;
    };
    conceptAnalysis?: {
      identifiedConcepts: string[];
      missingConcepts: string[];
      conceptCoveragePercentage: number;
    };
    qualityMetrics?: {
      clarity: number;
      completeness: number;
      accuracy: number;
    };
    recommendations?: string[];
  };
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



  // generateLevel1Question method removed - now using unifiedReviewService.generateQuestion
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
      // Only force waiting state if the backend explicitly says to select question type
      const isWaitingForQuestionTypeSelection = sessionResponse.nextAction === 'select_question_type';

      // PRESERVE SESSION STATE - Don't clear existing questions when resuming
      // This ensures seamless resume experience with exact pre-pause state
      const currentQuestion = sessionResponse.currentQuestion;

      // Log session restoration details for debugging
      console.log('🔄 Session initialization:', {
        sessionId: sessionResponse.sessionId,
        currentLevel: sessionResponse.currentAtom?.currentLevel,
        hasCurrentQuestion: !!currentQuestion,
        questionId: currentQuestion?.questionId,
        nextAction: sessionResponse.nextAction,
        isWaitingForQuestionTypeSelection
      });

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

  // Submit answer - unified for all levels
  const submitAnswer = useCallback(async (overrideAnswer?: string) => {
    if (!state.currentAtom || !state.currentQuestion || !state.sessionId) return;

    setState(prev => ({ ...prev, isSubmitting: true }));

    try {
      const responseTime = state.responseStartTime ? Date.now() - state.responseStartTime : 0;
      let answer = overrideAnswer || (state.currentQuestion.level === 1 ? state.selectedAnswer : state.userAnswer);

      // Handle empty answer case - especially for matching questions
      if (!answer || answer.trim() === '') {
        console.warn('🚨 Submit Answer: Empty answer detected, using fallback');
        answer = state.currentQuestion.questionType === 'matching' ? 'matching_incomplete' : 'no_answer_provided';
      }

      console.log('📤 Submit Answer: Sending to API', {
        sessionId: state.sessionId,
        atomId: state.currentAtom.atomId,
        level: state.currentQuestion.level,
        questionType: state.currentQuestion.questionType,
        answer: answer,
        answerLength: answer.length,
        answerSource: overrideAnswer ? 'override' : 'state',
        originalSelectedAnswer: state.selectedAnswer,
        originalUserAnswer: state.userAnswer,
        responseTime: responseTime
      });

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

      // Extract feedback from the latest attempt based on current level
      let feedback = null;
      let latestAttempt = null;

      if (state.currentQuestion.level === 1 && response.currentAtom?.level1Attempts?.length > 0) {
        latestAttempt = response.currentAtom.level1Attempts[response.currentAtom.level1Attempts.length - 1];
        feedback = latestAttempt?.evaluationResult;
      } else if (state.currentQuestion.level === 2 && response.currentAtom?.level2Attempts?.length > 0) {
        latestAttempt = response.currentAtom.level2Attempts[response.currentAtom.level2Attempts.length - 1];
        feedback = latestAttempt?.evaluationResult;
      } else if (state.currentQuestion.level === 3 && response.currentAtom?.level3Attempts?.length > 0) {
        latestAttempt = response.currentAtom.level3Attempts[response.currentAtom.level3Attempts.length - 1];
        feedback = latestAttempt?.evaluationResult;
      }
      
      // Add responseTimeMs from attempt to feedback for display
      if (feedback && latestAttempt?.responseTimeMs) {
        feedback = { ...feedback, responseTimeMs: latestAttempt.responseTimeMs };
      }

      // Debug logging (can be removed in production)
      console.log('🔍 Submit Answer Response:', response);
      console.log('🔍 Current Question Level:', state.currentQuestion.level);
      console.log('🔍 Level 1 Attempts:', response.currentAtom?.level1Attempts?.length || 0);
      console.log('🔍 Level 2 Attempts:', response.currentAtom?.level2Attempts?.length || 0);
      console.log('🔍 Level 3 Attempts:', response.currentAtom?.level3Attempts?.length || 0);
      console.log('🔍 Latest Attempt ResponseTime:', latestAttempt?.responseTimeMs);
      console.log('🔍 Extracted Feedback:', feedback);

      setState(prev => ({
        ...prev,
        hasAnswered: true,
        isSubmitting: false,
        feedback,
        // Update currentAtom with new attempts for correct attempt counting
        currentAtom: response.currentAtom,
        // Keep the current question for display but update atom with attempts
        sessionMetrics: response.metrics,
        // Store the response for later use when continuing
        pendingProgression: response,
        currentAction: response.nextAction
      }));

      // Don't auto-progress - let user manually continue
      // The feedback will be shown until user clicks continue or retries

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
  const handleFlashcardAnswer = useCallback(async (remembered: boolean) => {
    if (!state.currentAtom || !state.currentQuestion || !state.sessionId) return;

    const answer = remembered ? 'correct' : 'incorrect';
    
    setState(prev => ({ 
      ...prev, 
      selectedAnswer: answer,
      isSubmitting: true 
    }));

    try {
      const responseTime = state.responseStartTime ? Date.now() - state.responseStartTime : 0;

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

      // Extract feedback from the latest attempt based on current level
      let feedback = null;
      let latestAttempt = null;

      if (state.currentQuestion.level === 1 && response.currentAtom?.level1Attempts?.length > 0) {
        latestAttempt = response.currentAtom.level1Attempts[response.currentAtom.level1Attempts.length - 1];
        feedback = latestAttempt?.evaluationResult;
      } else if (state.currentQuestion.level === 2 && response.currentAtom?.level2Attempts?.length > 0) {
        latestAttempt = response.currentAtom.level2Attempts[response.currentAtom.level2Attempts.length - 1];
        feedback = latestAttempt?.evaluationResult;
      } else if (state.currentQuestion.level === 3 && response.currentAtom?.level3Attempts?.length > 0) {
        latestAttempt = response.currentAtom.level3Attempts[response.currentAtom.level3Attempts.length - 1];
        feedback = latestAttempt?.evaluationResult;
      }
      
      // Add responseTimeMs from attempt to feedback for display
      if (feedback && latestAttempt?.responseTimeMs) {
        feedback = { ...feedback, responseTimeMs: latestAttempt.responseTimeMs };
      }

      setState(prev => ({
        ...prev,
        hasAnswered: true,
        isSubmitting: false,
        feedback,
        // Update currentAtom with new attempts for correct attempt counting
        currentAtom: response.currentAtom,
        sessionMetrics: response.metrics,
        pendingProgression: response
      }));

    } catch (error) {
      console.error('Failed to submit flashcard answer:', error);
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        error: 'Failed to submit answer'
      }));
    }
  }, [state.sessionId, state.currentAtom, state.currentQuestion, state.responseStartTime]);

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
    if (!state.currentAtom || !state.sessionId) return;

    // Store previous question ID for duplication detection
    const previousQuestionId = state.currentQuestion?.questionId;
    const attemptNumber = (state.currentAtom?.level1Attempts?.length || 0) + 1;

    setState(prev => ({
      ...prev,
      isSubmitting: true,
      // Reset feedback and answer state for new question
      feedback: null,
      hasAnswered: false,
      selectedAnswer: '',
      userAnswer: '',
      showFlashcardBack: false
    }));

    try {
      // Call the new backend question generation endpoint
      const sessionResponse = await unifiedReviewService.generateQuestion(state.sessionId, {
        atomId: state.currentAtom.atomId,
        level: 1,
        questionType: questionType
      });

      const newQuestion = sessionResponse.currentQuestion;

      // Check for question duplication
      if (previousQuestionId && newQuestion?.questionId === previousQuestionId) {
        console.warn('🚨 QUESTION DUPLICATION DETECTED:', {
          previousId: previousQuestionId,
          newId: newQuestion.questionId,
          questionType,
          attemptNumber,
          atomId: state.currentAtom.atomId
        });
      } else if (previousQuestionId && newQuestion?.questionId !== previousQuestionId) {
        console.log('✅ New question generated successfully:', {
          previousId: previousQuestionId,
          newId: newQuestion.questionId,
          questionType,
          attemptNumber
        });
      }

      // Update state with the generated question from the session response
      setState(prev => ({
        ...prev,
        currentQuestion: newQuestion,
        isWaitingForQuestionTypeSelection: false,
        isSubmitting: false,
        responseStartTime: Date.now(),
        // Clear pending progression since we're starting new attempt
        pendingProgression: null
      }));

    } catch (error) {
      console.error('Failed to generate Level 1 question:', error);
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        error: 'Failed to generate question'
      }));
    }
  }, [state.currentAtom, state.sessionId, state.currentQuestion?.questionId]);

  // Generate Level 2 question (hardcoded as expression type)
  const generateLevel2Question = useCallback(async () => {
    if (!state.currentAtom || !state.sessionId) return;

    setState(prev => ({
      ...prev,
      isSubmitting: true,
      feedback: null,
      hasAnswered: false,
      userAnswer: '',
      showFlashcardBack: false
    }));

    try {
      // Call the backend question generation endpoint for Level 2
      const sessionResponse = await unifiedReviewService.generateQuestion(state.sessionId, {
        atomId: state.currentAtom.atomId,
        level: 2,
        questionType: 'expression' // Level 2 always uses expression type
      });

      const newQuestion = sessionResponse.currentQuestion;

      console.log('✅ Generated Level 2 question:', {
        questionId: newQuestion?.questionId,
        questionType: 'expression',
        atomId: state.currentAtom.atomId
      });

      // Update state with the generated question
      setState(prev => ({
        ...prev,
        currentQuestion: newQuestion,
        isSubmitting: false,
        responseStartTime: Date.now()
      }));

    } catch (error) {
      console.error('Failed to generate Level 2 question:', error);
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        error: 'Failed to generate Level 2 question'
      }));
    }
  }, [state.currentAtom, state.sessionId]);

  // Generate Level 3 question (uses Python function exclusively)
  const generateLevel3Question = useCallback(async (difficulty?: 'easy' | 'medium' | 'hard') => {
    if (!state.currentAtom || !state.sessionId) return;

    setState(prev => ({
      ...prev,
      isSubmitting: true,
      feedback: null,
      hasAnswered: false,
      userAnswer: '',
      showFlashcardBack: false
    }));

    try {
      // Call the backend question generation endpoint for Level 3
      const sessionResponse = await unifiedReviewService.generateQuestion(state.sessionId, {
        atomId: state.currentAtom.atomId,
        level: 3,
        questionType: 'application', // Level 3 uses dynamic question type selection in backend
        difficulty: difficulty || 'medium' // Default to medium if not specified
      });

      const newQuestion = sessionResponse.currentQuestion;

      console.log('✅ Generated Level 3 question:', {
        questionId: newQuestion?.questionId,
        questionType: newQuestion?.questionType,
        difficulty: difficulty || 'medium',
        atomId: state.currentAtom.atomId
      });

      // Update state with the generated question (keep existing swap count)
      setState(prev => ({
        ...prev,
        currentQuestion: newQuestion,
        isSubmitting: false,
        // Don't reset questionSwapCount here - it should only reset when moving to a new atom
        responseStartTime: Date.now(),
        selectedDifficulty: difficulty || 'medium',
        showDifficultySelection: false
      }));

    } catch (error) {
      console.error('Failed to generate Level 3 question:', error);
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        error: 'Failed to generate Level 3 question'
      }));
    }
  }, [state.currentAtom, state.sessionId]);

  // Show difficulty selection for Level 3
  const showLevel3DifficultySelection = useCallback(() => {
    setState(prev => ({
      ...prev,
      showDifficultySelection: true,
      currentQuestion: null // Clear any existing question
    }));
  }, []);

  // Handle difficulty selection for Level 3
  const selectDifficulty = useCallback((difficulty: 'easy' | 'medium' | 'hard') => {
    setState(prev => {
      // Check if this is a difficulty change after already having a question
      const isDifficultyChange = prev.selectedDifficulty !== null && 
                                prev.selectedDifficulty !== difficulty && 
                                prev.currentQuestion !== null;
      
      // If it's a difficulty change, check if we've reached the swap limit
      if (isDifficultyChange && prev.questionSwapCount >= 3) {
        // Don't allow more swaps, show error
        return {
          ...prev,
          error: 'Maximum question swaps (3) reached for this atom.'
        };
      }
      
      // If it's a difficulty change, increment the swap count
      const newSwapCount = isDifficultyChange ? prev.questionSwapCount + 1 : prev.questionSwapCount;
      
      return {
        ...prev,
        selectedDifficulty: difficulty,
        showDifficultySelection: false,
        questionSwapCount: newSwapCount,
        error: null // Clear any previous error
      };
    });

    // Only generate question if we haven't reached the swap limit
    const currentState = state;
    const isDifficultyChange = currentState.selectedDifficulty !== null && 
                              currentState.selectedDifficulty !== difficulty && 
                              currentState.currentQuestion !== null;
    
    if (isDifficultyChange && currentState.questionSwapCount >= 3) {
      // Don't generate new question if swap limit reached
      return;
    }

    // Generate question with selected difficulty
    generateLevel3Question(difficulty);
  }, [generateLevel3Question, state]);

  // Swap Level 3 question (generate alternative question using existing endpoint)
  const swapLevel3Question = useCallback(async () => {
    if (!state.currentAtom || !state.sessionId || state.currentAtom.currentLevel !== 3) return;

    // Check frontend swap limit (3 swaps maximum)
    if (state.questionSwapCount >= 3) {
      setState(prev => ({
        ...prev,
        error: 'Maximum question swaps (3) reached for this atom.'
      }));
      return;
    }

    setState(prev => ({
      ...prev,
      isSwappingQuestion: true,
      userAnswer: '', // Clear current answer when swapping
    }));

    try {
      // Store current question for comparison
      const currentQuestionText = state.currentQuestion?.question;

      console.log('🔄 Requesting new Level 3 question (swap):', {
        currentQuestionId: state.currentQuestion?.questionId,
        currentQuestionPreview: currentQuestionText?.substring(0, 100) + '...',
        swapCount: state.questionSwapCount,
        atomId: state.currentAtom.atomId,
        sessionId: state.sessionId
      });

      // Add a small delay to ensure different timestamps in backend
      await new Promise(resolve => setTimeout(resolve, 100));

      // Call the existing Level 3 question generation endpoint
      const sessionResponse = await unifiedReviewService.generateQuestion(state.sessionId, {
        atomId: state.currentAtom.atomId,
        level: 3,
        questionType: 'application'
      });

      const newQuestion = sessionResponse.currentQuestion;
      const newQuestionText = newQuestion?.question;

      // Check if we got a different question
      const isDifferent = currentQuestionText !== newQuestionText;

      console.log('✅ Received Level 3 question (swap result):', {
        oldQuestionId: state.currentQuestion?.questionId,
        newQuestionId: newQuestion?.questionId,
        newQuestionPreview: newQuestionText?.substring(0, 100) + '...',
        isDifferentFromPrevious: isDifferent,
        isDifferentQuestionId: state.currentQuestion?.questionId !== newQuestion?.questionId,
        swapCount: state.questionSwapCount + 1,
        atomId: state.currentAtom.atomId,
        sessionId: state.sessionId
      });

      if (!isDifferent) {
        console.warn('⚠️ Warning: Received same question as before. This might indicate an issue with question generation variety.');
      }

      // Update state with the new question and increment swap count
      setState(prev => ({
        ...prev,
        currentQuestion: newQuestion,
        isSwappingQuestion: false,
        hasAnswered: false,
        feedback: null,
        questionSwapCount: prev.questionSwapCount + 1,
        responseStartTime: Date.now()
      }));

    } catch (error) {
      console.error('Failed to swap Level 3 question:', error);
      setState(prev => ({
        ...prev,
        isSwappingQuestion: false,
        error: 'Failed to swap question. Please try again.'
      }));
    }
  }, [state.currentAtom, state.sessionId, state.questionSwapCount, state.currentQuestion?.question, state.currentQuestion?.questionId]);

  // Continue to next level or next atom after successful answer
  const continueAfterSuccess = useCallback(() => {
    setState(prev => {
      if (prev.pendingProgression) {
        // Apply the pending progression from the backend response
        const progression = prev.pendingProgression;
        const isLevel3 = progression.currentAtom?.currentLevel === 3;
        return {
          ...prev,
          hasAnswered: false,
          userAnswer: '',
          selectedAnswer: '',
          showFlashcardBack: false,
          feedback: null,
          responseStartTime: Date.now(),
          currentAtom: progression.currentAtom,
          currentQuestion: isLevel3 ? null : (progression.currentAtom?.currentLevel === 1 ? null : progression.currentQuestion),
          sessionMetrics: progression.metrics,
          pendingProgression: null,
          isWaitingForQuestionTypeSelection: progression.currentAtom?.currentLevel === 1,
          showDifficultySelection: isLevel3, // Always show difficulty selection for Level 3
          selectedDifficulty: null, // Reset difficulty for new Level 3 session
          questionSwapCount: 0 // Reset swap count for new atom
        };
      } else {
        // Fallback if no pending progression
        const isLevel3 = prev.currentAtom?.currentLevel === 3;
        return {
          ...prev,
          hasAnswered: false,
          userAnswer: '',
          selectedAnswer: '',
          showFlashcardBack: false,
          feedback: null,
          responseStartTime: Date.now(),
          currentQuestion: isLevel3 ? null : (prev.currentAtom?.currentLevel === 1 ? null : prev.currentQuestion),
          isWaitingForQuestionTypeSelection: prev.currentAtom?.currentLevel === 1,
          showDifficultySelection: isLevel3, // Always show difficulty selection for Level 3
          selectedDifficulty: null, // Reset difficulty for new Level 3 session
          questionSwapCount: 0 // Reset swap count for new atom
        };
      }
    });
  }, []);

  // Retry current level after incorrect answer
  const retryCurrentLevel = useCallback(() => {
    setState(prev => ({
      ...prev,
      hasAnswered: false,
      userAnswer: '',
      selectedAnswer: '',
      showFlashcardBack: false,
      feedback: null,
      responseStartTime: Date.now(),
      isWaitingForQuestionTypeSelection: prev.currentAtom?.currentLevel === 1,
      // Clear current question for Level 1 to force question type selection
      currentQuestion: prev.currentAtom?.currentLevel === 1 ? null : prev.currentQuestion,
      // Clear pending progression since we're retrying
      pendingProgression: null
    }));
  }, []);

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
    generateLevel2Question,
    generateLevel3Question,
    swapLevel3Question,
    selectDifficulty,
    showLevel3DifficultySelection,
    continueAfterSuccess,
    retryCurrentLevel,

    // Utilities
    getCurrentAttemptNumber: () => {
      if (!state.currentAtom) return 1;

      // If we have a current question, use its level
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

      // If no current question but we have an atom, use the atom's current level
      // This handles the case when resuming and waiting for question type selection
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
      // If we have a current question, use its level
      if (state.currentQuestion) {
        return state.currentQuestion.level === 1 ? 3 : 1;
      }

      // If no current question but we have an atom, use the atom's current level
      // This handles the case when resuming and waiting for question type selection
      if (state.currentAtom?.currentLevel) {
        return state.currentAtom.currentLevel === 1 ? 3 : 1;
      }

      return 1;
    },

    // Level 3 completion choice methods - simplified
    continueToNextAtom: () => {
      // Simply use the existing progression logic
      if (state.pendingProgression) {
        setState(prev => ({
          ...prev,
          currentAtom: state.pendingProgression!.currentAtom,
          currentQuestion: state.pendingProgression!.currentQuestion,
          sessionMetrics: state.pendingProgression!.metrics,
          feedback: null,
          hasAnswered: false,
          pendingProgression: null
        }));
      }
    },

    pauseSession: async () => {
      if (!state.sessionId) return;

      setState(prev => ({ ...prev, isSubmitting: true }));

      try {
        // Use the orchestration service pause method
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com'}/reviews/unified/sessions/${state.sessionId}/pause`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          }
        });

        if (!response.ok) {
          throw new Error(`Failed to pause session: ${response.statusText}`);
        }

        await response.json(); // Consume response

        setState(prev => ({
          ...prev,
          status: 'paused' as const,
          isSubmitting: false,
          feedback: null
        }));
      } catch (error) {
        console.error('Error pausing session:', error);
        setState(prev => ({
          ...prev,
          error: error instanceof Error ? error.message : 'Failed to pause session',
          isSubmitting: false
        }));
      }
    },

    resetCurrentAction: () => {
      setState(prev => ({
        ...prev,
        currentAction: null
      }));
    },

    // Skip current atom and move to next one
    skipAtom: async (progressCallback?: (current: number, total: number, message: string) => void) => {
      if (!state.sessionId || !state.currentAtom) return;

      // Allow skip even during loading/submitting states
      // Don't set isSubmitting to true during skip - let the skip process handle its own state
      console.log('🚀 Skip initiated - current state:', {
        status: state.status,
        isSubmitting: state.isSubmitting,
        isWaitingForQuestionTypeSelection: state.isWaitingForQuestionTypeSelection,
        hasCurrentQuestion: !!state.currentQuestion,
        currentLevel: state.currentAtom.currentLevel
      });

      try {
        // Get authenticated user ID
        const { getCurrentUserId } = await import('@/utils/auth');
        const userId = getCurrentUserId();

        // Clear any existing loading states before starting skip
        setState(prev => ({ 
          ...prev, 
          isSubmitting: false, // Clear loading state to allow skip
          feedback: null,
          hasAnswered: false,
          error: null
        }));

        console.log('🔄 Skipping atom:', {
          atomId: state.currentAtom.atomId,
          currentLevel: state.currentAtom.currentLevel,
          hasCurrentQuestion: !!state.currentQuestion,
          level1Attempts: state.currentAtom.level1Attempts?.length || 0,
          level2Attempts: state.currentAtom.level2Attempts?.length || 0,
          level3Attempts: state.currentAtom.level3Attempts?.length || 0,
          isWaitingForQuestionTypeSelection: state.isWaitingForQuestionTypeSelection
        });

        // Special handling: If user is waiting for question type selection or question generation,
        // we can skip immediately without going through the normal answer submission flow
        if (state.isWaitingForQuestionTypeSelection || 
            (state.currentAtom.currentLevel === 3 && state.showDifficultySelection)) {
          console.log('🚀 Fast skip - user is in selection/generation phase');
          
          try {
            // Get current session state to see if we can progress directly
            const sessionState = await unifiedReviewService.getSessionState(state.sessionId);
            console.log('🔄 Fast skip - session state:', sessionState);
            
            // If session is complete, update status
            if (sessionState.isSessionComplete) {
              setState(prev => ({
                ...prev,
                status: 'completed',
                isSubmitting: false
              }));
              return;
            }
            
            // Otherwise, force progression to next atom
            setState(prev => ({
              ...prev,
              currentAtom: sessionState.currentAtom,
              currentQuestion: sessionState.currentQuestion,
              sessionMetrics: sessionState.metrics,
              isSubmitting: false,
              hasAnswered: false,
              feedback: null,
              userAnswer: '',
              selectedAnswer: '',
              showFlashcardBack: false,
              responseStartTime: Date.now(),
              currentAction: sessionState.nextAction,
              isWaitingForQuestionTypeSelection: sessionState.nextAction === 'select_question_type',
              showDifficultySelection: sessionState.nextAction === 'select_difficulty' || sessionState.currentAtom?.currentLevel === 3,
              questionSwapCount: 0
            }));
            
            console.log('✅ Fast skip completed');
            return;
          } catch (error) {
            console.error('❌ Fast skip failed, falling back to normal skip:', error);
            // Fall through to normal skip process
          }
        }

        // For Level 1, we need to exhaust all 3 attempts to trigger progression
        if (state.currentAtom.currentLevel === 1) {
          const currentAttempts = state.currentAtom.level1Attempts?.length || 0;
          const maxAttempts = 3;
          const totalSteps = maxAttempts - currentAttempts;
          
          progressCallback?.(0, totalSteps, 'Starting skip process...');
          
          // If we haven't exhausted all attempts, we need to submit wrong answers until we do
          let currentAtomState = state.currentAtom;
          let currentQuestionState = state.currentQuestion;
          
          for (let i = currentAttempts; i < maxAttempts; i++) {
            const stepNumber = i - currentAttempts + 1;
            progressCallback?.(stepNumber - 1, totalSteps, `Processing attempt ${stepNumber} of ${totalSteps}...`);
            
            console.log(`📝 Submitting wrong answer for attempt ${i + 1}/${maxAttempts}`);
            
            // If no current question, generate one first
            if (!currentQuestionState) {
              progressCallback?.(stepNumber - 1, totalSteps, `Generating question for attempt ${stepNumber}...`);
              console.log('🔄 Generating question for Level 1 skip...');
              const generateResponse = await unifiedReviewService.generateQuestion(state.sessionId, {
                atomId: currentAtomState.atomId,
                level: 1,
                questionType: 'multiple_choice'
              });
              currentQuestionState = generateResponse.currentQuestion;
            }
            
            // Submit wrong answer
            progressCallback?.(stepNumber - 0.5, totalSteps, `Submitting answer ${stepNumber}...`);
            const response = await unifiedApiService.submitAnswer(
              state.sessionId,
              currentAtomState.atomId,
              1,
              'SKIP_WRONG_ANSWER',
              0, // responseTimeMs
              userId
            );
            
            // Update our tracking variables
            currentAtomState = response.currentAtom;
            currentQuestionState = response.currentQuestion;
            
            console.log(`✅ Attempt ${i + 1} completed. Next action: ${response.nextAction}`);
            progressCallback?.(stepNumber, totalSteps, `Attempt ${stepNumber} completed`);
            
            // If this was the last attempt, we should get progression
            if (i === maxAttempts - 1) {
              console.log('🎯 All Level 1 attempts exhausted, should trigger progression');
              
              // Check if we actually got progression (moved to next atom or level)
              const gotProgression = currentAtomState.atomId !== state.currentAtom.atomId ||
                                   currentAtomState.currentLevel !== state.currentAtom.currentLevel;
              
              console.log('🔍 Progression check:', {
                originalAtomId: state.currentAtom.atomId,
                newAtomId: currentAtomState.atomId,
                originalLevel: state.currentAtom.currentLevel,
                newLevel: currentAtomState.currentLevel,
                gotProgression: gotProgression,
                nextAction: response.nextAction
              });
              
              if (!gotProgression) {
                console.warn('⚠️ No progression detected after exhausting all attempts. Forcing progression...');
                
                // Force progression by calling continue function
                // This will trigger the backend to move to next atom/level
                try {
                  // Get the current session state to see if there's a next atom
                  const sessionState = await unifiedReviewService.getSessionState(state.sessionId);
                  console.log('🔄 Force progression - session state:', sessionState);
                  
                  // If session is complete, update status
                  if (sessionState.isSessionComplete) {
                    setState(prev => ({
                      ...prev,
                      status: 'completed',
                      isSubmitting: false
                    }));
                    return;
                  }
                  
                  // Otherwise, force progression to next atom
                  setState(prev => ({
                    ...prev,
                    currentAtom: sessionState.currentAtom,
                    currentQuestion: sessionState.currentQuestion,
                    sessionMetrics: sessionState.metrics,
                    isSubmitting: false,
                    hasAnswered: false,
                    feedback: null,
                    userAnswer: '',
                    selectedAnswer: '',
                    showFlashcardBack: false,
                    responseStartTime: Date.now(),
                    currentAction: sessionState.nextAction,
                    isWaitingForQuestionTypeSelection: sessionState.nextAction === 'select_question_type',
                    // Reset swap count for new atom
                    questionSwapCount: 0
                  }));
                  
                } catch (forceError) {
                  console.error('❌ Error forcing progression:', forceError);
                  // Fall back to normal state update
                  setState(prev => ({
                    ...prev,
                    currentAtom: currentAtomState,
                    currentQuestion: currentQuestionState,
                    sessionMetrics: response.metrics,
                    isSubmitting: false,
                    hasAnswered: false,
                    feedback: null,
                    userAnswer: '',
                    selectedAnswer: '',
                    showFlashcardBack: false,
                    responseStartTime: Date.now(),
                    currentAction: response.nextAction,
                    isWaitingForQuestionTypeSelection: response.nextAction === 'select_question_type',
                    // Reset swap count for new atom
                    questionSwapCount: 0
                  }));
                }
              } else {
                // Normal progression detected
                setState(prev => ({
                  ...prev,
                  currentAtom: currentAtomState,
                  currentQuestion: currentQuestionState,
                  sessionMetrics: response.metrics,
                  isSubmitting: false,
                  hasAnswered: false,
                  feedback: null,
                  userAnswer: '',
                  selectedAnswer: '',
                  showFlashcardBack: false,
                  responseStartTime: Date.now(),
                  currentAction: response.nextAction,
                  isWaitingForQuestionTypeSelection: response.nextAction === 'select_question_type',
                  // Reset swap count for new atom
                  questionSwapCount: 0
                }));
              }
              
              return;
            }
          }
        } else {
          // For Level 2 and 3, single attempt is enough
          const currentLevel = state.currentAtom.currentLevel;
          const currentAttempts = currentLevel === 2 ? 
            (state.currentAtom.level2Attempts?.length || 0) : 
            (state.currentAtom.level3Attempts?.length || 0);
          
          console.log(`🔍 Level ${currentLevel} skip - current attempts: ${currentAttempts}`);
          
          // Check if we already have an attempt for this level
          if (currentAttempts > 0) {
            console.warn(`⚠️ Level ${currentLevel} already has ${currentAttempts} attempt(s). Level 2/3 should only have 1 attempt max.`);
            // Skip already failed, should have progressed. Force progression check.
            try {
              const sessionState = await unifiedReviewService.getSessionState(state.sessionId);
              console.log('🔄 Force progression after detecting existing attempts:', sessionState);
              
              if (sessionState.isSessionComplete) {
                setState(prev => ({
                  ...prev,
                  status: 'completed',
                  isSubmitting: false
                }));
                return;
              }
              
              setState(prev => ({
                ...prev,
                currentAtom: sessionState.currentAtom,
                currentQuestion: sessionState.currentQuestion,
                sessionMetrics: sessionState.metrics,
                isSubmitting: false,
                hasAnswered: false,
                feedback: null,
                userAnswer: '',
                selectedAnswer: '',
                showFlashcardBack: false,
                responseStartTime: Date.now(),
                currentAction: sessionState.nextAction,
                isWaitingForQuestionTypeSelection: sessionState.nextAction === 'select_question_type',
                questionSwapCount: 0
              }));
              return;
            } catch (error) {
              console.error('❌ Error forcing progression after existing attempts:', error);
            }
          }
          
          progressCallback?.(0, 1, 'Starting skip process...');
          let currentQuestionState = state.currentQuestion;
          
          // If no current question, generate one first
          if (!currentQuestionState) {
            progressCallback?.(0, 1, `Generating question for Level ${state.currentAtom.currentLevel} skip...`);
            console.log(`🔄 Generating question for Level ${state.currentAtom.currentLevel} skip...`);
            const generateRequest = {
              atomId: state.currentAtom.atomId,
              level: state.currentAtom.currentLevel,
              questionType: state.currentAtom.currentLevel === 2 ? 'expression' : 'application',
              difficulty: state.currentAtom.currentLevel === 3 ? 'medium' as const : undefined
            };
            
            const generateResponse = await unifiedReviewService.generateQuestion(state.sessionId, generateRequest);
            currentQuestionState = generateResponse.currentQuestion;
          }
          
          // Submit wrong answer
          progressCallback?.(0.5, 1, 'Submitting skip request...');
          const response = await unifiedApiService.submitAnswer(
            state.sessionId,
            state.currentAtom.atomId,
            state.currentAtom.currentLevel,
            'This atom was skipped by the user.',
            0, // responseTimeMs
            userId
          );
          
          progressCallback?.(1, 1, 'Skip completed');
          
          // Check if we actually got progression (moved to next atom or level)
          const gotProgression = response.currentAtom.atomId !== state.currentAtom.atomId ||
                                response.currentAtom.currentLevel !== state.currentAtom.currentLevel;
          
          console.log('🔍 Level 2/3 Progression check:', {
            originalAtomId: state.currentAtom.atomId,
            newAtomId: response.currentAtom.atomId,
            originalLevel: state.currentAtom.currentLevel,
            newLevel: response.currentAtom.currentLevel,
            gotProgression: gotProgression,
            nextAction: response.nextAction
          });
          
          if (!gotProgression) {
            console.warn('⚠️ No progression detected after Level 2/3 skip. Forcing progression...');
            
            // Force progression by getting session state
            try {
              const sessionState = await unifiedReviewService.getSessionState(state.sessionId);
              console.log('🔄 Force progression - session state:', sessionState);
              
              // If session is complete, update status
              if (sessionState.isSessionComplete) {
                setState(prev => ({
                  ...prev,
                  status: 'completed',
                  isSubmitting: false
                }));
                return;
              }
              
              // Otherwise, force progression to next atom
              setState(prev => ({
                ...prev,
                currentAtom: sessionState.currentAtom,
                currentQuestion: sessionState.currentQuestion,
                sessionMetrics: sessionState.metrics,
                isSubmitting: false,
                hasAnswered: false,
                feedback: null,
                userAnswer: '',
                selectedAnswer: '',
                showFlashcardBack: false,
                responseStartTime: Date.now(),
                currentAction: sessionState.nextAction,
                isWaitingForQuestionTypeSelection: sessionState.nextAction === 'select_question_type',
                // Reset swap count for new atom
                questionSwapCount: 0
              }));
              
            } catch (forceError) {
              console.error('❌ Error forcing progression:', forceError);
              // Fall back to normal state update
              setState(prev => ({
                ...prev,
                currentAtom: response.currentAtom,
                currentQuestion: response.currentQuestion,
                sessionMetrics: response.metrics,
                isSubmitting: false,
                hasAnswered: false,
                feedback: null,
                userAnswer: '',
                selectedAnswer: '',
                showFlashcardBack: false,
                responseStartTime: Date.now(),
                currentAction: response.nextAction,
                isWaitingForQuestionTypeSelection: response.nextAction === 'select_question_type',
                // Reset swap count for new atom
                questionSwapCount: 0
              }));
            }
          } else {
            // Normal progression detected
            setState(prev => ({
              ...prev,
              currentAtom: response.currentAtom,
              currentQuestion: response.currentQuestion,
              sessionMetrics: response.metrics,
              isSubmitting: false,
              hasAnswered: false,
              feedback: null,
              userAnswer: '',
              selectedAnswer: '',
              showFlashcardBack: false,
              responseStartTime: Date.now(),
              currentAction: response.nextAction,
              isWaitingForQuestionTypeSelection: response.nextAction === 'select_question_type',
              // Reset swap count for new atom
              questionSwapCount: 0
            }));
          }
        }

        console.log('✅ Atom skipped successfully');
      } catch (error) {
        console.error('❌ Error skipping atom:', error);
        setState(prev => ({
          ...prev,
          error: error instanceof Error ? error.message : 'Failed to skip atom',
          isSubmitting: false
        }));
      }
    }
  };
}
