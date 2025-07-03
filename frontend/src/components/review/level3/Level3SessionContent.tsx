'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, X, Trophy, Crown } from 'lucide-react';
import { useLevel3Session } from '@/hooks/useLevel3Session';
import { useUnifiedLevelSession } from '@/hooks/useUnifiedLevelSession';
import { Level3SessionHeader } from './Level3SessionHeader';
import { Level3QuestionDisplay } from './Level3QuestionDisplay';
import { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
import AtomFailureChoice from '@/components/review/AtomFailureChoice';

export function Level3SessionContent() {
  const searchParams = useSearchParams();

  // Check if this is part of a unified session
  const isUnifiedSession = searchParams.get('unified') === 'true';
  const sessionId = searchParams.get('sessionId');
  const atomId = searchParams.get('atomId');

  console.log('🎯 Level3SessionContent initialized:', {
    isUnifiedSession,
    sessionId,
    atomId
  });

  // Use different hooks based on session type
  const regularLevel3Session = useLevel3Session();
  const unifiedLevelSession = useUnifiedLevelSession();

  // Map currentQuestion to Level3QuestionResponse shape for unified session
  let mappedCurrentQuestion = null;
  if (isUnifiedSession && unifiedLevelSession.state.currentQuestion && unifiedLevelSession.state.atomData) {
    const cq = unifiedLevelSession.state.currentQuestion;

    // Use the enhanced Level 3 data if available
    if (cq.level3Data) {
      mappedCurrentQuestion = {
        question: {
          questionId: 'unified-level3-question',
          atomId: unifiedLevelSession.state.atomData.atomId,
          questionType: cq.level3Data.questionType || 'application',
          scenario: cq.level3Data.scenario || cq.questionText || 'Scenario not provided',
          task: cq.level3Data.task || cq.explanation || 'Explain and apply the concept in a practical situation.',
          constraints: cq.level3Data.constraints || [],
          expectedOutput: cq.level3Data.expectedOutput || '',
          evaluationCriteria: cq.level3Data.evaluationCriteria || [],
          difficultyLevel: cq.level3Data.difficultyLevel || 'intermediate',
          estimatedTimeMinutes: cq.level3Data.estimatedTimeMinutes || 15,
          hints: cq.level3Data.hints || []
        },
        atomId: unifiedLevelSession.state.atomData.atomId,
        atomTitle: unifiedLevelSession.state.atomData.title,
        atomContent: unifiedLevelSession.state.atomData.content,
        context: unifiedLevelSession.state.level3Context || {
          combinedContext: '',
          sources: [],
          relevanceScore: 1.0
        },
        showHint: false,
        guidance: cq.level3Data.task || cq.explanation || '',
        metadata: {}
      };
    } else {
      // Fallback for basic unified session mapping
      mappedCurrentQuestion = {
        question: {
          questionId: 'unified-level3-question',
          atomId: unifiedLevelSession.state.atomData.atomId,
          questionType: cq.questionType || 'application',
          scenario: cq.questionText || 'Scenario not provided',
          task: cq.explanation || 'Explain and apply the concept in a practical situation.',
          constraints: [],
          expectedOutput: '',
          evaluationCriteria: [],
          difficultyLevel: 'intermediate',
          estimatedTimeMinutes: 15,
          hints: []
        },
        atomId: unifiedLevelSession.state.atomData.atomId,
        atomTitle: unifiedLevelSession.state.atomData.title,
        atomContent: unifiedLevelSession.state.atomData.content,
        context: {
          combinedContext: '',
          sources: [],
          relevanceScore: 1.0
        },
        showHint: false,
        guidance: cq.explanation || '',
        metadata: {}
      };
    }
  } else if (!isUnifiedSession && regularLevel3Session.state.currentQuestion) {
    mappedCurrentQuestion = regularLevel3Session.state.currentQuestion;
  }

  // Choose which session to use based on context
  const { state, actions } = isUnifiedSession ? {
    // For unified sessions, create a bridge to use Level 3 functionality
    state: {
      ...regularLevel3Session.state,
      // Override with unified session data when available
      sessionId: unifiedLevelSession.state.sessionId,
      sessionData: unifiedLevelSession.state.sessionId ? {
        sessionId: unifiedLevelSession.state.sessionId,
        atomsToReview: unifiedLevelSession.state.atomData ? [unifiedLevelSession.state.atomData] : []
      } : null,
      currentAtom: unifiedLevelSession.state.atomData ? {
        atomId: unifiedLevelSession.state.atomData.atomId,
        title: unifiedLevelSession.state.atomData.title,
        content: unifiedLevelSession.state.atomData.content,
        level3Status: unifiedLevelSession.state.atomData.progressionStatus,
        currentLevel: unifiedLevelSession.state.atomData.currentReviewLevel,
        maxLevel: 3,
        keyConcepts: [],
        lastLevel3Score: undefined,
        level3CompletionDate: undefined
      } : null,
      currentQuestion: mappedCurrentQuestion,
      hasAnswered: unifiedLevelSession.state.hasAnswered,
      feedback: unifiedLevelSession.state.level3Feedback || null,
      // Level 3 specific state
      userResponse: unifiedLevelSession.state.level3UserResponse,
      showContentPreview: unifiedLevelSession.state.level3PreviewPhase === 'preview',
      contentPreviewTimeLeft: unifiedLevelSession.state.level3ContentPreviewTimeLeft,
      canStartTyping: unifiedLevelSession.state.level3CanStartTyping,
      previewPhase: unifiedLevelSession.state.level3PreviewPhase,
      showFeedback: unifiedLevelSession.state.showFeedback,
      isLoading: unifiedLevelSession.state.isLoading,
      error: unifiedLevelSession.state.error
    },
    actions: {
      ...regularLevel3Session.actions,
      initializeSession: async (sessionId?: string) => {
        if (sessionId && atomId) {
          await unifiedLevelSession.initializeUnifiedLevelSession(sessionId, atomId, 3);
          // Start the content preview timer after initialization
          unifiedLevelSession.startLevel3ContentPreview();
        }
        return sessionId || '';
      },
      loadQuestion: async () => {
        // For unified sessions, use the unified hook
        await unifiedLevelSession.getNextQuestion();
      },
      submitResponse: async () => {
        // Use the enhanced Level 3 submission method
        await unifiedLevelSession.submitLevel3Response();
      },
      handleResponseChange: (response: string) => {
        unifiedLevelSession.handleLevel3ResponseChange(response);
      },
      handleBackToReview: () => {
        unifiedLevelSession.backToUnifiedSession();
      },
      handleNext: () => {
        // Handle progression after Level 3 completion
        unifiedLevelSession.backToUnifiedSession();
      },
      handleSessionComplete: () => {
        unifiedLevelSession.backToUnifiedSession();
      },
      handleFailureChoice: () => {
        unifiedLevelSession.backToUnifiedSession();
      }
    }
  } : regularLevel3Session;

  const initializationRef = useRef(false);
  const [hasLoadedQuestion, setHasLoadedQuestion] = useState(false);

  // Initialize session on mount
  useEffect(() => {
    if (initializationRef.current) return;
    initializationRef.current = true;

    if (!sessionId || !atomId) {
      console.error('❌ Missing sessionId or atomId in URL:', { sessionId, atomId });
      unifiedLevelSession.updateState({
        error: 'Session ID hoặc Atom ID không tồn tại. Vui lòng quay lại và thử lại.',
        isLoading: false
      });
      return;
    }

    console.log('🚀 Initializing Level 3 session:', { sessionId, atomId, isUnifiedSession });

    if (isUnifiedSession) {
      // For unified sessions, initialize the unified session hook
      console.log('🔗 Initializing unified Level 3 session');
      unifiedLevelSession.initializeUnifiedLevelSession(sessionId, atomId, 3).then(() => {
        console.log('✅ UnifiedLevelSession state after init:', unifiedLevelSession.state);
        if (!unifiedLevelSession.state.error) {
          console.log('✅ Unified Level 3 session initialized, now getting question');
          unifiedLevelSession.getNextQuestion().then(() => {
            console.log('✅ getNextQuestion called successfully');
          }).catch((err) => {
            console.error('❌ Error in getNextQuestion:', err);
          });
        } else {
          console.error('❌ Error after unified session init:', unifiedLevelSession.state.error);
        }
      }).catch((error) => {
        console.error('❌ Failed to initialize unified Level 3 session:', error);
        unifiedLevelSession.updateState({
          error: 'Không thể khởi tạo phiên Level 3. Vui lòng thử lại.',
          isLoading: false
        });
      });
    } else {
      // For regular Level 3 sessions, use the regular hook
      console.log('🔗 Initializing regular Level 3 session');
      regularLevel3Session.actions.initializeSession(sessionId).then((initializedSessionId) => {
        console.log('✅ Level 3 session initialized, now loading question for atom:', atomId);
        // Load question for the specific atom
        regularLevel3Session.actions.loadQuestion(atomId, initializedSessionId);
      }).catch((error) => {
        console.error('❌ Failed to initialize Level 3 session:', error);
      });
    }
  }, [searchParams, actions, isUnifiedSession, sessionId, atomId, unifiedLevelSession, regularLevel3Session.actions]);

  // Effect chỉ gọi getNextQuestion khi state đã sẵn sàng và chưa gọi trước đó
  useEffect(() => {
    if (
      isUnifiedSession &&
      unifiedLevelSession.state.sessionId &&
      unifiedLevelSession.state.atomId &&
      unifiedLevelSession.state.currentLevel === 3 &&
      !hasLoadedQuestion
    ) {
      unifiedLevelSession.getNextQuestion();
      setHasLoadedQuestion(true);
    }
  }, [isUnifiedSession, unifiedLevelSession.state.sessionId, unifiedLevelSession.state.atomId, unifiedLevelSession.state.currentLevel, hasLoadedQuestion]);

  useEffect(() => {
    setHasLoadedQuestion(false);
  }, [unifiedLevelSession.state.atomId, unifiedLevelSession.state.currentLevel]);

  // Loading state
  if (state.isLoading && !state.sessionData) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">Loading Level 3 session...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (state.error) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <X className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            Error Loading Level 3
          </h3>
          <p className="text-[var(--foreground-secondary)] mb-6">
            {state.error}
          </p>
          <button
            onClick={actions.handleBackToReview}
            className="px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // No session data
  if (!state.sessionData || !state.currentAtom) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-8 h-8 text-yellow-600" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            No Session Data
          </h3>
          <p className="text-[var(--foreground-secondary)] mb-6">
            Unable to load Level 3 session data. Please try starting a new session.
          </p>
          <button
            onClick={actions.handleBackToReview}
            className="px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Session complete
  if (state.sessionComplete) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-gradient-to-r from-yellow-100 to-orange-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Crown className="w-8 h-8 text-yellow-600" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            Level 3 Complete!
          </h3>
          <p className="text-[var(--foreground-secondary)] mb-6">
            You&apos;ve completed your Level 3 review session. Excellent work on reaching mastery level!
          </p>
          <button
            onClick={actions.handleBackToReview}
            className="px-6 py-3 bg-gradient-to-r from-pink-500 to-purple-500 text-white rounded-lg hover:from-pink-600 hover:to-purple-600 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Get current atom index for regular sessions
  const currentAtomIndex = state.sessionData ?
    state.sessionData.atomsToReview.findIndex(
      (atom: { atomId: string }) => atom.atomId === state.currentAtom?.atomId
    ) : 0;


  // Main session interface (regular Level 3 sessions)
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Header */}
      <Level3SessionHeader
        atomIndex={currentAtomIndex}
        totalAtoms={state.sessionData?.atomsToReview.length || 1}
        currentAtom={state.currentAtom}
        sessionId={state.sessionId || undefined}
        atomTitle={state.currentAtom?.title}
        isUnified={isUnifiedSession}
        onBackToReview={actions.handleBackToReview}
        onBackToUnified={isUnifiedSession ? unifiedLevelSession.backToUnifiedSession : undefined}
        onEndSession={actions.handleSessionComplete}
      />

      {/* Main Content */}
      <div className="min-h-[calc(100vh-200px)]">
        {/* Main Question Area */}
        <div className="w-full overflow-y-auto">
          <div className="max-w-7xl mx-auto p-6">
            {state.showFailureChoice && state.currentAtomForChoice ? (
              // Show failure choice (like Level 1 and Level 2)
              <AtomFailureChoice
                atom={{
                  ...state.currentAtomForChoice,
                  reviewCount: 1, // Level 3 is single-attempt only
                  tags: state.currentAtomForChoice.keyConcepts || []
                }}
                onChoice={actions.handleFailureChoice}
                onBackToReview={actions.handleBackToReview}
                level={3}
                atomIndex={0} // Single atom progression
                totalAtoms={1} // Single atom progression
                hasNextAtom={false} // Single atom progression
              />
            ) : !state.currentQuestion ? (
              // Loading question
              <div className="flex items-center justify-center min-h-[400px]">
                <div className="text-center">
                  <div className="w-16 h-16 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <Trophy className="w-8 h-8 text-white" />
                  </div>
                  <p className="text-[var(--foreground-secondary)]">Loading Level 3 question...</p>
                </div>
              </div>
            ) : state.showFeedback && state.feedback ? (
              // Show feedback
              <Level3FeedbackDisplay
                feedback={{
                  isCorrect: state.feedback.isCorrect,
                  score: state.feedback.score,
                  feedback: state.feedback.feedback,
                  detailedFeedback: state.feedback.detailedFeedback,
                  evaluationLevel: state.feedback.evaluationLevel,
                  criterionScores: state.feedback.criterionScores,
                  nextAction: state.feedback.nextAction,
                  hasAchievedMastery: state.feedback.hasAchievedMastery,
                  conceptualUnderstanding: state.feedback.conceptualUnderstanding,
                  applicationSkill: state.feedback.applicationSkill,
                  practicalRelevance: state.feedback.practicalRelevance,
                  confidenceScore: state.feedback.confidenceScore,
                  performance: {
                    overallAccuracy: state.feedback.conceptualUnderstanding,
                    averageScore: state.feedback.score,
                    totalTimeSpent: 5000,
                    averageTimePerQuestion: 5000,
                    conceptualMastery: state.feedback.conceptualUnderstanding,
                    applicationSkill: state.feedback.applicationSkill,
                    practicalRelevance: state.feedback.practicalRelevance
                  },
                  reviewIntervalDescription: state.feedback.hasAchievedMastery ? 'Mastery achieved' : 'Needs improvement'
                }}
                onNext={actions.handleNext}
                isLoading={state.isLoading}
              />
            ) : (
              // Show question
              <Level3QuestionDisplay
                question={state.currentQuestion}
                currentAtom={state.currentAtom}
                userResponse={state.userResponse}
                onResponseChange={actions.handleResponseChange}
                onSubmit={actions.submitResponse}
                onSubmitResponse={isUnifiedSession ? async (userAnswer: string, responseTimeMs: number) => {
                  // Use the enhanced Level 3 submission method
                  await unifiedLevelSession.submitLevel3Response();
                  return {
                    isCorrect: unifiedLevelSession.state.hasCorrectAnswer,
                    score: unifiedLevelSession.state.level3Feedback?.score || 0,
                    feedback: unifiedLevelSession.state.level3Feedback?.feedback || 'Response submitted'
                  };
                } : undefined}
                isSubmitting={state.isSubmitting}
                showContentPreview={state.showContentPreview}
                contentPreviewTimeLeft={state.contentPreviewTimeLeft}
                canStartTyping={state.canStartTyping}
                previewPhase={state.previewPhase}
                isUnified={isUnifiedSession}
                hasAnswered={state.hasAnswered}
                feedback={state.feedback ? {
                  isCorrect: state.feedback.isCorrect,
                  score: state.feedback.score,
                  feedback: state.feedback.feedback,
                  message: state.feedback.feedback
                } : undefined}
                config={{
                  previewDurationSeconds: 8,
                  waitDurationSeconds: 3,
                  showProgressBar: true,
                  allowSkipPreview: false,
                  allowSkipWait: false,
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
