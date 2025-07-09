'use client';

import React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Brain, ArrowLeft, CheckCircle, XCircle, Clock, Target, Crown, Lightbulb, Eye, RotateCcw } from 'lucide-react';
import { useUnifiedSession, UnifiedQuestionData, EvaluationCriterion } from '@/hooks/useUnifiedSession';
import { QuestionTypeSidebar } from '@/components/review/QuestionTypeSidebar';
import UnifiedLevel1QuestionRenderer from '@/components/review/UnifiedLevel1QuestionRenderer';
import { QuestionType } from '@/types/reviewSession';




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
      feedback,
      currentAtom: currentAtom?.atomId,
      currentQuestion: currentQuestion?.questionId,
      selectedQuestionType,
      questionTypesLocked
    });
  }, [hasAnswered, feedback, currentAtom, currentQuestion, selectedQuestionType, questionTypesLocked]);

  // Lock question types after first attempt for Level 1, unlock after incorrect answer
  React.useEffect(() => {
    if (currentQuestion && currentQuestion.level === 1) {
      const currentAttempt = getCurrentAttemptNumber();

      // Lock after first attempt, but unlock if user got incorrect answer (to allow retry)
      if (feedback && !feedback.isCorrect) {
        setQuestionTypesLocked(false);
      } else if (currentAttempt > 1 && !hasAnswered) {
        setQuestionTypesLocked(true);
      } else if (currentAttempt === 1) {
        setQuestionTypesLocked(false);
      }

      // Set initial question type if not selected
      if (!selectedQuestionType) {
        setSelectedQuestionType(currentQuestion.questionType as QuestionType);
      }
    }
  }, [currentQuestion, selectedQuestionType, feedback, hasAnswered, getCurrentAttemptNumber]);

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
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => router.push('/review')}
              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">
                Unified Review Session
              </h1>
              {currentAtom && (
                <p className="text-sm text-gray-500">
                  Level {currentAtom.currentLevel} • {currentAtom.title}
                </p>
              )}
            </div>
          </div>
          
          {/* Progress indicator */}
          {sessionMetrics && (
            <div className="flex items-center space-x-4 text-sm text-gray-600">
              <div>
                {sessionMetrics.completedAtoms} / {sessionMetrics.totalAtoms} atoms
              </div>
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
        </div>
      </div>

      {/* Main content - Unified question rendering */}
      <div className="max-w-7xl mx-auto p-6">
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

            {/* Main area showing selection prompt */}
            <div className="flex-1">
              <div className="bg-white rounded-lg p-8 border border-gray-200 text-center">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Target className="w-8 h-8 text-blue-600" />
                </div>
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  Choose Your Question Type
                </h2>
                <p className="text-gray-600 mb-4">
                  Select your preferred learning format from the sidebar to begin Level 1 review.
                </p>
                <div className="text-sm text-gray-500">
                  <p>Level 1 • {currentAtom.title}</p>
                  <p>You have 3 attempts to get the correct answer</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Handle normal question rendering */}
        {currentQuestion && currentAtom && !isWaitingForQuestionTypeSelection && (
          <div className="flex gap-6">
            {/* Sidebar for Level 1 question type selection (after question is generated) */}
            {currentQuestion.level === 1 && (
              <div className="w-80 flex-shrink-0">
                <QuestionTypeSidebar
                  selectedQuestionType={selectedQuestionType}
                  questionTypesLocked={questionTypesLocked}
                  currentAttempt={getCurrentAttemptNumber()}
                  maxAttempts={getMaxAttempts()}
                  onQuestionTypeSelect={async (questionType) => {
                    console.log('Selected question type:', questionType);
                    setSelectedQuestionType(questionType);

                    // Only regenerate if it's a different question type
                    if (currentQuestion.questionType !== questionType) {
                      try {
                        // TODO: Implement regenerateQuestion in the hook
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
            {/* Feedback display */}
            {feedback && (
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
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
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
            {currentQuestion && currentQuestion.level === 1 && (
              <UnifiedLevel1QuestionRenderer
                question={{
                  atomId: currentQuestion.atomId,
                  level: currentQuestion.level,
                  questionType: currentQuestion.questionType as QuestionType,
                  text: currentQuestion.question || '',
                  correctAnswer: currentQuestion.correctAnswer || '',
                  options: currentQuestion.options,
                  hint: currentQuestion.metadata?.pythonLambdaResponse?.hint || currentQuestion.hints?.[0] || '',
                  guidance: currentQuestion.metadata?.pythonLambdaResponse?.guidance || currentQuestion.metadata?.explanation || '',
                  front: currentQuestion.metadata?.front || '',
                  back: currentQuestion.metadata?.back || '',
                  pairs: currentQuestion.metadata?.pythonLambdaResponse?.pairs || currentQuestion.metadata?.pairs || []
                }}
                selectedAnswer={selectedAnswer}
                setSelectedAnswer={setSelectedAnswer}
                showFlashcardBack={showFlashcardBack}
                setShowFlashcardBack={setShowFlashcardBack}
                hasAnswered={hasAnswered}
                currentAttempt={getCurrentAttemptNumber()}
                maxAttempts={getMaxAttempts()}
                onFlashcardAnswer={handleFlashcardAnswer}
                onSubmitAnswer={submitAnswer}
                isLoading={isSubmitting}
                feedback={feedback}
              />
            )}

            {currentQuestion && currentQuestion.level === 2 && (
              <UnifiedLevel2QuestionRenderer
                question={currentQuestion}
                userAnswer={userAnswer}
                setUserAnswer={setUserAnswer}
                hasAnswered={hasAnswered}
                onSubmitAnswer={submitAnswer}
                isLoading={isSubmitting}
                atomContent={currentAtom?.content || ''}
              />
            )}

            {currentQuestion && currentQuestion.level === 3 && (
              <UnifiedLevel3QuestionRenderer
                question={currentQuestion}
                userAnswer={userAnswer}
                setUserAnswer={setUserAnswer}
                hasAnswered={hasAnswered}
                onSubmitAnswer={submitAnswer}
                isLoading={isSubmitting}
                atomContent={currentAtom?.content || ''}
              />
            )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}







// Unified Level 2 Question Renderer - embedded from Level2QuestionDisplay
interface UnifiedLevel2Props {
  question: UnifiedQuestionData;
  userAnswer: string;
  setUserAnswer: (answer: string) => void;
  hasAnswered: boolean;
  onSubmitAnswer: () => void;
  isLoading: boolean;
  atomContent: string;
}

function UnifiedLevel2QuestionRenderer({
  question,
  userAnswer,
  setUserAnswer,
  hasAnswered,
  onSubmitAnswer,
  isLoading,
  atomContent
}: UnifiedLevel2Props) {
  const minWords = 50;
  const maxCharacters = 2000;
  const wordCount = userAnswer.trim().split(/\s+/).filter(word => word.length > 0).length;
  const isValidLength = userAnswer.length <= maxCharacters && wordCount >= minWords;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex items-center space-x-2 mb-4">
        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
          <Brain className="w-4 h-4 text-blue-600" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900">Level 2 - Expression</h3>
        <div className="ml-auto text-sm text-gray-500">
          Essay Question
        </div>
      </div>

      {/* Content Preview */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <h4 className="font-medium text-gray-900 mb-2">Atom Content</h4>
        <p className="text-gray-700 text-sm leading-relaxed">
          {atomContent}
        </p>
      </div>

      {/* Key Concepts */}
      {question.keyConcepts && question.keyConcepts.length > 0 && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center space-x-2 mb-3">
            <Target className="w-4 h-4 text-green-600" />
            <h4 className="font-medium text-green-800 text-sm">Key Concepts to Address</h4>
          </div>
          <div className="flex flex-wrap gap-2">
            {question.keyConcepts.map((concept, index) => (
              <span
                key={index}
                className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium"
              >
                {concept}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Question */}
      <div className="mb-6">
        <h4 className="text-lg font-medium text-gray-900 mb-4">
          {question.question || question.noteParagraph}
        </h4>
      </div>

      {/* Answer Input */}
      <div className="mb-6">
        <textarea
          value={userAnswer}
          onChange={(e) => setUserAnswer(e.target.value)}
          disabled={hasAnswered || isLoading}
          placeholder="Express your understanding in your own words..."
          className="w-full h-48 p-4 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
        />

        {/* Character and word count */}
        <div className="flex justify-between items-center mt-2 text-sm">
          <div className={`${wordCount >= minWords ? 'text-green-600' : 'text-gray-500'}`}>
            Words: {wordCount} / {minWords} minimum
          </div>
          <div className={`${userAnswer.length > maxCharacters ? 'text-red-600' : 'text-gray-500'}`}>
            Characters: {userAnswer.length} / {maxCharacters}
          </div>
        </div>
      </div>

      {/* Guidelines */}
      <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
        <div className="flex items-center space-x-2 mb-2">
          <Lightbulb className="w-4 h-4 text-yellow-600" />
          <h4 className="font-medium text-yellow-800 text-sm">Writing Guidelines</h4>
        </div>
        <ul className="text-sm text-yellow-700 space-y-1">
          <li>• Express ideas in your own words</li>
          <li>• Address the key concepts above</li>
          <li>• Demonstrate understanding, not just memorization</li>
          <li>• Quality over quantity - be clear and concise</li>
        </ul>
      </div>

      <button
        onClick={onSubmitAnswer}
        disabled={!isValidLength || hasAnswered || isLoading}
        className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isLoading ? 'Submitting...' : 'Submit Response'}
      </button>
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
  atomContent: string;
}

function UnifiedLevel3QuestionRenderer({
  question,
  userAnswer,
  setUserAnswer,
  hasAnswered,
  onSubmitAnswer,
  isLoading,
  atomContent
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
