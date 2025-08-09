'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { unifiedReviewService } from '../../services/api/unifiedReviewService';
import * as SecureStore from 'expo-secure-store';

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
  isLoading: boolean; // For question generation loading states
  isSwappingQuestion: boolean;
  isPausing: boolean; // For pause operation loading states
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
  // Enhanced for segmented progress bar
  allAtoms: UnifiedAtomProgress[];
  // Session type and note ID for navigation
  sessionType: string | null;
  noteId: string | null;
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
  // Level 3 specific fields
  questionSwapCount: number; // Track difficulty swaps for Level 3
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
  questionId?: string; // Link to specific question in UnifiedSessionQuestions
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
  improvements?: string[]; // Enhanced improvement suggestions from Lambda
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
  // Enhanced for segmented progress bar
  allAtoms: UnifiedAtomProgress[];
  currentAtomIndex: number;
  // Session type and note ID for navigation
  sessionType?: string;
  noteId?: string;
}

// Helper function to get authentication token for mobile
async function getAuthToken(): Promise<string> {
  try {
    const token = await SecureStore.getItemAsync('notesprint_auth_token');
    return token || 'test-token';
  } catch (error) {
    console.error('Error getting auth token:', error);
    return 'test-token';
  }
}

// Helper function to get current user ID for mobile
async function getCurrentUserId(): Promise<string> {
  try {
    const userData = await SecureStore.getItemAsync('notesprint_user_data');
    if (userData) {
      const user = JSON.parse(userData);
      // Try multiple possible field names for user ID
      const userId = user.userid || user.userId || user.id || user.sub;
      if (userId) {
        console.log('✅ [AUTH] Successfully got user ID:', userId);
        return userId;
      }
      console.error('❌ [AUTH] No valid user ID field found in user data:', user);
      throw new Error('No valid user ID found in user data');
    }
    console.error('❌ [AUTH] No user data found in SecureStore');
    throw new Error('No user data found');
  } catch (error) {
    console.error('❌ [AUTH] Error getting current user ID:', error);
    throw new Error('Authentication required');
  }
}

// Unified API service - embedded from individual level services
class UnifiedReviewApiService {
  private baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

  async startSession(userId: string, maxAtoms: number = 15): Promise<UnifiedSessionResponse> {
    const token = await getAuthToken();
    const response = await fetch(`${this.baseUrl}/reviews/unified/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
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

  async getSessionState(sessionId: string): Promise<UnifiedSessionResponse> {
    // Get the current user ID for the query parameter
    const userId = await getCurrentUserId();
    const token = await getAuthToken();

    if (!userId) {
      throw new Error('User ID is required to get session state');
    }

    const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${sessionId}?userId=${encodeURIComponent(userId)}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to get session state: ${response.statusText}`);
    }

