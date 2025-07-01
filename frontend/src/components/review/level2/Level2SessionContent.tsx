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

  const { state, actions } = regularLevel2Session; // For now, keep using regular session for non-unified functionality
  const initializationRef = useRef(false);

  // Initialize session on mount
  useEffect(() => {
    if (initializationRef.current) return;
    initializationRef.current = true;

    if (sessionId && atomId) {
      if (isUnifiedSession) {
        console.log('🚀 Initializing Level 2 unified session:', { sessionId, atomId });
        // Initialize unified session for Level 2
        unifiedLevelSession.initializeUnifiedLevelSession(sessionId, atomId, 2);
      } else {
        console.log('🚀 Initializing regular Level 2 session:', { sessionId, atomId });
        actions.initializeSession(sessionId, atomId).then((initializedSessionId) => {
          console.log('✅ Session initialized, now loading question for atom:', atomId);
          // Load question for the specific atom, passing the sessionId
          actions.loadQuestion(atomId, initializedSessionId);
        }).catch((error) => {
          console.error('❌ Failed to initialize session:', error);
        });
      }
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

  // Get the appropriate state based on session type
  const currentState = isUnifiedSession ? unifiedLevelSession.state : state;
  const currentAtomData = isUnifiedSession ? unifiedLevelSession.state.atomData : state.currentAtom;

  // Get current atom index for regular sessions
  const currentAtomIndex = !isUnifiedSession && state.sessionData ?
    state.sessionData.atomsToReview.findIndex(
      (atom: { atomId: string }) => atom.atomId === state.currentAtom?.atomId
    ) : 0;

  // Handle unified session rendering
  if (isUnifiedSession) {
    // Loading state for unified session
    if (currentState.isLoading) {
      return (
        <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
              <RefreshCw className="w-8 h-8 text-[var(--primary)] animate-spin" />
            </div>
            <p className="text-[var(--foreground-secondary)] font-medium">Loading Level 2 unified session...</p>
          </div>
        </div>
      );
    }

    // Error state for unified session
    if (currentState.error) {
      return (
        <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
          <div className="text-center max-w-md mx-auto p-6">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <X className="w-8 h-8 text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
              Unified Session Error
            </h3>
            <p className="text-[var(--foreground-secondary)] mb-6">
              {currentState.error}
            </p>
            <button
              onClick={unifiedLevelSession.backToUnifiedSession}
              className="px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
            >
              Back to Unified Session
            </button>
          </div>
        </div>
      );
    }

    // No atom data for unified session
    if (!currentAtomData) {
      return (
        <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
          <div className="text-center max-w-md mx-auto p-6">
            <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertCircle className="w-8 h-8 text-yellow-600" />
            </div>
            <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
              No Atom Data
            </h3>
            <p className="text-[var(--foreground-secondary)] mb-6">
              Unable to load atom data for Level 2 unified session.
            </p>
            <button
              onClick={unifiedLevelSession.backToUnifiedSession}
              className="px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
            >
              Back to Unified Session
            </button>
          </div>
        </div>
      );
    }

    // Render unified Level 2 session
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <Level2SessionHeader
          sessionId={sessionId || ''}
          atomTitle={currentAtomData.title}
          atomIndex={1}
          totalAtoms={1}
          isUnified={true}
          onBackToUnified={unifiedLevelSession.backToUnifiedSession}
        />

        <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
          <div className="max-w-4xl mx-auto">
            {/* Question Display */}
            {currentState.currentQuestion ? (
              <Level2QuestionDisplay
                question={currentState.currentQuestion}
                atomData={currentAtomData}
                onSubmitResponse={async (userAnswer: string, responseTimeMs: number) => {
                  const response = await unifiedLevelSession.submitResponse(userAnswer, responseTimeMs, false);
                  return response;
                }}
                isLoading={currentState.isLoading}
                hasAnswered={currentState.hasAnswered}
                feedback={currentState.feedback}
                isUnified={true}
              />
            ) : (
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-8 text-center">
                <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">
                  Ready for Level 2 Question
                </h3>
                <p className="text-[var(--foreground-secondary)] mb-6">
                  Click below to generate your Level 2 question for this atom.
                </p>
                <button
                  onClick={unifiedLevelSession.getNextQuestion}
                  disabled={currentState.isLoading}
                  className="bg-[var(--primary)] text-white px-6 py-3 rounded-lg hover:bg-[var(--primary)]/90 transition-colors font-medium disabled:opacity-50"
                >
                  {unifiedLevelSession.state.isLoading ? 'Loading...' : 'Generate Level 2 Question'}
                </button>
              </div>
            )}

            {/* Error Display */}
            {unifiedLevelSession.state.error && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-700">
                  <strong>Error:</strong> {unifiedLevelSession.state.error}
                </p>
              </div>
            )}

            {/* Navigation */}
            <div className="border-t border-[var(--border)] pt-6 mt-6">
              <button
                onClick={() => window.history.back()}
                className="px-4 py-2 text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors"
              >
                ← Back to Unified Session
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Main session interface (regular Level 2 sessions)
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Header */}
      <Level2SessionHeader
        atomIndex={currentAtomIndex}
        totalAtoms={state.sessionData.atomsToReview.length}
        currentAtom={state.currentAtom}
        onBackToReview={actions.handleBackToReview}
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
                isSubmitting={state.isSubmitting}
                showContentPreview={state.showContentPreview}
                contentPreviewTimeLeft={state.contentPreviewTimeLeft}
                canStartTyping={state.canStartTyping}
                previewPhase={state.previewPhase}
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
