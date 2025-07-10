'use client';

import React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Brain, ArrowLeft, CheckCircle, XCircle, Target, Crown } from 'lucide-react';
import { useUnifiedSession, UnifiedQuestionData } from '@/hooks/useUnifiedSession';
import { QuestionTypeSidebar, QuestionContentRenderer } from '@/components/review/level1';
import { questionTypeOptions } from '@/utils/unifiedReviewUtils';
import { Level2QuestionDisplay, Level2FeedbackDisplay } from '@/components/review/level2';
import { QuestionType } from '@/types/unifiedReviewSession';

// Level 2 Session Wrapper Component
interface Level2SessionWrapperProps {
  currentQuestion: UnifiedQuestionData;
  currentAtom: any;
  userAnswer: string;
  hasAnswered: boolean;
  feedback: any;
  isSubmitting: boolean;
  onAnswerChange: (answer: string) => void;
  onSubmitAnswer: () => void;
  onContinueAfterFeedback: () => void;
  onGenerateLevel2Question: () => void;
}

function Level2SessionWrapper({
  currentQuestion,
  currentAtom,
  userAnswer,
  hasAnswered,
  feedback,
  isSubmitting,
  onAnswerChange,
  onSubmitAnswer,
  onContinueAfterFeedback,
  onGenerateLevel2Question
}: Level2SessionWrapperProps) {
  console.log('🎯 Level2SessionWrapper rendered with:', {
    questionId: currentQuestion?.questionId,
    level: currentQuestion?.level,
    hasAnswered,
    atomId: currentAtom?.atomId
  });
  // Level 2 preview state management
  const [previewState, setPreviewState] = React.useState({
    showContentPreview: false,
    contentPreviewTimeLeft: 0,
    canStartTyping: false,
    previewPhase: 'showing' as 'showing' | 'waiting' | 'ready' | 'completed'
  });

  // Generate Level 2 question if missing
  React.useEffect(() => {
    if (!currentQuestion && currentAtom && !hasAnswered && !isSubmitting) {
      console.log('🔧 No Level 2 question found, generating expression question...');
      // Level 2 only has one question type: expression (rephrase)
      onGenerateLevel2Question();
    }
  }, [currentQuestion, currentAtom, hasAnswered, isSubmitting, onGenerateLevel2Question]);

  // Initialize Level 2 preview when question loads
  React.useEffect(() => {
    if (currentQuestion && !hasAnswered) {
      console.log('🚀 Initializing Level 2 preview for question:', currentQuestion.questionId);

      setPreviewState({
        showContentPreview: true,
        contentPreviewTimeLeft: 8,
        canStartTyping: false,
        previewPhase: 'showing'
      });

      // Start preview timer
      const previewTimer = setTimeout(() => {
        console.log('⏰ Level 2 preview timer: switching to waiting phase');
        setPreviewState(prev => ({
          ...prev,
          showContentPreview: false,
          contentPreviewTimeLeft: 3,
          previewPhase: 'waiting'
        }));

        // Start wait timer
        const waitTimer = setTimeout(() => {
          console.log('✅ Level 2 wait timer: switching to ready phase');
          setPreviewState(prev => ({
            ...prev,
            canStartTyping: true,
            contentPreviewTimeLeft: 0,
            previewPhase: 'ready'
          }));
        }, 3000);

        return () => clearTimeout(waitTimer);
      }, 8000);

      return () => clearTimeout(previewTimer);
    }
  }, [currentQuestion, hasAnswered]);

  // Countdown timer
  React.useEffect(() => {
    if (previewState.contentPreviewTimeLeft > 0) {
      const timer = setInterval(() => {
        setPreviewState(prev => ({
          ...prev,
          contentPreviewTimeLeft: Math.max(0, prev.contentPreviewTimeLeft - 1)
        }));
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [previewState.contentPreviewTimeLeft]);

  // Show feedback if answered
  if (hasAnswered && feedback) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <Level2FeedbackDisplay
          feedback={feedback}
          onNext={onContinueAfterFeedback}
          isLoading={isSubmitting}
        />
      </div>
    );
  }

  // Show question interface
  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="bg-blue-100 border border-blue-500 p-4 mb-4">
        <p className="text-blue-800">🎯 Level2SessionWrapper is rendering!</p>
        <p className="text-sm text-blue-600">
          Preview Phase: {previewState.previewPhase},
          Show Content: {previewState.showContentPreview ? 'Yes' : 'No'},
          Time Left: {previewState.contentPreviewTimeLeft}s
        </p>
      </div>
      <Level2QuestionDisplay
        question={currentQuestion}
        currentAtom={currentAtom}
        userAnswer={userAnswer}
        onAnswerChange={onAnswerChange}
        onSubmit={onSubmitAnswer}
        isSubmitting={isSubmitting}
        showContentPreview={previewState.showContentPreview}
        contentPreviewTimeLeft={previewState.contentPreviewTimeLeft}
        canStartTyping={previewState.canStartTyping}
        previewPhase={previewState.previewPhase}
        config={{
          previewDurationSeconds: 8,
          waitDurationSeconds: 3,
          showProgressBar: true,
          allowSkipPreview: false,
          allowSkipWait: false,
        }}
      />
    </div>
  );
}




export default function UnifiedSessionPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const sessionId = searchParams.get('sessionId') || undefined;

  // Use the unified session hook - native state management
  const {
    status,
    currentAtom,
    currentQuestion,
    userAnswer,
    hasAnswered,
    isSubmitting,
    feedback,
    sessionMetrics,
    error,
    selectedAnswer,
    showFlashcardBack,
    isWaitingForQuestionTypeSelection,
    pendingProgression,
    submitAnswer,
    handleFlashcardAnswer,
    setUserAnswer,
    setSelectedAnswer,
    setShowFlashcardBack,
    generateLevel1Question,
    generateLevel2Question,
    regenerateQuestion,
    continueAfterSuccess,
    retryCurrentLevel,
    getCurrentAttemptNumber,
    getMaxAttempts
  } = useUnifiedSession(sessionId);

  // Question type selection state
  const [selectedQuestionType, setSelectedQuestionType] = React.useState<QuestionType | null>(null);
  const [questionTypesLocked, setQuestionTypesLocked] = React.useState(false);



  // Debug logging (can be removed in production)
  React.useEffect(() => {
    console.log('🔍 Unified Session State:', {
      hasAnswered,
      feedback: feedback ? { isCorrect: feedback.isCorrect, score: feedback.score } : null,
      currentAtom: currentAtom?.atomId,
      currentQuestion: currentQuestion?.questionId,
      selectedQuestionType,
      questionTypesLocked,
      currentAttempt: getCurrentAttemptNumber(),
      isWaitingForQuestionTypeSelection
    });
  }, [hasAnswered, feedback, currentAtom, currentQuestion, selectedQuestionType, questionTypesLocked, getCurrentAttemptNumber, isWaitingForQuestionTypeSelection]);

  // Lock question types after question is generated for Level 1, unlock after incorrect answer
  React.useEffect(() => {
    if (currentQuestion && currentQuestion.level === 1) {
      const currentAttempt = getCurrentAttemptNumber();

      // When user submits answer and gets it wrong, clear selection and unlock for retry
      if (feedback && !feedback.isCorrect && hasAnswered) {
        setQuestionTypesLocked(false);
        setSelectedQuestionType(null); // Clear highlight immediately after wrong answer
      } else if (!hasAnswered) {
        // Lock when question is active and not yet answered (all attempts)
        setQuestionTypesLocked(true);
      }

      // Set initial question type if not selected and no feedback yet
      if (!selectedQuestionType && !feedback) {
        setSelectedQuestionType(currentQuestion.questionType as QuestionType);
      }
    } else if (isWaitingForQuestionTypeSelection) {
      // Reset question type selection when waiting for user to select
      setSelectedQuestionType(null);
      setQuestionTypesLocked(false);
    }
  }, [currentQuestion, selectedQuestionType, feedback, hasAnswered, isWaitingForQuestionTypeSelection, getCurrentAttemptNumber]);





  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
            <Brain className="w-8 h-8 text-blue-600" />
          </div>
          <p className="text-gray-600">Loading unified session...</p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Session Error</h3>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => router.push('/review')}
            className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  if (status === 'completed') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Session Complete!</h3>
          <p className="text-gray-600 mb-6">
            You've completed all atoms in this unified session.
          </p>
          {sessionMetrics && (
            <div className="bg-white rounded-lg p-4 mb-6 text-left">
              <h4 className="font-medium text-gray-900 mb-2">Session Summary</h4>
              <div className="space-y-1 text-sm text-gray-600">
                <div>Total Atoms: {sessionMetrics.totalAtoms}</div>
                <div>Completed: {sessionMetrics.completedAtoms}</div>
                <div>Average Score: {sessionMetrics.averageScore.toFixed(1)}%</div>
                <div>Duration: {sessionMetrics.sessionDurationMinutes} minutes</div>
              </div>
            </div>
          )}
          <button
            onClick={() => router.push('/review')}
            className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Continue with the main session UI in the next part...
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header Section - Compact */}
      <div className="max-w-7xl mx-auto px-4 pt-2 pb-2">
        <div className="mb-2">
          <div className="flex items-center justify-between">
            {/* Left: Navigation and Title */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => router.push('/reviews')}
                className="p-1.5 rounded-lg border border-gray-300 hover:bg-gray-100 transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-gray-600" />
              </button>
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 bg-primary-light rounded-lg flex items-center justify-center">
                  <Brain className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h1 className="text-base font-bold text-gray-900">
                    Level {currentAtom?.currentLevel || 1}: {
                      currentAtom?.currentLevel === 1 ? 'Recognition' :
                      currentAtom?.currentLevel === 2 ? 'Comprehension' :
                      currentAtom?.currentLevel === 3 ? 'Application' : 'Recognition'
                    }
                  </h1>
                  <p className="text-xs text-gray-600 truncate max-w-[200px]">{currentAtom?.title || 'Loading...'}</p>
                </div>
              </div>
            </div>

            {/* Center Section - Current Atom Info */}
            {currentAtom && (
              <div className="hidden md:flex items-center space-x-4 bg-gray-100 rounded-lg px-4 py-2 border border-gray-200">
                <Brain className="w-4 h-4 text-primary" />
                <div className="text-center">
                  <p className="text-sm font-medium text-gray-900 truncate max-w-48">
                    {currentAtom.title}
                  </p>
                  <div className="flex items-center space-x-3 text-xs text-gray-600">
                    <span>Level {currentAtom?.currentLevel || 1}</span>
                    <span>•</span>
                    <span>Attempt 1/3</span>
                    <span>•</span>
                    <span>Active</span>
                  </div>
                </div>
              </div>
            )}

            {/* Right: Progress Section */}
            <div className="flex items-center space-x-4">
              {/* Progress Indicator */}
              <div className="hidden sm:flex items-center space-x-2 text-sm text-gray-600">
                <Brain className="w-4 h-4 text-primary" />
                <span>1 / 1</span>
              </div>

              {/* Session Info */}
              {sessionMetrics && (
                <div className="hidden md:flex items-center space-x-2 text-sm text-gray-600">
                  <div className="w-32 bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{
                        width: `${(sessionMetrics.completedAtoms / sessionMetrics.totalAtoms) * 100}%`
                      }}
                    />
                  </div>
                </div>
              )}

              {/* End Session Button */}
              <button
                onClick={() => router.push('/reviews')}
                className="p-2 rounded-md border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
                title="End Session"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Atom Info */}
          {currentAtom && (
            <div className="md:hidden mt-3 p-3 bg-gray-100 rounded-lg border border-gray-200">
              <div className="flex items-center space-x-2 mb-1">
                <Brain className="w-4 h-4 text-primary" />
                <p className="text-sm font-medium text-gray-900 truncate">
                  {currentAtom.title}
                </p>
              </div>
              <div className="flex items-center space-x-4 text-xs text-gray-600">
                <span>Level {currentAtom?.currentLevel || 1}</span>
                <span>Attempt 1/3</span>
                <span>Active</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main content - Unified question rendering */}
      <div className="max-w-7xl mx-auto px-4 pt-2">
        {/* Handle Level 1 question type selection */}
        {isWaitingForQuestionTypeSelection && currentAtom && (
          <div className="flex gap-6">
            {/* Sidebar for Level 1 question type selection */}
            <div className="w-80 flex-shrink-0">
              <QuestionTypeSidebar
                selectedQuestionType={selectedQuestionType}
                questionTypesLocked={false} // Not locked during initial selection
                currentAttempt={1}
                maxAttempts={3}
                hasAnswered={hasAnswered}
                feedback={feedback}
                onQuestionTypeSelect={async (questionType) => {
                  console.log('Selected question type:', questionType);
                  setSelectedQuestionType(questionType);

                  // Generate Level 1 question with selected type
                  try {
                    await generateLevel1Question(questionType);
                  } catch (error) {
                    console.error('Failed to generate Level 1 question:', error);
                  }
                }}
              />
            </div>

            {/* Main area showing selection prompt - Level 1 only */}
            <div className="flex-1">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{backgroundColor: 'var(--primary-light)'}}>
                  <Brain className="w-6 h-6 text-primary" />
                </div>
                <h2 className="text-base font-bold text-gray-900 mb-3">Ready to Learn?</h2>
                <div className="flex justify-center">
                  <p className="text-gray-500 text-sm max-w-md text-center">
                    Choose a question type from the sidebar to get started with your review session.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Handle Level 2 rendering - full width */}
        {currentQuestion && currentQuestion.level === 2 && !isWaitingForQuestionTypeSelection && (
          <div className="bg-red-100 border border-red-500 p-4 m-4">
            <p className="text-red-800">🔍 DEBUG: Level 2 component should render here</p>
            <p className="text-sm text-red-600">
              Question Level: {currentQuestion.level},
              Question ID: {currentQuestion.questionId},
              Has Answered: {hasAnswered ? 'Yes' : 'No'},
              Waiting for Selection: {isWaitingForQuestionTypeSelection ? 'Yes' : 'No'}
            </p>
            <Level2SessionWrapper
              currentQuestion={currentQuestion}
              currentAtom={currentAtom}
              userAnswer={userAnswer}
              hasAnswered={hasAnswered}
              feedback={feedback}
              isSubmitting={isSubmitting}
              onAnswerChange={setUserAnswer}
              onSubmitAnswer={submitAnswer}
              onContinueAfterFeedback={continueAfterSuccess}
              onGenerateLevel2Question={generateLevel2Question}
            />
          </div>
        )}

        {/* Handle Level 1 and Level 3 rendering with sidebar layout */}
        {currentQuestion && currentAtom && !isWaitingForQuestionTypeSelection && currentQuestion.level !== 2 && (
          <div className="flex gap-6">
            {/* Sidebar for Level 1 question type selection (after question is generated) */}
            {currentQuestion.level === 1 && (
              <div className="w-80 flex-shrink-0">
                <QuestionTypeSidebar
                  selectedQuestionType={selectedQuestionType}
                  questionTypesLocked={questionTypesLocked}
                  currentAttempt={getCurrentAttemptNumber()}
                  maxAttempts={getMaxAttempts()}
                  hasAnswered={hasAnswered}
                  feedback={feedback}
                  onQuestionTypeSelect={async (questionType) => {
                    console.log('Selected question type for retry:', questionType);
                    setSelectedQuestionType(questionType);

                    // If user answered wrong and selecting new type for retry, generate new question
                    if (hasAnswered && feedback && !feedback.isCorrect) {
                      try {
                        console.log('Generating new question for retry attempt with type:', questionType);
                        await generateLevel1Question(questionType);
                      } catch (error) {
                        console.error('Failed to generate retry question:', error);
                      }
                    } else if (currentQuestion.questionType !== questionType) {
                      // Only regenerate if it's a different question type and not in retry mode
                      try {
                        await generateLevel1Question(questionType);
                        console.log('Regenerating question with type:', questionType);
                      } catch (error) {
                        console.error('Failed to regenerate question:', error);
                      }
                    }
                  }}
                />
              </div>
            )}

            {/* Main question area */}
            <div className="flex-1 space-y-6">
            {/* Feedback display - only for Level 3 and above */}
            {feedback && currentQuestion && currentQuestion.level === 3 && (
              <div className={`p-4 rounded-lg border ${
                feedback.isCorrect
                  ? 'bg-green-50 border-green-200'
                  : 'bg-red-50 border-red-200'
              }`}>
                <div className="flex items-center space-x-2 mb-2">
                  {feedback.isCorrect ? (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-600" />
                  )}
                  <span className={`font-medium ${
                    feedback.isCorrect ? 'text-green-800' : 'text-red-800'
                  }`}>
                    Score: {feedback.score}% - {feedback.evaluationLevel}
                  </span>
                </div>
                <p className={`text-sm ${
                  feedback.isCorrect ? 'text-green-700' : 'text-red-700'
                }`}>
                  {feedback.feedback}
                </p>
                {feedback.explanation && (
                  <p className="text-sm text-gray-600 mt-2">
                    {feedback.explanation}
                  </p>
                )}

                {/* Action buttons */}
                <div className="mt-4 flex space-x-3">
                  {feedback.isCorrect ? (
                    <button
                      onClick={continueAfterSuccess}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
                    >
                      Continue to Level {pendingProgression?.currentAtom?.currentLevel || (currentAtom?.currentLevel || 1) + 1}
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          retryCurrentLevel();
                          setQuestionTypesLocked(false);
                        }}
                        className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
                      >
                        Try Again ({getCurrentAttemptNumber() - 1}/{getMaxAttempts()} attempts used)
                      </button>
                      {getCurrentAttemptNumber() > getMaxAttempts() && (
                        <button
                          onClick={continueAfterSuccess}
                          className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
                        >
                          Continue Anyway
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Level-specific question rendering - embedded logic */}
            {/* Level 1 loading state */}
            {isSubmitting && !currentQuestion && selectedQuestionType && currentAtom?.currentLevel === 1 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                <div className="w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse" style={{backgroundColor: 'var(--primary-light)'}}>
                  <Brain className="w-5 h-5 text-primary" />
                </div>
                <h3 className="text-base font-semibold text-gray-900 mb-2">Generating Question...</h3>
                <p className="text-gray-600 text-sm">
                  Creating your {questionTypeOptions.find(q => q.id === selectedQuestionType)?.name.toLowerCase()} question
                </p>
              </div>
            )}
            
            {currentQuestion && currentQuestion.level === 1 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                {/* Question Text Display */}
                <div className="text-center mb-6">
                  {currentQuestion.questionType !== 'flashcard' && (
                    <h2 className="text-xl font-bold text-gray-900 mb-3 leading-relaxed">
                      {currentQuestion.question || currentQuestion.text}
                    </h2>
                  )}
                </div>

                {/* Question Content Renderer */}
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
                  onSubmitAnswer={submitAnswer}
                />

                {/* Enhanced Feedback Section for Level 1 */}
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

                    {/* Action buttons for Level 1 - Only show Continue button when correct */}
                    {feedback.isCorrect && (
                      <div className="mt-4 flex space-x-3">
                        <button
                          onClick={continueAfterSuccess}
                          className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-bold flex items-center space-x-2 text-base shadow-lg"
                        >
                          <span>🎉 Continue to Level {pendingProgression?.currentAtom?.currentLevel || (currentAtom?.currentLevel || 1) + 1}</span>
                        </button>
                      </div>
                    )}
                    
                    {/* Show options only when max attempts reached */}
                    {!feedback.isCorrect && getCurrentAttemptNumber() > getMaxAttempts() && (
                      <div className="mt-4 flex flex-col space-y-2">
                        <div className="text-sm text-red-600 font-medium text-center">
                          Level 1 failed after 3 attempts. Choose your next action:
                        </div>
                        <div className="flex space-x-2">
                          <button
                            onClick={() => router.push('/reviews')}
                            className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors font-medium flex items-center space-x-1 text-sm"
                          >
                            <span>Back to Review</span>
                          </button>
                          <button
                            onClick={continueAfterSuccess}
                            className="bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 transition-colors font-medium flex items-center space-x-1 text-sm"
                          >
                            <span>Skip & Continue</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}



            {currentQuestion && currentQuestion.level === 3 && (
              <UnifiedLevel3QuestionRenderer
                question={currentQuestion}
                userAnswer={userAnswer}
                setUserAnswer={setUserAnswer}
                hasAnswered={hasAnswered}
                onSubmitAnswer={submitAnswer}
                isLoading={isSubmitting}
              />
            )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}









// Unified Level 3 Question Renderer - embedded from Level3QuestionDisplay
interface UnifiedLevel3Props {
  question: UnifiedQuestionData;
  userAnswer: string;
  setUserAnswer: (answer: string) => void;
  hasAnswered: boolean;
  onSubmitAnswer: () => void;
  isLoading: boolean;
}

function UnifiedLevel3QuestionRenderer({
  question,
  userAnswer,
  setUserAnswer,
  hasAnswered,
  onSubmitAnswer,
  isLoading
}: UnifiedLevel3Props) {
  const minWords = 100;
  const wordCount = userAnswer.trim().split(/\s+/).filter(word => word.length > 0).length;
  const isValidLength = wordCount >= minWords;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex items-center space-x-2 mb-4">
        <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
          <Crown className="w-4 h-4 text-purple-600" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900">Level 3 - Application</h3>
        <div className="ml-auto text-sm text-gray-500">
          {question.difficultyLevel} • {question.estimatedTimeMinutes} min
        </div>
      </div>

      {/* Scenario */}
      {question.scenario && (
        <div className="mb-6 p-4 bg-purple-50 border border-purple-200 rounded-lg">
          <h4 className="font-medium text-purple-900 mb-2">Scenario</h4>
          <p className="text-purple-800 text-sm leading-relaxed">
            {question.scenario}
          </p>
        </div>
      )}

      {/* Task */}
      <div className="mb-6">
        <h4 className="text-lg font-medium text-gray-900 mb-4">
          {question.task || question.question}
        </h4>
      </div>

      {/* Constraints */}
      {question.constraints && question.constraints.length > 0 && (
        <div className="mb-6 p-4 bg-orange-50 border border-orange-200 rounded-lg">
          <h4 className="font-medium text-orange-900 mb-2">Constraints</h4>
          <ul className="text-orange-800 text-sm space-y-1">
            {question.constraints.map((constraint, index) => (
              <li key={index}>• {constraint}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Expected Output */}
      {question.expectedOutput && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h4 className="font-medium text-blue-900 mb-2">Expected Output</h4>
          <p className="text-blue-800 text-sm leading-relaxed">
            {question.expectedOutput}
          </p>
        </div>
      )}

      {/* Evaluation Criteria */}
      {question.evaluationCriteria && question.evaluationCriteria.length > 0 && (
        <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
          <h4 className="font-medium text-gray-900 mb-3">Evaluation Criteria</h4>
          <div className="space-y-2">
            {question.evaluationCriteria.map((criterion, index) => (
              <div key={index} className="flex justify-between items-center">
                <div>
                  <span className="font-medium text-gray-900">{criterion.criterion}</span>
                  <p className="text-sm text-gray-600">{criterion.description}</p>
                </div>
                <span className="text-sm text-gray-500">{criterion.maxPoints} pts</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Answer Input */}
      <div className="mb-6">
        <textarea
          value={userAnswer}
          onChange={(e) => setUserAnswer(e.target.value)}
          disabled={hasAnswered || isLoading}
          placeholder="Provide a comprehensive solution that demonstrates practical application..."
          className="w-full h-64 p-4 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-purple-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
        />

        {/* Word count */}
        <div className="flex justify-between items-center mt-2 text-sm">
          <div className={`${wordCount >= minWords ? 'text-green-600' : 'text-gray-500'}`}>
            Words: {wordCount} / {minWords} minimum
          </div>
          <div className="text-gray-500">
            Estimated time: {question.estimatedTimeMinutes} minutes
          </div>
        </div>
      </div>

      <button
        onClick={onSubmitAnswer}
        disabled={!isValidLength || hasAnswered || isLoading}
        className="w-full px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isLoading ? 'Submitting...' : 'Submit Application'}
      </button>
    </div>
  );
}
