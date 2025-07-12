import React from 'react';
import { UnifiedQuestionData, UnifiedEvaluationResult } from '@/hooks/useUnifiedSession';
import { Level3QuestionDisplay } from './Level3QuestionDisplay';
import { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
import { RefreshCw, AlertCircle } from 'lucide-react';

interface Level3SessionState {
  isLoading: boolean;
  error: string | null;
  currentAtom: any;
  currentQuestion: UnifiedQuestionData | null;
  userAnswer: string;
  hasAnswered: boolean;
  feedback: UnifiedEvaluationResult | null;
  showFeedback: boolean;
  isSubmitting: boolean;
  ragContextLoading: boolean;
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
}

export function Level3SessionOrchestrator({
  state,
  atomIndex,
  totalAtoms,
  onAnswerChange,
  onSubmitAnswer,
  onContinueAfterFeedback,
  onBackToReview,
  onEndSession,
  onGenerateLevel3Question
}: Level3SessionOrchestratorProps) {
  
  // Loading state for initial setup
  if (state.isLoading && !state.currentAtom) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-purple-600 animate-spin" />
          </div>
          <p className="text-gray-600 font-medium">Loading Level 3 session...</p>
          <p className="text-sm text-gray-500 mt-2">Preparing application scenarios</p>
        </div>
      </div>
    );
  }

  // Error state
  if (state.error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-4">Session Error</h2>
          <p className="text-gray-600 mb-6">{state.error}</p>
          <div className="flex space-x-3 justify-center">
            <button
              onClick={onBackToReview}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
            >
              Back to Review
            </button>
            {onGenerateLevel3Question && (
              <button
                onClick={onGenerateLevel3Question}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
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
  if (state.ragContextLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
          <p className="text-gray-600 font-medium">Finding relevant context...</p>
          <p className="text-sm text-gray-500 mt-2">Analyzing your notes to provide context</p>
        </div>
      </div>
    );
  }

  // Question Loading state
  if (state.isLoading && !state.currentQuestion) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-purple-600 animate-spin" />
          </div>
          <p className="text-gray-600 font-medium">Generating application question...</p>
          <p className="text-sm text-gray-500 mt-2">Creating a real-world scenario for you</p>
        </div>
      </div>
    );
  }

  // Main session interface
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Progress Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-lg font-semibold text-gray-900">Level 3 Review</h1>
            <span className="text-sm text-gray-500">
              Atom {atomIndex + 1} of {totalAtoms}
            </span>
          </div>
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-purple-600 rounded-full"></div>
              <span className="text-sm font-medium text-purple-600">Application Level</span>
            </div>
            <button
              onClick={onEndSession}
              className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              End Session
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-[calc(100vh-200px)]">
        <div className="w-full overflow-y-auto">
          <div className="max-w-4xl mx-auto px-4 pt-6 pb-8">
            {!state.currentQuestion ? (
              // No question available
              <div className="flex items-center justify-center min-h-[400px]">
                <div className="text-center">
                  <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 mb-4">No Level 3 question available</p>
                  {onGenerateLevel3Question && (
                    <button
                      onClick={onGenerateLevel3Question}
                      className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                    >
                      Generate Question
                    </button>
                  )}
                </div>
              </div>
            ) : state.showFeedback && state.feedback ? (
              // Show feedback
              <Level3FeedbackDisplay
                feedback={state.feedback}
                onNext={onContinueAfterFeedback}
                isLoading={state.isLoading}
              />
            ) : (
              // Show question
              <Level3QuestionDisplay
                question={state.currentQuestion}
                currentAtom={state.currentAtom}
                userAnswer={state.userAnswer}
                onAnswerChange={onAnswerChange}
                onSubmit={onSubmitAnswer}
                isSubmitting={state.isSubmitting}
                hasAnswered={state.hasAnswered}
              />
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white border-t border-gray-200 px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <button
            onClick={onBackToReview}
            className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            ← Back to Review Dashboard
          </button>
          <div className="text-xs text-gray-400">
            Level 3: Real-world Application
          </div>
        </div>
      </div>
    </div>
  );
}