    const data = await response.json();
    return data.data;
  }

  async regenerateQuestion(sessionId: string, atomId: string, userId: string, questionType: string): Promise<UnifiedSessionResponse> {
    const token = await getAuthToken();
    const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${sessionId}/regenerate-question`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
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
    const token = await getAuthToken();
    const response = await fetch(`${this.baseUrl}/reviews/unified/sessions/${sessionId}/answers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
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
export function useUnifiedSession(sessionId?: string, userId?: string) {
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
    isLoading: false,
    isSwappingQuestion: false,
    isPausing: false,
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
    currentAction: null,
    allAtoms: [],
    sessionType: null,
    noteId: null
  });



  // Initialize session
  const initializeSession = useCallback(async () => {
    if (initRef.current) return;
    initRef.current = true;

    try {
      let sessionResponse: UnifiedSessionResponse;

      // Get authenticated user ID - prefer passed parameter, fallback to SecureStore
      let currentUserId: string | null = userId || null;

      if (!currentUserId) {
        console.log('🔍 No userId parameter provided, attempting to get from SecureStore...');
        let retryCount = 0;
        const maxRetries = 3;

        while (retryCount < maxRetries && !currentUserId) {
          try {
            currentUserId = await getCurrentUserId();
            console.log('✅ [AUTH] Got user ID from SecureStore:', currentUserId);
            break;
          } catch (error) {
            retryCount++;
            console.warn(`❌ [AUTH] Attempt ${retryCount}/${maxRetries} failed to get user ID:`, error);

            if (retryCount >= maxRetries) {
              console.error('❌ [AUTH] Failed to get user ID after all retries');
              setState(prev => ({
                ...prev,
                status: 'error',
                error: 'Authentication required. Please log in again.'
              }));
              return;
            }

            // Wait a bit before retrying
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
      } else {
        console.log('✅ [AUTH] Using provided userId parameter:', currentUserId);
      }

      // Final check to ensure we have a valid user ID
      if (!currentUserId) {
        console.error('❌ [AUTH] No user ID available after all attempts');
        setState(prev => ({
          ...prev,
          status: 'error',
          error: 'Authentication required. Please log in again.'
        }));
        return;
      }

      console.log('🔍 Initializing session with sessionId:', sessionId, 'userId:', currentUserId);

      if (sessionId) {
        // Try to get existing session
        try {
          console.log('📡 Attempting to get existing session:', sessionId);
          sessionResponse = await unifiedApiService.getSessionState(sessionId);
          console.log('✅ Successfully loaded existing session:', sessionResponse.sessionId);
        } catch (error) {
          console.warn('❌ Failed to load existing session, starting new one:', error);
          // If session not found, start new one
          sessionResponse = await unifiedApiService.startSession(currentUserId);
          console.log('✅ Started new fallback session:', sessionResponse.sessionId);
        }
      } else {
        // Start new session
        console.log('🆕 No sessionId provided, starting new session');
        sessionResponse = await unifiedApiService.startSession(currentUserId);
        console.log('✅ Started new session:', sessionResponse.sessionId);
      }

      // Check if we need to wait for Level 1 question type selection
      // Only force waiting state if the backend explicitly says to select question type
      const isWaitingForQuestionTypeSelection = sessionResponse.nextAction === 'select_question_type';

      // PRESERVE SESSION STATE - Don't clear existing questions when resuming
      // This ensures seamless resume experience with exact pre-pause state
      const currentQuestion = sessionResponse.currentQuestion;

      // Determine Level 3 state restoration
      const isLevel3 = sessionResponse.currentAtom?.currentLevel === 3;
      const hasLevel3Question = isLevel3 && currentQuestion;

      // Extract difficulty level from question metadata with multiple fallback strategies
      let level3DifficultyFromQuestion = null;
      if (hasLevel3Question) {
        // Try multiple sources for difficulty level
        const metadata = currentQuestion.metadata;
        level3DifficultyFromQuestion =
          (metadata?.difficultyLevel as string) ||
          (metadata?.selectedDifficulty as string) ||
          // Try to extract from pythonLambdaResponse metadata
          (metadata?.pythonLambdaResponse as Record<string, unknown>)?.difficultyLevel as string ||
          // Try to extract from nested metadata
          (typeof metadata?.pythonLambdaResponse === 'object' &&
           metadata?.pythonLambdaResponse &&
           (metadata?.pythonLambdaResponse as Record<string, unknown>)?.metadata &&
           ((metadata?.pythonLambdaResponse as Record<string, unknown>)?.metadata as Record<string, unknown>)?.difficultyLevel as string) ||
          // Default fallback
          null;
      }

      // Log session restoration details for debugging
      console.log('🔄 Session initialization:', {
        sessionId: sessionResponse.sessionId,
        currentLevel: sessionResponse.currentAtom?.currentLevel,
        hasCurrentQuestion: !!currentQuestion,
        questionId: currentQuestion?.questionId,
        nextAction: sessionResponse.nextAction,
        isWaitingForQuestionTypeSelection,
        isLevel3,
        hasLevel3Question,
        level3DifficultyFromQuestion,
        questionMetadata: currentQuestion?.metadata // Debug metadata extraction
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
        currentAction: sessionResponse.nextAction,
        // Enhanced for segmented progress bar
        allAtoms: sessionResponse.allAtoms || [],
        currentAtomIndex: sessionResponse.currentAtomIndex || 0,
        // Restore Level 3 state properly
        // If we have a Level 3 question but no difficulty info, default to 'medium' for better UX
        selectedDifficulty: (level3DifficultyFromQuestion ||
                           (hasLevel3Question ? 'medium' : null)) as 'easy' | 'medium' | 'hard' | null,
        showDifficultySelection: isLevel3 && !hasLevel3Question, // Only show difficulty selection if Level 3 and no question

        // Restore question swap count from backend session data
        questionSwapCount: sessionResponse.currentAtom?.questionSwapCount || 0,
        // Store session type and note ID for navigation
        sessionType: sessionResponse.sessionType || 'daily',
        noteId: sessionResponse.noteId || null
      }));



    } catch (error) {
      console.error('Failed to initialize session:', error);
      setState(prev => ({
        ...prev,
        status: 'error',
        error: 'Failed to initialize session'
      }));
    }
  }, [sessionId, userId]);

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
      const userId = await getCurrentUserId();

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

      // Check if this is a Level 1 or Level 2 correct answer that should show feedback first
      const isLevel1CorrectAnswer = state.currentQuestion.level === 1 && feedback?.isCorrect;
      const isLevel2CorrectAnswer = state.currentQuestion.level === 2 && feedback?.isCorrect;
      const shouldKeepOriginalAtom = isLevel1CorrectAnswer || isLevel2CorrectAnswer;

      setState(prev => ({
        ...prev,
        hasAnswered: true,
        isSubmitting: false,
        feedback,
        // CRITICAL: For Level 1 and Level 2 correct answers, don't immediately update currentAtom
        // Keep original currentAtom to show Continue button, update only when user clicks Continue
        currentAtom: shouldKeepOriginalAtom ? prev.currentAtom : response.currentAtom,
        // Keep the current question for display but update atom with attempts
        sessionMetrics: response.metrics,
        // Enhanced for segmented progress bar
        allAtoms: response.allAtoms || prev.allAtoms,
        currentAtomIndex: response.currentAtomIndex ?? prev.currentAtomIndex,
        // Store the response for later use when continuing
        pendingProgression: response,
        currentAction: response.nextAction
      }));

      // Debug logging for Level 1 progression
      console.log('🎯 Mobile Submit Answer Complete:', {
        level: state.currentQuestion.level,
        hasAnswered: true,
        hasFeedback: !!feedback,
        isCorrect: feedback?.isCorrect,
        nextAction: response.nextAction,
        hasPendingProgression: !!response,
        shouldShowContinueButton: feedback?.isCorrect && (state.currentQuestion.level === 1 || state.currentQuestion.level === 2),
        // CRITICAL: Check what backend returned vs what we're keeping
        backendCurrentLevel: response.currentAtom?.currentLevel,
        originalCurrentLevel: state.currentAtom?.currentLevel,
        isLevel1CorrectAnswer,
        isLevel2CorrectAnswer,
        shouldKeepOriginalAtom,
        keptOriginalAtom: shouldKeepOriginalAtom,
        willShowContinueButton: shouldKeepOriginalAtom
      });



      // CRITICAL: If submitAnswer doesn't return complete allAtoms, refresh session state
      if (!response.allAtoms || response.allAtoms.length === 0) {
        try {
          const sessionState = await unifiedApiService.getSessionState(state.sessionId!);
          setState(prev => ({
            ...prev,
            allAtoms: sessionState.allAtoms || prev.allAtoms,
            currentAtomIndex: sessionState.currentAtomIndex ?? prev.currentAtomIndex,
            sessionMetrics: sessionState.metrics || prev.sessionMetrics
          }));
        } catch (refreshError) {
          console.error('❌ Failed to refresh session state after answer submission:', refreshError);
        }
      }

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
      const userId = await getCurrentUserId();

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
        // Enhanced for segmented progress bar
        allAtoms: response.allAtoms || prev.allAtoms,
        currentAtomIndex: response.currentAtomIndex ?? prev.currentAtomIndex,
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
      const userId = await getCurrentUserId();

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

  // Generate Level 3 question with optimistic loading and performance optimizations
  const generateLevel3Question = useCallback(async (difficulty?: 'easy' | 'medium' | 'hard') => {
    if (!state.currentAtom || !state.sessionId) return;

    // Optimistic loading: Show loading state immediately
    setState(prev => ({
      ...prev,
      isLoading: true,
      isSubmitting: false,
      feedback: null,
      hasAnswered: false,
      userAnswer: '',
      showFlashcardBack: false
    }));

    try {
      // Performance optimization: Start timer for metrics
      const startTime = performance.now();

      // Enhanced question generation with performance tracking
      const sessionResponse = await unifiedReviewService.generateQuestion(state.sessionId, {
        atomId: state.currentAtom.atomId,
        level: 3,
        questionType: 'application', // Level 3 uses dynamic question type selection in backend
        difficulty: difficulty || 'medium' // Default to medium if not specified
      });

      const newQuestion = sessionResponse.currentQuestion;
      const generationTime = performance.now() - startTime;

      console.log('✅ Generated Level 3 question with enhanced quality:', {
        questionId: newQuestion?.questionId,
        questionType: newQuestion?.questionType,
        difficulty: difficulty || 'medium',
        atomId: state.currentAtom.atomId,
        generationTime: `${generationTime.toFixed(2)}ms`,
        hasInterdisciplinaryConnections: newQuestion?.metadata?.interdisciplinary_focus || false,
        qualityScore: newQuestion?.metadata?.rag_context_quality || 0
      });

      // Progressive loading: Update state with enhanced question data
      setState(prev => ({
        ...prev,
        currentQuestion: newQuestion,
        isLoading: false,
        isSubmitting: false,
        // Don't reset questionSwapCount here - it should only reset when moving to a new atom
        responseStartTime: Date.now(),
        selectedDifficulty: difficulty || 'medium',
        showDifficultySelection: false,
        // Store performance metrics for optimization
        lastGenerationTime: generationTime
      }));

      // Background optimization: Pre-warm next question if this is the first generation
      if (state.questionSwapCount === 0) {
        preWarmNextQuestion(state.currentAtom.atomId, difficulty || 'medium');
      }

    } catch (error) {
      console.error('Failed to generate Level 3 question:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        isSubmitting: false,
        error: 'Failed to generate Level 3 question'
      }));
    }
  }, [state.currentAtom, state.sessionId, state.questionSwapCount]);

  // Pre-warm next question for faster swapping
  const preWarmNextQuestion = useCallback(async (atomId: string, difficulty: string) => {
    try {
      // Background pre-generation for faster question swapping
      console.log(`🔄 Pre-warming next question for atom ${atomId} with difficulty ${difficulty}...`);

      // This could be enhanced to actually pre-generate and cache questions
      // For now, we'll just log the intent for future implementation

    } catch (error) {
      console.log('Pre-warming failed (non-critical):', error);
    }
  }, []);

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

      // Call the existing Level 3 question generation endpoint with uniqueness parameters
      const sessionResponse = await unifiedReviewService.generateQuestion(state.sessionId, {
        atomId: state.currentAtom.atomId,
        level: 3,
        questionType: 'application',
        // Pass previous question for uniqueness
        previousQuestion: currentQuestionText,
        forceUnique: true,
        variationSeed: `swap_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`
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


        const newState = {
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
          // CRITICAL: Update allAtoms and currentAtomIndex for real-time progress bar updates
          allAtoms: progression.allAtoms || prev.allAtoms,
          currentAtomIndex: progression.currentAtomIndex ?? prev.currentAtomIndex,
          pendingProgression: null,
          isWaitingForQuestionTypeSelection: progression.currentAtom?.currentLevel === 1,
          showDifficultySelection: isLevel3, // Always show difficulty selection for Level 3
          selectedDifficulty: null, // Reset difficulty for new Level 3 session
          questionSwapCount: 0 // Reset swap count for new atom
        };

        // CRITICAL: If progression doesn't contain complete allAtoms, schedule a refresh
        if (!progression.allAtoms || progression.allAtoms.length === 0) {
          // Use setTimeout to refresh after state update
          setTimeout(async () => {
            try {
              const sessionState = await unifiedApiService.getSessionState(prev.sessionId!);
              setState(currentPrev => ({
                ...currentPrev,
                allAtoms: sessionState.allAtoms || currentPrev.allAtoms,
                currentAtomIndex: sessionState.currentAtomIndex ?? currentPrev.currentAtomIndex,
                sessionMetrics: sessionState.metrics || currentPrev.sessionMetrics
              }));
            } catch (refreshError) {
              console.error('❌ Failed to refresh session state during level transition:', refreshError);
            }
          }, 100);
        }

        return newState;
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
      if (!state.currentAtom) {
        console.log('🔢 getCurrentAttemptNumber: No current atom, returning 1');
        return 1;
      }

      // Helper function to get attempt count, ignoring temporary Level 3 attempts on non-Level 3 atoms
      const getAttemptCount = (level: number) => {
        if (!state.currentAtom) return 0;

        switch (level) {
          case 1:
            const level1Count = state.currentAtom.level1Attempts?.length || 0;
            console.log(`🔢 Level 1 attempts count: ${level1Count}`);
            return level1Count;
          case 2:
            const level2Count = state.currentAtom.level2Attempts?.length || 0;
            console.log(`🔢 Level 2 attempts count: ${level2Count}`);
            return level2Count;
          case 3:
            const level3Count = state.currentAtom.level3Attempts?.length || 0;
            const atomLevel = state.currentAtom.currentLevel;
            const questionLevel = state.currentQuestion?.level;
            const completionStatus = state.currentAtom.completionStatus;

            // Check multiple conditions to determine if we should count Level 3 attempts
            const isReallyAtLevel3 = atomLevel === 3 || (state.currentQuestion && questionLevel === 3);
            const hasTemporaryAttempts = completionStatus === 'showing_level3_feedback' ||
                                       (atomLevel !== 3 && level3Count > 0);

            console.log(`🔍 Level 3 attempt counting logic:`, {
              level3Count,
              atomLevel,
              questionLevel,
              completionStatus,
              isReallyAtLevel3,
              hasTemporaryAttempts,
              atomId: state.currentAtom.atomId
            });

            // Only count Level 3 attempts if we're actually at Level 3 AND don't have temporary attempts
            if (isReallyAtLevel3 && !hasTemporaryAttempts) {
              console.log(`🔢 Level 3 attempts count (real): ${level3Count}`);
              return level3Count;
            } else {
              // Ignore temporary Level 3 attempts when not at Level 3 or when they're temporary
              console.log(`🧹 Ignoring ${level3Count} temporary Level 3 attempts (Level ${atomLevel}, status: ${completionStatus})`);
              return 0;
            }
          default:
            return 0;
        }
      };

      let attemptNumber;
      let calculationMethod;

      // If we have a current question, use its level
      if (state.currentQuestion) {
        attemptNumber = getAttemptCount(state.currentQuestion.level) + 1;
        calculationMethod = `question level ${state.currentQuestion.level}`;
      }
      // If no current question but we have an atom, use the atom's current level
      else if (state.currentAtom.currentLevel) {
        attemptNumber = getAttemptCount(state.currentAtom.currentLevel) + 1;
        calculationMethod = `atom level ${state.currentAtom.currentLevel}`;
      }
      else {
        attemptNumber = 1;
        calculationMethod = 'fallback';
      }

      console.log('🔢 getCurrentAttemptNumber calculation:', {
        atomId: state.currentAtom.atomId,
        atomLevel: state.currentAtom.currentLevel,
        questionLevel: state.currentQuestion?.level,
        level1Attempts: state.currentAtom.level1Attempts?.length || 0,
        level2Attempts: state.currentAtom.level2Attempts?.length || 0,
        level3Attempts: state.currentAtom.level3Attempts?.length || 0,
        calculationMethod,
        finalAttemptNumber: attemptNumber
      });

      return attemptNumber;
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

    // Continue to next atom - always calls backend to ensure cleanup logic runs
    continueToNextAtom: async () => {
      console.log('🚀 CONTINUE TO NEXT ATOM CALLED - Starting cleanup process');
      console.log('🔍 Current state:', {
        sessionId: state.sessionId,
        currentAtomId: state.currentAtom?.atomId,
        currentLevel: state.currentAtom?.currentLevel,
        currentAction: state.currentAction,
        pendingProgression: !!state.pendingProgression,
        isLevel3FeedbackState: state.currentAction === 'show_level3_feedback'
      });

      if (!state.sessionId || !state.currentAtom) {
        console.error('❌ No session ID or current atom available for continue to next atom');
        return;
      }

      // IMPORTANT: Always call backend instead of using cached pendingProgression
      // This ensures that cleanup logic runs to remove temporary Level 3 attempts
      console.log('🔄 Calling backend to continue to next atom (ensures cleanup runs)');

      setState(prev => ({
        ...prev,
        isSubmitting: true,
        pendingProgression: null, // Clear cached data to force backend call
        currentAction: null
      }));

      try {
        // Get authenticated user ID
        await getCurrentUserId(); // Get userId but don't store it since we don't use it in this context

        // First get current session state to see where we are
        const sessionState = await unifiedReviewService.getSessionState(state.sessionId);
        console.log('🔄 Current session state:', sessionState);
        console.log('🔍 Cleanup detection check:', {
          atomId: sessionState.currentAtom?.atomId,
          currentLevel: sessionState.currentAtom?.currentLevel,
          level3AttemptsCount: sessionState.currentAtom?.level3Attempts?.length || 0,
          level3Attempts: sessionState.currentAtom?.level3Attempts,
          needsCleanup: sessionState.currentAtom?.level3Attempts?.length > 0 && sessionState.currentAtom.currentLevel !== 3
        });
        console.log('🔍 Full session state for debugging:', sessionState);

        // If the current atom has temporary Level 3 attempts, trigger cleanup by generating a question
        // This will call GenerateAndStoreQuestionAsync which has cleanup logic
        if (sessionState.currentAtom?.level3Attempts?.length > 0 && sessionState.currentAtom.currentLevel !== 3) {
          console.log('🧹 CLEANUP TRIGGERED: Detected temporary Level 3 attempts on non-Level 3 atom, triggering cleanup via question generation');

          // Generate a question for the current level to trigger cleanup
          const questionType = sessionState.currentAtom.currentLevel === 1 ? 'multiple_choice' : 'expression';
          const difficulty = sessionState.currentAtom.currentLevel === 3 ? 'medium' : undefined;

          try {
            console.log('📞 Making generateQuestion API call to trigger cleanup...');
            const cleanupResult = await unifiedReviewService.generateQuestion(state.sessionId, {
              atomId: sessionState.currentAtom.atomId,
              level: sessionState.currentAtom.currentLevel,
              questionType: questionType,
              difficulty: difficulty
            });
            console.log('✅ Cleanup API call completed:', cleanupResult);

            // Get updated session state after cleanup
            console.log('🔄 Getting updated session state after cleanup...');
            const cleanedSessionState = await unifiedReviewService.getSessionState(state.sessionId);
            console.log('🔄 Session state after cleanup:', cleanedSessionState);
            console.log('🔍 Cleanup verification:', {
              beforeLevel3Attempts: sessionState.currentAtom?.level3Attempts?.length || 0,
              afterLevel3Attempts: cleanedSessionState.currentAtom?.level3Attempts?.length || 0,
              cleanupSuccessful: (cleanedSessionState.currentAtom?.level3Attempts?.length || 0) === 0
            });

            // Use the cleaned session state but DON'T use the generated question
            // The question was only generated to trigger cleanup, not for the user to answer
            sessionState.currentAtom = cleanedSessionState.currentAtom;
            // sessionState.currentQuestion = cleanedSessionState.currentQuestion; // DON'T use cleanup question

            // IMPORTANT: Update the local state with cleaned atom data but no question
            // This ensures the user sees the question type selection screen
            setState(prev => ({
              ...prev,
              currentAtom: cleanedSessionState.currentAtom,
              currentQuestion: null, // Clear question to show type selection
              isWaitingForQuestionTypeSelection: cleanedSessionState.currentAtom?.currentLevel === 1,
              selectedAnswer: '',
              userAnswer: '',
              hasAnswered: false,
              feedback: null
            }));

            console.log('🔄 Local state updated with cleaned atom data (question cleared for type selection)');
          } catch (error) {
            console.error('❌ Failed to trigger cleanup via question generation:', error);
            console.error('❌ Error details:', error instanceof Error ? error.message : String(error));
            // Continue with original session state
          }
        }
        
        // Check if session is complete
        if (sessionState.isSessionComplete) {
          console.log('🎉 Session completed after Level 3 completion');
          setState(prev => ({
            ...prev,
            status: 'completed',
            isSubmitting: false,
            currentAction: null // Clear any pending actions
          }));
          return;
        }
        
        // Check if we actually got progression (moved to different atom)
        const gotProgression = sessionState.currentAtom.atomId !== state.currentAtom.atomId ||
                              sessionState.currentAtom.currentLevel !== state.currentAtom.currentLevel;

        // Special case: Level 3 completion creates a hybrid state where the backend has already
        // moved to the next atom during completion, so we need to handle this differently
        const isLevel3FeedbackState = state.currentAction === 'show_level3_feedback';

        console.log('🔍 Continue progression check:', {
          originalAtomId: state.currentAtom.atomId,
          newAtomId: sessionState.currentAtom.atomId,
          originalLevel: state.currentAtom.currentLevel,
          newLevel: sessionState.currentAtom.currentLevel,
          gotProgression: gotProgression,
          nextAction: sessionState.nextAction,
          isLevel3FeedbackState: isLevel3FeedbackState,
          currentAction: state.currentAction
        });
        
        if (gotProgression || isLevel3FeedbackState) {
          // Progression detected OR Level 3 feedback state (where backend already moved to next atom)
          // Proper Level 3 state restoration for continue to next atom
          const nextIsLevel3 = sessionState.currentAtom?.currentLevel === 3;
          const nextIsLevel1 = sessionState.currentAtom?.currentLevel === 1;
          const nextHasLevel3Question = nextIsLevel3 && sessionState.currentQuestion;

          // Extract difficulty level from question metadata with multiple fallback strategies
          let nextLevel3DifficultyFromQuestion = null;
          if (nextHasLevel3Question) {
            const metadata = sessionState.currentQuestion.metadata;
            nextLevel3DifficultyFromQuestion =
              (metadata?.difficultyLevel as string) ||
              (metadata?.selectedDifficulty as string) ||
              (metadata?.pythonLambdaResponse as Record<string, unknown>)?.difficultyLevel as string ||
              (typeof metadata?.pythonLambdaResponse === 'object' &&
               metadata?.pythonLambdaResponse &&
               (metadata?.pythonLambdaResponse as Record<string, unknown>)?.metadata &&
               ((metadata?.pythonLambdaResponse as Record<string, unknown>)?.metadata as Record<string, unknown>)?.difficultyLevel as string) ||
              null;
          }

          setState(prev => ({
            ...prev,
            currentAtom: sessionState.currentAtom,
            // For Level 1 atoms, don't set a question to ensure user sees question type selection
            currentQuestion: nextIsLevel1 ? null : sessionState.currentQuestion,
            sessionMetrics: sessionState.metrics,
            // CRITICAL: Update allAtoms and currentAtomIndex for real-time progress bar updates
            allAtoms: sessionState.allAtoms || prev.allAtoms,
            currentAtomIndex: sessionState.currentAtomIndex ?? prev.currentAtomIndex,
            isSubmitting: false,
            hasAnswered: false,
            feedback: null,
            userAnswer: '',
            selectedAnswer: '',
            showFlashcardBack: false,
            responseStartTime: Date.now(),
            currentAction: isLevel3FeedbackState ? null : sessionState.nextAction, // Clear Level 3 feedback action
            // For Level 1, always show question type selection
            isWaitingForQuestionTypeSelection: nextIsLevel1 || sessionState.nextAction === 'select_question_type',
            // Proper Level 3 state restoration
            showDifficultySelection: sessionState.nextAction === 'select_difficulty' || (nextIsLevel3 && !nextHasLevel3Question),
            selectedDifficulty: (nextLevel3DifficultyFromQuestion ||
                               (nextHasLevel3Question ? 'medium' : null)) as 'easy' | 'medium' | 'hard' | null,
            pendingProgression: null,
            questionSwapCount: 0 // Reset for new atom (this is correct)
          }));



          console.log('✅ Successfully continued to next atom', {
            atomLevel: sessionState.currentAtom?.currentLevel,
            willShowQuestionTypeSelection: nextIsLevel1,
            hasQuestion: !!sessionState.currentQuestion,
            wasLevel3FeedbackState: isLevel3FeedbackState,
            progressionType: gotProgression ? 'normal' : 'level3-feedback-clear'
          });



        } else {
          // No progression detected - current atom hasn't progressed yet
          // This can happen when user failed but backend hasn't moved to next atom yet
          console.warn('⚠️ No progression detected. Current atom may need completion.');
          
          // Just update the UI state to clear the failure feedback and allow user to continue
          // Check if current atom already has a Level 3 question
          const currentIsLevel3 = (state.currentAtom?.currentLevel ?? 0) === 3;
          const currentHasLevel3Question = currentIsLevel3 && state.currentQuestion;
          const currentLevel3DifficultyFromQuestion = currentHasLevel3Question ? state.currentQuestion?.difficultyLevel : null;

          setState(prev => ({
            ...prev,
            isSubmitting: false,
            hasAnswered: false,
            feedback: null,
            userAnswer: '',
            selectedAnswer: '',
            showFlashcardBack: false,
            responseStartTime: Date.now(),
            currentAction: null,
            pendingProgression: null,
            // For Level 1, reset to question type selection
            isWaitingForQuestionTypeSelection: (state.currentAtom?.currentLevel ?? 0) === 1,
            // For Level 3, only show difficulty selection if no question exists
            showDifficultySelection: currentIsLevel3 && !currentHasLevel3Question,
            selectedDifficulty: currentLevel3DifficultyFromQuestion as 'easy' | 'medium' | 'hard' | null,
            // Preserve swap count when staying on same atom (no progression)
            questionSwapCount: prev.questionSwapCount
          }));
          
          console.log('✅ Reset current atom state to allow continuation');
        }

      } catch (error) {
        console.error('❌ Error continuing to next atom:', error);
        setState(prev => ({
          ...prev,
          error: error instanceof Error ? error.message : 'Failed to continue to next atom',
          isSubmitting: false
        }));
      }
    },

    pauseSession: async () => {
      if (!state.sessionId || !state.currentAtom) return;

      setState(prev => ({ ...prev, isPausing: true }));

      try {
        // Check if this is a successful Level 3 completion
        const isLevel3Success = state.currentAction === 'show_level3_feedback';

        // Check if user failed and should move to next atom before pausing
        // NOTE: Only failure feedback should trigger progression, not success feedback
        const shouldMoveToNextAtom = state.currentAction && (
          state.currentAction === 'show_level1_failure_feedback' ||
          state.currentAction === 'show_level2_failure_feedback'
          // Removed 'show_level3_feedback' because that's SUCCESS feedback, not failure
        );

        console.log('🔄 Pause session analysis:', {
          currentAction: state.currentAction,
          isLevel3Success,
          shouldMoveToNextAtom,
          atomId: state.currentAtom?.atomId
        });

        // Handle Level 3 success case - just pause without trying to submit answers
        if (isLevel3Success) {
          console.log('✅ Level 3 completed successfully, pausing session without answer submission');

          // Clear the current action and proceed directly to pause
          setState(prev => ({
            ...prev,
            currentAction: null,
            feedback: null
          }));

          // Skip the progression logic and go directly to pause API call
        } else if (shouldMoveToNextAtom && state.currentAtom) {
          console.log('🔄 User failed current level, forcing progression to next atom before pause:', {
            currentAction: state.currentAction,
            currentAtomId: state.currentAtom.atomId,
            currentLevel: state.currentAtom.currentLevel
          });
          
          // Get authenticated user ID
          const userId = await getCurrentUserId();

          // FORCE ACTUAL PROGRESSION by submitting a final "skip" answer if no attempts exist
          // This ensures the backend moves to the next atom
          const currentLevel = state.currentAtom.currentLevel || 1;
          let needsProgression = false;
          
          if (currentLevel === 1) {
            const currentAttempts = state.currentAtom.level1Attempts?.length || 0;
            needsProgression = currentAttempts < 3; // Level 1 needs 3 failed attempts
            
            if (needsProgression) {
              console.log(`🔄 Level 1: Need to exhaust ${3 - currentAttempts} more attempts to trigger progression`);
              
              // Submit wrong answers until we exhaust all 3 attempts
              for (let i = currentAttempts; i < 3; i++) {
                try {
                  console.log(`📝 Auto-submitting wrong answer for attempt ${i + 1}/3`);
                  
                  // Generate question if needed
                  if (!state.currentQuestion) {
                    await unifiedReviewService.generateQuestion(state.sessionId, {
                      atomId: state.currentAtom.atomId,
                      level: 1,
                      questionType: 'multiple_choice'
                    });
                  }
                  
                  // Submit wrong answer
                  await unifiedApiService.submitAnswer(
                    state.sessionId,
                    state.currentAtom.atomId,
                    1,
                    'FORCE_PROGRESSION_WRONG_ANSWER',
                    0,
                    userId
                  );
                  
                  console.log(`✅ Submitted wrong answer for attempt ${i + 1}/3`);
                } catch (error) {
                  console.error(`❌ Failed to submit wrong answer for attempt ${i + 1}:`, error);
                }
              }
            }
          } else {
            // Level 2 and 3 only need 1 failed attempt
            const currentAttempts = currentLevel === 2 ?
              (state.currentAtom.level2Attempts?.length || 0) :
              (state.currentAtom.level3Attempts?.length || 0);
            
            needsProgression = currentAttempts === 0; // Need at least 1 failed attempt
            
            if (needsProgression) {
              console.log(`🔄 Level ${currentLevel}: Need to submit 1 failed attempt to trigger progression`);
              
              try {
                // Generate question if needed
                if (!state.currentQuestion) {
                  await unifiedReviewService.generateQuestion(state.sessionId, {
                    atomId: state.currentAtom.atomId,
                    level: currentLevel,
                    questionType: currentLevel === 2 ? 'expression' : 'application'
                  });
                }
                
                // Submit wrong answer
                await unifiedApiService.submitAnswer(
                  state.sessionId,
                  state.currentAtom.atomId,
                  currentLevel,
                  'FORCE_PROGRESSION_WRONG_ANSWER',
                  0,
                  userId
                );
                
                console.log(`✅ Submitted wrong answer for Level ${currentLevel}`);
              } catch (error) {
                console.error(`❌ Failed to submit wrong answer for Level ${currentLevel}:`, error);
              }
            }
          }
          
          // Now get the updated session state after forcing progression
          const sessionState = await unifiedReviewService.getSessionState(state.sessionId);
          console.log('🔄 Session state after forced progression:', {
            newAtomId: sessionState.currentAtom.atomId,
            newLevel: sessionState.currentAtom.currentLevel,
            nextAction: sessionState.nextAction,
            isComplete: sessionState.isSessionComplete
          });
          
          // Check if session is complete
          if (sessionState.isSessionComplete) {
            setState(prev => ({
              ...prev,
              status: 'completed',
              isSubmitting: false
            }));
            return;
          }
          
          // Update state to the progressed atom with proper Level 3 state restoration
          const nextIsLevel3 = sessionState.currentAtom?.currentLevel === 3;
          const nextHasLevel3Question = nextIsLevel3 && sessionState.currentQuestion;
          const nextLevel3DifficultyFromQuestion = nextHasLevel3Question ? sessionState.currentQuestion?.difficultyLevel : null;

          setState(prev => ({
            ...prev,
            currentAtom: sessionState.currentAtom,
            currentQuestion: sessionState.currentQuestion,
            sessionMetrics: sessionState.metrics,
            // CRITICAL: Preserve allAtoms data during pause operations
            allAtoms: sessionState.allAtoms || prev.allAtoms,
            currentAtomIndex: sessionState.currentAtomIndex ?? prev.currentAtomIndex,
            feedback: null,
            hasAnswered: false,
            pendingProgression: null,
            currentAction: null,
            isWaitingForQuestionTypeSelection: sessionState.nextAction === 'select_question_type',
            // Proper Level 3 state restoration
            showDifficultySelection: sessionState.nextAction === 'select_difficulty' || (nextIsLevel3 && !nextHasLevel3Question),
            selectedDifficulty: nextLevel3DifficultyFromQuestion as 'easy' | 'medium' | 'hard' | null,
            responseStartTime: Date.now(),
            questionSwapCount: 0,
            userAnswer: '',
            selectedAnswer: '',
            showFlashcardBack: false
          }));
          
          console.log('✅ Successfully forced progression to next atom before pause');
        }

        // Use the orchestration service pause method
        console.log('📞 Making pause API call...');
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
        console.log('✅ Session paused successfully');

        setState(prev => ({
          ...prev,
          status: 'paused' as const,
          isPausing: false,
          feedback: null
        }));
      } catch (error) {
        console.error('Error pausing session:', error);
        setState(prev => ({
          ...prev,
          error: error instanceof Error ? error.message : 'Failed to pause session',
          isPausing: false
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
        const userId = await getCurrentUserId();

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

        // Always use the full auto-generation skip process
        // This ensures questions and answers are properly generated for all skip scenarios
        console.log('🔄 Starting full auto-generation skip process for all levels and states');

        // For Level 1, we need to exhaust all 3 attempts to trigger progression
        if (state.currentAtom.currentLevel === 1) {
          const currentAttempts = state.currentAtom.level1Attempts?.length || 0;
          const maxAttempts = 3;
          const totalSteps = maxAttempts - currentAttempts;

          console.log(`🔄 Level 1 skip: Current attempts: ${currentAttempts}, Need to generate: ${totalSteps} more attempts`);
          progressCallback?.(0, totalSteps, 'Auto-generating questions and answers...');

          // If we haven't exhausted all attempts, we need to submit wrong answers until we do
          let currentAtomState = state.currentAtom;
          let currentQuestionState = state.currentQuestion;
          let lastResponse: UnifiedSessionResponse | null = null;

          for (let i = currentAttempts; i < maxAttempts; i++) {
            const stepNumber = i - currentAttempts + 1;
            progressCallback?.(stepNumber - 1, totalSteps, `Auto-generating attempt ${stepNumber} of ${totalSteps}...`);

            console.log(`📝 Auto-generating question and answer for attempt ${i + 1}/${maxAttempts}`);

            // Always generate a new question for each skip attempt
            progressCallback?.(stepNumber - 0.7, totalSteps, `Generating question for attempt ${stepNumber}...`);
            console.log('🔄 Generating question for Level 1 skip...');

            try {
              const generateResponse = await unifiedReviewService.generateQuestion(state.sessionId, {
                atomId: currentAtomState.atomId,
                level: 1,
                questionType: 'multiple_choice'
              });
              currentQuestionState = generateResponse.currentQuestion;
              console.log(`✅ Question generated for attempt ${i + 1}`);
            } catch (generateError) {
              console.error(`❌ Failed to generate question for attempt ${i + 1}:`, generateError);
              const errorMessage = generateError instanceof Error ? generateError.message : 'Unknown error';
              throw new Error(`Failed to generate question for skip attempt ${i + 1}: ${errorMessage}`);
            }

            // Submit wrong answer
            progressCallback?.(stepNumber - 0.3, totalSteps, `Submitting auto-generated answer ${stepNumber}...`);

            try {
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
              lastResponse = response;

              // CRITICAL: Since submitAnswer doesn't return complete allAtoms, refresh session state
              if (!response.allAtoms || response.allAtoms.length === 0) {
                try {
                  const sessionState = await unifiedApiService.getSessionState(state.sessionId!);
                  setState(prev => ({
                    ...prev,
                    allAtoms: sessionState.allAtoms || prev.allAtoms,
                    currentAtomIndex: sessionState.currentAtomIndex ?? prev.currentAtomIndex,
                    sessionMetrics: sessionState.metrics || prev.sessionMetrics
                  }));
                } catch (refreshError) {
                  console.error('❌ Failed to refresh session state:', refreshError);
                }
              } else {
                setState(prev => ({
                  ...prev,
                  allAtoms: response.allAtoms,
                  currentAtomIndex: response.currentAtomIndex ?? prev.currentAtomIndex,
                  sessionMetrics: response.metrics || prev.sessionMetrics
                }));
              }

              progressCallback?.(stepNumber, totalSteps, `Auto-generated attempt ${stepNumber} completed`);
            } catch (submitError) {
              console.error(`❌ Failed to submit answer for attempt ${i + 1}:`, submitError);
              const errorMessage = submitError instanceof Error ? submitError.message : 'Unknown error';
              throw new Error(`Failed to submit skip answer for attempt ${i + 1}: ${errorMessage}`);
            }
            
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
                nextAction: lastResponse?.nextAction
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
                    sessionMetrics: lastResponse?.metrics || prev.sessionMetrics,
                    // Enhanced for segmented progress bar
                    allAtoms: lastResponse?.allAtoms || prev.allAtoms,
                    currentAtomIndex: lastResponse?.currentAtomIndex ?? prev.currentAtomIndex,
                    isSubmitting: false,
                    hasAnswered: false,
                    feedback: null,
                    userAnswer: '',
                    selectedAnswer: '',
                    showFlashcardBack: false,
                    responseStartTime: Date.now(),
                    currentAction: lastResponse?.nextAction || null,
                    isWaitingForQuestionTypeSelection: lastResponse?.nextAction === 'select_question_type',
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
                  sessionMetrics: lastResponse?.metrics || prev.sessionMetrics,
                  // Enhanced for segmented progress bar
                  allAtoms: lastResponse?.allAtoms || prev.allAtoms,
                  currentAtomIndex: lastResponse?.currentAtomIndex ?? prev.currentAtomIndex,
                  isSubmitting: false,
                  hasAnswered: false,
                  feedback: null,
                  userAnswer: '',
                  selectedAnswer: '',
                  showFlashcardBack: false,
                  responseStartTime: Date.now(),
                  currentAction: lastResponse?.nextAction || null,
                  isWaitingForQuestionTypeSelection: lastResponse?.nextAction === 'select_question_type',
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

          console.log(`� Level ${currentLevel} skip - current attempts: ${currentAttempts}, will auto-generate 1 question and answer`);
          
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
          
          progressCallback?.(0, 1, 'Auto-generating question and answer...');

          // Always generate a question for skip (even if one exists)
          progressCallback?.(0.2, 1, `Generating question for Level ${state.currentAtom.currentLevel} skip...`);
          console.log(`🔄 Auto-generating question for Level ${state.currentAtom.currentLevel} skip...`);

          try {
            const generateRequest = {
              atomId: state.currentAtom.atomId,
              level: state.currentAtom.currentLevel,
              questionType: state.currentAtom.currentLevel === 2 ? 'expression' : 'application',
              difficulty: state.currentAtom.currentLevel === 3 ? 'medium' as const : undefined
            };

            await unifiedReviewService.generateQuestion(state.sessionId, generateRequest);
            console.log(`✅ Question auto-generated for Level ${state.currentAtom.currentLevel} skip`);
          } catch (generateError) {
            console.error(`❌ Failed to generate question for Level ${state.currentAtom.currentLevel} skip:`, generateError);
            const errorMessage = generateError instanceof Error ? generateError.message : 'Unknown error';
            throw new Error(`Failed to generate question for Level ${state.currentAtom.currentLevel} skip: ${errorMessage}`);
          }

          // Submit wrong answer
          progressCallback?.(0.7, 1, 'Submitting auto-generated answer...');
          const response = await unifiedApiService.submitAnswer(
            state.sessionId,
            state.currentAtom.atomId,
            state.currentAtom.currentLevel,
            'This atom was skipped by the user.',
            0, // responseTimeMs
            userId
          );
          
          progressCallback?.(1, 1, 'Skip completed');

          // CRITICAL: Since submitAnswer doesn't return complete allAtoms, refresh session state
          if (!response.allAtoms || response.allAtoms.length === 0) {
            try {
              const sessionState = await unifiedApiService.getSessionState(state.sessionId!);
              setState(prev => ({
                ...prev,
                allAtoms: sessionState.allAtoms || prev.allAtoms,
                currentAtomIndex: sessionState.currentAtomIndex ?? prev.currentAtomIndex,
                sessionMetrics: sessionState.metrics || prev.sessionMetrics
              }));
            } catch (refreshError) {
              console.error('❌ Failed to refresh session state:', refreshError);
            }
          } else {
            setState(prev => ({
              ...prev,
              allAtoms: response.allAtoms,
              currentAtomIndex: response.currentAtomIndex ?? prev.currentAtomIndex,
              sessionMetrics: response.metrics || prev.sessionMetrics
            }));
          }

          // For Level 2/3, always force progression check like Level 1
          // Check if we actually got progression (moved to next atom or level)
          const gotProgression = response.currentAtom.atomId !== state.currentAtom.atomId ||
                                response.currentAtom.currentLevel !== state.currentAtom.currentLevel;
          
          // Also check if atom is completed but still showing same atom (need to force progression)
          const atomCompleted = response.currentAtom.isCompleted && response.currentAtom.completionStatus === 'completed';
          const needsForceProgression = !gotProgression && atomCompleted && response.nextAction === 'next_question';
          
          console.log('🔍 Level 2/3 Progression check:', {
            originalAtomId: state.currentAtom.atomId,
            newAtomId: response.currentAtom.atomId,
            originalLevel: state.currentAtom.currentLevel,
            newLevel: response.currentAtom.currentLevel,
            gotProgression: gotProgression,
            atomCompleted: atomCompleted,
            needsForceProgression: needsForceProgression,
            nextAction: response.nextAction,
            completionStatus: response.currentAtom.completionStatus
          });
          
          // Force progression if no natural progression OR if atom completed but still same atom
          if (!gotProgression || needsForceProgression) {
            console.warn('⚠️ No progression detected after Level 2/3 skip. Checking for Level 3 feedback action...');

            // Special handling for Level 3 skip - if we get show_level3_feedback OR next_question, automatically progress
            if ((response.nextAction === 'show_level3_feedback' || response.nextAction === 'next_question') && state.currentAtom.currentLevel === 3) {
              console.log('🔄 Level 3 skip detected with nextAction:', response.nextAction, '- automatically progressing to next atom');
              progressCallback?.(0.9, 1, 'Progressing to next atom...');

              // Use the session state to force progression to next atom
              try {
                const sessionState = await unifiedReviewService.getSessionState(state.sessionId);
                console.log('🔄 Level 3 skip - getting session state for progression:', sessionState);

                // Check if session is complete
                if (sessionState.isSessionComplete) {
                  setState(prev => ({
                    ...prev,
                    status: 'completed',
                    isSubmitting: false
                  }));
                  console.log('✅ Level 3 skip completed - session finished');
                  return;
                }

                // Move to next atom with proper state management
                const nextIsLevel1 = sessionState.currentAtom?.currentLevel === 1;
                const nextIsLevel3 = sessionState.currentAtom?.currentLevel === 3;
                const nextHasLevel3Question = nextIsLevel3 && sessionState.currentQuestion;
                const nextLevel3DifficultyFromQuestion = nextHasLevel3Question ? sessionState.currentQuestion.difficultyLevel : null;

                setState(prev => ({
                  ...prev,
                  currentAtom: sessionState.currentAtom,
                  // For Level 1 atoms, don't set a question to ensure user sees question type selection
                  currentQuestion: nextIsLevel1 ? null : sessionState.currentQuestion,
                  sessionMetrics: sessionState.metrics,
                  // CRITICAL: Update allAtoms and currentAtomIndex for real-time progress bar updates
                  allAtoms: sessionState.allAtoms || prev.allAtoms,
                  currentAtomIndex: sessionState.currentAtomIndex ?? prev.currentAtomIndex,
                  feedback: null,
                  hasAnswered: false,
                  userAnswer: '',
                  selectedAnswer: '',
                  showFlashcardBack: false,
                  responseStartTime: Date.now(),
                  // For Level 1, always show question type selection
                  isWaitingForQuestionTypeSelection: nextIsLevel1 || sessionState.nextAction === 'select_question_type',
                  // Proper Level 3 state restoration for next atom
                  showDifficultySelection: nextIsLevel3 && !nextHasLevel3Question,
                  selectedDifficulty: nextLevel3DifficultyFromQuestion as 'easy' | 'medium' | 'hard' | null,
                  questionSwapCount: 0,
                  currentAction: sessionState.nextAction,
                  status: 'active',
                  isSubmitting: false
                }));

                console.log('✅ Skip completed - moved to next atom', {
                  atomLevel: sessionState.currentAtom?.currentLevel,
                  willShowQuestionTypeSelection: nextIsLevel1,
                  hasQuestion: !!sessionState.currentQuestion
                });

                console.log('✅ Level 3 skip completed - moved to next atom');
                return;
              } catch (nextAtomError) {
                console.error('❌ Failed to progress to next atom after Level 3 skip:', nextAtomError);
                // Fall back to the general force progression logic below
              }
            }

            // General force progression logic for other cases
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

              // Otherwise, force progression to next atom with proper state management
              const nextIsLevel1 = sessionState.currentAtom?.currentLevel === 1;
              const nextIsLevel3 = sessionState.currentAtom?.currentLevel === 3;
              const nextHasLevel3Question = nextIsLevel3 && sessionState.currentQuestion;
              const nextLevel3DifficultyFromQuestion = nextHasLevel3Question ? sessionState.currentQuestion.difficultyLevel : null;

              setState(prev => ({
                ...prev,
                currentAtom: sessionState.currentAtom,
                // For Level 1 atoms, don't set a question to ensure user sees question type selection
                currentQuestion: nextIsLevel1 ? null : sessionState.currentQuestion,
                sessionMetrics: sessionState.metrics,
                isSubmitting: false,
                hasAnswered: false,
                feedback: null,
                userAnswer: '',
                selectedAnswer: '',
                showFlashcardBack: false,
                responseStartTime: Date.now(),
                currentAction: sessionState.nextAction,
                // For Level 1, always show question type selection
                isWaitingForQuestionTypeSelection: nextIsLevel1 || sessionState.nextAction === 'select_question_type',
                // Proper Level 3 state restoration
                showDifficultySelection: nextIsLevel3 && !nextHasLevel3Question,
                selectedDifficulty: nextLevel3DifficultyFromQuestion as 'easy' | 'medium' | 'hard' | null,
                // Reset swap count for new atom
                questionSwapCount: 0
              }));

              console.log('✅ Force progression completed - moved to next atom', {
                atomLevel: sessionState.currentAtom?.currentLevel,
                willShowQuestionTypeSelection: nextIsLevel1,
                hasQuestion: !!sessionState.currentQuestion
              });

            } catch (forceError) {
              console.error('❌ Error forcing progression:', forceError);
              // Fall back to normal state update with proper state management
              const fallbackIsLevel1 = response.currentAtom?.currentLevel === 1;
              const fallbackIsLevel3 = response.currentAtom?.currentLevel === 3;
              const fallbackHasLevel3Question = fallbackIsLevel3 && response.currentQuestion;
              const fallbackLevel3DifficultyFromQuestion = fallbackHasLevel3Question ? response.currentQuestion?.difficultyLevel : null;

              setState(prev => ({
                ...prev,
                currentAtom: response.currentAtom,
                // For Level 1 atoms, don't set a question to ensure user sees question type selection
                currentQuestion: fallbackIsLevel1 ? null : response.currentQuestion,
                sessionMetrics: response.metrics,
                // Enhanced for segmented progress bar
                allAtoms: response.allAtoms || prev.allAtoms,
                currentAtomIndex: response.currentAtomIndex ?? prev.currentAtomIndex,
                isSubmitting: false,
                hasAnswered: false,
                feedback: null,
                userAnswer: '',
                selectedAnswer: '',
                showFlashcardBack: false,
                responseStartTime: Date.now(),
                currentAction: response.nextAction,
                // For Level 1, always show question type selection
                isWaitingForQuestionTypeSelection: fallbackIsLevel1 || response.nextAction === 'select_question_type',
                // Proper Level 3 state restoration
                showDifficultySelection: fallbackIsLevel3 && !fallbackHasLevel3Question,
                selectedDifficulty: fallbackLevel3DifficultyFromQuestion as 'easy' | 'medium' | 'hard' | null,
                // Reset swap count for new atom
                questionSwapCount: 0
              }));
            }
          } else {
            // Normal progression detected with proper state management
            const normalIsLevel1 = response.currentAtom?.currentLevel === 1;
            const normalIsLevel3 = response.currentAtom?.currentLevel === 3;
            const normalHasLevel3Question = normalIsLevel3 && response.currentQuestion;
            const normalLevel3DifficultyFromQuestion = normalHasLevel3Question ? response.currentQuestion?.difficultyLevel : null;

            setState(prev => ({
              ...prev,
              currentAtom: response.currentAtom,
              // For Level 1 atoms, don't set a question to ensure user sees question type selection
              currentQuestion: normalIsLevel1 ? null : response.currentQuestion,
              sessionMetrics: response.metrics,
              // Enhanced for segmented progress bar
              allAtoms: response.allAtoms || prev.allAtoms,
              currentAtomIndex: response.currentAtomIndex ?? prev.currentAtomIndex,
              isSubmitting: false,
              hasAnswered: false,
              feedback: null,
              userAnswer: '',
              selectedAnswer: '',
              showFlashcardBack: false,
              responseStartTime: Date.now(),
              currentAction: response.nextAction,
              // For Level 1, always show question type selection
              isWaitingForQuestionTypeSelection: normalIsLevel1 || response.nextAction === 'select_question_type',
              // Proper Level 3 state restoration
              showDifficultySelection: normalIsLevel3 && !normalHasLevel3Question,
              selectedDifficulty: normalLevel3DifficultyFromQuestion as 'easy' | 'medium' | 'hard' | null,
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
