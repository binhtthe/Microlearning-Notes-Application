'use client';

import React, { useEffect } from 'react';
import { ArrowLeft, Brain, CheckCircle, XCircle, HelpCircle, ChevronRight } from 'lucide-react';
import { useLevel1Session } from '@/hooks/useLevel1Session';
import { QuestionRenderer } from './QuestionRenderer';
import { QuestionTypeSidebar } from './QuestionTypeSidebar';
import { ContinueChoiceModal } from './modals/ContinueChoiceModal';
import { MaxAttemptsModal } from './modals/MaxAttemptsModal';
import { questionTypeOptions, getNotificationStyle } from '@/utils/level1Utils';

// Helper function to get icon component
const getIconComponent = (iconName: string) => {
  const icons = {
    CheckCircle,
    Brain
  };
  return icons[iconName as keyof typeof icons] || CheckCircle;
};

export function Level1SessionContent() {
  const {
    state,
    updateState,
    initializeSession,
    handleQuestionTypeSelect,
    handleSubmitAnswer,
    handleFlashcardAnswer,
    handleContinueChoice,
    handleMaxAttemptsChoice,
    handleBackToReview,
    handleNextLevel,
    handleEndSession,
    handleRequestHint
  } = useLevel1Session();

  // Initialize session on component mount
  useEffect(() => {
    initializeSession();
  }, [initializeSession]);

  // Loading state
  if (state.isLoading) {
    return (
      <div className="h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <div className="relative mx-auto w-16 h-16 mb-4">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-500 to-purple-600 rounded-full animate-spin opacity-20"></div>
            <div className="absolute inset-1 bg-[var(--card)] rounded-full flex items-center justify-center shadow-lg">
              <Brain className="w-8 h-8 text-[var(--primary)] animate-pulse" />
            </div>
          </div>
          <p className="text-[var(--foreground-secondary)]">Starting your Level 1 session...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (state.error && !state.sessionData) {
    return (
      <div className="h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <XCircle className="w-16 h-16 text-[var(--error)] mx-auto mb-4" />
          <h2 className="text-xl font-bold text-[var(--foreground)] mb-2">Session Error</h2>
          <p className="text-[var(--foreground-secondary)] mb-4">{state.error}</p>
          <button
            onClick={initializeSession}
            className="bg-gradient-to-r from-purple-500 to-pink-500 text-white px-6 py-3 rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all duration-200 font-semibold"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // No session data
  if (!state.sessionData || !state.currentAtom) {
    return (
      <div className="h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <Brain className="w-16 h-16 text-[var(--muted)] mx-auto mb-4" />
          <p className="text-[var(--foreground-secondary)]">No atoms available for review</p>
          <button
            onClick={handleBackToReview}
            className="mt-4 px-4 py-2 border border-[var(--border)] rounded-lg hover:bg-[var(--accent)] transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Main render
  return (
    <div className="h-screen bg-[var(--background)] flex overflow-hidden">
      {/* Error Notification */}
      {state.error && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 max-w-md w-full mx-4">
          <div className={`p-4 rounded-lg shadow-lg border-l-4 animate-slide-down ${getNotificationStyle(state.error)}`}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">{state.error}</p>
              <button
                onClick={() => updateState({ error: null })}
                className="ml-3 text-gray-400 hover:text-gray-600 transition-colors"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex w-full">
        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          {/* Top Section - Header */}
          <div className="bg-[var(--background)] py-4 px-6">
            <div className="flex items-center justify-between">
              {/* Left: Header Section */}
              <div className="flex items-center space-x-3">
                <button
                  onClick={handleBackToReview}
                  className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 text-[var(--foreground-secondary)]" />
                </button>
                <button
                  onClick={handleEndSession}
                  disabled={state.isLoading}
                  className="px-3 py-2 text-sm font-medium text-red-600 border border-red-300 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  End Session
                </button>
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] rounded-lg flex items-center justify-center">
                    <Brain className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h1 className="text-lg font-bold text-[var(--foreground)]">Level 1: Recognition</h1>
                    <p className="text-xs text-[var(--muted)]">{state.currentAtom?.title || 'Loading...'}</p>
                  </div>
                </div>
              </div>

              {/* Right: Progress Section */}
              <div className="flex flex-col items-end space-y-0">
                {/* Level Indicators */}
                <div className="flex items-center space-x-1">
                  {[1, 2, 3].map((level) => (
                    <div
                      key={level}
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                        level === 1
                          ? 'bg-[var(--primary)] text-white'
                          : level < 1
                          ? 'bg-[var(--success)] text-white'
                          : 'bg-[var(--muted-light)] text-[var(--muted)]'
                      }`}
                    >
                      {level}
                    </div>
                  ))}
                </div>
                {/* Atom Count */}
                <div className="text-xs text-[var(--muted)]">
                  {state.sessionData?.progress.completedAtoms || 0}/{state.sessionData?.progress.totalAtoms || 0} atom completed
                </div>
              </div>
            </div>
          </div>

          {!state.selectedQuestionType ? (
            // No question type selected - show welcome message
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center max-w-md">
                <div className="relative mx-auto w-20 h-20 mb-6">
                  <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-500 to-purple-600 rounded-full animate-spin opacity-30"></div>
                  <div className="absolute inset-2 bg-[var(--card)] rounded-full flex items-center justify-center shadow-xl">
                    <Brain className="w-10 h-10 text-[var(--primary)]" />
                  </div>
                </div>
                <h2 className="text-2xl font-bold text-[var(--foreground)] mb-3">Ready to Learn?</h2>
                <p className="text-[var(--foreground-secondary)] mb-6">
                  Choose a question type from the sidebar to get started with your review session.
                </p>
              </div>
            </div>
          ) : state.isLoading && !state.currentQuestion ? (
            // Loading question
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="relative mx-auto w-16 h-16 mb-4">
                  <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-500 to-purple-600 rounded-full animate-spin opacity-30"></div>
                  <div className="absolute inset-2 bg-[var(--card)] rounded-full flex items-center justify-center shadow-xl">
                    <Brain className="w-8 h-8 text-[var(--primary)] animate-pulse" />
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Generating Question...</h3>
                <p className="text-[var(--foreground-secondary)]">
                  Creating your {questionTypeOptions.find(q => q.id === state.selectedQuestionType)?.name.toLowerCase()} question
                </p>
              </div>
            </div>
          ) : state.currentQuestion ? (
            // Show question content
            <div className="flex-1 flex items-center justify-center p-4 relative">
              <div className="w-full max-w-4xl max-h-full overflow-hidden">
                <div className="bg-yellow-50 rounded-2xl shadow-xl border border-yellow-200 p-6 relative max-h-full overflow-hidden">
                  {/* Question Type Badge */}
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-3">
                      <div className={`w-10 h-10 rounded-lg ${questionTypeOptions.find(q => q.id === state.selectedQuestionType)?.color} flex items-center justify-center text-white`}>
                        {(() => {
                          const IconComponent = getIconComponent(questionTypeOptions.find(q => q.id === state.selectedQuestionType)?.icon || 'CheckCircle');
                          return <IconComponent className="w-5 h-5" />;
                        })()}
                      </div>
                      <div>
                        <h3 className="font-semibold text-[var(--primary)] text-sm">
                          {questionTypeOptions.find(q => q.id === state.selectedQuestionType)?.name}
                        </h3>
                        <p className="text-xs text-[var(--muted)]">
                          {questionTypeOptions.find(q => q.id === state.selectedQuestionType)?.description}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Question Content */}
                  <div className="space-y-6">
                    <div className="text-center">
                      <h2 className="text-xl font-bold text-[var(--foreground)] mb-4 leading-relaxed">
                        {state.currentQuestion.question}
                      </h2>
                      <p className="text-base text-[var(--foreground-secondary)]">{state.currentQuestion.guidance}</p>
                    </div>

                    {/* Question content rendered based on type */}
                    <QuestionRenderer
                      currentQuestion={state.currentQuestion}
                      selectedAnswer={state.selectedAnswer}
                      setSelectedAnswer={(answer) => updateState({ selectedAnswer: answer })}
                      showFlashcardBack={state.showFlashcardBack}
                      setShowFlashcardBack={(show) => updateState({ showFlashcardBack: show })}
                      hasAnswered={state.hasAnswered}
                      currentAttempt={state.currentAttempt}
                      maxAttempts={state.maxAttempts}
                      onFlashcardAnswer={handleFlashcardAnswer}
                    />
                  </div>

                  {/* Feedback Section */}
                  {state.feedback && (
                    <div className={`mt-6 p-4 rounded-xl border-2 ${
                      state.feedback.isCorrect
                        ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-green-300'
                        : 'bg-gradient-to-r from-red-50 to-pink-50 border-red-300'
                    }`}>
                      <div className="flex items-start space-x-3">
                        {state.feedback.isCorrect ? (
                          <CheckCircle className="w-6 h-6 text-green-600 mt-1" />
                        ) : (
                          <XCircle className="w-6 h-6 text-red-600 mt-1" />
                        )}
                        <div>
                          <p className={`font-semibold mb-2 ${
                            state.feedback.isCorrect ? 'text-green-700' : 'text-red-700'
                          }`}>
                            {state.feedback.message}
                          </p>
                          {state.feedback.explanation && (
                            <p className={`text-sm ${
                              state.feedback.isCorrect ? 'text-green-600' : 'text-red-600'
                            }`}>
                              {state.feedback.explanation}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex justify-between items-center mt-6">
                    <div className="flex space-x-2">
                      {!state.showHint && state.currentQuestion.hint && !state.hasAnswered && (
                        <button
                          onClick={handleRequestHint}
                          className="flex items-center space-x-2 px-3 py-2 text-orange-600 hover:text-orange-700 transition-colors border border-orange-300 rounded-lg hover:bg-orange-50 text-sm font-medium"
                        >
                          <HelpCircle className="w-4 h-4" />
                          <span>Hint</span>
                        </button>
                      )}
                    </div>

                    <div className="flex space-x-3">
                      {!state.hasAnswered && state.selectedAnswer && state.currentQuestion.questionType !== 'flashcard' && (
                        <button
                          onClick={handleSubmitAnswer}
                          disabled={state.isLoading}
                          className="bg-indigo-500 text-white px-6 py-3 rounded-xl hover:bg-indigo-600 transition-all duration-200 font-semibold disabled:opacity-50 shadow-sm"
                        >
                          {state.isLoading ? 'Submitting...' : 'Submit Answer'}
                        </button>
                      )}

                      {state.hasAnswered && state.hasCorrectAnswer && (
                        <button
                          onClick={handleNextLevel}
                          className="bg-gradient-to-r from-purple-500 to-violet-500 text-white px-6 py-3 rounded-xl hover:from-purple-600 hover:to-violet-600 transition-all duration-200 font-semibold flex items-center space-x-2 shadow-sm"
                        >
                          <span>Continue to Level 2</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                      {state.hasAnswered && !state.hasCorrectAnswer && state.currentAttempt > state.maxAttempts && (
                        <button
                          onClick={() => handleBackToReview()}
                          className="bg-gray-500 text-white px-6 py-3 rounded-xl hover:bg-gray-600 transition-all duration-200 font-semibold flex items-center space-x-2 shadow-sm"
                        >
                          <span>Back to Review</span>
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            // No question available
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Brain className="w-16 h-16 text-[var(--muted)] mx-auto mb-4" />
                <p className="text-[var(--foreground-secondary)]">No question available</p>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar - Question Types */}
        <QuestionTypeSidebar
          selectedQuestionType={state.selectedQuestionType}
          questionTypesLocked={state.questionTypesLocked}
          currentAttempt={state.currentAttempt}
          maxAttempts={state.maxAttempts}
          sidebarWidth={state.sidebarWidth}
          onQuestionTypeSelect={handleQuestionTypeSelect}
        />
      </div>

      {/* Modals */}
      <ContinueChoiceModal
        isOpen={state.showContinueChoice}
        remainingAttempts={state.remainingAttempts}
        isLoading={state.isLoading}
        onContinueChoice={handleContinueChoice}
      />

      <MaxAttemptsModal
        isOpen={state.showMaxAttemptsChoice}
        isLoading={state.isLoading}
        onMaxAttemptsChoice={handleMaxAttemptsChoice}
      />

      {/* Custom Animations Styles */}
      <style jsx>{`
        @keyframes slide-down {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .animate-slide-down { 
          animation: slide-down 0.4s ease-out; 
        }
      `}</style>
    </div>
  );
}
