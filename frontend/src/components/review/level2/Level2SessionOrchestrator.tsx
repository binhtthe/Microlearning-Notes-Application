'use client';

import React from 'react';
import { RefreshCw, AlertCircle, X, CheckCircle } from 'lucide-react';
import { Level2QuestionDisplay } from './Level2QuestionDisplay';
import { Level2FeedbackDisplay } from './Level2FeedbackDisplay';
import { Level2CelebrationScreen } from './Level2CelebrationScreen';
import { UnifiedQuestionData, UnifiedEvaluationResult } from '@/hooks/useUnifiedSession';

interface Level2SessionState {
  isLoading: boolean;
  error: string | null;
  currentAtom: unknown;
  currentQuestion: UnifiedQuestionData | null;
  userAnswer: string;
  hasAnswered: boolean;
  feedback: UnifiedEvaluationResult | null;
  showFeedback: boolean;
  showCelebration: boolean;
  sessionComplete: boolean;
  isSubmitting: boolean;
  // Preview state
  showContentPreview: boolean;
  contentPreviewTimeLeft: number;
  canStartTyping: boolean;
  previewPhase: 'showing' | 'waiting' | 'ready' | 'completed';
  // Main response action
  currentAction?: string;
}

interface Level2SessionOrchestratorProps {
  state: Level2SessionState;
  atomIndex: number;
  totalAtoms: number;
  onAnswerChange: (answer: string) => void;
  onSubmitAnswer: () => void;
  onContinueAfterFeedback: () => void;
  onBackToReview: () => void;
  onEndSession: () => void;
  onStartLevel2: () => void;
  onContinueToNextAtom?: () => void;
  onPauseSession?: () => void;
  onCloseCompletionChoice?: () => void;
  level2PopupClosed?: boolean;
  onResetCurrentAction?: () => void;
}

export function Level2SessionOrchestrator({
  state,
  atomIndex,
  totalAtoms,
  onAnswerChange,
  onSubmitAnswer,
  onContinueAfterFeedback,
  onBackToReview,
  onStartLevel2,
  onContinueToNextAtom,
  onPauseSession,
  onCloseCompletionChoice,
  level2PopupClosed,
  onResetCurrentAction
}: Level2SessionOrchestratorProps) {
  
  // Loading state
  if (state.isLoading && !state.currentAtom) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-purple-600 animate-spin" />
          </div>
          <p className="text-gray-700 font-medium">Loading understanding session...</p>
          <p className="text-sm text-gray-500 mt-2">Preparing comprehension challenges</p>
        </div>
      </div>
    );
  }

  // Error state
  if (state.error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <X className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Error Loading Level 2
          </h3>
          <p className="text-gray-600 mb-6">
            {state.error}
          </p>
          <button
            onClick={onBackToReview}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-8 h-8 text-yellow-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No Session Data
          </h3>
          <p className="text-gray-600 mb-6">
            Unable to load Level 2 session data. Please try starting a new session.
          </p>
          <button
            onClick={onBackToReview}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Session Complete!
          </h3>
          <p className="text-gray-600 mb-6">
            You&apos;ve completed your Level 2 review session. Great work!
          </p>
          <button
            onClick={onBackToReview}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Show celebration screen when Level 2 is unlocked
  if (state.showCelebration) {
    return (
      <Level2CelebrationScreen
        atomTitle={(state.currentAtom as { title?: string })?.title || 'Unknown Atom'}
        atomIndex={atomIndex}
        totalAtoms={totalAtoms}
        onContinueToLevel2={onStartLevel2}
        onBackToReview={onBackToReview}
      />
    );
  }

  // Main session interface
  return (
    <div className="bg-gray-50">
     
      {/* Main Content */}
      <div className="w-full">
        <div className="max-w-7xl mx-auto px-4 pt-2">
            {!state.currentQuestion ? (
              // Loading question
              <div className="flex items-center justify-center min-h-[400px]">
                <div className="text-center">
                  <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
                    <RefreshCw className="w-8 h-8 text-purple-600 animate-spin" />
                  </div>
                  <p className="text-gray-700 font-medium">Generating understanding question...</p>
                  <p className="text-sm text-gray-500 mt-2">Preparing your comprehension test</p>
                </div>
              </div>
            ) : state.showFeedback && state.feedback ? (
              // Show feedback
              <Level2FeedbackDisplay
                feedback={state.feedback}
                onNext={onContinueAfterFeedback}
                isLoading={state.isLoading}
                atomTitle={(state.currentAtom as { title?: string })?.title || 'Unknown Atom'}
                onContinueToNextAtom={onContinueToNextAtom}
                onPauseSession={onPauseSession}
                currentAction={state.currentAction}
                onCloseCompletionChoice={onCloseCompletionChoice}
                level2PopupClosed={level2PopupClosed}
                onResetCurrentAction={onResetCurrentAction}
              />
            ) : (
              // Show question
              <Level2QuestionDisplay
                question={state.currentQuestion}
                currentAtom={state.currentAtom}
                userAnswer={state.userAnswer}
                onAnswerChange={onAnswerChange}
                onSubmit={onSubmitAnswer}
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
  );
}
