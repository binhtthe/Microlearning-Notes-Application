import { useState, useCallback, useEffect } from 'react';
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
    // Level 3 specific properties
    level3Data?: {
      scenario: string;
      task: string;
      constraints: string[];
      expectedOutput: string;
      evaluationCriteria: Array<{
        criterion: string;
        description: string;
        maxPoints: number;
      }>;
      difficultyLevel: string;
      estimatedTimeMinutes: number;
      hints: string[];
      questionType: string;
    };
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
  attemptedQuestionTypes: Set<string>;
  showHint: boolean;
  selectedAnswer: string;
  showFlashcardBack: boolean;

  // Level 1 modal state
  showContinueChoice: boolean;
  showMaxAttemptsChoice: boolean;
  remainingAttempts: number | null;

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

  // Level 3 specific state
  level3Context: {
    combinedContext: string;
    sources: Array<{ title: string; content: string; relevanceScore: number }>;
    relevanceScore: number;
  } | null;
  level3AtomData: {
    atomId: string;
    title: string;
    content: string;
  } | null;
  level3PreviewPhase: 'preview' | 'wait' | 'ready';
  level3ContentPreviewTimeLeft: number;
  level3CanStartTyping: boolean;
  level3UserResponse: string;
  level3Feedback: {
    isCorrect: boolean;
    score: number;
    feedback: string;
    detailedFeedback: string;
    evaluationLevel: string;
    criterionScores: Array<{
      criterion: string;
      score: number;
      maxScore: number;
      feedback: string;
    }>;
    nextAction: string;
    hasAchievedMastery: boolean;
    conceptualUnderstanding: number;
    applicationSkill: number;
    practicalRelevance: number;
    confidenceScore: number;
  } | null;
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
    attemptedQuestionTypes: new Set(),
    showHint: false,
    selectedAnswer: '',
    showFlashcardBack: false,
    showContinueChoice: false,
    showMaxAttemptsChoice: false,
    remainingAttempts: null,
    userAnswer: '',
    showContentPreview: false,
    contentPreviewTimeLeft: 8,
    canStartTyping: false,
    previewPhase: 'showing',
    showFeedback: false,
    showNextButton: false,
    isSubmitting: false,
    questionStartTime: 0,

    // Level 3 initial state
    level3Context: null,
    level3AtomData: null,
    level3PreviewPhase: 'preview',
    level3ContentPreviewTimeLeft: 8,
    level3CanStartTyping: false,
    level3UserResponse: '',
    level3Feedback: null
  });

  const updateState = useCallback((updates: Partial<UnifiedLevelSessionState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  // Level 3 content preview timer effect
  useEffect(() => {
    if (state.currentLevel !== 3 || state.level3PreviewPhase === 'ready') return;

    const timer = setInterval(() => {
      setState(prev => {
        const newTimeLeft = prev.level3ContentPreviewTimeLeft - 1;

        if (newTimeLeft <= 0) {
          if (prev.level3PreviewPhase === 'preview') {
            // Switch to wait phase
            return {
              ...prev,
              level3PreviewPhase: 'wait',
              level3ContentPreviewTimeLeft: 3,
              showContentPreview: false
            };
          } else if (prev.level3PreviewPhase === 'wait') {
            // Switch to ready phase
            clearInterval(timer);
            return {
              ...prev,
              level3PreviewPhase: 'ready',
              level3CanStartTyping: true,
              level3ContentPreviewTimeLeft: 0,
              canStartTyping: true,
              previewPhase: 'ready'
            };
          }
        }

        return {
          ...prev,
          level3ContentPreviewTimeLeft: newTimeLeft,
          contentPreviewTimeLeft: newTimeLeft
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [state.currentLevel, state.level3PreviewPhase]);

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

      // Handle Level 3 RAG-based questions with rich scenario structure
      if (state.currentLevel === 3) {
        console.log('[UnifiedLevelSession] Processing Level 3 RAG question response:', questionResponse);

        if (questionResponse.level3Question && (questionResponse.level3Question as any).question) {
          const level3Question = (questionResponse.level3Question as any).question;

          // Store the complete Level 3 question structure
          updateState({
            currentQuestion: {
              questionType: 'application',
              questionText: level3Question.scenario || 'Application scenario',
              question: level3Question.scenario || 'Application scenario',
              correctAnswer: '', // Level 3 doesn't have a single correct answer
              options: [],
              hint: Array.isArray(level3Question.hints) && level3Question.hints.length > 0 ? level3Question.hints[0] : '',
              explanation: level3Question.task || 'Apply your knowledge to solve this scenario',
              front: '',
              back: '',
              pairs: [],
              // Level 3 specific properties
              level3Data: {
                scenario: level3Question.scenario || '',
                task: level3Question.task || '',
                constraints: level3Question.constraints || [],
                expectedOutput: level3Question.expected_output || '',
                evaluationCriteria: level3Question.evaluation_criteria || [],
                difficultyLevel: level3Question.difficulty_level || 'intermediate',
                estimatedTimeMinutes: level3Question.estimated_time_minutes || 15,
                hints: level3Question.hints || [],
                questionType: level3Question.question_type || 'application'
              }
            },
            // Store Level 3 context and metadata
            level3Context: (questionResponse.level3Question as any).context || null,
            level3AtomData: {
              atomId: (questionResponse.level3Question as any).atomId || state.atomId,
              title: (questionResponse.level3Question as any).atomTitle || '',
              content: (questionResponse.level3Question as any).atomContent || ''
            },
            // Initialize Level 3 content preview phase
            level3PreviewPhase: 'preview',
            level3ContentPreviewTimeLeft: 8,
            level3CanStartTyping: false,
            level3UserResponse: '',
            showContentPreview: true, // Enable content preview for Level 3
            isLoading: false,
            questionStartTime: Date.now()
          });

          console.log('✅ Level 3 RAG question loaded successfully');
          return;
        }
      }

      // Handle Level 1 and Level 2 questions (existing logic)
      let questionData = questionResponse.questionData || questionResponse;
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

      // Check if Level 2 specific feedback data is available
      if (submissionResponse.level2FeedbackData) {
        feedbackObj = {
          isCorrect: submissionResponse.isCorrect || false,
          score: submissionResponse.score || 0,
          feedback: typeof submissionResponse.feedback === 'string' ? submissionResponse.feedback : '',
          detailedFeedback: submissionResponse.level2FeedbackData.detailedFeedback || '',
          evaluationLevel: submissionResponse.level2FeedbackData.evaluationLevel || '',
          semanticSimilarity: submissionResponse.level2FeedbackData.semanticSimilarity || 0,
          conceptCoverage: submissionResponse.level2FeedbackData.conceptCoverage || 0,
          identifiedConcepts: submissionResponse.level2FeedbackData.identifiedConcepts || [],
          missingConcepts: submissionResponse.level2FeedbackData.missingConcepts || [],
          nextAction: submissionResponse.nextAction || '',
          shouldUnlockLevel3: submissionResponse.level2FeedbackData.shouldUnlockLevel3 || false,
          performance: submissionResponse.level2FeedbackData.performance || {
            averageScore: 0,
            averageResponseTime: 0,
            conceptMasteryRate: 0,
            improvementTrend: ''
          }
        };
      } else if (typeof submissionResponse.feedback === 'object' && submissionResponse.feedback !== null) {
        feedbackObj = submissionResponse.feedback;
      } else {
        // Fallback for basic feedback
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
      // Track attempted question types
      const newAttemptedTypes = new Set(state.attemptedQuestionTypes);
      newAttemptedTypes.add(questionType);

      updateState({
        selectedQuestionType: questionType,
        questionTypesLocked: true,
        isLoading: true,
        error: null,
        currentQuestion: null,
        hasAnswered: false,
        feedback: null,
        selectedAnswer: '',
        showFlashcardBack: false,
        showHint: false,
        attemptedQuestionTypes: newAttemptedTypes,
        questionStartTime: Date.now()
      });

      console.log(`🎯 Level 1: User selected question type: ${questionType} (Attempt ${state.currentAttempt}/${state.maxAttempts})`);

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

      // Check if Level 2 specific feedback data is available
      if (submissionResponse.level2FeedbackData) {
        feedbackObj = {
          isCorrect: submissionResponse.isCorrect || false,
          score: submissionResponse.score || 0,
          feedback: typeof submissionResponse.feedback === 'string' ? submissionResponse.feedback : '',
          detailedFeedback: submissionResponse.level2FeedbackData.detailedFeedback || '',
          evaluationLevel: submissionResponse.level2FeedbackData.evaluationLevel || '',
          semanticSimilarity: submissionResponse.level2FeedbackData.semanticSimilarity || 0,
          conceptCoverage: submissionResponse.level2FeedbackData.conceptCoverage || 0,
          identifiedConcepts: submissionResponse.level2FeedbackData.identifiedConcepts || [],
          missingConcepts: submissionResponse.level2FeedbackData.missingConcepts || [],
          nextAction: submissionResponse.nextAction || '',
          shouldUnlockLevel3: submissionResponse.level2FeedbackData.shouldUnlockLevel3 || false,
          performance: submissionResponse.level2FeedbackData.performance || {
            averageScore: 0,
            averageResponseTime: 0,
            conceptMasteryRate: 0,
            improvementTrend: ''
          }
        };
      } else if (typeof submissionResponse.feedback === 'object' && submissionResponse.feedback !== null) {
        feedbackObj = submissionResponse.feedback;
      } else {
        // Fallback for basic feedback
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

  // Level 3 specific methods
  const startLevel3ContentPreview = useCallback(() => {
    if (state.currentLevel !== 3) return;

    // Start the content preview timer
    const timer = setInterval(() => {
      setState(prev => {
        const newTimeLeft = prev.level3ContentPreviewTimeLeft - 1;

        if (newTimeLeft <= 0) {
          if (prev.level3PreviewPhase === 'preview') {
            // Switch to wait phase
            return {
              ...prev,
              level3PreviewPhase: 'wait',
              level3ContentPreviewTimeLeft: 3
            };
          } else if (prev.level3PreviewPhase === 'wait') {
            // Switch to ready phase
            clearInterval(timer);
            return {
              ...prev,
              level3PreviewPhase: 'ready',
              level3CanStartTyping: true,
              level3ContentPreviewTimeLeft: 0
            };
          }
        }

        return {
          ...prev,
          level3ContentPreviewTimeLeft: newTimeLeft
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [state.currentLevel]);

  const handleLevel3ResponseChange = useCallback((response: string) => {
    updateState({ level3UserResponse: response });
  }, [updateState]);

  const submitLevel3Response = useCallback(async () => {
    if (!state.level3UserResponse || !state.sessionId || !state.atomId || state.currentLevel !== 3) return;

    try {
      updateState({ isSubmitting: true, error: null });

      const responseTimeMs = Date.now() - state.questionStartTime;
      const submissionResponse = await submitResponse(
        state.level3UserResponse,
        responseTimeMs,
        false // Level 3 doesn't use hints
      );

      if (submissionResponse) {
        // Transform the response to Level 3 feedback format
        const level3Feedback = {
          isCorrect: submissionResponse.isCorrect,
          score: submissionResponse.score || 0,
          feedback: typeof submissionResponse.feedback === 'string'
            ? submissionResponse.feedback
            : (submissionResponse.feedback as any)?.feedback || '',
          detailedFeedback: typeof submissionResponse.feedback === 'object'
            ? (submissionResponse.feedback as any)?.detailedFeedback || ''
            : '',
          evaluationLevel: submissionResponse.score >= 80 ? 'proficient' : 'developing',
          criterionScores: [
            { criterion: 'Understanding', score: Math.round((submissionResponse.score || 0) * 0.25), maxScore: 25, feedback: 'Conceptual understanding demonstrated' },
            { criterion: 'Application', score: Math.round((submissionResponse.score || 0) * 0.25), maxScore: 25, feedback: 'Practical application shown' },
            { criterion: 'Analysis', score: Math.round((submissionResponse.score || 0) * 0.25), maxScore: 25, feedback: 'Analytical thinking evident' },
            { criterion: 'Communication', score: Math.round((submissionResponse.score || 0) * 0.25), maxScore: 25, feedback: 'Clear communication' }
          ],
          nextAction: submissionResponse.isCorrect ? 'mastery_achieved' : 'needs_improvement',
          hasAchievedMastery: submissionResponse.isCorrect && (submissionResponse.score || 0) >= 80,
          conceptualUnderstanding: (submissionResponse.score || 0) / 100,
          applicationSkill: (submissionResponse.score || 0) / 100,
          practicalRelevance: (submissionResponse.score || 0) / 100,
          confidenceScore: (submissionResponse.score || 0) / 100
        };

        updateState({
          hasAnswered: true,
          level3Feedback,
          hasCorrectAnswer: submissionResponse.isCorrect,
          isSubmitting: false,
          showFeedback: true
        });
      }
    } catch (error) {
      console.error('❌ Error submitting Level 3 response:', error);
      updateState({
        error: error instanceof Error ? error.message : 'Failed to submit Level 3 response',
        isSubmitting: false
      });
    }
  }, [state.level3UserResponse, state.sessionId, state.atomId, state.currentLevel, state.questionStartTime, submitResponse, updateState]);

  // Level 1 specific methods
  const handleLevel1AnswerChange = useCallback((answer: string) => {
    updateState({ selectedAnswer: answer });
  }, [updateState]);

  const handleLevel1FlashcardAnswer = useCallback(async (remembered: boolean) => {
    if (state.hasAnswered || !state.sessionId || !state.atomId || state.currentAttempt > state.maxAttempts) return;

    try {
      updateState({ isLoading: true, error: null });

      const responseTimeMs = Date.now() - state.questionStartTime;
      const submissionResponse = await submitResponse(
        remembered ? "remembered" : "forgot",
        responseTimeMs,
        state.showHint
      );

      if (submissionResponse) {
        updateState({
          hasAnswered: true,
          feedback: submissionResponse,
          hasCorrectAnswer: remembered,
          isLoading: false
        });
      }
    } catch (error) {
      console.error('❌ Error submitting flashcard answer:', error);
      updateState({
        error: error instanceof Error ? error.message : 'Failed to submit flashcard answer',
        isLoading: false
      });
    }
  }, [state.hasAnswered, state.sessionId, state.atomId, state.currentAttempt, state.maxAttempts, state.questionStartTime, state.showHint, submitResponse, updateState]);

  const handleLevel1RequestHint = useCallback(() => {
    updateState({ showHint: true });
  }, [updateState]);

  const submitLevel1Response = useCallback(async () => {
    if (state.hasAnswered || !state.selectedAnswer || !state.currentQuestion || !state.sessionId || !state.atomId || state.currentAttempt > state.maxAttempts) return;

    try {
      updateState({ isLoading: true, error: null });

      const responseTimeMs = Date.now() - state.questionStartTime;
      const submissionResponse = await submitResponse(
        state.selectedAnswer,
        responseTimeMs,
        state.showHint
      );

      if (submissionResponse) {
        const isCorrect = submissionResponse.isCorrect;

        updateState({
          hasAnswered: true,
          feedback: submissionResponse,
          hasCorrectAnswer: isCorrect,
          isLoading: false
        });

        // Handle Level 1 attempt logic using backend response
        const response = submissionResponse as any;

        if (response.currentAttempt && response.maxAttempts) {
          updateState({
            currentAttempt: response.currentAttempt,
            maxAttempts: response.maxAttempts
          });
        }

        if (!isCorrect) {
          console.log(`Incorrect answer - attempt ${response.currentAttempt || state.currentAttempt}/${response.maxAttempts || state.maxAttempts}`);

          // Check if atom is complete (all attempts used)
          if (response.atomComplete) {
            updateState({
              questionTypesLocked: true,
              showMaxAttemptsChoice: true
            });
            return;
          }

          // More attempts available - unlock question types for retry
          updateState({
            questionTypesLocked: false,
            selectedQuestionType: null,
            currentQuestion: null,
            selectedAnswer: '',
            showFlashcardBack: false,
            showHint: false,
            hasAnswered: false,
            feedback: null
          });
        } else {
          // Correct answer - reset for next atom
          updateState({
            currentAttempt: 1,
            attemptedQuestionTypes: new Set(),
            questionTypesLocked: false,
            selectedQuestionType: null,
            hasCorrectAnswer: true
          });
        }
      }
    } catch (error) {
      console.error('❌ Error submitting Level 1 response:', error);
      updateState({
        error: error instanceof Error ? error.message : 'Failed to submit answer',
        isLoading: false
      });
    }
  }, [state, submitResponse, updateState]);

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
    submitLevel2Response,
    // Level 1 specific methods
    handleLevel1AnswerChange,
    handleLevel1FlashcardAnswer,
    handleLevel1RequestHint,
    submitLevel1Response,
    // Level 3 specific methods
    startLevel3ContentPreview,
    handleLevel3ResponseChange,
    submitLevel3Response
  };
}
