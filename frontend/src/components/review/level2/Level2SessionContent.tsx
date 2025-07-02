'use client';

import React, { useEffect, useRef, useState } from 'react';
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

  const state = isUnifiedSession
    ? {
        ...regularLevel2Session.state,
        ...unifiedLevelSession.state
      }
    : regularLevel2Session.state;

  const actions = isUnifiedSession
    ? {
        ...regularLevel2Session.actions,
        handleAnswerChange: unifiedLevelSession.handleLevel2AnswerChange,
        submitResponse: unifiedLevelSession.submitLevel2Response,
        // override các handler khác nếu cần
        handleBackToReview: unifiedLevelSession.backToUnifiedSession,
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

      actions.initializeSession(sessionId, atomId).then((initializedSessionId) => {
        console.log('✅ Level 2 session initialized, now loading question for atom:', atomId);
        // Load question for the specific atom
        // actions.loadQuestion(atomId, initializedSessionId);
      }).catch((error) => {
        console.error('❌ Failed to initialize Level 2 session:', error);
      });
    } else {
      console.log('❌ Missing sessionId or atomId in URL:', { sessionId, atomId });
    }
  }, [searchParams, actions, isUnifiedSession, sessionId, atomId, unifiedLevelSession]);

  // Sau khi khởi tạo unified session, chỉ gọi getNextQuestion khi state đã sẵn sàng
  useEffect(() => {
    if (
      unifiedLevelSession.state.sessionId &&
      unifiedLevelSession.state.atomId &&
      unifiedLevelSession.state.currentLevel === 2 &&
      !hasLoadedQuestion
    ) {
      // await unifiedLevelSession.getNextQuestion();
      setHasLoadedQuestion(true);
    }
  }, [unifiedLevelSession.state.sessionId, unifiedLevelSession.state.atomId, unifiedLevelSession.state.currentLevel, hasLoadedQuestion]);

  useEffect(() => {
    setHasLoadedQuestion(false);
  }, [unifiedLevelSession.state.atomId, unifiedLevelSession.state.currentLevel]);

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
  if (!state.currentAtom) {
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
            ) : state.showFeedback && (isUnifiedSession
              ? unifiedLevelSession.state.feedback && (
                  <Level2FeedbackDisplay
                    feedback={unifiedLevelSession.state.feedback}
                    onNext={actions.handleNext}
                    isLoading={unifiedLevelSession.state.isLoading}
                  />
                )
              : state.feedback && (
                  <Level2FeedbackDisplay
                    feedback={state.feedback}
                    onNext={actions.handleNext}
                    isLoading={state.isLoading}
                  />
                )
            ) ? (
              // Show question
              <Level2QuestionDisplay
                question={state.currentQuestion && 'atomId' in state.currentQuestion ? state.currentQuestion : { atomId: '', questionId: '', questionType: '', questionText: '', hint: '', guidance: '', explanation: '', noteParagraph: '', exampleAnswer: '', maxCharacters: 1000, minWords: 0, keyConcepts: [] }}
                currentAtom={state.currentAtom}
                userAnswer={isUnifiedSession ? unifiedLevelSession.state.userAnswer : state.userAnswer}
                onAnswerChange={actions.handleAnswerChange}
                onSubmit={actions.submitResponse}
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
            ) : (
              // Show question
              <Level2QuestionDisplay
                question={state.currentQuestion && 'atomId' in state.currentQuestion ? state.currentQuestion : { atomId: '', questionId: '', questionType: '', questionText: '', hint: '', guidance: '', explanation: '', noteParagraph: '', exampleAnswer: '', maxCharacters: 1000, minWords: 0, keyConcepts: [] }}
                currentAtom={state.currentAtom}
                userAnswer={isUnifiedSession ? unifiedLevelSession.state.userAnswer : state.userAnswer}
                onAnswerChange={actions.handleAnswerChange}
                onSubmit={actions.submitResponse}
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
