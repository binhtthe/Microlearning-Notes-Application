'use client';

import React, { useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { RefreshCw, AlertCircle, X } from 'lucide-react';
import { useLevel2Session } from '@/hooks/useLevel2Session';
import { useUnifiedLevelSession } from '@/hooks/useUnifiedLevelSession';
import { Level2SessionHeader } from './Level2SessionHeader';
import { Level2QuestionDisplay } from './Level2QuestionDisplay';
import { Level2FeedbackDisplay } from './Level2FeedbackDisplay';
import AtomFailureChoice from '@/components/review/AtomFailureChoice';

export function Level2SessionContent() {
  const searchParams = useSearchParams();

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

  // Create unified session bridge if needed
  const createUnifiedBridge = () => {
    if (!isUnifiedSession) return regularLevel2Session;

    return {
      state: {
        ...regularLevel2Session.state,
        sessionId: unifiedLevelSession.state.sessionId,
        currentAtom: unifiedLevelSession.state.atomData ? {
          atomId: unifiedLevelSession.state.atomData.atomId,
          title: unifiedLevelSession.state.atomData.title,
          content: unifiedLevelSession.state.atomData.content,
          level2Status: unifiedLevelSession.state.atomData.progressionStatus,
          currentLevel: unifiedLevelSession.state.atomData.currentReviewLevel,
          maxLevel: 3,
          keyConcepts: [],
          lastLevel2Score: undefined,
          level2CompletionDate: undefined
        } : null,
        currentQuestion: unifiedLevelSession.state.currentQuestion ? {
          atomId: unifiedLevelSession.state.atomData?.atomId || '',
          questionId: 'unified-question',
          questionText: unifiedLevelSession.state.currentQuestion.questionText,
          questionType: 'free_text',
          guidance: unifiedLevelSession.state.currentQuestion.explanation || '',
          hint: unifiedLevelSession.state.currentQuestion.hint || '',
          explanation: unifiedLevelSession.state.currentQuestion.explanation || '',
          noteParagraph: unifiedLevelSession.state.atomData?.content || '',
          exampleAnswer: 'Provide a comprehensive explanation demonstrating your understanding of the concept.',
          keyConcepts: [],
          maxCharacters: 1000,
          minWords: 50,
          estimatedTimeMinutes: 10,
          generatedAt: new Date().toISOString(),
          generationSource: 'unified'
        } : null,
        hasAnswered: unifiedLevelSession.state.hasAnswered,
        feedback: unifiedLevelSession.state.feedback ? {
          isCorrect: unifiedLevelSession.state.hasCorrectAnswer,
          score: unifiedLevelSession.state.hasCorrectAnswer ? 85 : 45,
          feedback: unifiedLevelSession.state.feedback,
          detailedFeedback: unifiedLevelSession.state.feedback,
          evaluationLevel: unifiedLevelSession.state.hasCorrectAnswer ? 'Good' : 'NeedsImprovement',
          semanticSimilarity: unifiedLevelSession.state.hasCorrectAnswer ? 0.85 : 0.45,
          conceptCoverage: unifiedLevelSession.state.hasCorrectAnswer ? 0.80 : 0.40,
          identifiedConcepts: [],
          missingConcepts: [],
          nextAction: unifiedLevelSession.state.hasCorrectAnswer ? 'continue' : 'retry',
          shouldUnlockLevel3: unifiedLevelSession.state.hasCorrectAnswer,
          performance: {
            averageScore: unifiedLevelSession.state.hasCorrectAnswer ? 85 : 45,
            averageResponseTime: 5000,
            conceptMasteryRate: unifiedLevelSession.state.hasCorrectAnswer ? 0.85 : 0.45,
            improvementTrend: 'stable'
          }
        } : null,
        isLoading: unifiedLevelSession.state.isLoading,
        error: unifiedLevelSession.state.error
      },
      actions: {
        ...regularLevel2Session.actions,
        initializeSession: async (sessionId?: string, atomId?: string) => {
          if (sessionId && atomId) {
            await unifiedLevelSession.initializeUnifiedLevelSession(sessionId, atomId, 2);
          }
          return sessionId || '';
        },
        loadQuestion: async () => {
          await unifiedLevelSession.getNextQuestion();
        },
        submitResponse: async () => {
          console.warn('Regular submitResponse called in unified session - this should not happen');
        },
        handleBackToReview: () => {
          unifiedLevelSession.backToUnifiedSession();
        }
      }
    };
  };

  const { state, actions } = createUnifiedBridge();

  const initializationRef = useRef(false);

  // Initialize session on mount
  useEffect(() => {
    if (initializationRef.current) return;
    initializationRef.current = true;

    if (sessionId && atomId) {
      console.log('🚀 Initializing Level 2 session:', { sessionId, atomId, isUnifiedSession });

      actions.initializeSession(sessionId, atomId).then((initializedSessionId) => {
        console.log('✅ Level 2 session initialized, now loading question for atom:', atomId);
        // Load question for the specific atom
        actions.loadQuestion(atomId, initializedSessionId);
      }).catch((error) => {
        console.error('❌ Failed to initialize Level 2 session:', error);
      });
    } else {
      console.log('❌ Missing sessionId or atomId in URL:', { sessionId, atomId });
    }
  }, [searchParams, actions, isUnifiedSession, sessionId, atomId, unifiedLevelSession]);

  // Loading state
  if (state.isLoading && !state.sessionData) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-[var(--primary)] animate-spin" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">Loading Level 2 session...</p>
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
            Error Loading Level 2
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
            ) : !state.currentQuestion ? (
              // Loading question
              <div className="flex items-center justify-center min-h-[400px]">
                <div className="text-center">
                  <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
                  <p className="text-[var(--foreground-secondary)]">Loading question...</p>
                </div>
              </div>
            ) : state.showFeedback && state.feedback ? (
              // Show feedback
              <Level2FeedbackDisplay
                feedback={state.feedback}
                onNext={actions.handleNext}
                isLoading={state.isLoading}
              />
            ) : (
              // Show question
              <Level2QuestionDisplay
                question={state.currentQuestion}
                currentAtom={state.currentAtom}
                userAnswer={state.userAnswer}
                onAnswerChange={actions.handleAnswerChange}
                onSubmit={actions.submitResponse}
                onSubmitResponse={isUnifiedSession ? async (userAnswer: string, responseTimeMs: number) => {
                  const result = await unifiedLevelSession.submitResponse(userAnswer, responseTimeMs, false);
                  // Transform the result to match the expected type
                  return {
                    isCorrect: result?.isCorrect || false,
                    score: result?.score || 0,
                    feedback: result?.feedback || 'Response submitted'
                  };
                } : undefined}
                isSubmitting={state.isSubmitting}
                showContentPreview={state.showContentPreview}
                contentPreviewTimeLeft={state.contentPreviewTimeLeft}
                canStartTyping={state.canStartTyping}
                previewPhase={state.previewPhase}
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
