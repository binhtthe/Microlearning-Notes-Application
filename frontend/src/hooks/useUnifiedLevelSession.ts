import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { unifiedReviewService } from '@/services/unifiedReviewService';
import { getCurrentUserId } from '@/utils/auth';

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
    correctAnswer: string;
    options?: string[];
    hint?: string;
    explanation?: string;
    front?: string; // For flashcards
    back?: string;  // For flashcards
  } | null;
  hasAnswered: boolean;
  feedback: string | null;
  
  // Progress state
  currentAttempt: number;
  maxAttempts: number;
  hasCorrectAnswer: boolean;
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
    hasCorrectAnswer: false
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
      const questionData = questionResponse.questionData || questionResponse;

      updateState({
        currentQuestion: {
          questionType: questionData.questionType,
          questionText: questionData.questionText,
          correctAnswer: questionData.correctAnswer,
          options: questionData.options || [],
          hint: questionData.hint,
          explanation: questionData.explanation,
          front: questionData.front,
          back: questionData.back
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

      updateState({
        hasAnswered: true,
        feedback: submissionResponse.feedback,
        hasCorrectAnswer: submissionResponse.isCorrect,
        currentAttempt: state.currentAttempt + 1,
        isLoading: false
      });

      console.log(`✅ Level ${state.currentLevel} response submitted:`, {
        isCorrect: submissionResponse.isCorrect,
        nextAction: submissionResponse.nextAction
      });

      return submissionResponse;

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

  return {
    state,
    updateState,
    initializeUnifiedLevelSession,
    getNextQuestion,
    submitResponse,
    backToUnifiedSession,
    getNextAtomRecommendation
  };
}
