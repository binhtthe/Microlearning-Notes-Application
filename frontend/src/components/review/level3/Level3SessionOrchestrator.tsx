import React from 'react';
import { UnifiedQuestionData, UnifiedEvaluationResult } from '@/hooks/useUnifiedSession';
import { Level3QuestionDisplay } from './Level3QuestionDisplay';
import { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
import { Level3ContextDisplay } from './Level3ContextDisplay';
import { ScenarioAnalyzer } from './ScenarioAnalyzer';
import { SolutionFramework } from './SolutionFramework';
import { ApplicationTracker } from './ApplicationTracker';
import { RefreshCw, AlertCircle, Target, CheckCircle, Brain, Layers, TrendingUp } from 'lucide-react';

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
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <RefreshCw className="w-8 h-8 text-[var(--primary)] animate-spin" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">Loading Level 3 session...</p>
          <p className="text-sm text-[var(--muted)] mt-2">Preparing application scenarios</p>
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
          <p className="text-[var(--foreground-secondary)] font-medium">Generating application question...</p>
          <p className="text-sm text-[var(--muted)] mt-2">Creating a real-world scenario for you</p>
        </div>
      </div>
    );
  }

  // Main session interface
  return (
    <div className="min-h-screen bg-white">
      {/* Main Content */}
      <div className="min-h-screen">
        {!state.currentQuestion ? (
          // No question available - centered layout
          <div className="flex items-center justify-center min-h-screen">
            <div className="text-center">
              <AlertCircle className="w-12 h-12 text-[var(--muted)] mx-auto mb-4" />
              <p className="text-[var(--foreground-secondary)] mb-4">No Level 3 question available</p>
              {onGenerateLevel3Question && (
                <button
                  onClick={onGenerateLevel3Question}
                  className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors"
                >
                  Generate Question
                </button>
              )}
            </div>
          </div>
        ) : state.showFeedback && state.feedback ? (
          // Show feedback - full width responsive layout
          <div className="w-full overflow-y-auto">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
              <Level3FeedbackDisplay
                feedback={state.feedback}
                onNext={onContinueAfterFeedback}
                isLoading={state.isLoading}
              />
            </div>
          </div>
        ) : (
          // Show question - responsive layout
          <div className="flex flex-col lg:flex-row min-h-screen overflow-hidden">
            {/* Left Sidebar */}
            <div className="hidden lg:flex lg:w-72 xl:w-80 2xl:w-96 flex-col bg-gray-50 border-r border-gray-200 lg:sticky lg:top-0 lg:h-screen">
              {/* Session Progress Header */}
              <div className="p-4 border-b border-purple-200 bg-gradient-to-r from-purple-100 to-indigo-100">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-5 h-5 bg-purple-200 rounded-md flex items-center justify-center">
                      <Target className="w-3 h-3 text-purple-700" />
                    </div>
                    <span className="text-sm font-semibold text-purple-900">Session Progress</span>
                  </div>
                  <span className="text-xs text-purple-700 bg-purple-200 px-2 py-0.5 rounded-md">1/2</span>
                </div>
                <div className="w-full bg-purple-200 rounded-full h-1">
                  <div className="bg-gradient-to-r from-purple-600 to-indigo-600 h-1 rounded-full w-1/2"></div>
                </div>
                <div className="flex items-center justify-between mt-2 text-xs text-purple-700">
                  <span>Response</span>
                  <span>Evaluation</span>
                </div>
              </div>

              <div className="flex-1 flex flex-col p-3 space-y-3 min-h-0">
                {/* Scenario Analyzer Component */}
                <div className="flex-1">
                  <ScenarioAnalyzer
                    scenario={state.currentQuestion?.scenario || ""}
                    onAnalysisComplete={(analysis) => console.log('Analysis:', analysis)}
                  />
                </div>

                {/* Solution Framework Component */}
                <div className="flex-1">
                  <SolutionFramework
                    onFrameworkUpdate={(framework) => console.log('Framework:', framework)}
                  />
                </div>
              </div>
            </div>

            {/* Main Content Area - Center */}
            <div className="flex-1 lg:flex lg:flex-col bg-white">
              <div className="flex-1 p-4 lg:p-6 overflow-y-auto">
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
                  <Level3QuestionDisplay
                    question={state.currentQuestion}
                    currentAtom={state.currentAtom}
                    userAnswer={state.userAnswer}
                    onAnswerChange={onAnswerChange}
                    onSubmit={onSubmitAnswer}
                    isSubmitting={state.isSubmitting}
                    hasAnswered={!!state.feedback}
                    hideContext={true}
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

            {/* Right Sidebar */}
            <div className="hidden lg:flex lg:w-72 xl:w-80 2xl:w-96 flex-col bg-gray-50 border-l border-gray-200 lg:sticky lg:top-0 lg:h-screen">
              {/* Analysis Header */}
              <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-emerald-100 to-blue-100">
                <div className="flex items-center space-x-2">
                  <div className="w-5 h-5 bg-emerald-200 rounded-md flex items-center justify-center">
                    <TrendingUp className="w-3 h-3 text-emerald-700" />
                  </div>
                  <span className="text-sm font-semibold text-emerald-900">Real-time Analysis</span>
                </div>
                <p className="text-xs text-emerald-700 mt-1">Context & Performance Tracking</p>
              </div>

              <div className="flex-1 flex flex-col p-3 space-y-3 min-h-0">
                {/* Context Display */}
                <div className="flex-1">
                  <Level3ContextDisplay
                    context={{
                      relevantContent: state.currentQuestion.guidance || "This concept relates to the fundamental principles discussed in your notes. The key is to understand how theoretical knowledge applies to real-world scenarios.",
                      sourceSection: "Chapter 3: Practical Applications",
                      confidenceScore: 0.85,
                      keyPoints: [
                        "Focus on practical implementation",
                        "Consider real-world constraints",
                        "Think about scalability and efficiency"
                      ],
                      relatedConcepts: ["Implementation", "Best Practices", "Problem Solving"]
                    }}
                    atomContent={state.currentAtom?.content || ''}
                    isLoading={false}
                    isCompact={true}
                  />
                </div>

                {/* Application Tracker Component */}
                <div className="flex-1">
                  <ApplicationTracker
                    userAnswer={state.userAnswer}
                    onMetricsUpdate={(metrics) => console.log('Metrics:', metrics)}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
