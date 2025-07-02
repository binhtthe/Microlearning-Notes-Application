import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { unifiedReviewService } from '@/services/unifiedReviewService';
import { generateFeedbackMessage } from '@/utils/level1AnswerChecker';
import type { Level2FeedbackData } from '@/types/level2Session';

interface QuestionData {
  questionType: string;
  questionText: string;
  question: string;
  correctAnswer: string;
  options?: string[];
  hint?: string;
  explanation?: string;
  guidance?: string;
  front?: string;
  back?: string;
  pairs?: Array<{ term: string; description: string }>;
}

export interface UnifiedLevelSessionState {
  // Session state
  sessionId: string | null;
  atomId: string | null;
  currentLevel: number | null;
  isLoading: boolean;
  error: string | null;

  // Atom data
  atomData: {
    atomId: string;
    title: string;
    content: string;
    currentReviewLevel: number;
    progressionStatus: string;
    canProgress: boolean;
  } | null;

  // Question state
  currentQuestion: {
    questionType: string;
    questionText: string;
    question: string;
    correctAnswer: string;
    options?: string[];
    hint?: string;
    explanation?: string;
    front?: string; // For flashcards
    back?: string;  // For flashcards
    pairs?: Array<{ term: string; description: string }>; // For matching questions
  } | null;
  hasAnswered: boolean;
  feedback: Level2FeedbackData | null;

  // Progress state
  currentAttempt: number;
  maxAttempts: number;
  hasCorrectAnswer: boolean;

  // Level 1 specific state for question type selection
  selectedQuestionType: string | null;
  questionTypesLocked: boolean;

  // Level 2 specific state
  userAnswer: string;
  showContentPreview: boolean;
  contentPreviewTimeLeft: number;
  canStartTyping: boolean;
  previewPhase: 'showing' | 'waiting' | 'ready' | 'completed';
  showFeedback: boolean;
  showNextButton: boolean;
  isSubmitting: boolean;
  questionStartTime: number;
}

