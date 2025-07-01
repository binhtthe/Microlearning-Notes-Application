'use client';

import React, { useEffect, useRef } from 'react';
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

  const { state, actions } = regularLevel3Session; // For now, keep using regular session for non-unified functionality
  const initializationRef = useRef(false);

  // Initialize session on mount
  useEffect(() => {
    if (initializationRef.current) return;
    initializationRef.current = true;

    if (sessionId && atomId) {
      if (isUnifiedSession) {
        console.log('🚀 Initializing Level 3 unified session:', { sessionId, atomId });
        // Initialize unified session for Level 3
        unifiedLevelSession.initializeUnifiedLevelSession(sessionId, atomId, 3);
      } else {
        console.log('🚀 Initializing regular Level 3 session:', { sessionId, atomId });
        actions.initializeSession(sessionId).then((initializedSessionId) => {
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
            <div className="w-16 h-16 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
              <Trophy className="w-8 h-8 text-white" />
            </div>
            <p className="text-[var(--foreground-secondary)] font-medium">Loading Level 3 unified session...</p>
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
              Unable to load atom data for Level 3 unified session.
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

    // Render unified Level 3 session
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <Level3SessionHeader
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
              <Level3QuestionDisplay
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
                <div className="w-16 h-16 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Crown className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">
                  Ready for Level 3 Challenge
                </h3>
                <p className="text-[var(--foreground-secondary)] mb-6">
                  Level 3 focuses on real-world application and deep understanding. Click below to generate your advanced question.
                </p>
                <button
                  onClick={unifiedLevelSession.getNextQuestion}
                  disabled={currentState.isLoading}
                  className="bg-gradient-to-r from-pink-500 to-purple-500 text-white px-6 py-3 rounded-lg hover:from-pink-600 hover:to-purple-600 transition-colors font-medium disabled:opacity-50"
                >
                  {currentState.isLoading ? 'Loading...' : 'Generate Level 3 Question'}
                </button>
              </div>
            )}

            {/* Error Display */}
            {currentState.error && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-700">
                  <strong>Error:</strong> {currentState.error}
                </p>
              </div>
            )}

            {/* Navigation */}
            <div className="border-t border-[var(--border)] pt-6 mt-6">
              <button
                onClick={unifiedLevelSession.backToUnifiedSession}
                className="px-4 py-2 text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors"
              >
                ← Back to Unified Session
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Main session interface (regular Level 3 sessions)
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Header */}
      <Level3SessionHeader
        atomIndex={currentAtomIndex}
        totalAtoms={state.sessionData.atomsToReview.length}
        currentAtom={state.currentAtom}
        onBackToReview={actions.handleBackToReview}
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
                feedback={state.feedback}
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
