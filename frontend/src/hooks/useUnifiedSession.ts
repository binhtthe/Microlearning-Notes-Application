'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getCurrentUserId } from '@/utils/auth';
import {
  UnifiedSessionState,
  AtomLevelProgression,
  determineStartingLevel,
  determineNextLevel,
  createAtomProgression
} from '@/types/unifiedSession';

// Import unified review service
import { unifiedReviewService } from '@/services/unifiedReviewService';
// Import level-specific services for question handling
import { level1ApiService } from '@/services/level1ApiService';
import { level2ApiService, Level2QuestionResponse } from '@/services/level2ApiService';
// import { level3ApiService } from '@/services/level3ApiService'; // Will be created later

export function useUnifiedSession() {
  const [state, setState] = useState<UnifiedSessionState>({
    sessionId: '',
    userId: '',
    sessionType: 'mixed_levels',
    status: 'active',
    atoms: [],
    currentAtomIndex: 0,
    currentAtom: null,
    currentLevel: 1,
    totalAtoms: 0,
    completedAtoms: 0,
    totalLevelsRequired: 0,
    completedLevels: 0,
    currentQuestion: null,
    userAnswer: '',
    hasAnswered: false,
    feedback: null,
    isLoading: false,
    error: null,
    showFeedback: false,
    showNextButton: false,
    isSubmitting: false,
    level1State: null,
    level2State: null,
    level3State: null,
    questionStartTime: 0,
    sessionStartTime: Date.now(),
    estimatedTimeMinutes: 0
  });

  const router = useRouter();

  // Initialize unified session
  const initializeSession = useCallback(async (sessionId?: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      let sessionData;
      if (sessionId) {
        // Load existing session
        console.log('🔄 Loading existing unified session:', sessionId);
        sessionData = await loadExistingSession(sessionId);
      } else {
        // Create new session
        console.log('🚀 Creating new unified session for user:', userId);
        sessionData = await createNewSession(userId);
      }

      // Process atoms to determine level progression
      const atoms = sessionData.atoms.map(createAtomProgression);
      
      // Find first atom and its starting level
      const firstAtom = atoms[0];
      const startingLevel = firstAtom ? determineStartingLevel(firstAtom) : 1;

      setState(prev => ({
        ...prev,
        sessionId: sessionData.sessionId,
        userId,
        atoms,
        currentAtomIndex: 0,
        currentAtom: firstAtom || null,
        currentLevel: startingLevel,
        totalAtoms: atoms.length,
        estimatedTimeMinutes: calculateEstimatedTime(atoms),
        isLoading: false
      }));

      console.log('✅ Unified session initialized:', {
        sessionId: sessionData.sessionId,
        totalAtoms: atoms.length,
        firstAtom: firstAtom?.title,
        startingLevel
      });

    } catch (error) {
      console.error('❌ Failed to initialize unified session:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to initialize session'
      }));
    }
  }, []);

  // Load question for current atom and level
  const loadQuestion = useCallback(async () => {
    if (!state.currentAtom || !state.sessionId) return;

    setState(prev => ({ ...prev, isLoading: true }));

    try {
      const { currentAtom, currentLevel, sessionId } = state;
      
      console.log(`🔍 Loading Level ${currentLevel} question for atom:`, currentAtom.title);

      let question;
      switch (currentLevel) {
        case 1:
          question = await level1ApiService.generateQuestion(
            sessionId,
            currentAtom.atomId
          );
          break;
        case 2:
          question = await level2ApiService.getNextQuestion(sessionId, {
            sessionId,
            currentAtomId: currentAtom.atomId,
            skipCurrent: false
          });
          break;
        case 3:
          // question = await level3ApiService.getNextQuestion(sessionId, {
          //   sessionId,
          //   currentAtomId: currentAtom.atomId,
          //   skipCurrent: false
          // });
          throw new Error('Level 3 not implemented yet');
        default:
          throw new Error(`Invalid level: ${currentLevel}`);
      }

      setState(prev => ({
        ...prev,
        currentQuestion: question,
        questionStartTime: Date.now(),
        isLoading: false,
        userAnswer: '',
        hasAnswered: false,
        feedback: null,
        showFeedback: false
      }));

    } catch (error) {
      console.error(`❌ Failed to load Level ${state.currentLevel} question:`, error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load question'
      }));
    }
  }, [state]);

  // Submit response for current level
  const submitResponse = useCallback(async () => {
    if (!state.currentAtom || !state.currentQuestion || !state.sessionId) return;

    setState(prev => ({ ...prev, isSubmitting: true, error: null }));

    try {
      const { currentAtom, currentLevel, sessionId, userAnswer, questionStartTime } = state;
      const responseTime = Date.now() - questionStartTime;

      console.log(`📤 Submitting Level ${currentLevel} response for atom:`, currentAtom.title);

      let response;
      switch (currentLevel) {
        case 1:
          response = await level1ApiService.submitResponse(sessionId, {
            sessionId,
            atomId: currentAtom.atomId,
            questionId: currentAtom.atomId, // Level 1 uses atomId as questionId
            userAnswer,
            responseTimeMs: responseTime,
            requestedHint: false
          });
          break;
        case 2:
          response = await level2ApiService.submitResponse(sessionId, {
            sessionId,
            atomId: currentAtom.atomId,
            questionId: (state.currentQuestion as Level2QuestionResponse).questionId,
            userAnswer,
            responseTimeMs: responseTime,
            requestedHint: false
          });
          break;
        case 3:
          // response = await level3ApiService.submitResponse(sessionId, {
          //   sessionId,
          //   atomId: currentAtom.atomId,
          //   questionId: state.currentQuestion.questionId,
          //   userAnswer,
          //   responseTimeMs: responseTime,
          //   requestedHint: false
          // });
          throw new Error('Level 3 not implemented yet');
        default:
          throw new Error(`Invalid level: ${currentLevel}`);
      }

      setState(prev => ({
        ...prev,
        hasAnswered: true,
        feedback: response,
        showFeedback: true,
        isSubmitting: false
      }));

      console.log(`✅ Level ${currentLevel} response submitted:`, response);

    } catch (error) {
      console.error(`❌ Failed to submit Level ${state.currentLevel} response:`, error);
      setState(prev => ({
        ...prev,
        isSubmitting: false,
        error: error instanceof Error ? error.message : 'Failed to submit response'
      }));
    }
  }, [state]);

  // Handle progression to next level or atom
  const handleNext = useCallback(() => {
    if (!state.currentAtom || !state.feedback) return;

    const isCorrect = state.feedback.isCorrect || state.feedback.score >= 70;
    
    if (!isCorrect) {
      // Handle incorrect answer - retry same level
      setState(prev => ({
        ...prev,
        userAnswer: '',
        hasAnswered: false,
        feedback: null,
        showFeedback: false,
        currentQuestion: null
      }));
      loadQuestion();
      return;
    }

    // Update atom completion status
    const updatedAtom = { ...state.currentAtom };
    if (!updatedAtom.completedLevels.includes(state.currentLevel)) {
      updatedAtom.completedLevels.push(state.currentLevel);
    }

    // Determine next action
    const transitionResult = determineNextLevel(updatedAtom, state.currentLevel);
    
    console.log('🔄 Level transition result:', transitionResult);

    switch (transitionResult.action) {
      case 'next_level':
        // Move to next level for same atom
        setState(prev => ({
          ...prev,
          currentLevel: transitionResult.nextLevel!,
          userAnswer: '',
          hasAnswered: false,
          feedback: null,
          showFeedback: false,
          currentQuestion: null,
          atoms: prev.atoms.map(atom => 
            atom.atomId === updatedAtom.atomId ? updatedAtom : atom
          )
        }));
        loadQuestion();
        break;

      case 'next_atom':
        // Move to next atom
        const nextAtomIndex = state.currentAtomIndex + 1;
        if (nextAtomIndex < state.atoms.length) {
          const nextAtom = state.atoms[nextAtomIndex];
          const nextStartingLevel = determineStartingLevel(nextAtom);
          
          setState(prev => ({
            ...prev,
            currentAtomIndex: nextAtomIndex,
            currentAtom: nextAtom,
            currentLevel: nextStartingLevel,
            userAnswer: '',
            hasAnswered: false,
            feedback: null,
            showFeedback: false,
            currentQuestion: null,
            completedAtoms: prev.completedAtoms + 1,
            atoms: prev.atoms.map(atom => 
              atom.atomId === updatedAtom.atomId ? { ...updatedAtom, isCompleted: true } : atom
            )
          }));
          loadQuestion();
        } else {
          // Session complete
          handleSessionComplete();
        }
        break;

      case 'session_complete':
        handleSessionComplete();
        break;
    }
  }, [state, loadQuestion]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle answer change
  const handleAnswerChange = useCallback((answer: string) => {
    setState(prev => ({ ...prev, userAnswer: answer }));
  }, []);

  // Helper functions
  const loadExistingSession = async (sessionId: string) => {
    // Use the unified review service to load existing sessions
    try {
      return await unifiedReviewService.getUnifiedSession(sessionId);
    } catch (error) {
      console.error('Failed to load unified session:', error);
      throw new Error(`Session ${sessionId} not found`);
    }
  };

  const createNewSession = async (userId: string) => {
    // Create new session using unified review service
    return await unifiedReviewService.startUnifiedSession(userId, 20);
  };

  const calculateEstimatedTime = (atoms: AtomLevelProgression[]): number => {
    return atoms.reduce((total, atom) => {
      let timePerAtom = 0;
      if (atom.requiresLevel1) timePerAtom += 3; // 3 minutes for Level 1
      if (atom.requiresLevel2) timePerAtom += 5; // 5 minutes for Level 2
      if (atom.requiresLevel3) timePerAtom += 7; // 7 minutes for Level 3
      return total + timePerAtom;
    }, 0);
  };

  // Initialize session on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const sessionId = urlParams.get('sessionId');
    
    if (sessionId) {
      initializeSession(sessionId);
    } else {
      initializeSession();
    }
  }, [initializeSession]);

  // Handle session completion
  const handleSessionComplete = useCallback(() => {
    setState(prev => ({ ...prev, status: 'completed' }));
    console.log('🎉 Unified session completed!');
    router.push('/review');
  }, [router]);

  return {
    state,
    actions: {
      initializeSession,
      loadQuestion,
      submitResponse,
      handleNext,
      handleAnswerChange,
      handleSessionComplete
    }
  };
}
