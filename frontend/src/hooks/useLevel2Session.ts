'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { level2ApiService } from '@/services/level2ApiService';
import { unifiedReviewService } from '@/services/unifiedReviewService';
import { getCurrentUserId } from '@/utils/auth';
import {
  Level2SessionState,
  createInitialLevel2State,
  validateLevel2Response,
  DEFAULT_CONTENT_PREVIEW_CONFIG,
  Level2FeedbackData
} from '@/types/level2Session';

export function useLevel2Session() {
  const [state, setState] = useState<Level2SessionState>(createInitialLevel2State());
  const router = useRouter();
  const previewTimerRef = useRef<NodeJS.Timeout | null>(null);
  const waitTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize session - Level 2 uses the same session as Level 1
  const initializeSession = useCallback(async (sessionId?: string, atomId?: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      if (!sessionId) {
        throw new Error('Session ID is required for Level 2 - must continue from Level 1 session');
      }

      // Level 2 uses the same unified session created by the atom due review page
      console.log('🔄 Getting unified session data for Level 2:', sessionId);

      // Get the unified session data from Level 1 service (which manages the unified session)
      const { level1ApiService } = await import('@/services/level1ApiService');
      const unifiedSessionData = await level1ApiService.getSession(sessionId);

      // Convert unified session data to Level 2 format
      const sessionData = {
        sessionId: unifiedSessionData.sessionId,
        atomsToReview: unifiedSessionData.atomsToReview.map((atom: {
          atomId: string;
          title?: string;
          content?: string;
          currentLevel?: number;
          keyConcepts?: string[];
        }) => ({
          atomId: atom.atomId,
          title: atom.title || atom.content?.substring(0, 50) + '...' || 'Untitled Atom',
          content: atom.content || '',
          level2Status: 'Active' as const,
          lastLevel2Date: undefined,
          currentLevel: Math.max(2, atom.currentLevel || 2), // Ensure Level 2
          maxLevel: 3,
          keyConcepts: atom.keyConcepts || [],
          // Level 2 uses percentage-based evaluation, not attempt counting
          lastLevel2Score: undefined, // Will store the percentage score (0-100)
          level2CompletionDate: undefined
        })),
        totalAtoms: unifiedSessionData.progress?.totalAtoms || unifiedSessionData.atomsToReview.length,
        estimatedTimeMinutes: (unifiedSessionData.progress?.totalAtoms || unifiedSessionData.atomsToReview.length) * 5,
        currentAtomId: unifiedSessionData.atomsToReview[0]?.atomId || '',
        currentQuestion: null,
        message: 'Level 2 session using unified session data',
        progress: {
          currentAtomIndex: 0,
          totalAtoms: unifiedSessionData.progress?.totalAtoms || unifiedSessionData.atomsToReview.length,
          completedAtoms: 0,
          totalAnswers: 0,
          // Level 2 percentage-based metrics
          averageScore: 0,
          highScoreCount: 0,
          mediumScoreCount: 0,
          lowScoreCount: 0,
          atomsUnlockedForLevel3: 0
        },
        settings: {
          showHints: true,
          maxCharacters: 1000,
          minWords: 50,
          useAIEvaluation: true
        }
      };

      console.log('✅ Converted unified session to Level 2 format');

      // Find the specific atom if atomId is provided
      let currentAtom = sessionData.atomsToReview[0] || null;
      if (atomId) {
        const foundAtom = sessionData.atomsToReview.find((atom) => atom.atomId === atomId);
        if (foundAtom) {
          currentAtom = foundAtom;
        }
      }

      setState(prev => ({
        ...prev,
        sessionId: sessionData.sessionId,
        sessionData,
        currentAtom,
        isLoading: false
      }));

      console.log('✅ Level 2 session initialized:', sessionData);

      // Return the sessionId so it can be used immediately
      return sessionData.sessionId;
    } catch (error) {
      console.error('❌ Failed to initialize Level 2 session:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to initialize session'
      }));
    }
  }, []);

  // Load question for current atom
  const loadQuestion = useCallback(async (atomId: string, sessionId?: string) => {
    const currentSessionId = sessionId || state.sessionId;
    console.log('🔍 Loading question for atom:', atomId, 'sessionId:', currentSessionId);

    if (!currentSessionId) {
      console.error('❌ No session ID available for loading question');
      return;
    }

    setState(prev => ({ ...prev, isLoading: true }));

    try {
      console.log('📤 Calling Level 2 API for question...');
      const question = await level2ApiService.getNextQuestion(currentSessionId, {
        sessionId: currentSessionId,
        currentAtomId: atomId,
        skipCurrent: false
      });

      console.log('✅ Received Level 2 question:', question);

      setState(prev => ({
        ...prev,
        currentQuestion: question,
        questionStartTime: Date.now(),
        isLoading: false,
        showContentPreview: true,
        contentPreviewTimeLeft: DEFAULT_CONTENT_PREVIEW_CONFIG.previewDurationSeconds,
        previewPhase: 'showing',
        canStartTyping: false
      }));

      // Start content preview timer
      startContentPreview();
    } catch (error) {
      console.error('❌ Failed to load Level 2 question:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load question'
      }));
    }
  }, [state.sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Content preview timer logic
  const startContentPreview = useCallback(() => {
    // Clear any existing timers
    if (previewTimerRef.current) clearInterval(previewTimerRef.current);
    if (waitTimerRef.current) clearInterval(waitTimerRef.current);

    // Start preview countdown
    previewTimerRef.current = setInterval(() => {
      setState(prev => {
        const newTimeLeft = prev.contentPreviewTimeLeft - 1;

        if (newTimeLeft <= 0) {
          // Preview phase complete, start wait phase
          if (previewTimerRef.current) clearInterval(previewTimerRef.current);

          // Start wait phase inline to avoid circular dependency
          waitTimerRef.current = setInterval(() => {
            setState(waitPrev => {
              const waitTimeLeft = waitPrev.contentPreviewTimeLeft - 1;

              if (waitTimeLeft <= 0) {
                // Wait phase complete, user can start typing
                if (waitTimerRef.current) clearInterval(waitTimerRef.current);
                return {
                  ...waitPrev,
                  previewPhase: 'ready',
                  canStartTyping: true,
                  contentPreviewTimeLeft: 0
                };
              }

              return { ...waitPrev, contentPreviewTimeLeft: waitTimeLeft };
            });
          }, 1000);

          return {
            ...prev,
            showContentPreview: false,
            previewPhase: 'waiting',
            contentPreviewTimeLeft: DEFAULT_CONTENT_PREVIEW_CONFIG.waitDurationSeconds
          };
        }

        return { ...prev, contentPreviewTimeLeft: newTimeLeft };
      });
    }, 1000);
  }, []);

  // Handle answer change
  const handleAnswerChange = useCallback((answer: string) => {
    setState(prev => ({ ...prev, userAnswer: answer }));
  }, []);

  // Submit response
  const submitResponse = useCallback(async () => {
    if (!state.sessionId || !state.currentQuestion || !state.currentAtom) return;

    // Validate response
    const validation = validateLevel2Response(state.userAnswer);
    if (!validation.isValid) {
      setState(prev => ({
        ...prev,
        error: validation.errors.join('. ')
      }));
      return;
    }

    setState(prev => ({ ...prev, isSubmitting: true, error: null }));

    try {
      const responseTime = Date.now() - state.questionStartTime;
      
      const response = await level2ApiService.submitResponse(state.sessionId, {
        sessionId: state.sessionId,
        atomId: state.currentAtom.atomId,
        questionId: state.currentQuestion.questionId,
        userAnswer: state.userAnswer,
        responseTimeMs: responseTime,
        requestedHint: false
      });

      const feedbackData: Level2FeedbackData = {
        isCorrect: response.isCorrect,
        score: response.score,
        feedback: response.feedback,
        detailedFeedback: response.detailedFeedback,
        evaluationLevel: response.evaluationLevel,
        semanticSimilarity: response.semanticSimilarity,
        conceptCoverage: response.conceptCoverage,
        identifiedConcepts: response.identifiedConcepts,
        missingConcepts: response.missingConcepts,
        nextAction: response.nextAction,
        shouldUnlockLevel3: response.shouldUnlockLevel3,
        performance: response.performance
      };

      setState(prev => ({
        ...prev,
        hasAnswered: true,
        feedback: feedbackData,
        showFeedback: true,
        showNextButton: response.hasNextQuestion || response.isCorrect,
        hasCorrectAnswer: response.isCorrect,
        isSubmitting: false,
        previewPhase: 'completed'
      }));

      console.log('✅ Level 2 response submitted successfully:', response);
    } catch (error) {
      console.error('❌ Failed to submit Level 2 response:', error);
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        error: error instanceof Error ? error.message : 'Failed to submit response'
      }));
    }
  }, [state.sessionId, state.currentQuestion, state.currentAtom, state.userAnswer, state.questionStartTime]);

  // Handle next action based on feedback with progression awareness
  const handleNext = useCallback(async () => {
    if (!state.feedback || !state.currentAtom?.atomId) return;

    const nextAction = state.feedback.nextAction;

    try {
      setState(prev => ({ ...prev, isLoading: true }));

      // Get atom progression to determine next level
      const progression = await unifiedReviewService.getAtomProgression(state.currentAtom.atomId);

      console.log('🎯 Atom progression after Level 2 completion:', progression);

      // Route based on progression status
      if (progression.progressionStatus === 'ReadyForReview' && progression.currentReviewLevel === 3) {
        // Atom passed Level 2 - move to Level 3
        console.log('✅ Level 2 completed, moving to Level 3');
        router.push(`/review/session/level3?sessionId=${state.sessionId}&atomId=${state.currentAtom.atomId}`);
      } else if (progression.progressionStatus === 'WaitingForRetry') {
        // Atom failed Level 2 - show user choice
        console.log('❌ Level 2 failed, showing user choice');
        setState(prev => ({
          ...prev,
          showFailureChoice: true,
          currentAtomForChoice: state.currentAtom,
          isLoading: false
        }));
      } else if (progression.progressionStatus === 'AllLevelsCompleted') {
        // Atom completed all levels - go back to unified session
        console.log('🎉 All levels completed for this atom');
        router.push(`/review/session/unified?sessionId=${state.sessionId}`);
      } else {
        // Default: back to review
        console.log('🔄 Level 2 continuing to review');
        router.push('/review');
      }
    } catch (error) {
      console.error('Error getting atom progression:', error);
      // Fallback based on original next action
      if (nextAction === 'level_2_completed_move_to_level_3') {
        router.push(`/review/session/level3?sessionId=${state.sessionId}&atomId=${state.currentAtom.atomId}`);
      } else {
        router.push('/review');
      }
    } finally {
      setState(prev => ({ ...prev, isLoading: false }));
    }
  }, [state.feedback, state.sessionId, state.currentAtom, router]);

  // Retry functionality removed - Level 2 follows single attempt per atom pattern

  // Handle back to review
  const handleBackToReview = useCallback(() => {
    router.push('/review');
  }, [router]);

  // Handle failure choice (like Level 1)
  const handleFailureChoice = useCallback((choice: 'back_to_home' | 'continue_next_atom') => {
    setState(prev => ({ ...prev, showFailureChoice: false, currentAtomForChoice: null }));

    if (choice === 'back_to_home') {
      // Return to today's review list
      router.push('/review/atomDueReview');
    } else {
      // Continue to next atom (back to review)
      router.push('/review');
    }
  }, [router]);

  // Handle session complete
  const handleSessionComplete = useCallback(async () => {
    if (!state.sessionId) return;

    try {
      await level2ApiService.endSession(state.sessionId);
      setState(prev => ({ ...prev, sessionComplete: true }));

      // Navigate back to review
      router.push('/review');
    } catch (error) {
      console.error('❌ Failed to end Level 2 session:', error);
    }
  }, [state.sessionId, router]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (previewTimerRef.current) clearInterval(previewTimerRef.current);
      if (waitTimerRef.current) clearInterval(waitTimerRef.current);
    };
  }, []);

  return {
    state,
    actions: {
      initializeSession,
      loadQuestion,
      handleAnswerChange,
      submitResponse,
      handleNext,
      handleBackToReview,
      handleSessionComplete,
      handleFailureChoice
    }
  };
}
