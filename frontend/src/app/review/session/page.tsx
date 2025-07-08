'use client';

import React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Brain, ArrowLeft, CheckCircle, XCircle, Clock, Target, Crown, Lightbulb, Eye, RotateCcw } from 'lucide-react';
import { useUnifiedSession, UnifiedQuestionData, EvaluationCriterion } from '@/hooks/useUnifiedSession';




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
    submitAnswer,
    handleFlashcardAnswer,
    setUserAnswer,
    setSelectedAnswer,
    setShowFlashcardBack,
    getCurrentAttemptNumber,
    getMaxAttempts
  } = useUnifiedSession(sessionId);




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
      <div className="max-w-6xl mx-auto p-6">
        {currentQuestion && currentAtom && (
          <div className="space-y-6">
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
              </div>
            )}

            {/* Level-specific question rendering - embedded logic */}
            {currentQuestion.level === 1 && (
              <UnifiedLevel1QuestionRenderer
                question={currentQuestion}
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
              />
            )}

            {currentQuestion.level === 2 && (
              <UnifiedLevel2QuestionRenderer
                question={currentQuestion}
                userAnswer={userAnswer}
                setUserAnswer={setUserAnswer}
                hasAnswered={hasAnswered}
                onSubmitAnswer={submitAnswer}
                isLoading={isSubmitting}
                atomContent={currentAtom.content}
              />
            )}

            {currentQuestion.level === 3 && (
              <UnifiedLevel3QuestionRenderer
                question={currentQuestion}
                userAnswer={userAnswer}
                setUserAnswer={setUserAnswer}
                hasAnswered={hasAnswered}
                onSubmitAnswer={submitAnswer}
                isLoading={isSubmitting}
                atomContent={currentAtom.content}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Unified Level 1 Question Renderer - embedded from Level1QuestionRenderer
interface UnifiedLevel1Props {
  question: UnifiedQuestionData;
  selectedAnswer: string;
  setSelectedAnswer: (answer: string) => void;
  showFlashcardBack: boolean;
  setShowFlashcardBack: (show: boolean) => void;
  hasAnswered: boolean;
  currentAttempt: number;
  maxAttempts: number;
  onFlashcardAnswer: (remembered: boolean) => void;
  onSubmitAnswer: () => void;
  isLoading: boolean;
}

function UnifiedLevel1QuestionRenderer({
  question,
  selectedAnswer,
  setSelectedAnswer,
  showFlashcardBack,
  setShowFlashcardBack,
  hasAnswered,
  currentAttempt,
  maxAttempts,
  onFlashcardAnswer,
  onSubmitAnswer,
  isLoading
}: UnifiedLevel1Props) {
  // Multiple choice rendering - embedded from Level1QuestionRenderer
  if (question.questionType === 'multiple_choice') {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center space-x-2 mb-4">
          <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
            <Target className="w-4 h-4 text-green-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Level 1 - Recognition</h3>
          <div className="ml-auto text-sm text-gray-500">
            Attempt {currentAttempt} of {maxAttempts}
          </div>
        </div>

        <div className="mb-6">
          <h4 className="text-lg font-medium text-gray-900 mb-4">
            {question.question}
          </h4>
        </div>

        <div className="space-y-3 mb-6">
          {question.options?.map((option, index) => {
            const optionKey = String.fromCharCode(65 + index); // A, B, C, D
            const isSelected = selectedAnswer === optionKey.toLowerCase();

            return (
              <button
                key={optionKey}
                onClick={() => setSelectedAnswer(optionKey.toLowerCase())}
                disabled={hasAnswered || isLoading}
                className={`w-full p-4 text-left rounded-lg border-2 transition-all duration-200 ${
                  isSelected
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-300 bg-white hover:border-gray-400'
                } ${hasAnswered || isLoading ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-sm font-medium ${
                    isSelected ? 'border-blue-500 bg-blue-500 text-white' : 'border-gray-300'
                  }`}>
                    {optionKey}
                  </div>
                  <span className="text-gray-900">{option}</span>
                </div>
              </button>
            );
          })}
        </div>

        {question.hints && question.hints.length > 0 && currentAttempt > 1 && (
          <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center space-x-2 mb-2">
              <Lightbulb className="w-4 h-4 text-yellow-600" />
              <span className="font-medium text-yellow-800">Hint</span>
            </div>
            <p className="text-yellow-700 text-sm">
              {question.hints[Math.min(currentAttempt - 2, question.hints.length - 1)]}
            </p>
          </div>
        )}

        <button
          onClick={onSubmitAnswer}
          disabled={!selectedAnswer || hasAnswered || isLoading}
          className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? 'Submitting...' : 'Submit Answer'}
        </button>
      </div>
    );
  }

  // Flashcard rendering - embedded from Level1QuestionRenderer
  if (question.questionType === 'flashcard') {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center space-x-2 mb-4">
          <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
            <Target className="w-4 h-4 text-green-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Level 1 - Flashcard</h3>
        </div>

        <div className="min-h-[200px] bg-gray-50 rounded-lg p-6 mb-6 flex items-center justify-center">
          {!showFlashcardBack ? (
            <div className="text-center">
              <h4 className="text-xl font-medium text-gray-900 mb-4">
                {question.question}
              </h4>
              <button
                onClick={() => setShowFlashcardBack(true)}
                disabled={hasAnswered || isLoading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center space-x-2"
              >
                <Eye className="w-4 h-4" />
                <span>Show Answer</span>
              </button>
            </div>
          ) : (
            <div className="text-center">
              <h4 className="text-lg font-medium text-gray-700 mb-2">Answer:</h4>
              <p className="text-xl font-medium text-gray-900 mb-6">
                {question.correctAnswer}
              </p>
              <div className="flex space-x-4 justify-center">
                <button
                  onClick={() => onFlashcardAnswer(false)}
                  disabled={hasAnswered || isLoading}
                  className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
                >
                  Didn't Remember
                </button>
                <button
                  onClick={() => onFlashcardAnswer(true)}
                  disabled={hasAnswered || isLoading}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
                >
                  Remembered
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // True/False rendering - embedded from Level1QuestionRenderer
  if (question.questionType === 'true_false') {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center space-x-2 mb-4">
          <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
            <Target className="w-4 h-4 text-green-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Level 1 - True or False</h3>
        </div>

        <div className="mb-6">
          <h4 className="text-lg font-medium text-gray-900 mb-4">
            {question.question}
          </h4>
        </div>

        <div className="flex space-x-4 mb-6">
          <button
            onClick={() => setSelectedAnswer('true')}
            disabled={hasAnswered || isLoading}
            className={`flex-1 p-4 rounded-lg border-2 transition-all duration-200 ${
              selectedAnswer === 'true'
                ? 'border-green-500 bg-green-50'
                : 'border-gray-300 bg-white hover:border-gray-400'
            } ${hasAnswered || isLoading ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <div className="text-center">
              <CheckCircle className={`w-8 h-8 mx-auto mb-2 ${
                selectedAnswer === 'true' ? 'text-green-600' : 'text-gray-400'
              }`} />
              <span className="font-medium text-gray-900">True</span>
            </div>
          </button>

          <button
            onClick={() => setSelectedAnswer('false')}
            disabled={hasAnswered || isLoading}
            className={`flex-1 p-4 rounded-lg border-2 transition-all duration-200 ${
              selectedAnswer === 'false'
                ? 'border-red-500 bg-red-50'
                : 'border-gray-300 bg-white hover:border-gray-400'
            } ${hasAnswered || isLoading ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <div className="text-center">
              <XCircle className={`w-8 h-8 mx-auto mb-2 ${
                selectedAnswer === 'false' ? 'text-red-600' : 'text-gray-400'
              }`} />
              <span className="font-medium text-gray-900">False</span>
            </div>
          </button>
        </div>

        <button
          onClick={onSubmitAnswer}
          disabled={!selectedAnswer || hasAnswered || isLoading}
          className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? 'Submitting...' : 'Submit Answer'}
        </button>
      </div>
    );
  }

  return <div>Unsupported Level 1 question type: {question.questionType}</div>;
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
