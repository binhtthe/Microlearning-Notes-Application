import React, { useState, useEffect } from 'react';
import { UnifiedQuestionData } from '@/hooks/useUnifiedSession';
import { FileText, Target, Lightbulb, CheckCircle, RefreshCw, HelpCircle, Send, BookOpen, Info, ChevronDown, ChevronUp } from 'lucide-react';

interface SimplifiedLevel3DisplayProps {
  question: UnifiedQuestionData;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  onSwapQuestion?: () => void;
  isSubmitting: boolean;
  hasAnswered: boolean;
  isSwappingQuestion?: boolean;
  questionSwapCount?: number;
  maxQuestionSwaps?: number;
}

// Validation function for application answers
function validateLevel3Answer(answer: string) {
  const wordCount = answer.trim().split(/\s+/).filter(word => word.length > 0).length;
  const characterCount = answer.length;

  const errors: string[] = [];
  const warnings: string[] = [];

  // No minimum requirements - users can submit any length response
  // Removed minimum word and character requirements to allow flexible responses

  // Recommendations (optional guidance)
  if (wordCount > 0 && wordCount < 50) {
    warnings.push('Consider adding more detail for a comprehensive response. 50+ words recommended.');
  }

  if (wordCount >= 50 && wordCount < 100) {
    warnings.push('Good start! Consider adding examples for an even stronger response.');
  }

  return {
    isValid: true, // Always valid - no minimum requirements
    errors,
    warnings,
    wordCount,
    characterCount
  };
}

