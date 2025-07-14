import React, { useState, useEffect } from 'react';
import { UnifiedQuestionData } from '@/hooks/useUnifiedSession';
import { AlertCircle, FileText, Target, Lightbulb, CheckCircle, RefreshCw, HelpCircle } from 'lucide-react';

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

// Validation function for Level 3 answers
function validateLevel3Answer(answer: string) {
  const wordCount = answer.trim().split(/\s+/).filter(word => word.length > 0).length;
  const characterCount = answer.length;
  
  const errors: string[] = [];
  const warnings: string[] = [];

  // Minimum requirements
  if (wordCount < 50) {
    errors.push('Your answer must be at least 50 words long for a complete application response.');
  }
  
  if (characterCount < 200) {
    errors.push('Please provide more detail in your response (minimum 200 characters).');
  }

  // Recommendations
  if (wordCount > 0 && wordCount < 100) {
    warnings.push('Consider adding more detail and examples. Recommended: 100+ words for Level 3.');
  }

  return {
    isValid: errors.length === 0,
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

  // Update validation when answer changes
  useEffect(() => {
    setValidation(validateLevel3Answer(userAnswer));
  }, [userAnswer]);

  const handleSubmit = () => {
    if (validation.isValid && !isSubmitting && !hasAnswered) {
      onSubmit();
    }
  };

  const handleSwapQuestion = () => {
    if (onSwapQuestion && !isSubmitting && !hasAnswered && !isSwappingQuestion && questionSwapCount < maxQuestionSwaps) {
      onSwapQuestion();
    }
  };

  const canSwapQuestion = questionSwapCount < maxQuestionSwaps;

  return (
    <div className="space-y-6">
      {/* Level 3 Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 border border-indigo-700 rounded-lg shadow-md">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-5 h-5 bg-white/20 rounded flex items-center justify-center">
                <Target className="w-3 h-3 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-white">Level 3: Application</h1>
                <p className="text-xs text-indigo-100">Real-world Problem Solving</p>
              </div>
            </div>
            
            {/* Question Switching Controls */}
            {canSwapQuestion && onSwapQuestion && (
              <div className="flex items-center space-x-3">
                <div className="text-xs text-indigo-200">
                  Swaps: {questionSwapCount}/{maxQuestionSwaps}
                </div>
                <button
                  onClick={handleSwapQuestion}
                  disabled={isSubmitting || hasAnswered || isSwappingQuestion}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 flex items-center space-x-1 ${
                    isSubmitting || hasAnswered || isSwappingQuestion
                      ? 'bg-white/10 text-white/50 cursor-not-allowed'
                      : 'bg-white/20 text-white hover:bg-white/30 hover:scale-105'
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
      </div>

      {/* Main Question */}
      <div className="bg-white border border-indigo-200 rounded-lg shadow-sm">
        <div className="px-4 py-3 border-b border-indigo-200 bg-indigo-50">
          <div className="flex items-center space-x-2">
            <Target className="w-4 h-4 text-indigo-600" />
            <h3 className="font-medium text-indigo-800">Your Challenge</h3>
          </div>
        </div>
        <div className="p-4">
          <p className="text-gray-900 leading-relaxed font-medium">
            {question.question}
          </p>
        </div>
      </div>

      {/* Scenario Context (if provided) */}
      {question.scenario && question.scenario !== question.question && (
        <div className="bg-white border border-blue-200 rounded-lg shadow-sm">
          <div className="px-4 py-2 border-b border-blue-200 bg-blue-50">
            <div className="flex items-center space-x-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="font-medium text-blue-800 text-sm">Context</h3>
            </div>
          </div>
          <div className="p-4 bg-blue-50/30">
            <p className="text-sm text-blue-900 leading-relaxed">
              {question.scenario}
            </p>
          </div>
        </div>
      )}

      {/* Hints (if provided) */}
      {question.hints && question.hints.length > 0 && (
        <div className="bg-white border border-amber-200 rounded-lg shadow-sm">
          <div className="px-4 py-2 border-b border-amber-200 bg-amber-50">
            <div className="flex items-center space-x-2">
              <HelpCircle className="w-4 h-4 text-amber-600" />
              <h3 className="font-medium text-amber-800 text-sm">Helpful Tips</h3>
            </div>
          </div>
          <div className="p-4 bg-amber-50/30">
            <ul className="space-y-2">
              {question.hints.map((hint, index) => (
                <li key={index} className="flex items-start space-x-2">
                  <span className="w-1 h-1 bg-amber-500 rounded-full mt-2 flex-shrink-0"></span>
                  <span className="text-sm text-amber-900 leading-relaxed">{hint}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Answer Input Section */}
      <div className="bg-white border border-indigo-200 rounded-lg shadow-md">
        <div className="px-4 py-3 border-b border-indigo-200 bg-indigo-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <FileText className="w-4 h-4 text-indigo-600" />
              <h3 className="font-medium text-indigo-800">Your Response</h3>
            </div>
            <div className="flex items-center space-x-2 text-xs text-indigo-700">
              <span className={`font-medium px-2 py-0.5 rounded ${
                validation.wordCount < 50
                  ? 'text-orange-700 bg-orange-100'
                  : 'text-green-700 bg-green-100'
              }`}>
                {validation.wordCount}w
              </span>
              <span className="text-indigo-400">|</span>
              <span>100+ recommended</span>
            </div>
          </div>
        </div>
        <div className="p-4">
          {/* Text Area */}
          <div className="relative">
            <textarea
              value={userAnswer}
              onChange={(e) => onAnswerChange(e.target.value)}
              disabled={isSubmitting || hasAnswered}
              placeholder="Provide a comprehensive response addressing the challenge. Structure your answer with clear reasoning, consider practical constraints, and demonstrate how you would apply the concepts in real-world scenarios..."
              className={`w-full h-40 p-3 border rounded-lg resize-none transition-all duration-200 text-sm leading-relaxed ${
                isSubmitting || hasAnswered
                  ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                  : userAnswer.length > 0
                  ? 'bg-white text-indigo-900 border-indigo-400 ring-2 ring-indigo-200 shadow-md'
                  : 'bg-indigo-50/30 text-gray-900 border-indigo-300 hover:border-indigo-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:bg-white shadow-sm'
              }`}
              maxLength={2000}
            />
            <div className="absolute bottom-2 right-2 text-xs text-gray-400 bg-white/90 px-2 py-1 rounded">
              {validation.characterCount}/2000
            </div>
          </div>

          {/* Validation Messages */}
          {validation.errors.length > 0 && (
            <div className="mt-3 p-3 bg-red-50 border border-red-100 rounded-md">
              <div className="flex items-center space-x-2 mb-2">
                <AlertCircle className="w-4 h-4 text-red-500" />
                <span className="text-xs font-medium text-red-700">Please address these issues:</span>
              </div>
              <ul className="space-y-1">
                {validation.errors.map((error, index) => (
                  <li key={index} className="text-xs text-red-600 flex items-start space-x-2">
                    <span className="w-1 h-1 bg-red-400 rounded-full mt-1.5 flex-shrink-0"></span>
                    <span>{error}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {validation.warnings.length > 0 && validation.errors.length === 0 && (
            <div className="mt-3 p-3 bg-amber-50 border border-amber-100 rounded-md">
              <div className="flex items-center space-x-2 mb-2">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-medium text-amber-700">Suggestions:</span>
              </div>
              <ul className="space-y-1">
                {validation.warnings.map((warning, index) => (
                  <li key={index} className="text-xs text-amber-600 flex items-start space-x-2">
                    <span className="w-1 h-1 bg-amber-400 rounded-full mt-1.5 flex-shrink-0"></span>
                    <span>{warning}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {validation.isValid && userAnswer.length > 0 && (
            <div className="mt-3 p-3 bg-green-50 border border-green-100 rounded-md">
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <p className="text-xs text-green-700 font-medium">
                  Ready for submission.
                </p>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <div className="flex justify-end mt-4">
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || !validation.isValid || hasAnswered}
              className={`px-6 py-2 rounded-lg font-medium transition-all duration-200 flex items-center space-x-2 text-sm ${
                isSubmitting || !validation.isValid || hasAnswered
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                  : 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 shadow-lg hover:shadow-xl transform hover:scale-105 border border-indigo-600'
              }`}
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Evaluating...</span>
                </>
              ) : hasAnswered ? (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>Submitted</span>
                </>
              ) : (
                <>
                  <Target className="w-4 h-4" />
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
