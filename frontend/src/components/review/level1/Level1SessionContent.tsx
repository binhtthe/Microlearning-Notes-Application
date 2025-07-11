'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Brain, CheckCircle, XCircle, Target, MessageSquare, Star, Flag, SkipForward, HelpCircle, ArrowRight } from 'lucide-react';
import { useUnifiedSession } from '@/hooks/useUnifiedSession';
import { QuestionContentRenderer } from './QuestionContentRenderer';
import { questionTypeOptions } from '@/utils/unifiedReviewUtils';
import { QuestionType } from '@/types/unifiedReviewSession';

// Helper function to get icon component
const getIconComponent = (iconName: string) => {
  const icons = {
    CheckCircle,
    Brain,
    Target,
    MessageSquare,
    Star
  };
  return icons[iconName as keyof typeof icons] || CheckCircle;
};

export function Level1SessionContent() {
  const router = useRouter();
  const [selectedQuestionType, setSelectedQuestionType] = useState<QuestionType | null>(null);

  const {
    // Session state
    status,
    currentAtom,
    currentQuestion,
    selectedAnswer,
    setSelectedAnswer,
    showFlashcardBack,
    setShowFlashcardBack,
    hasAnswered,
    feedback,
    isSubmitting,
    error,
    sessionMetrics,
    isWaitingForQuestionTypeSelection,

    // Session management
    submitAnswer,
    handleFlashcardAnswer,
    generateLevel1Question,

    // Attempt tracking
    getCurrentAttemptNumber,
    getMaxAttempts
  } = useUnifiedSession();

  // Handle question type selection
  const handleQuestionTypeSelect = (questionType: QuestionType) => {
    setSelectedQuestionType(questionType);
    generateLevel1Question(questionType);
  };

  // Handle back to review
  const handleBackToReview = () => {
    router.push('/reviews');
  };

  // Handle skip atom
  const handleSkipAtom = () => {
    // TODO: Implement skip atom functionality
    console.log('Skip atom functionality to be implemented');
  };

  // Loading state
  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="relative mx-auto w-16 h-16 mb-6">
            <div className="absolute inset-0 bg-gray-200 rounded-full animate-spin"></div>
            <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center shadow-sm">
              <Brain className="w-6 h-6 text-blue-600 animate-pulse" />
            </div>
          </div>
          <p className="text-gray-600 font-medium">Starting your Level 1 session...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (status === 'error' || error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8 bg-white rounded-xl shadow-sm">
          <XCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Session Error</h2>
          <p className="text-gray-600 mb-6">{error || 'An error occurred'}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // No session data
  if (!currentAtom) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center bg-white p-8 rounded-xl shadow-sm">
          <Brain className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 mb-6">No atoms available for review</p>
          <button
            onClick={handleBackToReview}
            className="px-6 py-3 border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-50 transition-colors font-medium"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Main render
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Error Notification */}
      {error && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 max-w-md w-full mx-4">
          <div className="p-4 rounded-lg shadow-lg border-l-4 bg-red-50 border-red-400 animate-slide-down">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-red-800">{error}</p>
              <button
                onClick={() => {/* Clear error */}}
                className="ml-3 text-red-400 hover:text-red-600 transition-colors"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Layout - Clean Grid Structure */}
      <div className="max-w-7xl mx-auto px-4 pt-2 pb-4">

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Question Types Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <h2 className="text-base font-semibold text-gray-900 mb-2">Question Types</h2>
              {getCurrentAttemptNumber() > getMaxAttempts() ? (
                <p className="text-xs text-red-600 mb-3">Maximum attempts reached. Please choose an option below.</p>
              ) : getCurrentAttemptNumber() > 1 ? (
                <p className="text-xs text-orange-600 mb-3">Choose a question type to try again</p>
              ) : (
                <p className="text-xs text-gray-600 mb-3">Choose your preferred learning format</p>
              )}

              <div className="space-y-2">
                {questionTypeOptions.map((option) => {
                  const IconComponent = getIconComponent(option.icon);
                  const isSelected = selectedQuestionType === option.id;
                  const isLocked = false; // TODO: Implement locking logic

                  return (
                    <button
                      key={option.id}
                      onClick={() => {
                        if (!isLocked) {
                          handleQuestionTypeSelect(option.id);
                        }
                      }}
                      disabled={isLocked}
                      className={`w-full p-3 rounded-lg border-2 transition-all text-left ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50'
                          : isLocked
                          ? 'border-gray-200 bg-gray-100 opacity-50 cursor-not-allowed'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                          isSelected ? 'bg-blue-600' : 'bg-gray-400'
                        }`}>
                          <IconComponent className={`w-3 h-3 ${
                            isSelected ? 'text-white' : 'text-white'
                          }`} />
                        </div>
                        <div>
                          <h3 className={`font-medium text-xs ${
                            isSelected ? 'text-blue-600' : 'text-gray-900'
                          }`}>
                            {option.name}
                          </h3>
                          <p className={`text-xs ${
                            isSelected ? 'text-blue-500' : 'text-gray-600'
                          }`}>
                            {option.description}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Main Question Area */}
          <div className="lg:col-span-3">
            {isWaitingForQuestionTypeSelection || (!selectedQuestionType && !currentQuestion) ? (
              // Welcome message - matches the image exactly
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Brain className="w-8 h-8 text-blue-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-3">Ready to Learn?</h2>
                <p className="text-gray-600 text-base max-w-md mx-auto">
                  Choose a question type from the sidebar to get started with your review session.
                </p>
              </div>
            ) : isSubmitting && !currentQuestion ? (
              // Loading question
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                  <Brain className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="text-base font-semibold text-gray-900 mb-2">Generating Question...</h3>
                <p className="text-gray-600 text-sm">
                  Creating your {questionTypeOptions.find(q => q.id === selectedQuestionType)?.name.toLowerCase()} question
                </p>
              </div>
            ) : currentQuestion ? (
              // Show question content
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {/* Question Type Header */}
                <div className="bg-blue-50 px-4 py-3 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                        {(() => {
                          const IconComponent = getIconComponent(questionTypeOptions.find(q => q.id === selectedQuestionType)?.icon || 'CheckCircle');
                          return <IconComponent className="w-4 h-4 text-white" />;
                        })()}
                      </div>
                      <div>
                        <h3 className="font-semibold text-blue-600 text-sm">
                          {questionTypeOptions.find(q => q.id === selectedQuestionType)?.name}
                        </h3>
                        <p className="text-xs text-blue-500">
                          {questionTypeOptions.find(q => q.id === selectedQuestionType)?.description}
                        </p>
                      </div>
                    </div>
                    {/* Action Buttons */}
                    <div className="flex space-x-2">
                      {/* Report Question Button */}
                      <button
                        onClick={() => {
                          // Handle report question functionality
                          if (window.confirm('Report this question as problematic? This helps us improve AI-generated content.')) {
                            // TODO: Implement report question API call
                            alert('Thank you for your feedback! We will review this question.');
                          }
                        }}
                        disabled={isSubmitting}
                        className="px-3 py-1.5 text-xs font-medium text-orange-600 border border-orange-600 rounded-lg hover:bg-orange-50 transition-colors disabled:opacity-50 flex items-center space-x-1"
                        title="Report this question"
                      >
                        <Flag className="w-3 h-3" />
                        <span>Report</span>
                      </button>
                      {/* Skip Atom Button */}
                      <button
                        onClick={() => {
                          // Handle skip atom functionality
                          if (window.confirm('Are you sure you want to skip this atom? It will be scheduled for review later.')) {
                            handleSkipAtom();
                          }
                        }}
                        disabled={isSubmitting}
                        className="px-3 py-1.5 text-xs font-medium text-red-600 border border-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50 flex items-center space-x-1"
                        title="Skip this atom"
                      >
                        <SkipForward className="w-3 h-3" />
                        <span>Skip Atom</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Question Content */}
                <div className="p-6">
                  <div className="text-center mb-6">
                    {/* Only show question header for non-flashcard types */}
                    {currentQuestion.questionType !== 'flashcard' && (
                      <h2 className="text-xl font-bold text-gray-900 mb-3 leading-relaxed">
                        {currentQuestion.question}
                      </h2>
                    )}
                    {/* Guidance is not available in UnifiedQuestionData */}
                  </div>

                  {/* Question content rendered based on type */}
                  <QuestionContentRenderer
                    currentQuestion={currentQuestion}
                    selectedAnswer={selectedAnswer}
                    setSelectedAnswer={setSelectedAnswer}
                    showFlashcardBack={showFlashcardBack}
                    setShowFlashcardBack={setShowFlashcardBack}
                    hasAnswered={hasAnswered}
                    currentAttempt={getCurrentAttemptNumber()}
                    maxAttempts={getMaxAttempts()}
                    onFlashcardAnswer={handleFlashcardAnswer}
                  />

                  {/* Enhanced Feedback Section */}
                  {feedback && (
                    <div className={`mt-6 p-5 rounded-xl border-2 ${
                      feedback.isCorrect
                        ? 'bg-green-50 border-green-200'
                        : 'bg-red-50 border-red-200'
                    }`}>
                      <div className="flex items-start space-x-4">
                        {feedback.isCorrect ? (
                          <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                            <CheckCircle className="w-5 h-5 text-white" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
                            <XCircle className="w-5 h-5 text-white" />
                          </div>
                        )}
                        <div className="flex-1">
                          {/* Main feedback message */}
                          <p className={`font-semibold mb-2 text-sm ${
                            feedback.isCorrect ? 'text-green-700' : 'text-red-700'
                          }`}>
                            {feedback.feedback}
                          </p>

                          {/* Detailed explanation */}
                          {feedback.explanation && (
                            <div className={`text-xs leading-relaxed ${
                              feedback.isCorrect ? 'text-green-600' : 'text-red-600'
                            }`}>
                              {/* Parse and render explanation with formatting */}
                              {feedback.explanation.split('**').map((part, index) => {
                                if (index % 2 === 1) {
                                  // Bold text between **
                                  return <strong key={index} className="font-semibold">{part}</strong>;
                                }
                                return <span key={index}>{part}</span>;
                              })}
                            </div>
                          )}

                          {/* Show correct answer prominently for incorrect responses */}
                          {!feedback.isCorrect && currentQuestion?.correctAnswer && (
                            <div className="mt-3 p-3 bg-white/20 rounded-lg border border-white/30">
                              <p className="text-xs font-medium text-red-700 mb-1">
                                💡 Correct Answer:
                              </p>
                              <p className="text-sm font-semibold text-red-700">
                                {currentQuestion.correctAnswer}
                              </p>
                            </div>
                          )}

                          {/* Learning tip for correct answers */}
                          {feedback.isCorrect && currentQuestion?.hints && currentQuestion.hints.length > 0 && (
                            <div className="mt-3 p-3 bg-white/20 rounded-lg border border-white/30">
                              <p className="text-xs font-medium text-green-700 mb-1">
                                🎯 Keep Learning:
                              </p>
                              <p className="text-xs text-green-700">
                                {currentQuestion.hints[0]}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-200">
                    <div>
                      {currentQuestion.hints && currentQuestion.hints.length > 0 && !hasAnswered && (
                        <button
                          onClick={() => {/* TODO: Implement hint functionality */}}
                          className="flex items-center space-x-1 px-3 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-xs font-medium"
                        >
                          <HelpCircle className="w-3 h-3" />
                          <span>Hint</span>
                        </button>
                      )}
                    </div>

                    <div className="flex space-x-2">
                      {!hasAnswered && selectedAnswer && currentQuestion.questionType !== 'flashcard' && currentQuestion.questionType !== 'matching' && (
                        <button
                          onClick={submitAnswer}
                          disabled={isSubmitting}
                          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 text-sm"
                        >
                          {isSubmitting ? 'Submitting...' : 'Submit Answer'}
                        </button>
                      )}

                      {/* Continue to Level 2 button - shows when answer is correct */}
                      {hasAnswered && feedback?.isCorrect && (
                        <button
                          onClick={() => router.push('/reviews/unified/sessions?level=2')}
                          className="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 transition-colors font-bold flex items-center space-x-2 text-base shadow-lg"
                        >
                          <ArrowRight className="w-4 h-4" />
                          <span>Continue to Level 2</span>
                        </button>
                      )}
                      {hasAnswered && !feedback?.isCorrect && getCurrentAttemptNumber() > getMaxAttempts() && (
                        <div className="flex flex-col space-y-2">
                          <div className="text-sm text-red-600 font-medium text-center">
                            Level 1 failed after 3 attempts. Choose your next action:
                          </div>
                          <div className="flex space-x-2">
                            <button
                              onClick={() => handleBackToReview()}
                              className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors font-medium flex items-center space-x-1 text-sm"
                            >
                              <span>Back to Review</span>
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => {
                                // Skip this atom and continue with session
                                handleSkipAtom();
                              }}
                              className="bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 transition-colors font-medium flex items-center space-x-1 text-sm"
                            >
                              <span>Skip & Continue</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              // No question available
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 text-sm">No question available</p>
              </div>
            )}
          </div>
        </div>
      </div>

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
