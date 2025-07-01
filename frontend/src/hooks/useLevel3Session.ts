'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getCurrentUserId } from '@/utils/auth';
import { unifiedReviewService } from '@/services/unifiedReviewService';
import {
  level3ApiService,
  StartLevel3SessionResponse,
  AtomForLevel3Review,
  Level3QuestionResponse,
  Level3FeedbackData
} from '@/services/level3ApiService';

// Level 3 Session State Interface
export interface Level3SessionState {
  // Session state
  sessionId: string | null;
  sessionData: StartLevel3SessionResponse | null;
  currentAtom: AtomForLevel3Review | null;
  isLoading: boolean;
  error: string | null;

  // Question state
  currentQuestion: Level3QuestionResponse | null;
  userResponse: string;
  hasAnswered: boolean;
  feedback: Level3FeedbackData | null;
  showFeedback: boolean;
  questionStartTime: number;
  isSubmitting: boolean;

  // Progress state
  currentAttempt: number;
  maxAttempts: number;
  hasCorrectAnswer: boolean;
  sessionComplete: boolean;

  // UI state
  showContentPreview: boolean;
  contentPreviewTimeLeft: number;
  canStartTyping: boolean;
  previewPhase: 'preview' | 'wait' | 'ready';

  // Failure choice state (like Level 1 and Level 2)
  showFailureChoice: boolean;
  currentAtomForChoice: AtomForLevel3Review | null;
}

const initialState: Level3SessionState = {
  sessionId: null,
  sessionData: null,
  currentAtom: null,
  isLoading: false,
  error: null,
  currentQuestion: null,
  userResponse: '',
  hasAnswered: false,
  feedback: null,
  showFeedback: false,
  questionStartTime: 0,
  isSubmitting: false,
  currentAttempt: 1,
  maxAttempts: 2, // Level 3 allows fewer attempts due to complexity
  hasCorrectAnswer: false,
  sessionComplete: false,
  showContentPreview: true,
  contentPreviewTimeLeft: 8,
  canStartTyping: false,
  previewPhase: 'preview',
  showFailureChoice: false,
  currentAtomForChoice: null,
};

const AUTO_CLEAR_TIMEOUT = 5000;

