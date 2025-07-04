'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { RefreshCw, AlertCircle, X } from 'lucide-react';
import { useLevel2Session } from '@/hooks/useLevel2Session';
import { useUnifiedLevelSession } from '@/hooks/useUnifiedLevelSession';
import { unifiedReviewService } from '@/services/unifiedReviewService';
import { Level2SessionHeader } from './Level2SessionHeader';
import { Level2QuestionDisplay } from './Level2QuestionDisplay';
import { Level2FeedbackDisplay } from './Level2FeedbackDisplay';
import AtomFailureChoice from '@/components/review/AtomFailureChoice';

export function Level2SessionContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // Check if this is part of a unified session
  const isUnifiedSession = searchParams.get('unified') === 'true';
  const sessionId = searchParams.get('sessionId');
  const atomId = searchParams.get('atomId');

  console.log('🎯 Level2SessionContent initialized:', {
    isUnifiedSession,
    sessionId,
    atomId
  });

  // Use different hooks based on session type
  const regularLevel2Session = useLevel2Session();
  const unifiedLevelSession = useUnifiedLevelSession();

  const state = isUnifiedSession
    ? {
        // For unified sessions, use unified session state as primary source
        sessionId: unifiedLevelSession.state.sessionId,
        sessionData: null, // Unified sessions don't use regular session data
        currentAtom: null, // Will be derived from atomData
        isLoading: unifiedLevelSession.state.isLoading,
        error: unifiedLevelSession.state.error,
        currentQuestion: unifiedLevelSession.state.currentQuestion,
        userAnswer: unifiedLevelSession.state.userAnswer,
        hasAnswered: unifiedLevelSession.state.hasAnswered,
        feedback: unifiedLevelSession.state.feedback,
        questionStartTime: unifiedLevelSession.state.questionStartTime,
        // Content preview state - use unified session values
        showContentPreview: unifiedLevelSession.state.showContentPreview,
        contentPreviewTimeLeft: unifiedLevelSession.state.contentPreviewTimeLeft,
        canStartTyping: unifiedLevelSession.state.canStartTyping,
        previewPhase: unifiedLevelSession.state.previewPhase,
        // Progress state
        currentAttempt: unifiedLevelSession.state.currentAttempt,
        maxAttempts: unifiedLevelSession.state.maxAttempts,
        hasCorrectAnswer: unifiedLevelSession.state.hasCorrectAnswer,
        sessionComplete: false, // Managed by unified session
        // UI state
        showFeedback: unifiedLevelSession.state.showFeedback,
        showNextButton: unifiedLevelSession.state.showNextButton,
        isSubmitting: unifiedLevelSession.state.isSubmitting,
        showFailureChoice: false,
        currentAtomForChoice: null,
      }
    : regularLevel2Session.state;

  const actions = isUnifiedSession
    ? {
        ...regularLevel2Session.actions,
        handleAnswerChange: unifiedLevelSession.handleLevel2AnswerChange,
        submitResponse: unifiedLevelSession.submitLevel2Response,
        handleBackToReview: unifiedLevelSession.backToUnifiedSession,
        handleNext: async () => {
          // Handle next action after Level 2 completion in unified session
          if (unifiedLevelSession.state.feedback) {
            try {
              const progression = await unifiedReviewService.getAtomProgression(unifiedLevelSession.state.atomId!);

              if (progression.progressionStatus === 'ReadyForReview' && progression.currentReviewLevel === 3) {
                // Move to Level 3
                router.push(`/review/session/level3?sessionId=${unifiedLevelSession.state.sessionId}&atomId=${unifiedLevelSession.state.atomId}&unified=true`);
              } else if (progression.progressionStatus === 'AllLevelsCompleted') {
                // Return to unified session
                unifiedLevelSession.backToUnifiedSession();
              } else {
                // Default: back to unified session
                unifiedLevelSession.backToUnifiedSession();
              }
            } catch (error) {
              console.error('Error handling Level 2 next action:', error);
              unifiedLevelSession.backToUnifiedSession();
            }
          }
        }
      }
    : regularLevel2Session.actions;

  const initializationRef = useRef(false);
  const [hasLoadedQuestion, setHasLoadedQuestion] = useState(false);

  // Initialize session on mount
  useEffect(() => {
    if (initializationRef.current) return;
    initializationRef.current = true;

    if (sessionId && atomId) {
      console.log('🚀 Initializing Level 2 session:', { sessionId, atomId, isUnifiedSession });

      if (isUnifiedSession) {
        // Initialize unified Level 2 session
        unifiedLevelSession.initializeUnifiedLevelSession(sessionId, atomId, 2).then(() => {
          console.log('✅ Unified Level 2 session initialized for atom:', atomId);
        }).catch((error) => {
          console.error('❌ Failed to initialize unified Level 2 session:', error);
        });
      } else {
        // Initialize regular Level 2 session
        actions.initializeSession(sessionId, atomId).then((initializedSessionId) => {
          console.log('✅ Regular Level 2 session initialized, now loading question for atom:', atomId);
          actions.loadQuestion(atomId, initializedSessionId);
        }).catch((error) => {
          console.error('❌ Failed to initialize regular Level 2 session:', error);
        });
      }
    } else {
      console.log('❌ Missing sessionId or atomId in URL:', { sessionId, atomId });
    }
  }, [searchParams, actions, isUnifiedSession, sessionId, atomId, unifiedLevelSession]);

  // Load Level 2 question when unified session is ready
  useEffect(() => {
    if (
      isUnifiedSession &&
      unifiedLevelSession.state.sessionId &&
      unifiedLevelSession.state.atomId &&
      unifiedLevelSession.state.currentLevel === 2 &&
      unifiedLevelSession.state.atomData &&
      !hasLoadedQuestion &&
      !unifiedLevelSession.state.isLoading &&
      !unifiedLevelSession.state.currentQuestion
    ) {
      console.log('🎯 Loading Level 2 question for unified session');
      unifiedLevelSession.loadLevel2Question();
      setHasLoadedQuestion(true);
    }
  }, [
    isUnifiedSession,
    unifiedLevelSession.state.sessionId,
    unifiedLevelSession.state.atomId,
    unifiedLevelSession.state.currentLevel,
    unifiedLevelSession.state.atomData,
    unifiedLevelSession.state.isLoading,
    unifiedLevelSession.state.currentQuestion,
    hasLoadedQuestion,
    unifiedLevelSession
  ]);

  // Reset question loading state when atom or level changes
  useEffect(() => {
    setHasLoadedQuestion(false);
  }, [unifiedLevelSession.state.atomId, unifiedLevelSession.state.currentLevel]);

  // Loading state - handle both unified and regular sessions
  const isLoadingSession = isUnifiedSession
    ? unifiedLevelSession.state.isLoading && !unifiedLevelSession.state.atomData
    : state.isLoading && !state.sessionData;

  if (isLoadingSession) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-[var(--primary)] animate-spin" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">
            Loading {isUnifiedSession ? 'unified' : ''} Level 2 session...
          </p>
        </div>
      </div>
    );
  }

  // Error state - handle both unified and regular sessions
  const currentError = isUnifiedSession ? unifiedLevelSession.state.error : state.error;

  if (currentError) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <X className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            Error Loading Level 2
          </h3>
          <p className="text-[var(--foreground-secondary)] mb-6">
            {currentError}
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

  // No session data - handle both unified and regular sessions
  const hasSessionData = isUnifiedSession
    ? unifiedLevelSession.state.atomData
    : state.currentAtom;

  if (!hasSessionData) {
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
            Unable to load Level 2 session data. Please try starting a new session.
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
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <RefreshCw className="w-8 h-8 text-green-600" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            Session Complete!
          </h3>
          <p className="text-[var(--foreground-secondary)] mb-6">
            You&apos;ve completed your Level 2 review session. Great work!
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

  // Get current atom index for regular sessions
  const currentAtomIndex = state.sessionData ?
    state.sessionData.atomsToReview.findIndex(
      (atom: { atomId: string }) => atom.atomId === state.currentAtom?.atomId
    ) : 0;

  // Main session interface (regular Level 2 sessions)
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Header */}
      <Level2SessionHeader
        atomIndex={isUnifiedSession ? 0 : currentAtomIndex}
        totalAtoms={isUnifiedSession ? 1 : (state.sessionData?.atomsToReview.length || 1)}
        currentAtom={isUnifiedSession ?
          unifiedLevelSession.state.atomData ? (() => {
            const atomData = unifiedLevelSession.state.atomData;
            const cq = unifiedLevelSession.state.currentQuestion;

            // Extract keyConcepts for header display
            const extractedKeyConcepts = (() => {
              if (cq && Array.isArray((cq as Record<string, unknown>).keyConcepts)) {
                return (cq as Record<string, unknown>).keyConcepts as string[];
              }
              if (cq && Array.isArray((cq as Record<string, unknown>).KeyConcepts)) {
                return (cq as Record<string, unknown>).KeyConcepts as string[];
              }
              if (Array.isArray((atomData as Record<string, unknown>).keyConcepts)) {
                return (atomData as Record<string, unknown>).keyConcepts as string[];
              }
              return [];
            })();

            return {
              atomId: atomData.atomId,
              title: atomData.title,
              content: atomData.content,
              currentLevel: atomData.currentReviewLevel,
              level2Status: 'active',
              maxLevel: 3,
              keyConcepts: extractedKeyConcepts
            };
          })() : null :
          state.currentAtom
        }
        sessionId={isUnifiedSession ? unifiedLevelSession.state.sessionId || undefined : state.sessionId || undefined}
        atomTitle={isUnifiedSession ? unifiedLevelSession.state.atomData?.title : state.currentAtom?.title}
        isUnified={isUnifiedSession}
        onBackToReview={actions.handleBackToReview}
        onBackToUnified={isUnifiedSession ? unifiedLevelSession.backToUnifiedSession : undefined}
        onEndSession={isUnifiedSession ? undefined : actions.handleSessionComplete}
      />

      {/* Main Content */}
      <div className="min-h-[calc(100vh-200px)]">
        {/* Main Question Area - Optimized for horizontal layout */}
        <div className="w-full overflow-y-auto">
          <div className="max-w-7xl mx-auto p-6">
            {state.showFailureChoice && state.currentAtomForChoice ? (
              // Show failure choice (like Level 1)
              <AtomFailureChoice
                atom={{
                  ...state.currentAtomForChoice,
                  reviewCount: 0, // Default value for Level 2
                  tags: state.currentAtomForChoice.keyConcepts || [] // Use keyConcepts as tags
                }}
                onChoice={actions.handleFailureChoice}
                onBackToReview={actions.handleBackToReview}
                level={2}
                atomIndex={0} // Single atom progression
                totalAtoms={1} // Single atom progression
                hasNextAtom={false} // Single atom progression
              />
            ) : !state.currentQuestion && !(isUnifiedSession && unifiedLevelSession.state.currentQuestion) ? (
              // Loading question
              <div className="flex items-center justify-center min-h-[400px]">
                <div className="text-center">
                  <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
                  <p className="text-[var(--foreground-secondary)]">Loading question...</p>
                </div>
              </div>
            ) : (isUnifiedSession ? unifiedLevelSession.state.showFeedback : state.showFeedback) &&
              (isUnifiedSession ? unifiedLevelSession.state.feedback : state.feedback) ? (
              // Show feedback
              <Level2FeedbackDisplay
                feedback={isUnifiedSession ? unifiedLevelSession.state.feedback! : state.feedback!}
                onNext={actions.handleNext}
                isLoading={isUnifiedSession ? unifiedLevelSession.state.isLoading : state.isLoading}
              />
            ) : (
              // Show question
              <Level2QuestionDisplay
                question={isUnifiedSession && unifiedLevelSession.state.currentQuestion ?
                  (() => {
                    const cq = unifiedLevelSession.state.currentQuestion;
                    console.log('🔍 Mapping unified question data:', cq);

                    // Extract keyConcepts from the question response
                    // The backend sends keyConcepts in the Level2QuestionResponse
                    const extractedKeyConcepts = (() => {
                      // Try to get keyConcepts from various possible locations in the response
                      if (Array.isArray((cq as Record<string, unknown>).keyConcepts)) {
                        return (cq as Record<string, unknown>).keyConcepts as string[];
                      }
                      if (Array.isArray((cq as Record<string, unknown>).KeyConcepts)) {
                        return (cq as Record<string, unknown>).KeyConcepts as string[];
                      }
                      // Fallback: extract from atom data if available
                      if (unifiedLevelSession.state.atomData && Array.isArray((unifiedLevelSession.state.atomData as Record<string, unknown>).keyConcepts)) {
                        return (unifiedLevelSession.state.atomData as Record<string, unknown>).keyConcepts as string[];
                      }
                      // Default fallback concepts for Level 2
                      return ['main concept', 'understanding', 'explanation'];
                    })();

                    console.log('🎯 Extracted keyConcepts:', extractedKeyConcepts);

                    return {
                      atomId: unifiedLevelSession.state.atomId || '',
                      questionId: 'unified-question',
                      questionType: cq.questionType || 'essay',
                      questionText: cq.questionText || cq.question || 'Express the content you just saw in your own words.',
                      hint: cq.hint || 'Think about the main ideas and explain them clearly in your own words.',
                      guidance: (cq as Record<string, unknown>).guidance as string || cq.explanation || 'Write a comprehensive explanation that demonstrates your understanding.',
                      explanation: cq.explanation || 'Level 2 tests your understanding by asking you to explain concepts in your own words.',
                      noteParagraph: unifiedLevelSession.state.atomData?.content || '',
                      exampleAnswer: (cq as Record<string, unknown>).exampleAnswer as string || 'A good answer should demonstrate understanding of the main concepts and explain them clearly in your own words.',
                      maxCharacters: (cq as Record<string, unknown>).maxCharacters as number || 1000,
                      minWords: (cq as Record<string, unknown>).minWords as number || 50,
                      keyConcepts: extractedKeyConcepts
                    };
                  })() :
                  state.currentQuestion && 'atomId' in state.currentQuestion ? state.currentQuestion :
                  {
                    atomId: '',
                    questionId: '',
                    questionType: '',
                    questionText: '',
                    hint: '',
                    guidance: '',
                    explanation: '',
                    noteParagraph: '',
                    exampleAnswer: '',
                    maxCharacters: 1000,
                    minWords: 0,
                    keyConcepts: []
                  }
                }
                currentAtom={isUnifiedSession ?
                  unifiedLevelSession.state.atomData ? (() => {
                    const atomData = unifiedLevelSession.state.atomData;
                    const cq = unifiedLevelSession.state.currentQuestion;

                    // Extract keyConcepts from question data or atom data
                    const extractedKeyConcepts = (() => {
                      if (cq && Array.isArray((cq as Record<string, unknown>).keyConcepts)) {
                        return (cq as Record<string, unknown>).keyConcepts as string[];
                      }
                      if (cq && Array.isArray((cq as Record<string, unknown>).KeyConcepts)) {
                        return (cq as Record<string, unknown>).KeyConcepts as string[];
                      }
                      if (Array.isArray((atomData as Record<string, unknown>).keyConcepts)) {
                        return (atomData as Record<string, unknown>).keyConcepts as string[];
                      }
                      return ['main concept', 'understanding', 'explanation'];
                    })();

                    console.log('🎯 Current atom keyConcepts:', extractedKeyConcepts);

                    return {
                      atomId: atomData.atomId,
                      title: atomData.title,
                      content: atomData.content,
                      currentLevel: atomData.currentReviewLevel,
                      level2Status: 'active',
                      maxLevel: 3,
                      keyConcepts: extractedKeyConcepts
                    };
                  })() : null :
                  state.currentAtom
                }
                userAnswer={isUnifiedSession ? unifiedLevelSession.state.userAnswer : state.userAnswer}
                onAnswerChange={isUnifiedSession ? unifiedLevelSession.handleLevel2AnswerChange : actions.handleAnswerChange}
                onSubmit={isUnifiedSession ? unifiedLevelSession.submitLevel2Response : actions.submitResponse}
                onSubmitResponse={isUnifiedSession ? async (userAnswer: string, responseTimeMs: number) => {
                  const result = await unifiedLevelSession.submitResponse(userAnswer, responseTimeMs, false);
                  return {
                    isCorrect: result?.isCorrect || false,
                    score: result?.score || 0,
                    feedback: result?.feedback || 'Response submitted'
                  };
                } : undefined}
                isSubmitting={isUnifiedSession ? unifiedLevelSession.state.isSubmitting : state.isSubmitting}
                showContentPreview={isUnifiedSession ? unifiedLevelSession.state.showContentPreview : state.showContentPreview}
                contentPreviewTimeLeft={isUnifiedSession ? unifiedLevelSession.state.contentPreviewTimeLeft : state.contentPreviewTimeLeft}
                canStartTyping={isUnifiedSession ? unifiedLevelSession.state.canStartTyping : state.canStartTyping}
                previewPhase={isUnifiedSession ? unifiedLevelSession.state.previewPhase : state.previewPhase}
                isUnified={isUnifiedSession}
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
