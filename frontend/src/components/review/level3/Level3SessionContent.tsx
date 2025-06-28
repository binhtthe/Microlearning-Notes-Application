'use client';

import React, { useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, X, Trophy, Crown } from 'lucide-react';
import { useLevel3Session } from '@/hooks/useLevel3Session';
import { Level3SessionHeader } from './Level3SessionHeader';
import { Level3QuestionDisplay } from './Level3QuestionDisplay';
import { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
import AtomFailureChoice from '@/components/review/AtomFailureChoice';

export function Level3SessionContent() {
  const searchParams = useSearchParams();
  const { state, actions } = useLevel3Session();
  const initializationRef = useRef(false);

  // Initialize session on mount
  useEffect(() => {
    if (initializationRef.current) return;
    initializationRef.current = true;

    const sessionId = searchParams.get('sessionId');
    const atomId = searchParams.get('atomId');

    if (sessionId && atomId) {
      console.log('🚀 Initializing Level 3 session:', { sessionId, atomId });
      actions.initializeSession(sessionId).then((initializedSessionId) => {
        console.log('✅ Session initialized, now loading question for atom:', atomId);
        // Load question for the specific atom, passing the sessionId
        actions.loadQuestion(atomId, initializedSessionId);
      }).catch((error) => {
        console.error('❌ Failed to initialize session:', error);
      });
    } else {
      console.log('❌ Missing sessionId or atomId in URL:', { sessionId, atomId });
    }
  }, [searchParams, actions]);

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

  // Get current atom index
  const currentAtomIndex = state.sessionData.atomsToReview.findIndex(
    (atom: { atomId: string }) => atom.atomId === state.currentAtom?.atomId
  );

  // Main session interface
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
                  reviewCount: state.currentAtomForChoice.level3AttemptCount || 0,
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