export function useUnifiedLevelSession() {
  const router = useRouter();

  const [state, setState] = useState<UnifiedLevelSessionState>({
    sessionId: null,
    atomId: null,
    currentLevel: null,
    isLoading: false,
    error: null,
    atomData: null,
    currentQuestion: null,
    hasAnswered: false,
    feedback: null,
    currentAttempt: 1,
    maxAttempts: 3,
    hasCorrectAnswer: false,
    selectedQuestionType: null,
    questionTypesLocked: false,
    userAnswer: '',
    showContentPreview: false,
    contentPreviewTimeLeft: 8,
    canStartTyping: false,
    previewPhase: 'showing',
    showFeedback: false,
    showNextButton: false,
    isSubmitting: false,
    questionStartTime: 0
  });

  const updateState = useCallback((updates: Partial<UnifiedLevelSessionState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  // Initialize unified session for a specific level and atom
  const initializeUnifiedLevelSession = useCallback(async (
    sessionId: string,
    atomId: string,
    level: number
  ) => {
    try {
      updateState({ isLoading: true, error: null });

      console.log(`🎯 Initializing unified Level ${level} session:`, { sessionId, atomId });

      // Get unified session data
      const sessionData = await unifiedReviewService.getUnifiedSession(sessionId);
      
      // Find the specific atom in the session
      const atom = sessionData.atoms.find(a => a.atomId === atomId);
      if (!atom) {
        throw new Error(`Atom ${atomId} not found in unified session`);
      }

      // Get atom progression to verify level
      const progression = await unifiedReviewService.getAtomProgression(atomId);
      
      if (progression.currentReviewLevel !== level) {
        console.warn(`⚠️ Level mismatch: Expected ${level}, got ${progression.currentReviewLevel}`);
      }

      updateState({
        sessionId,
        atomId,
        currentLevel: level,
        atomData: {
          atomId: atom.atomId,
          title: atom.title,
          content: atom.content,
          currentReviewLevel: progression.currentReviewLevel,
          progressionStatus: progression.progressionStatus,
          canProgress: progression.canProgress
        },
        isLoading: false
      });

      console.log(`✅ Unified Level ${level} session initialized for atom:`, atom.title);

    } catch (error) {
      console.error(`❌ Error initializing unified Level ${level} session:`, error);
      updateState({
        error: error instanceof Error ? error.message : 'Failed to initialize session',
        isLoading: false
      });
    }
  }, [updateState]);

  // Get next question for the current level
  const getNextQuestion = useCallback(async () => {
    console.log('[getNextQuestion] state.sessionId:', state.sessionId, 'state.atomId:', state.atomId, 'isLoading:', state.isLoading);
    if (state.isLoading) {
      console.warn('[getNextQuestion] Called while isLoading is true. Skipping.');
      return;
    }
    if (!state.sessionId || !state.atomId) {
      console.error('❌ No session ID or atom ID available for question generation');
      return;
    }

    try {
      updateState({ isLoading: true, error: null });

      console.log(`🎯 Getting Level ${state.currentLevel} question for atom:`, state.atomId);

      const questionResponse = await unifiedReviewService.getNextQuestion(
        state.sessionId,
        state.atomId
      );

      // Extract question data from the unified response
      let questionData = questionResponse.questionData || questionResponse;
      // If Level 3, use level3Question.question if present
      if (
        state.currentLevel === 3 &&
        typeof questionResponse.level3Question === 'object' &&
        questionResponse.level3Question !== null &&
        'question' in questionResponse.level3Question &&
        questionResponse.level3Question.question
      ) {
        const q = questionResponse.level3Question.question as any;
        questionData = {
          questionType: typeof q.questionType === 'string' ? q.questionType : 'application',
          questionText: typeof q.scenario === 'string' ? q.scenario : '',
          correctAnswer: typeof q.correctAnswer === 'string' ? q.correctAnswer : '',
          options: Array.isArray(q.options) ? q.options : [],
          hint: Array.isArray(q.hints) && q.hints.length > 0 ? q.hints[0] : '',
          explanation: typeof q.task === 'string' ? q.task : '',
          front: typeof q.front === 'string' ? q.front : '',
          back: typeof q.back === 'string' ? q.back : '',
          pairs: Array.isArray(q.pairs) ? q.pairs : []
        };
        console.log('[UnifiedLevelSession] Using level3Question.question for Level 3:', questionData);
      } else {
        console.log('[UnifiedLevelSession] Using questionData:', questionData);
      }
      const typedQuestionData = questionData as QuestionData;

      updateState({
        currentQuestion: {
          questionType: typedQuestionData?.questionType || 'multiple_choice',
          questionText: typedQuestionData?.questionText || typedQuestionData?.question || '',
          question: typedQuestionData?.questionText || typedQuestionData?.question || '',
          correctAnswer: typedQuestionData?.correctAnswer || '',
          options: typedQuestionData?.options || [],
          hint: typedQuestionData?.hint || '',
          explanation: typedQuestionData?.explanation || typedQuestionData?.guidance || '',
          front: typedQuestionData?.front || '',
          back: typedQuestionData?.back || '',
          pairs: typedQuestionData?.pairs || []
        },
        hasAnswered: false,
        feedback: null,
        isLoading: false
      });

      console.log(`✅ Level ${state.currentLevel} question generated:`, questionData);

    } catch (error) {
      console.error(`❌ Error getting Level ${state.currentLevel} question:`, error);
      updateState({
        error: error instanceof Error ? error.message : 'Failed to get question',
        isLoading: false
      });
    }
  }, [state.sessionId, state.atomId, state.currentLevel, updateState]);

  // Submit response for the current level
  const submitResponse = useCallback(async (userAnswer: string, responseTimeMs: number, usedHint: boolean = false) => {
    if (!state.sessionId || !state.atomId || !state.currentLevel) {
      console.error('❌ No session data available for response submission');
      return;
    }

    try {
      updateState({ isLoading: true, error: null });

      console.log(`🎯 Submitting Level ${state.currentLevel} response for atom:`, state.atomId);

      const submissionResponse = await unifiedReviewService.submitResponse(state.sessionId, {
        atomId: state.atomId,
        reviewLevel: state.currentLevel,
        userAnswer,
        responseTimeMs,
        usedHint
      });

      let feedbackObj: Level2FeedbackData;
      if (typeof submissionResponse.feedback === 'object' && submissionResponse.feedback !== null) {
        feedbackObj = submissionResponse.feedback;
      } else {
        feedbackObj = {
          isCorrect: submissionResponse.isCorrect || false,
          score: submissionResponse.score || 0,
          feedback: typeof submissionResponse.feedback === 'string' ? submissionResponse.feedback : '',
          detailedFeedback: typeof submissionResponse.feedback === 'string' ? submissionResponse.feedback : '',
          evaluationLevel: '',
          semanticSimilarity: 0,
          conceptCoverage: 0,
          identifiedConcepts: [],
          missingConcepts: [],
          nextAction: submissionResponse.nextAction || '',
          shouldUnlockLevel3: false,
          performance: {
            averageScore: 0,
            averageResponseTime: 0,
            conceptMasteryRate: 0,
            improvementTrend: ''
          }
        };
      }
      updateState({
        hasAnswered: true,
        feedback: feedbackObj,
        showFeedback: true,
        showNextButton: submissionResponse.isCorrect || submissionResponse.nextAction === 'continue',
        hasCorrectAnswer: submissionResponse.isCorrect,
        isSubmitting: false,
        currentAttempt: submissionResponse.currentAttempt ?? state.currentAttempt,
        maxAttempts: submissionResponse.maxAttempts ?? state.maxAttempts,
        questionTypesLocked: submissionResponse.isCorrect || ((submissionResponse.currentAttempt ?? state.currentAttempt) >= (submissionResponse.maxAttempts ?? state.maxAttempts))
      });

      console.log(`✅ Level ${state.currentLevel} response submitted:`, {
        isCorrect: submissionResponse.isCorrect,
        nextAction: submissionResponse.nextAction
      });

      return feedbackObj;

    } catch (error) {
      console.error(`❌ Error submitting Level ${state.currentLevel} response:`, error);
      updateState({
        error: error instanceof Error ? error.message : 'Failed to submit response',
        isLoading: false
      });
      return null;
    }
  }, [state.sessionId, state.atomId, state.currentLevel, state.currentAttempt, updateState]);

  // Navigate back to unified session
  const backToUnifiedSession = useCallback(() => {
    if (state.sessionId) {
      router.push(`/review/session/unified?sessionId=${state.sessionId}`);
    } else {
      router.push('/review/atomDueReview');
    }
  }, [state.sessionId, router]);

  // Get next atom recommendation
  const getNextAtomRecommendation = useCallback(async () => {
    if (!state.sessionId || !state.atomId) {
      console.error('❌ No session data available for next atom recommendation');
      return null;
    }

    try {
      const recommendation = await unifiedReviewService.getNextAtomRecommendation(
        state.sessionId,
        state.atomId
      );

      console.log('🎯 Next atom recommendation:', recommendation);
      return recommendation;

    } catch (error) {
      console.error('❌ Error getting next atom recommendation:', error);
      return null;
    }
  }, [state.sessionId, state.atomId]);

  // Handle question type selection for Level 1
  const handleQuestionTypeSelect = useCallback(async (questionType: string) => {
    if (state.currentLevel !== 1) {
      console.warn('⚠️ Question type selection is only available for Level 1');
      return;
    }

    try {
      updateState({
        selectedQuestionType: questionType,
        questionTypesLocked: true,
        isLoading: true,
        error: null,
        currentQuestion: null,
        hasAnswered: false,
        feedback: null
      });

      console.log(`🎯 Selected question type: ${questionType} for Level 1`);

      // Generate question with specific type inline to avoid dependency issues
      if (!state.sessionId || !state.atomId) {
        console.error('❌ No session ID or atom ID available for question generation');
        return;
      }

      const questionResponse = await unifiedReviewService.getNextQuestionWithType(
        state.sessionId,
        state.atomId,
        questionType
      );

      // Extract question data from the unified response
      const questionData = questionResponse.questionData || questionResponse;
      const typedQuestionData = questionData as QuestionData;

      updateState({
        currentQuestion: {
          questionType: typedQuestionData?.questionType || 'multiple_choice',
          questionText: typedQuestionData?.questionText || typedQuestionData?.question || '',
          question: typedQuestionData?.questionText || typedQuestionData?.question || '',
          correctAnswer: typedQuestionData?.correctAnswer || '',
          options: typedQuestionData?.options || [],
          hint: typedQuestionData?.hint || '',
          explanation: typedQuestionData?.explanation || typedQuestionData?.guidance || '',
          front: typedQuestionData?.front || '',
          back: typedQuestionData?.back || '',
          pairs: typedQuestionData?.pairs || []
        },
        hasAnswered: false,
        feedback: null,
        isLoading: false
      });

    } catch (error) {
      console.error('❌ Error selecting question type:', error);
      updateState({
        error: error instanceof Error ? error.message : 'Failed to select question type',
        isLoading: false,
        questionTypesLocked: false
      });
    }
  }, [state.currentLevel, state.sessionId, state.atomId, updateState]);

  // Get next question with specific type for Level 1
  const getNextQuestionWithType = useCallback(async (questionType?: string) => {
    if (!state.sessionId || !state.atomId) {
      console.error('❌ No session ID or atom ID available for question generation');
      return;
    }

    try {
      updateState({ isLoading: true, error: null });

      console.log(`🎯 Getting Level ${state.currentLevel} question for atom:`, state.atomId, questionType ? `with type: ${questionType}` : '');

      // For Level 1, we can pass the question type preference
      const questionResponse = questionType
        ? await unifiedReviewService.getNextQuestionWithType(
            state.sessionId,
            state.atomId,
            questionType
          )
        : await unifiedReviewService.getNextQuestion(
            state.sessionId,
            state.atomId
          );

      // Extract question data from the unified response
      const questionData = questionResponse.questionData || questionResponse;

      const typedQuestionData2 = questionData as QuestionData;

      updateState({
        currentQuestion: {
          questionType: typedQuestionData2?.questionType || 'multiple_choice',
          questionText: typedQuestionData2?.questionText || typedQuestionData2?.question || '',
          question: typedQuestionData2?.questionText || typedQuestionData2?.question || '',
          correctAnswer: typedQuestionData2?.correctAnswer || '',
          options: typedQuestionData2?.options || [],
          hint: typedQuestionData2?.hint || '',
          explanation: typedQuestionData2?.explanation || typedQuestionData2?.guidance || '',
          front: typedQuestionData2?.front || '',
          back: typedQuestionData2?.back || '',
          pairs: typedQuestionData2?.pairs || []
        },
        hasAnswered: false,
        feedback: null,
        isLoading: false
      });

      console.log(`✅ Level ${state.currentLevel} question generated:`, questionData);

    } catch (error) {
      console.error(`❌ Error getting Level ${state.currentLevel} question:`, error);
      updateState({
        error: error instanceof Error ? error.message : 'Failed to get question',
        isLoading: false
      });
    }
  }, [state.sessionId, state.atomId, state.currentLevel, updateState]);

  // Load Level 2 question
  const loadLevel2Question = useCallback(async () => {
    if (state.currentLevel !== 2 || !state.sessionId || !state.atomId) return;
    updateState({ isLoading: true });
    try {
      const questionResponse = await unifiedReviewService.getNextQuestion(state.sessionId, state.atomId);
      const typedQuestionData = (questionResponse.questionData || questionResponse) ?? {};
      const tqd: any = typedQuestionData;
      updateState({
        currentQuestion: {
          questionType: 'free_text',
          questionText: typeof tqd.questionText === 'string' ? tqd.questionText : (typeof tqd.question === 'string' ? tqd.question : ''),
          question: typeof tqd.questionText === 'string' ? tqd.questionText : (typeof tqd.question === 'string' ? tqd.question : ''),
          correctAnswer: typeof tqd.correctAnswer === 'string' ? tqd.correctAnswer : '',
          options: Array.isArray(tqd.options) ? tqd.options : [],
          hint: typeof tqd.hint === 'string' ? tqd.hint : '',
          explanation: typeof tqd.explanation === 'string' ? tqd.explanation : (typeof tqd.guidance === 'string' ? tqd.guidance : ''),
          front: typeof tqd.front === 'string' ? tqd.front : '',
          back: typeof tqd.back === 'string' ? tqd.back : '',
          pairs: Array.isArray(tqd.pairs) ? tqd.pairs : []
        },
        userAnswer: '',
        hasAnswered: false,
        feedback: null,
        showFeedback: false,
        showNextButton: false,
        isSubmitting: false,
        isLoading: false,
        showContentPreview: true,
        contentPreviewTimeLeft: 8,
        canStartTyping: false,
        previewPhase: 'showing',
        questionStartTime: Date.now(),
      });
      // Start content preview timer
      startContentPreview();
    } catch (error) {
      updateState({ isLoading: false, error: error instanceof Error ? error.message : 'Failed to load question' });
    }
  }, [state.currentLevel, state.sessionId, state.atomId, updateState]);

  // Logic content preview timer for Level 2
  const startContentPreview = useCallback(() => {
    let previewTime = 8;
    let waitTime = 3;
    updateState({ previewPhase: 'showing', showContentPreview: true, contentPreviewTimeLeft: previewTime, canStartTyping: false });
    const previewInterval = setInterval(() => {
      previewTime--;
      updateState({ contentPreviewTimeLeft: previewTime });
      if (previewTime <= 0) {
        clearInterval(previewInterval);
        updateState({ previewPhase: 'waiting', showContentPreview: false, contentPreviewTimeLeft: waitTime });
        const waitInterval = setInterval(() => {
          waitTime--;
          updateState({ contentPreviewTimeLeft: waitTime });
          if (waitTime <= 0) {
            clearInterval(waitInterval);
            updateState({ previewPhase: 'ready', canStartTyping: true, contentPreviewTimeLeft: 0 });
          }
        }, 1000);
      }
    }, 1000);
  }, [updateState]);

  // Handler input answer for Level 2
  const handleLevel2AnswerChange = useCallback((answer: string) => {
    if (state.currentLevel !== 2) return;
    updateState({ userAnswer: answer });
  }, [state.currentLevel, updateState]);

  // Submit response for Level 2
  const submitLevel2Response = useCallback(async () => {
    if (state.currentLevel !== 2 || !state.sessionId || !state.atomId || !state.currentQuestion) return;
    updateState({ isSubmitting: true });
    try {
      const responseTime = Date.now() - state.questionStartTime;
      const submissionResponse = await unifiedReviewService.submitResponse(state.sessionId, {
        atomId: state.atomId,
        reviewLevel: 2,
        userAnswer: state.userAnswer,
        responseTimeMs: responseTime,
        usedHint: false,
      });
      let feedbackObj: Level2FeedbackData;
      if (typeof submissionResponse.feedback === 'object' && submissionResponse.feedback !== null) {
        feedbackObj = submissionResponse.feedback;
      } else {
        feedbackObj = {
          isCorrect: submissionResponse.isCorrect || false,
          score: submissionResponse.score || 0,
          feedback: typeof submissionResponse.feedback === 'string' ? submissionResponse.feedback : '',
          detailedFeedback: typeof submissionResponse.feedback === 'string' ? submissionResponse.feedback : '',
          evaluationLevel: '',
          semanticSimilarity: 0,
          conceptCoverage: 0,
          identifiedConcepts: [],
          missingConcepts: [],
          nextAction: submissionResponse.nextAction || '',
          shouldUnlockLevel3: false,
          performance: {
            averageScore: 0,
            averageResponseTime: 0,
            conceptMasteryRate: 0,
            improvementTrend: ''
          }
        };
      }
      updateState({
        hasAnswered: true,
        feedback: feedbackObj,
        showFeedback: true,
        showNextButton: submissionResponse.isCorrect || submissionResponse.nextAction === 'continue',
        hasCorrectAnswer: submissionResponse.isCorrect,
        isSubmitting: false,
      });
      return feedbackObj;
    } catch (error) {
      updateState({ isSubmitting: false, error: error instanceof Error ? error.message : 'Failed to submit response' });
      return null;
    }
  }, [state.currentLevel, state.sessionId, state.atomId, state.currentQuestion, state.userAnswer, state.questionStartTime, updateState]);

  return {
    state,
    updateState,
    initializeUnifiedLevelSession,
    getNextQuestion,
    getNextQuestionWithType,
    handleQuestionTypeSelect,
    submitResponse,
    backToUnifiedSession,
    getNextAtomRecommendation,
    loadLevel2Question,
    handleLevel2AnswerChange,
    submitLevel2Response
  };
}
