import React from 'react';
import { UnifiedQuestionData, UnifiedEvaluationResult } from '@/hooks/useUnifiedSession';
import { SimplifiedLevel3Display } from './SimplifiedLevel3Display';
import { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
import { Level3DifficultySelection } from './Level3DifficultySelection';
import CompletionChoice from '../CompletionChoice';
import { RefreshCw, AlertCircle, Target, Lightbulb } from 'lucide-react';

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
  isSwappingQuestion?: boolean;
  questionSwapCount?: number;
  selectedDifficulty?: 'easy' | 'medium' | 'hard' | null;
  showDifficultySelection?: boolean;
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
  onGenerateLevel3Question,
  onSwapQuestion,
  onContinueToNextAtom,
  onPauseSession,
  onDifficultySelect
}: Level3SessionOrchestratorProps) {
  
  // Loading state for initial setup
  if (state.isLoading && !state.currentAtom) {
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
  if (state.ragContextLoading) {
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

  // Question Loading state
  if (state.isLoading && !state.currentQuestion) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-[var(--primary)] animate-spin" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">Generating challenge question...</p>
          <p className="text-sm text-[var(--muted)] mt-2">Creating a practical scenario for you</p>
        </div>
      </div>
    );
  }

  // Main session interface
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Main Content */}
      <div className="min-h-screen">
        {state.showDifficultySelection ? (
          // Show difficulty selection before question generation
          <Level3DifficultySelection
            onDifficultySelect={onDifficultySelect || (() => {})}
            isLoading={state.isLoading}
            atomTitle={state.currentAtom?.title}
          />
        ) : !state.currentQuestion ? (
          // No question available - centered layout
          <div className="flex items-center justify-center min-h-screen">
            <div className="text-center">
              <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">No application question available</p>
              {onGenerateLevel3Question && (
                <button
                  onClick={onGenerateLevel3Question}
                  className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
                >
                  Generate Question
                </button>
              )}
            </div>
          </div>
        ) : state.showFeedback && state.feedback ? (
          // Show feedback - full width responsive layout
          <div className="w-full overflow-y-auto">
            <div className="w-full">
              <Level3FeedbackDisplay
                feedback={state.feedback}
                onNext={onContinueAfterFeedback}
                isLoading={state.isLoading}
              />

              {/* Show completion choices after feedback */}
              <div className="mt-8">
                <CompletionChoice
                  onContinue={onContinueToNextAtom || onContinueAfterFeedback}
                  onPause={onPauseSession || onContinueAfterFeedback}
                  isSubmitting={state.isSubmitting}
                  atomTitle={state.currentAtom?.title || 'Unknown Atom'}
                  score={state.feedback.score}
                  level={3}
                  isSuccess={state.feedback.score >= 50}
                />
              </div>
            </div>
          </div>
        ) : (
          // Show question - simplified two-column layout
          <div className="flex flex-col lg:flex-row min-h-screen overflow-hidden">
            {/* Unified Left Sidebar - Merged content from both sidebars */}
            <div className="hidden lg:flex lg:w-80 xl:w-96 flex-col bg-white border-r border-gray-200 pt-2 px-3 pb-6 rounded-r-xl self-start">
              {/* Session Header */}
              <div className="mb-4">
                <div className="bg-gradient-to-r from-purple-50 to-indigo-50 p-3 rounded-lg border border-purple-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <div className="w-6 h-6 bg-purple-200 rounded-lg flex items-center justify-center">
                        <Target className="w-4 h-4 text-purple-700" />
                      </div>
                      <span className="text-xs font-bold text-purple-800">Application Session</span>
                    </div>
                    <span className="text-xs text-purple-700 bg-purple-100 px-2 py-1 rounded font-medium">1/2</span>
                  </div>
                  <div className="w-full bg-purple-100 rounded-full h-1.5">
                    <div className="bg-purple-500 h-1.5 rounded-full w-1/2"></div>
                  </div>
                  <div className="flex items-center justify-between mt-2 text-xs text-purple-700 font-medium">
                    <span>Response</span>
                    <span>Evaluation</span>
                  </div>
                </div>
              </div>

              {/* Response Guidelines */}
              <div className="mb-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <h4 className="font-bold text-blue-800 flex items-center space-x-2 text-xs mb-3">
                    <div className="w-5 h-5 bg-blue-200 rounded-lg flex items-center justify-center">
                      <Lightbulb className="w-3 h-3 text-blue-700" />
                    </div>
                    <span>Response Guidelines</span>
                  </h4>
                  <ul className="space-y-2 text-xs text-blue-900">
                    <li className="flex items-start space-x-2">
                      <span className="w-1 h-1 bg-blue-500 rounded-full mt-1.5 flex-shrink-0"></span>
                      <span>Apply concepts to real-world scenarios</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <span className="w-1 h-1 bg-blue-500 rounded-full mt-1.5 flex-shrink-0"></span>
                      <span>Consider practical constraints and limitations</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <span className="w-1 h-1 bg-blue-500 rounded-full mt-1.5 flex-shrink-0"></span>
                      <span>Provide structured reasoning and examples</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <span className="w-1 h-1 bg-blue-500 rounded-full mt-1.5 flex-shrink-0"></span>
                      <span>Aim for 100+ words for comprehensive answers</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Question Options */}
              {onSwapQuestion && (
                <div>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <h4 className="font-bold text-amber-800 flex items-center space-x-2 text-xs mb-3">
                      <div className="w-5 h-5 bg-amber-200 rounded-lg flex items-center justify-center">
                        <RefreshCw className="w-3 h-3 text-amber-700" />
                      </div>
                      <span>Question Options</span>
                    </h4>
                    <div className="space-y-2 text-xs text-amber-900">
                      <div className="flex justify-between items-center">
                        <span>Swaps remaining:</span>
                        <span className="font-bold text-amber-700 bg-amber-100 px-2 py-1 rounded">
                          {(state.questionSwapCount || 0) < 3 ? 3 - (state.questionSwapCount || 0) : 0}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed">
                        Generate alternative questions if the current one doesn't suit your learning style.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Main Content Area - Now takes full remaining width */}
            <div className="flex-1 lg:flex lg:flex-col">
              <div className="flex-1 px-3 pb-3 lg:px-4 lg:pb-4 overflow-y-auto">
                {state.error && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <AlertCircle className="w-4 h-4 text-red-600" />
                      <p className="text-sm font-medium text-red-800">Error</p>
                    </div>
                    <p className="text-sm text-red-700 mt-1">{state.error}</p>
                  </div>
                )}

                {state.isLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="flex items-center space-x-3">
                      <RefreshCw className="w-5 h-5 text-gray-400 animate-spin" />
                      <span className="text-gray-600 text-sm">Loading question...</span>
                    </div>
                  </div>
                ) : state.feedback ? (
                  <Level3FeedbackDisplay
                    feedback={state.feedback}
                    onNext={onContinueAfterFeedback}
                    isLoading={state.isLoading}
                  />
                ) : state.currentQuestion ? (
                  <SimplifiedLevel3Display
                    question={state.currentQuestion}
                    userAnswer={state.userAnswer}
                    onAnswerChange={onAnswerChange}
                    onSubmit={onSubmitAnswer}
                    onSwapQuestion={onSwapQuestion}
                    isSubmitting={state.isSubmitting}
                    hasAnswered={!!state.feedback}
                    isSwappingQuestion={state.isSwappingQuestion}
                    questionSwapCount={state.questionSwapCount}
                    maxQuestionSwaps={3}
                  />
                ) : (
                  <div className="flex items-center justify-center py-8">
                    <div className="text-center">
                      <AlertCircle className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No Question Available</h3>
                      <p className="text-gray-600 text-sm">Please check back later or contact support.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
