import React from 'react';
import { UnifiedQuestionData, UnifiedEvaluationResult } from '@/hooks/useUnifiedSession';
import { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
import { Level3IntegratedInterface } from './Level3IntegratedInterface';
import CompletionChoice from '../CompletionChoice';
import { RefreshCw, AlertCircle } from 'lucide-react';

interface Level3SessionState {
  isLoading: boolean;
  error: string | null;
  currentAtom: { title?: string } | null;
  currentQuestion: UnifiedQuestionData | null;
  userAnswer: string;
  hasAnswered: boolean;
  feedback: UnifiedEvaluationResult | null;
  showFeedback: boolean;
  isSubmitting: boolean;
  isPausing: boolean;
  ragContextLoading: boolean;
  isSwappingQuestion?: boolean;
  questionSwapCount?: number;
  selectedDifficulty?: 'easy' | 'medium' | 'hard' | null;
  showDifficultySelection?: boolean;
  showCompletionChoice?: boolean;
}

interface Level3SessionOrchestratorProps {
  state: Level3SessionState;
  atomIndex: number;
  totalAtoms: number;
  onAnswerChange: (answer: string) => void;
  onSubmitAnswer: () => void;
  onContinueAfterFeedback: () => void;
  onBackToReview: () => void;
  onEndSession: () => void;
  onGenerateLevel3Question?: () => void;
  onSwapQuestion?: () => void;
  onContinueToNextAtom?: () => void;
  onPauseSession?: () => void;
  onDifficultySelect?: (difficulty: 'easy' | 'medium' | 'hard') => void;
  onCloseCompletionChoice?: () => void;
  onResetCurrentAction?: () => void;
  currentAction?: string | null;
  level3PopupClosed?: boolean;
}

export function Level3SessionOrchestrator({
  state,
  onAnswerChange,
  onSubmitAnswer,
  onContinueAfterFeedback,
  onBackToReview,
  onGenerateLevel3Question,
  onSwapQuestion,
  onContinueToNextAtom,
  onPauseSession,
  onDifficultySelect,
  onCloseCompletionChoice,
  onResetCurrentAction,
  currentAction,
  level3PopupClosed
}: Level3SessionOrchestratorProps) {
  
  // Loading state for initial setup
  if (state.isLoading && !state.currentAtom && !state.isSubmitting) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-[var(--primary)] animate-spin" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">Loading application session...</p>
          <p className="text-sm text-[var(--muted)] mt-2">Preparing challenge scenarios</p>
        </div>
      </div>
    );
  }

  // Error state
  if (state.error) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-[var(--error-light)] rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-8 h-8 text-[var(--error)]" />
          </div>
          <h2 className="text-xl font-bold text-[var(--foreground)] mb-4">Session Error</h2>
          <p className="text-[var(--foreground-secondary)] mb-6">{state.error}</p>
          <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3 justify-center">
            <button
              onClick={onBackToReview}
              className="px-4 py-2 bg-[var(--muted)] text-white rounded-lg hover:opacity-90 transition-colors"
            >
              Back to Review
            </button>
            {onGenerateLevel3Question && (
              <button
                onClick={onGenerateLevel3Question}
                className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors"
              >
                Retry
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // RAG Context Loading state
  if (state.ragContextLoading && !state.isSubmitting) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-[var(--secondary-light)] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-[var(--secondary)] animate-spin" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">Finding relevant context...</p>
          <p className="text-sm text-[var(--muted)] mt-2">Analyzing your notes to provide context</p>
        </div>
      </div>
    );
  }

  // Question Loading state - for initial generation
  if (state.isLoading && !state.currentQuestion && !state.isSubmitting) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-purple-600 animate-spin" />
          </div>
          <p className="text-gray-700 font-medium">Generating challenge question...</p>
          <p className="text-sm text-gray-500 mt-2">Creating a practical scenario for you</p>
        </div>
      </div>
    );
  }

  // Question Swapping Loading state - for New Question button
  if (state.isSwappingQuestion && !state.isSubmitting) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-purple-600 animate-spin" />
          </div>
          <p className="text-gray-700 font-medium">Generating new question...</p>
          <p className="text-sm text-gray-500 mt-2">Creating a different challenge scenario</p>
        </div>
      </div>
    );
  }

  // Main session interface - use integrated interface for professional two-column layout
  return (
    <div className="min-h-screen bg-gray-50 overflow-hidden">
      {/* Check if we need to show completion choice after feedback */}
      {state.showFeedback && state.feedback && (
        <div className="min-h-screen w-full overflow-y-auto">
          <div className="w-full">
            <Level3FeedbackDisplay
              feedback={state.feedback}
              onNext={onContinueAfterFeedback}
              isLoading={state.isSubmitting}
              showActionButtons={Boolean(currentAction === 'show_level3_feedback' && level3PopupClosed)}
              onContinueToNextAtom={onContinueToNextAtom}
              onPauseSession={onPauseSession}
              onResetCurrentAction={onResetCurrentAction}
              isSubmitting={state.isSubmitting}
              isPausing={state.isPausing}
            />

            {/* Show completion choices after feedback */}
            <CompletionChoice
              onContinue={onContinueToNextAtom || onContinueAfterFeedback}
              onPause={onPauseSession || onContinueAfterFeedback}
              onClose={onCloseCompletionChoice || (() => {})}
              isSubmitting={state.isSubmitting}
              atomTitle={state.currentAtom?.title || 'Unknown Atom'}
              score={state.feedback.score}
              level={3}
              isSuccess={state.feedback.score >= 50}
              isOpen={Boolean((currentAction === 'show_level3_feedback' || state.showCompletionChoice) && !level3PopupClosed)}
            />
          </div>
        </div>
      )}

      {/* Main integrated interface for difficulty selection and question display */}
      {!state.showFeedback && (
        <Level3IntegratedInterface
          currentAtom={state.currentAtom}
          currentQuestion={state.currentQuestion}
          userAnswer={state.userAnswer}
          hasAnswered={state.hasAnswered}
          feedback={state.feedback}
          showFeedback={state.showFeedback}
          isSubmitting={state.isSubmitting}
          isSwappingQuestion={state.isSwappingQuestion}
          questionSwapCount={state.questionSwapCount}
          selectedDifficulty={state.selectedDifficulty}
          showDifficultySelection={state.showDifficultySelection || false}
          isLoading={state.isLoading}
          onDifficultySelect={onDifficultySelect || (() => {})}
          onAnswerChange={onAnswerChange}
          onSubmitAnswer={onSubmitAnswer}
          onSwapQuestion={onSwapQuestion}
          onContinueAfterFeedback={onContinueAfterFeedback}
        />
      )}
    </div>
  );
}