export function useLevel3Session() {
  const [state, setState] = useState<Level3SessionState>(initialState);
  const router = useRouter();

  const updateState = useCallback((updates: Partial<Level3SessionState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  // Content preview timer effect
  useEffect(() => {
    if (!state.showContentPreview || state.previewPhase === 'ready') return;

    const timer = setInterval(() => {
      setState(prev => {
        const newTimeLeft = prev.contentPreviewTimeLeft - 1;

        if (newTimeLeft <= 0) {
          if (prev.previewPhase === 'preview') {
            // Switch to wait phase
            return {
              ...prev,
              previewPhase: 'wait',
              contentPreviewTimeLeft: 3,
              showContentPreview: false
            };
          } else if (prev.previewPhase === 'wait') {
            // Switch to ready phase
            return {
              ...prev,
              previewPhase: 'ready',
              contentPreviewTimeLeft: 0,
              canStartTyping: true,
              showContentPreview: false
            };
          }
        }

        return {
          ...prev,
          contentPreviewTimeLeft: newTimeLeft
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [state.showContentPreview, state.previewPhase]);

  // Initialize session
  const initializeSession = useCallback(async (sessionId: string): Promise<string> => {
    try {
      updateState({ isLoading: true, error: null });

      console.log('🔄 Initializing Level 3 session:', sessionId);
      const sessionResponse = await level3ApiService.getSession(sessionId);

      updateState({
        sessionId: sessionResponse.sessionId,
        sessionData: sessionResponse
      });

      console.log('✅ Level 3 session initialized:', sessionResponse);
      return sessionResponse.sessionId;
    } catch (err) {
      console.error('Failed to initialize Level 3 session:', err);
      updateState({
        error: err instanceof Error ? err.message : 'Failed to initialize session'
      });
      throw err;
    } finally {
      updateState({ isLoading: false });
    }
  }, [updateState]);

  // Load question for specific atom
  const loadQuestion = useCallback(async (atomId: string, sessionId: string) => {
    try {
      updateState({ isLoading: true, error: null });

      console.log('📝 Loading Level 3 question for atom:', atomId);
      const questionResponse = await level3ApiService.getQuestion(sessionId, atomId);

      // Find the atom in session data
      const atom = state.sessionData?.atomsToReview.find(a => a.atomId === atomId);
      
      updateState({
        currentAtom: atom || null,
        currentQuestion: {
          question: questionResponse.question,
          atomId: questionResponse.atomId,
          atomTitle: questionResponse.atomTitle,
          atomContent: questionResponse.atomContent,
          context: questionResponse.usedContext,
          showHint: false,
          guidance: '',
          metadata: questionResponse.metadata
        },
        questionStartTime: Date.now(),
        showContentPreview: true,
        contentPreviewTimeLeft: 8,
        canStartTyping: false,
        previewPhase: 'preview',
        userResponse: '',
        hasAnswered: false,
        showFeedback: false,
        feedback: null
      });

      console.log('✅ Level 3 question loaded:', questionResponse);
    } catch (err) {
      console.error('Failed to load Level 3 question:', err);
      updateState({
        error: err instanceof Error ? err.message : 'Failed to load question'
      });
      setTimeout(() => updateState({ error: null }), AUTO_CLEAR_TIMEOUT);
    } finally {
      updateState({ isLoading: false });
    }
  }, [state.sessionData, updateState]);

  // Handle response change
  const handleResponseChange = useCallback((response: string) => {
    updateState({ userResponse: response });
  }, [updateState]);

  // Submit response
  const submitResponse = useCallback(async () => {
    if (!state.currentQuestion || !state.sessionId || !state.userResponse.trim()) {
      return;
    }

    try {
      updateState({ isSubmitting: true, error: null });

      const timeSpent = Math.round((Date.now() - state.questionStartTime) / 1000);

      console.log('📤 Submitting Level 3 response');
      const feedback = await level3ApiService.submitResponse({
        sessionId: state.sessionId,
        atomId: state.currentQuestion.atomId,
        questionId: state.currentQuestion.question.questionId,
        userResponse: state.userResponse,
        timeSpent
        // Level 3 is single-attempt only - no attempt number needed
      });

      updateState({
        feedback,
        showFeedback: true,
        hasAnswered: true,
        hasCorrectAnswer: feedback.hasAchievedMastery
      });

      console.log('✅ Level 3 feedback received:', feedback);
    } catch (err) {
      console.error('Failed to submit Level 3 response:', err);
      updateState({
        error: err instanceof Error ? err.message : 'Failed to submit response'
      });
      setTimeout(() => updateState({ error: null }), AUTO_CLEAR_TIMEOUT);
    } finally {
      updateState({ isSubmitting: false });
    }
  }, [state.currentQuestion, state.sessionId, state.userResponse, state.questionStartTime, state.currentAttempt, updateState]);

  // Handle next action based on feedback
  const handleNext = useCallback(async () => {
    if (!state.feedback || !state.currentAtom?.atomId) return;

    const nextAction = state.feedback.nextAction;

    try {
      updateState({ isLoading: true });

      // Get atom progression to determine next level
      const progression = await unifiedReviewService.getAtomProgression(state.currentAtom.atomId);

      console.log('🎯 Atom progression after Level 3 completion:', progression);

      // Route based on progression status
      if (progression.progressionStatus === 'AllLevelsCompleted') {
        // Atom achieved mastery - all levels completed
        console.log('✅ Level 3 completed with mastery - all levels done!');
        router.push(`/review/session/unified?sessionId=${state.sessionId}`);
      } else if (progression.progressionStatus === 'WaitingForRetry') {
        // Atom failed Level 3 - show user choice
        console.log('❌ Level 3 failed, showing user choice');
        updateState({
          showFailureChoice: true,
          currentAtomForChoice: state.currentAtom,
          isLoading: false
        });
      } else if (progression.progressionStatus === 'ReadyForNextLevel') {
        // This shouldn't happen at Level 3, but handle gracefully
        console.log('🔄 Level 3 progression indicates ready for next level (unexpected)');
        router.push(`/review/session/unified?sessionId=${state.sessionId}`);
      } else {
        // Default: back to review
        console.log('🔄 Level 3 continuing to review');
        router.push('/review');
      }
    } catch (error) {
      console.error('Error getting atom progression:', error);
      // Fallback based on original next action
      if (nextAction === 'level_3_completed_mastery_achieved') {
        router.push(`/review/session/unified?sessionId=${state.sessionId}`);
      } else {
        router.push('/review');
      }
    } finally {
      updateState({ isLoading: false });
    }
  }, [state.feedback, state.sessionId, state.currentAtom, router, updateState]);

  // Handle failure choice (like Level 1 and Level 2)
  const handleFailureChoice = useCallback((choice: 'back_to_home' | 'continue_next_atom') => {
    if (choice === 'continue_next_atom') {
      // Continue to next atom or complete session
      console.log('👤 User chose to continue after Level 3 failure');
      // For now, go back to review - could implement next atom logic
      router.push('/review');
    } else {
      // Go back to home/review
      console.log('🏠 User chose to go back to home after Level 3 failure');
      router.push('/review');
    }
  }, [router]);

  // Handle back to review
  const handleBackToReview = useCallback(() => {
    router.push('/review');
  }, [router]);

  // Handle session complete
  const handleSessionComplete = useCallback(async () => {
    if (!state.sessionId) return;

    try {
      updateState({ isLoading: true });
      
      // End the session
      await level3ApiService.endSession(state.sessionId, getCurrentUserId(), 'completed');
      
      updateState({ sessionComplete: true });
      
      // Navigate back to review
      router.push('/review');
    } catch (err) {
      console.error('Failed to complete Level 3 session:', err);
      updateState({
        error: err instanceof Error ? err.message : 'Failed to complete session'
      });
    } finally {
      updateState({ isLoading: false });
    }
  }, [state.sessionId, updateState, router]);

  return {
    state,
    actions: {
      initializeSession,
      loadQuestion,
      handleResponseChange,
      submitResponse,
      handleNext,
      handleFailureChoice,
      handleBackToReview,
      handleSessionComplete
    }
  };
}