export function SimplifiedLevel3Display({
  question,
  userAnswer,
  onAnswerChange,
  onSubmit,
  onSwapQuestion,
  isSubmitting,
  hasAnswered,
  isSwappingQuestion = false,
  questionSwapCount = 0,
  maxQuestionSwaps = 3
}: SimplifiedLevel3DisplayProps) {
  const [validation, setValidation] = useState(validateLevel3Answer(''));
  const [showHints, setShowHints] = useState(false);

  // Update validation when answer changes
  useEffect(() => {
    setValidation(validateLevel3Answer(userAnswer));
  }, [userAnswer]);

  const handleSubmit = () => {
    if (!isSubmitting && !hasAnswered) {
      onSubmit();
    }
  };

  const handleSwapQuestion = () => {
    if (onSwapQuestion && !isSubmitting && !hasAnswered && !isSwappingQuestion && questionSwapCount < maxQuestionSwaps) {
      onSwapQuestion();
    }
  };

  const canSwapQuestion = questionSwapCount < maxQuestionSwaps;

  // Get meaning summary from metadata or direct field
  const meaningSummary = question.meaningSummary ||
    (question.metadata?.meaningSummary as string) ||
    null;

  return (
    <div className="space-y-4 min-h-0">

      {/* Meaning Summary (if available) */}
      {meaningSummary && (
        <div className="bg-white border border-indigo-200 rounded-lg shadow-sm">
          <div className="px-4 py-2 border-b border-indigo-200 bg-indigo-50 rounded-t-lg">
            <div className="flex items-center space-x-2">
              <Info className="w-3 h-3 text-indigo-600" />
              <h3 className="font-bold text-indigo-800 text-xs">Core Concept</h3>
            </div>
          </div>
          <div className="p-4 bg-indigo-50/30">
            <p className="text-xs text-indigo-900 leading-relaxed font-medium">
              {meaningSummary}
            </p>
          </div>
        </div>
      )}

      {/* Scenario Context (if provided and different from question) */}
      {question.scenario && question.scenario !== question.question && (
        <div className="bg-white border border-blue-200 rounded-lg shadow-sm">
          <div className="px-4 py-2 border-b border-blue-200 bg-blue-50 rounded-t-lg">
            <div className="flex items-center space-x-2">
              <BookOpen className="w-3 h-3 text-blue-600" />
              <h3 className="font-bold text-blue-800 text-xs">Scenario Context</h3>
            </div>
          </div>
          <div className="p-4 bg-blue-50/30">
            <p className="text-sm text-blue-900 leading-relaxed">
              {question.scenario}
            </p>
          </div>
        </div>
      )}

      {/* Main Question */}
      <div className="bg-white border-2 border-red-400 rounded-lg shadow-md">
        <div className="px-4 py-3 border-b border-red-400 bg-gradient-to-r from-red-50 to-pink-50 rounded-t-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-6 h-6 bg-red-200 rounded-lg flex items-center justify-center">
                <Target className="w-4 h-4 text-red-700" />
              </div>
              <div className="flex items-center space-x-2">
                <h3 className="font-bold text-red-800 text-sm">Your Challenge</h3>
              </div>
            </div>

            {/* Question Switching Controls */}
            {canSwapQuestion && onSwapQuestion && (
              <div className="flex items-center space-x-2">
                <div className="text-xs text-red-700 bg-red-100 px-2 py-1 rounded">
                  {questionSwapCount}/{maxQuestionSwaps}
                </div>
                <button
                  onClick={handleSwapQuestion}
                  disabled={isSubmitting || hasAnswered || isSwappingQuestion}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-all duration-200 flex items-center space-x-1 ${
                    isSubmitting || hasAnswered || isSwappingQuestion
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                      : 'bg-purple-600 text-white hover:bg-purple-700 shadow-sm hover:shadow'
                  }`}
                >
                  {isSwappingQuestion ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-3 h-3" />
                      <span>New Question</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="p-4 bg-red-50/40">
          <p className="text-gray-900 leading-relaxed font-medium text-sm">
            {question.question || question.scenario || "Please provide your analysis and solution for this scenario."}
          </p>
        </div>
      </div>

      {/* Enhanced Hints Section (if provided) */}
      {question.hints && question.hints.length > 0 && (
        <div className="bg-white border border-amber-200 rounded-lg shadow-sm">
          <div className="px-4 py-3 border-b border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50 rounded-t-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-5 h-5 bg-amber-200 rounded-lg flex items-center justify-center">
                  <HelpCircle className="w-3 h-3 text-amber-700" />
                </div>
                <div>
                  <h3 className="font-bold text-amber-800 text-sm">Need Guidance?</h3>
                  <p className="text-xs text-amber-700 opacity-80">
                    {question.hints.length} helpful {question.hints.length === 1 ? 'hint' : 'hints'} available
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowHints(!showHints)}
                aria-expanded={showHints}
                aria-controls="hints-content"
                className="px-4 py-2 text-sm font-medium bg-amber-100 text-amber-700 rounded-lg hover:bg-amber-200 transition-all duration-200 flex items-center space-x-2 shadow-sm hover:shadow"
              >
                <HelpCircle className="w-4 h-4" />
                <span>{showHints ? 'Hide Hints' : 'Show Hints'}</span>
                {showHints ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Collapsible Hints Content */}
          <div
            id="hints-content"
            className={`transition-all duration-300 ease-in-out overflow-hidden ${
              showHints ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
            }`}
          >
            <div className="p-4 bg-amber-50/30">
              <div className="space-y-3">
                {question.hints.map((hint, index) => (
                  <div
                    key={index}
                    className="flex items-start space-x-3 p-3 bg-white/60 rounded-lg border border-amber-100"
                  >
                    <div className="flex-shrink-0 w-6 h-6 bg-amber-200 rounded-full flex items-center justify-center mt-0.5">
                      <span className="text-xs font-bold text-amber-800">{index + 1}</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-amber-900 leading-relaxed">{hint}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Hints Usage Tip */}
              <div className="mt-4 p-3 bg-amber-100/50 rounded-lg border border-amber-200">
                <div className="flex items-center space-x-2">
                  <Lightbulb className="w-4 h-4 text-amber-600" />
                  <p className="text-xs text-amber-800 font-medium">
                    Use these hints to guide your thinking, but try to develop your own approach first.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Answer Input Section */}
      <div className="bg-white border border-blue-200 rounded-lg shadow-md flex-1 min-h-0">
        <div className="px-4 py-3 border-b border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-5 h-5 bg-blue-200 rounded-lg flex items-center justify-center">
                <FileText className="w-3 h-3 text-blue-700" />
              </div>
              <h3 className="font-bold text-blue-800 text-sm">Your Response</h3>
            </div>
            <div className="flex items-center space-x-2 text-xs text-blue-700">
              <span className="font-medium px-2 py-0.5 rounded text-blue-700 bg-blue-100">
                {validation.wordCount}w
              </span>
              <span className="text-blue-400">|</span>
              <span>Any length accepted</span>
            </div>
          </div>
        </div>
        <div className="p-4 bg-blue-50/30 flex-1 min-h-0">
          {/* Text Area */}
          <div className="relative flex-1 min-h-0">
            <textarea
              value={userAnswer}
              onChange={(e) => onAnswerChange(e.target.value)}
              disabled={hasAnswered}
              placeholder="Provide a clear and structured response with practical examples..."
              className={`w-full min-h-[200px] max-h-[400px] p-4 border-2 rounded-lg resize-none transition-all duration-200 text-sm leading-relaxed ${
                hasAnswered
                  ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                  : userAnswer.length > 0
                  ? 'bg-white text-gray-900 border-blue-400 ring-2 ring-blue-100 shadow-sm'
                  : 'bg-gray-50 text-gray-900 border-gray-300 hover:border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:bg-white'
              }`}
            />
            <div className="absolute bottom-2 right-2 text-xs text-gray-400 bg-white px-2 py-1 rounded shadow-sm">
              {validation.characterCount} characters
            </div>
          </div>

          {/* Validation Messages */}
          {validation.warnings.length > 0 && validation.errors.length === 0 && !hasAnswered && (
            <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex items-center space-x-2 mb-2">
                <Lightbulb className="w-3 h-3 text-amber-600" />
                <span className="text-xs font-semibold text-amber-800">Suggestions:</span>
              </div>
              <ul className="space-y-1">
                {validation.warnings.map((warning, index) => (
                  <li key={index} className="text-xs text-amber-700 flex items-start space-x-2">
                    <span className="w-1 h-1 bg-amber-500 rounded-full mt-1.5 flex-shrink-0"></span>
                    <span>{warning}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!hasAnswered && (
            <div className={`mt-3 p-3 rounded-lg ${
              userAnswer.trim().length > 0
                ? 'bg-green-50 border border-green-200'
                : 'bg-blue-50 border border-blue-200'
            }`}>
              <div className="flex items-center space-x-2">
                <CheckCircle className={`w-3 h-3 ${
                  userAnswer.trim().length > 0 ? 'text-green-600' : 'text-blue-600'
                }`} />
                <p className={`text-xs font-semibold ${
                  userAnswer.trim().length > 0 ? 'text-green-700' : 'text-blue-700'
                }`}>
                  {userAnswer.trim().length > 0
                    ? 'Ready for submission.'
                    : 'Enter at least 1 character to submit your response.'
                  }
                </p>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <div className="flex justify-end mt-4">
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || hasAnswered || userAnswer.trim().length === 0}
              className={`px-8 py-4 rounded-xl font-semibold transition-all duration-300 flex items-center space-x-3 text-sm ${
                isSubmitting
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border border-blue-500 opacity-90'
                  : hasAnswered || userAnswer.trim().length === 0
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed border border-gray-300'
                  : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 hover:shadow-xl transform hover:scale-105 border border-blue-500'
              }`}
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Evaluating Response...</span>
                </>
              ) : hasAnswered ? (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>Submitted</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Submit Response</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
