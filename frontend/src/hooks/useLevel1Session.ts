import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  QuestionType,
  Level1SessionState,
  LevelQuestionData,
  SubmitLevel1ResponseRequest,
  Level1ContinueChoiceRequest
} from '@/types/level1Session';
import { level1ApiService } from '@/services/level1ApiService';
import { unifiedReviewService } from '@/services/unifiedReviewService';
import { checkAnswerCorrectness, generateFeedbackMessage, generateFlashcardFeedbackMessage } from '@/utils/level1AnswerChecker';
import { getCurrentUserId } from '@/utils/auth';
import { formatErrorMessage, AUTO_CLEAR_TIMEOUT } from '@/utils/level1Utils';

export function useLevel1Session() {
  const router = useRouter();

  // Initialize state
  const [state, setState] = useState<Level1SessionState>({
    // Session state
    sessionId: null,
    sessionData: null,
    currentAtom: null,
    isLoading: false,
    error: null,

    // Question state
    selectedQuestionType: null,
    currentQuestion: null,
    selectedAnswer: '',
    showFlashcardBack: false,
    showHint: false,
    hasAnswered: false,
    feedback: null,
    questionStartTime: Date.now(),
    questionTypesLocked: false,

    // Progress state
    currentAttempt: 1,
    maxAttempts: 3,
    attemptedQuestionTypes: new Set(),
    hasCorrectAnswer: false,

    // Continue choice state
    showContinueChoice: false,
    remainingAttempts: null,
    currentAtomForChoice: null,

    // Modal state
    showMaxAttemptsChoice: false,

    // Sidebar state
    sidebarWidth: 350
  });

  // Helper function to update state
  const updateState = useCallback((updates: Partial<Level1SessionState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  // Initialize session
  const initializeSession = useCallback(async () => {
    // Prevent multiple initializations
    if (state.sessionId || state.isLoading) {
      console.log('🔄 Session already exists or is loading, skipping initialization');
      return;
    }

    try {
      updateState({ isLoading: true, error: null });

      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      console.log('🚀 Starting Level 1 session for user:', userId);
      const sessionResponse = await level1ApiService.startSession(userId);

      updateState({
        sessionId: sessionResponse.sessionId,
        sessionData: sessionResponse
      });

      if (sessionResponse.atomsToReview.length > 0) {
        updateState({
          currentAtom: sessionResponse.atomsToReview[0],
          currentAttempt: 1,
          attemptedQuestionTypes: new Set(),
          hasCorrectAnswer: false
        });
      }

      console.log('Level 1 session initialized:', sessionResponse);
    } catch (err) {
      console.error('Failed to initialize Level 1 session:', err);
      updateState({
        error: err instanceof Error ? err.message : 'Failed to start session'
      });
    } finally {
      updateState({ isLoading: false });
    }
  }, [state.sessionId, state.isLoading, updateState]);

  // Load existing session by ID
  const loadExistingSession = useCallback(async (sessionId: string) => {
    // Prevent multiple loads
    if (state.sessionId === sessionId || state.isLoading) {
      console.log('🔄 Session already loaded or is loading, skipping load');
      return;
    }

    try {
      updateState({ isLoading: true, error: null });

      console.log('🔄 Loading existing Level 1 session:', sessionId);
      const sessionResponse = await level1ApiService.getSession(sessionId);

      updateState({
        sessionId: sessionResponse.sessionId,
        sessionData: sessionResponse
      });

      if (sessionResponse.atomsToReview && sessionResponse.atomsToReview.length > 0) {
        updateState({
          currentAtom: sessionResponse.atomsToReview[0],
          currentAttempt: 1,
          attemptedQuestionTypes: new Set(),
          hasCorrectAnswer: false
        });
      }

      console.log('✅ Existing Level 1 session loaded:', sessionResponse);
    } catch (err) {
      console.error('Failed to load existing Level 1 session:', err);
      updateState({
        error: err instanceof Error ? err.message : 'Failed to load session'
      });
    } finally {
      updateState({ isLoading: false });
    }
  }, [state.sessionId, state.isLoading, updateState]);

  // Generate question with specific type
  const generateQuestionWithType = useCallback(async (questionType: QuestionType): Promise<void> => {
    if (!state.sessionData || !state.currentAtom || !state.sessionId) {
      console.error('No session data, current atom, or session ID available for question generation');
      return;
    }

    try {
      updateState({ isLoading: true });
      console.log('🚀 Frontend: Generating question for specific type:', questionType);

      const questionResponse = await level1ApiService.generateQuestion(
        state.sessionId,
        state.currentAtom.atomId,
        questionType,
        { preferredQuestionTypes: [questionType] }
      );

      // Convert Level1QuestionResponse to LevelQuestionData format
      const newQuestion: LevelQuestionData = {
        level: 1,
        atomId: questionResponse.atomId,
        question: questionResponse.questionText,
        questionType: questionResponse.questionType,
        options: questionResponse.options || [],
        correctAnswer: questionResponse.correctAnswer,
        guidance: questionResponse.guidance || '',
        hint: questionResponse.hint || '',
        showHint: false,
        attemptNumber: questionResponse.attemptNumber || 1,
        maxAttempts: questionResponse.maxAttempts || 3,
        front: questionResponse.front,
        back: questionResponse.back,
        pairs: questionResponse.pairs
      };

      updateState({
        currentQuestion: newQuestion,
        questionStartTime: Date.now()
      });

      console.log('🎉 Frontend: Set current question:', newQuestion);
    } catch (err) {
      console.error('❌ Frontend: Failed to generate question for type:', questionType, err);
      updateState({ 
        error: err instanceof Error ? err.message : 'Failed to generate question' 
      });
    } finally {
      updateState({ isLoading: false });
    }
  }, [state.sessionData, state.currentAtom, state.sessionId, updateState]);

  // Handle question type selection
  const handleQuestionTypeSelect = useCallback(async (questionType: QuestionType) => {
    console.log('🎯 Frontend: User selected question type:', questionType);

    const newAttemptedTypes = new Set(state.attemptedQuestionTypes);
    newAttemptedTypes.add(questionType);

    updateState({
      selectedQuestionType: questionType,
      selectedAnswer: '',
      showFlashcardBack: false,
      showHint: false,
      hasAnswered: false,
      feedback: null,
      questionTypesLocked: true,
      attemptedQuestionTypes: newAttemptedTypes
    });

    await generateQuestionWithType(questionType);
  }, [generateQuestionWithType, state.attemptedQuestionTypes, updateState]);

  // Handle answer submission
  const handleSubmitAnswer = useCallback(async () => {
    if (state.hasAnswered || !state.selectedAnswer || !state.currentQuestion || !state.sessionId || !state.currentAtom || state.currentAttempt > state.maxAttempts) return;

    try {
      updateState({ isLoading: true, error: null });

      // Check answer correctness on frontend
      const isCorrect = checkAnswerCorrectness(state.selectedAnswer, state.currentQuestion.correctAnswer, state.currentQuestion.questionType);

      const responseTimeMs = Date.now() - state.questionStartTime;

      const submitRequest: SubmitLevel1ResponseRequest = {
        sessionId: state.sessionId,
        atomId: state.currentAtom.atomId,
        userAnswer: state.selectedAnswer,
        selectedOption: state.selectedAnswer,
        responseTimeMs,
        requestedHint: state.showHint,
        notes: ""
      };

      console.log('Submitting Level 1 response:', submitRequest);
      console.log('Frontend answer check result:', isCorrect);
      const response = await level1ApiService.submitResponse(state.sessionId, submitRequest);

      const feedbackMessage = generateFeedbackMessage(isCorrect, state.currentQuestion.correctAnswer, state.currentAttempt, state.maxAttempts);

      updateState({
        hasAnswered: true,
        feedback: {
          isCorrect: isCorrect,
          message: feedbackMessage,
          explanation: !isCorrect && response.explanation ? response.explanation : undefined
        }
      });

      // Update session progress if available
      if (response.progress && state.sessionData) {
        const updatedProgress = {
          ...state.sessionData.progress,
          completedAtoms: response.progress.completedAtoms || state.sessionData.progress.completedAtoms,
          currentAtomIndex: response.progress.currentAtomIndex || state.sessionData.progress.currentAtomIndex
        };
        updateState({
          sessionData: { ...state.sessionData, progress: updatedProgress }
        });
      }

      // Track if user completed Level 1 successfully (needed for Level 2 access)
      if (response.nextAction === "level_1_completed_move_to_level_2") {
        updateState({
          hasCorrectAnswer: true,
          remainingAttempts: null,
          currentAtomForChoice: null
        });
      } else if (response.nextAction === "level_1_failed_user_choice") {
        updateState({
          hasCorrectAnswer: false,
          remainingAttempts: null,
          currentAtomForChoice: state.currentAtom.atomId
        });
      } else if (response.remainingAttempts) {
        updateState({
          remainingAttempts: response.remainingAttempts,
          currentAtomForChoice: state.currentAtom.atomId
        });
      }

      // Handle incorrect answers
      if (!isCorrect) {
        console.log(`Incorrect answer - attempt ${state.currentAttempt}/${state.maxAttempts}. User will choose question type for retry`);

        // Check if this was the last attempt
        if (state.currentAttempt >= state.maxAttempts) {
          updateState({
            questionTypesLocked: true,
            feedback: {
              isCorrect: false,
              message: `Maximum attempts reached. You've used all ${state.maxAttempts} attempts without getting a correct answer.`,
              explanation: response.explanation
            }
          });

          setTimeout(() => {
            updateState({ showMaxAttemptsChoice: true });
          }, 1000);
          return;
        }

        // Increment attempt count
        const newAttempt = state.currentAttempt + 1;
        const remainingAttempts = state.maxAttempts - newAttempt;

        updateState({
          currentAttempt: newAttempt,
          questionTypesLocked: false,
          feedback: {
            isCorrect: false,
            message: `Incorrect. The correct answer is: ${state.currentQuestion.correctAnswer}. You have ${remainingAttempts} attempt(s) left. Choose a different question type to try again!`,
            explanation: response.explanation
          }
        });
      }

      // Handle correct answers
      if (isCorrect || response.nextAction === 'continue' || response.nextAction === 'skip' || response.nextAction === 'complete') {
        if (isCorrect) {
          setTimeout(() => {
            if (response.nextAction === 'complete') {
              updateState({ error: '🎉 Congratulations! You\'ve completed this review session!' });
            } else {
              updateState({ error: '✅ Correct! Moving to the next level...' });
            }
          }, 2000);
        } else if ((response.nextAction === 'continue' || response.nextAction === 'skip') && !state.hasCorrectAnswer) {
          setTimeout(() => {
            updateState({ showMaxAttemptsChoice: true });
          }, 1000);
          return;
        }

        // Reset for next atom only if moving forward
        updateState({
          currentAttempt: 1,
          attemptedQuestionTypes: new Set()
        });
      }

      console.log('Level 1 response submitted:', response);
    } catch (err) {
      console.error('Failed to submit answer:', err);
      const errorMessage = formatErrorMessage(err);
      updateState({ error: errorMessage });

      // Auto-clear error after timeout
      setTimeout(() => updateState({ error: null }), AUTO_CLEAR_TIMEOUT);
    } finally {
      updateState({ isLoading: false });
    }
  }, [state, updateState]);

  // Handle flashcard answer
  const handleFlashcardAnswer = useCallback(async (remembered: boolean) => {
    if (state.hasAnswered || !state.sessionId || !state.currentAtom || state.currentAttempt > state.maxAttempts) return;

    try {
      updateState({ isLoading: true, error: null });

      const isCorrect = remembered;
      const responseTimeMs = Date.now() - state.questionStartTime;

      const submitRequest: SubmitLevel1ResponseRequest = {
        sessionId: state.sessionId,
        atomId: state.currentAtom.atomId,
        userAnswer: remembered ? "remembered" : "forgot",
        responseTimeMs,
        requestedHint: state.showHint,
        notes: remembered ? "User remembered correctly" : "User didn't remember"
      };

      console.log('Submitting flashcard response:', submitRequest);
      const response = await level1ApiService.submitResponse(state.sessionId, submitRequest);

      const feedbackMessage = generateFlashcardFeedbackMessage(remembered);

      updateState({
        hasAnswered: true,
        feedback: {
          isCorrect: isCorrect,
          message: feedbackMessage,
          explanation: !isCorrect && response.explanation ? response.explanation : undefined
        }
      });

      // Update session progress if available
      if (response.progress && state.sessionData) {
        const updatedProgress = {
          ...state.sessionData.progress,
          completedAtoms: response.progress.completedAtoms || state.sessionData.progress.completedAtoms,
          currentAtomIndex: response.progress.currentAtomIndex || state.sessionData.progress.currentAtomIndex
        };
        updateState({
          sessionData: { ...state.sessionData, progress: updatedProgress }
        });
      }

      // Track if user got a correct answer
      if (isCorrect) {
        updateState({
          hasCorrectAnswer: true,
          remainingAttempts: null,
          currentAtomForChoice: null
        });
      } else if (response.remainingAttempts) {
        updateState({
          remainingAttempts: response.remainingAttempts,
          currentAtomForChoice: state.currentAtom.atomId
        });
      }

      // Handle the response based on correctness
      if (!isCorrect) {
        console.log(`Flashcard not remembered - attempt ${state.currentAttempt}/${state.maxAttempts}. User will choose question type for retry`);

        // Check if this was the last attempt
        if (state.currentAttempt >= state.maxAttempts) {
          updateState({
            questionTypesLocked: true,
            feedback: {
              isCorrect: false,
              message: `Maximum attempts reached. You've used all ${state.maxAttempts} attempts without getting a correct answer.`,
              explanation: response.explanation
            }
          });

          setTimeout(() => {
            updateState({ showMaxAttemptsChoice: true });
          }, 1000);
          return;
        }

        const newAttempt = state.currentAttempt + 1;
        const remainingAttempts = state.maxAttempts - newAttempt;

        updateState({
          currentAttempt: newAttempt,
          questionTypesLocked: false,
          feedback: {
            isCorrect: false,
            message: `Don't worry, this takes practice. You have ${remainingAttempts} attempt(s) left. Choose a different question type to try again!`,
            explanation: response.explanation
          }
        });
      } else if (isCorrect) {
        setTimeout(() => {
          updateState({ error: '✅ Great! You remembered correctly!' });
        }, 1000);
      }

      console.log('Flashcard response submitted:', response);
    } catch (err) {
      console.error('Failed to submit flashcard answer:', err);
      const errorMessage = formatErrorMessage(err);
      updateState({ error: errorMessage });

      setTimeout(() => updateState({ error: null }), AUTO_CLEAR_TIMEOUT);
    } finally {
      updateState({ isLoading: false });
    }
  }, [state, updateState]);

  // Handle continue choice
  const handleContinueChoice = useCallback(async (choice: 'continue_later' | 'schedule_review', scheduledDate?: Date) => {
    if (!state.sessionId || !state.currentAtomForChoice) return;

    try {
      updateState({ isLoading: true, error: null });

      const request: Level1ContinueChoiceRequest = {
        sessionId: state.sessionId,
        atomId: state.currentAtomForChoice,
        choice,
        scheduledDate: scheduledDate?.toISOString()
      };

      const response = await level1ApiService.submitContinueChoice(state.sessionId, request);

      if (response.success) {
        if (choice === 'continue_later') {
          updateState({
            showContinueChoice: false,
            remainingAttempts: null,
            currentAtomForChoice: null,
            error: `💾 Remaining ${response.remainingAttempts} attempt(s) saved for next review session. Exiting...`
          });

          setTimeout(() => {
            router.push('/review');
          }, 2000);
        } else {
          updateState({
            showContinueChoice: false,
            remainingAttempts: null,
            currentAtomForChoice: null,
            error: `📅 Scheduled for review. Exiting...`
          });

          setTimeout(() => {
            router.push('/review');
          }, 2000);
        }
      } else {
        updateState({ error: response.message || 'Failed to process choice' });
      }
    } catch (err) {
      console.error('Failed to submit continue choice:', err);
      updateState({ error: 'Failed to process your choice. Please try again.' });
    } finally {
      updateState({ isLoading: false });
    }
  }, [state.sessionId, state.currentAtomForChoice, updateState, router]);

  // Handle max attempts choice
  const handleMaxAttemptsChoice = useCallback((choice: 'continue' | 'back_to_review') => {
    updateState({ showMaxAttemptsChoice: false });

    if (choice === 'continue') {
      updateState({ error: 'Moving to next atom...' });
      setTimeout(() => {
        router.push('/review');
      }, 1500);
    } else {
      router.push('/review/atomDueReview');
    }
  }, [updateState, router]);

  // Handle back to review
  const handleBackToReview = useCallback(() => {
    // Check if current atom has remaining attempts before exiting
    if (state.currentAtom && state.currentAtomForChoice === state.currentAtom.atomId && state.remainingAttempts && state.remainingAttempts > 0) {
      updateState({ showContinueChoice: true });
      return;
    }

    router.push('/review');
  }, [state.currentAtom, state.currentAtomForChoice, state.remainingAttempts, updateState, router]);

  // Handle skip atom
  const handleSkipAtom = useCallback(async () => {
    if (!state.sessionId || !state.currentAtom) return;

    try {
      updateState({ isLoading: true, error: null });

      const response = await level1ApiService.skipAtom(state.sessionId, state.currentAtom.atomId);

      updateState({
        error: '⏭️ Atom skipped and scheduled for later review...',
        selectedQuestionType: null,
        currentQuestion: null,
        selectedAnswer: '',
        hasAnswered: false,
        feedback: null,
        showFlashcardBack: false,
        showHint: false,
        currentAttempt: 1,
        attemptedQuestionTypes: new Set()
      });

      // Navigate based on response
      setTimeout(() => {
        if (response.nextAction === 'complete') {
          updateState({ error: '🎉 Session completed! Returning to review...' });
          setTimeout(() => router.push('/review'), 1500);
        } else {
          router.push('/review');
        }
      }, 2000);

    } catch (err) {
      console.error('Failed to skip atom:', err);
      updateState({ error: 'Failed to skip atom. Please try again.' });
      setTimeout(() => updateState({ error: null }), AUTO_CLEAR_TIMEOUT);
    } finally {
      updateState({ isLoading: false });
    }
  }, [state.sessionId, state.currentAtom, updateState, router]);

  // Handle next level with progression awareness
  const handleNextLevel = useCallback(async () => {
    if (!state.currentAtom?.atomId) {
      console.error('No current atom to progress');
      return;
    }

    try {
      updateState({ isLoading: true });

      // Get atom progression to determine next level
      const progression = await unifiedReviewService.getAtomProgression(state.currentAtom.atomId);

      console.log('🎯 Atom progression after Level 1 completion:', progression);

      // Route to appropriate level based on progression
      switch (progression.currentReviewLevel) {
        case 2:
          router.push(`/review/session/level2?sessionId=${state.sessionId}&atomId=${state.currentAtom.atomId}`);
          break;
        case 3:
          router.push(`/review/session/level3?sessionId=${state.sessionId}&atomId=${state.currentAtom.atomId}`);
          break;
        default:
          // If progression indicates completion or other status, go back to unified session
          router.push(`/review/session/unified?sessionId=${state.sessionId}`);
      }
    } catch (error) {
      console.error('Error getting atom progression:', error);
      // Fallback to Level 2 if progression check fails
      router.push(`/review/session/level2?sessionId=${state.sessionId}&atomId=${state.currentAtom.atomId}`);
    } finally {
      updateState({ isLoading: false });
    }
  }, [state.sessionId, state.currentAtom?.atomId, router, updateState]);

  // Handle end session
  const handleEndSession = useCallback(async () => {
    if (!state.sessionId) {
      console.error('No session ID available for ending session');
      return;
    }

    try {
      updateState({ isLoading: true });

      const response = await level1ApiService.endSession(state.sessionId);

      updateState({
        isLoading: false,
        error: `✅ Session ended successfully! ${response.sessionSummary}`
      });

      // Navigate back to review page after a short delay
      setTimeout(() => {
        router.push('/review');
      }, 2000);
    } catch (err) {
      console.error('Failed to end session:', err);
      updateState({
        isLoading: false,
        error: 'Failed to end session. Please try again.'
      });
    }
  }, [state.sessionId, updateState, router]);

  // Handle request hint
  const handleRequestHint = useCallback(() => {
    updateState({ showHint: true });
  }, [updateState]);

  return {
    state,
    updateState,
    initializeSession,
    loadExistingSession,
    generateQuestionWithType,
    handleQuestionTypeSelect,
    handleSubmitAnswer,
    handleFlashcardAnswer,
    handleContinueChoice,
    handleMaxAttemptsChoice,
    handleBackToReview,
    handleNextLevel,
    handleSkipAtom,
    handleEndSession,
    handleRequestHint
  };
}
