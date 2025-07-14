import React, { useState, useEffect } from 'react';
import { UnifiedQuestionData } from '@/hooks/useUnifiedSession';
import { AlertCircle, FileText, Target, Lightbulb, CheckCircle, Brain, HelpCircle, Trophy, Zap } from 'lucide-react';

interface Level3QuestionDisplayProps {
  question: UnifiedQuestionData;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  hasAnswered: boolean;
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

// Helper function to extract enhanced fields from question (direct fields + metadata fallback)
function getEnhancedFields(question: UnifiedQuestionData) {
  const metadata = question.metadata || {};

  return {
    primaryQuestion: question.primaryQuestion || metadata.primaryQuestion || '',
    aiThinking: question.aiThinking || metadata.aiThinking || '',
    approachReasoning: question.approachReasoning || metadata.approachReasoning || '',
    deepeningQuestions: question.deepeningQuestions || metadata.deepeningQuestions || [],
    successIndicators: question.successIndicators || metadata.successIndicators || '',
    challengeLevel: question.challengeLevel || metadata.challengeLevel || '',
    isEnhanced: !!(
      question.primaryQuestion || metadata.primaryQuestion ||
      question.aiThinking || metadata.aiThinking ||
      question.deepeningQuestions?.length || metadata.deepeningQuestions?.length
    )
  };
}

export function Level3QuestionDisplay({
  question,
  userAnswer,
  onAnswerChange,
  onSubmit,
  isSubmitting,
  hasAnswered
}: Level3QuestionDisplayProps) {
  const [validation, setValidation] = useState(validateLevel3Answer(''));

  // Extract enhanced fields from direct fields + metadata fallback
  const enhancedFields = getEnhancedFields(question);

  // Update validation when answer changes
  useEffect(() => {
    setValidation(validateLevel3Answer(userAnswer));
  }, [userAnswer]);

  const handleSubmit = () => {
    if (validation.isValid && !isSubmitting && !hasAnswered) {
      onSubmit();
    }
  };

  return (
    <div className="space-y-4">
      {/* Professional Header with Strategic Color */}
      {/* <div className="bg-gradient-to-r from-indigo-600 to-purple-600 border border-indigo-700 rounded-lg shadow-md">
        <div className="px-4 py-3">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <div className="w-5 h-5 bg-white/20 rounded flex items-center justify-center">
                  <Target className="w-3 h-3 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold text-white">Level 3: Application</h1>
                  <p className="text-xs text-indigo-100">Real-world Problem Solving</p>
                </div>
              </div>
              <p className="text-sm text-indigo-100 leading-relaxed max-w-2xl">
                Apply knowledge to solve practical problems. Demonstrate how concepts translate into real-world solutions.
              </p>
            </div>
            <div className="flex flex-col items-end space-y-1">
              <div className="px-2 py-1 bg-white/20 text-white text-xs font-medium rounded">
                Application
              </div>
              <div className="flex items-center space-x-3 text-xs text-indigo-200">
                <span className="flex items-center space-x-1">
                  <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></div>
                  <span>Ready</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div> */}



      {/* Enhanced Question Content */}
      <div className="space-y-4">
        {/* Enhanced Primary Question Section */}
        {enhancedFields.isEnhanced && enhancedFields.primaryQuestion && (
          <div className="bg-white border border-indigo-200 rounded-lg shadow-sm">
            <div className="px-4 py-2 border-b border-indigo-200 bg-indigo-50">
              <div className="flex items-center space-x-2">
                <Target className="w-3 h-3 text-indigo-600" />
                <h3 className="font-medium text-indigo-800 text-sm">Primary Question</h3>
                <div className="ml-auto px-2 py-0.5 bg-indigo-600 text-white text-xs font-medium rounded">
                  Main Task
                </div>
              </div>
            </div>
            <div className="p-4 bg-indigo-50/30">
              <p className="text-sm text-indigo-900 leading-relaxed font-medium m-0">
                {enhancedFields.primaryQuestion}
              </p>
            </div>
          </div>
        )}

        {/* Scenario Section */}
        {question.scenario && (
          <div className="bg-white border border-blue-200 rounded-lg shadow-sm">
            <div className="px-4 py-2 border-b border-blue-200 bg-blue-50">
              <div className="flex items-center space-x-2">
                <FileText className="w-3 h-3 text-blue-600" />
                <h3 className="font-medium text-blue-800 text-sm">Scenario Context</h3>
                <div className="ml-auto px-2 py-0.5 bg-blue-600 text-white text-xs font-medium rounded">
                  Background
                </div>
              </div>
            </div>
            <div className="p-4 bg-blue-50/30">
              <p className="text-sm text-blue-900 leading-relaxed m-0">
                {question.scenario}
              </p>
            </div>
          </div>
        )}

        {/* Task Section */}
        <div className="bg-white border border-emerald-200 rounded-lg shadow-sm">
          <div className="px-4 py-2 border-b border-emerald-200 bg-emerald-50">
            <div className="flex items-center space-x-2">
              <Target className="w-3 h-3 text-emerald-600" />
              <h3 className="font-medium text-emerald-800 text-sm">Your Task</h3>
              <div className="ml-auto px-2 py-0.5 bg-emerald-600 text-white text-xs font-medium rounded">
                Required
              </div>
            </div>
          </div>
          <div className="p-4 bg-emerald-50/30">
            <p className="text-sm text-emerald-900 leading-relaxed font-medium m-0">
              {question.task || question.question}
            </p>
          </div>
        </div>

        {/* Constraints/Requirements */}
        {question.constraints && question.constraints.length > 0 && (
          <div className="bg-white border border-orange-200 rounded-lg shadow-sm">
            <div className="px-4 py-2 border-b border-orange-200 bg-orange-50">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-3 h-3 text-orange-600" />
                <h3 className="font-medium text-orange-800 text-sm">Requirements & Constraints</h3>
                <div className="ml-auto px-2 py-0.5 bg-orange-600 text-white text-xs font-medium rounded">
                  Important
                </div>
              </div>
            </div>
            <div className="p-4 bg-orange-50/30">
              <ul className="space-y-2">
                {question.constraints.map((constraint, index) => (
                  <li key={index} className="flex items-start space-x-2">
                    <span className="w-1 h-1 bg-orange-500 rounded-full mt-1.5 flex-shrink-0"></span>
                    <span className="text-sm text-orange-900 leading-relaxed">{constraint}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Expected Output Guidance */}
        {question.expectedOutput && (
          <div className="bg-white border border-purple-200 rounded-lg shadow-sm">
            <div className="px-4 py-2 border-b border-purple-200 bg-purple-50">
              <div className="flex items-center space-x-2">
                <Lightbulb className="w-3 h-3 text-purple-600" />
                <h3 className="font-medium text-purple-800 text-sm">Expected Output</h3>
                <div className="ml-auto px-2 py-0.5 bg-purple-600 text-white text-xs font-medium rounded">
                  Guidance
                </div>
              </div>
            </div>
            <div className="p-4 bg-purple-50/30">
              <p className="text-sm text-purple-900 leading-relaxed m-0">{question.expectedOutput}</p>
            </div>
          </div>
        )}

        {/* Enhanced AI Insights Section */}
        {enhancedFields.isEnhanced && (
          <div className="space-y-4">
            {/* AI Thinking Process */}
            {enhancedFields.aiThinking && (
              <div className="bg-white border border-emerald-200 rounded-lg shadow-sm">
                <div className="px-4 py-2 border-b border-emerald-200 bg-emerald-50">
                  <div className="flex items-center space-x-2">
                    <Brain className="w-3 h-3 text-emerald-600" />
                    <h3 className="font-medium text-emerald-800 text-sm">AI Thinking Process</h3>
                    <div className="ml-auto px-2 py-0.5 bg-emerald-600 text-white text-xs font-medium rounded">
                      Insight
                    </div>
                  </div>
                </div>
                <div className="p-4 bg-emerald-50/30">
                  <p className="text-sm text-emerald-900 leading-relaxed m-0 italic">
                    {enhancedFields.aiThinking}
                  </p>
                </div>
              </div>
            )}

            {/* Approach Reasoning */}
            {enhancedFields.approachReasoning && (
              <div className="bg-white border border-teal-200 rounded-lg shadow-sm">
                <div className="px-4 py-2 border-b border-teal-200 bg-teal-50">
                  <div className="flex items-center space-x-2">
                    <Zap className="w-3 h-3 text-teal-600" />
                    <h3 className="font-medium text-teal-800 text-sm">Question Approach</h3>
                    <div className="ml-auto px-2 py-0.5 bg-teal-600 text-white text-xs font-medium rounded">
                      Strategy
                    </div>
                  </div>
                </div>
                <div className="p-4 bg-teal-50/30">
                  <p className="text-sm text-teal-900 leading-relaxed m-0">
                    {enhancedFields.approachReasoning}
                  </p>
                </div>
              </div>
            )}

            {/* Deepening Questions */}
            {enhancedFields.deepeningQuestions && enhancedFields.deepeningQuestions.length > 0 && (
              <div className="bg-white border border-amber-200 rounded-lg shadow-sm">
                <div className="px-4 py-2 border-b border-amber-200 bg-amber-50">
                  <div className="flex items-center space-x-2">
                    <HelpCircle className="w-3 h-3 text-amber-600" />
                    <h3 className="font-medium text-amber-800 text-sm">Deepening Questions</h3>
                    <div className="ml-auto px-2 py-0.5 bg-amber-600 text-white text-xs font-medium rounded">
                      Explore Further
                    </div>
                  </div>
                </div>
                <div className="p-4 bg-amber-50/30">
                  <ul className="space-y-3">
                    {enhancedFields.deepeningQuestions.map((deepeningQuestion: string, index: number) => (
                      <li key={index} className="flex items-start space-x-3">
                        <span className="w-5 h-5 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 mt-0.5">
                          {index + 1}
                        </span>
                        <span className="text-sm text-amber-900 leading-relaxed">{deepeningQuestion}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Success Indicators */}
            {enhancedFields.successIndicators && (
              <div className="bg-white border border-green-200 rounded-lg shadow-sm">
                <div className="px-4 py-2 border-b border-green-200 bg-green-50">
                  <div className="flex items-center space-x-2">
                    <Trophy className="w-3 h-3 text-green-600" />
                    <h3 className="font-medium text-green-800 text-sm">Success Indicators</h3>
                    <div className="ml-auto px-2 py-0.5 bg-green-600 text-white text-xs font-medium rounded">
                      Excellence
                    </div>
                  </div>
                </div>
                <div className="p-4 bg-green-50/30">
                  <p className="text-sm text-green-900 leading-relaxed m-0">
                    {enhancedFields.successIndicators}
                  </p>
                </div>
              </div>
            )}

            {/* Challenge Level */}
            {enhancedFields.challengeLevel && (
              <div className="bg-white border border-red-200 rounded-lg shadow-sm">
                <div className="px-4 py-2 border-b border-red-200 bg-red-50">
                  <div className="flex items-center space-x-2">
                    <AlertCircle className="w-3 h-3 text-red-600" />
                    <h3 className="font-medium text-red-800 text-sm">Challenge Level</h3>
                    <div className="ml-auto px-2 py-0.5 bg-red-600 text-white text-xs font-medium rounded">
                      Difficulty
                    </div>
                  </div>
                </div>
                <div className="p-4 bg-red-50/30">
                  <p className="text-sm text-red-900 leading-relaxed m-0">
                    {enhancedFields.challengeLevel}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Answer Input Section with Strategic Color */}
      <div className="bg-white border border-indigo-200 rounded-lg shadow-md">
        <div className="px-4 py-2 border-b border-indigo-200 bg-indigo-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <FileText className="w-3 h-3 text-indigo-600" />
              <h3 className="font-medium text-indigo-800 text-sm">Your Response</h3>
              {userAnswer.length > 0 && (
                <div className="flex items-center space-x-1 ml-3">
                  <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse"></div>
                  <span className="text-xs text-indigo-600 font-medium">Analyzing</span>
                </div>
              )}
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
              <span>100+ rec</span>
              <span className="text-indigo-400">|</span>
              <span>{validation.characterCount}/2000</span>
            </div>
          </div>
        </div>
        <div className="p-4 bg-indigo-50/20">

          {/* Text Area */}
          <div className="relative">
            <textarea
              value={userAnswer}
              onChange={(e) => onAnswerChange(e.target.value)}
              disabled={isSubmitting || hasAnswered}
              placeholder="Provide a comprehensive response addressing the scenario. Structure your answer with clear reasoning, reference context, and demonstrate practical application. Consider constraints and explain your approach..."
              className={`w-full h-40 p-3 border rounded-lg resize-none transition-all duration-200 text-sm leading-relaxed ${
                isSubmitting || hasAnswered
                  ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                  : userAnswer.length > 0
                  ? 'bg-white text-indigo-900 border-indigo-400 ring-2 ring-indigo-200 shadow-md'
                  : 'bg-indigo-50/30 text-gray-900 border-indigo-300 hover:border-indigo-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:bg-white shadow-sm'
              }`}
              maxLength={2000}
            />

            {/* Character count */}
            <div className="absolute bottom-1 right-1 text-xs text-gray-400 bg-white/90 px-1 py-0.5 rounded text-xs">
              {validation.characterCount}/2000
            </div>
          </div>

          {/* Compact Validation Messages
          {validation.errors.length > 0 && (
            <div className="mt-3 p-3 bg-red-50 border-l-4 border-red-400 rounded-r-lg">
              <div className="flex items-start space-x-2">
                <AlertCircle className="w-3 h-3 text-red-600 mt-0.5" />
                <div className="flex-1">
                  <p className="text-xs font-medium text-red-800 mb-1">Issues:</p>
                  <ul className="text-xs text-red-700 space-y-1">
                    {validation.errors.map((error, index) => (
                      <li key={index} className="flex items-start space-x-1">
                        <span className="w-1 h-1 bg-red-500 rounded-full mt-1 flex-shrink-0"></span>
                        <span>{error}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )} */}

          {validation.warnings.length > 0 && validation.errors.length === 0 && (
            <div className="mt-3 p-3 bg-amber-50 border-l-4 border-amber-400 rounded-r-lg">
              <div className="flex items-start space-x-2">
                <Lightbulb className="w-3 h-3 text-amber-600 mt-0.5" />
                <div className="flex-1">
                  <p className="text-xs font-medium text-amber-800 mb-1">Suggestions:</p>
                  <ul className="text-xs text-amber-700 space-y-1">
                    {validation.warnings.map((warning, index) => (
                      <li key={index} className="flex items-start space-x-1">
                        <span className="w-1 h-1 bg-amber-500 rounded-full mt-1 flex-shrink-0"></span>
                        <span>{warning}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {validation.isValid && userAnswer.length > 0 && (
            <div className="mt-3 p-3 bg-green-50 border-l-4 border-green-400 rounded-r-lg">
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-3 h-3 text-green-600" />
                <p className="text-xs text-green-700 font-medium">
                  Ready for submission.
                </p>
              </div>
            </div>
          )}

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

          {/* Submit Button */}
          <div className="flex justify-end mt-4">
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || !validation.isValid || hasAnswered}
              className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 flex items-center space-x-2 text-sm ${
                isSubmitting || !validation.isValid || hasAnswered
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                  : 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 shadow-lg hover:shadow-xl transform hover:scale-105 border border-indigo-600'
              }`}
            >
              {isSubmitting ? (
                <>
                  <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Evaluating...</span>
                </>
              ) : hasAnswered ? (
                <>
                  <CheckCircle className="w-3 h-3" />
                  <span>Submitted</span>
                </>
              ) : (
                <>
                  <Target className="w-3 h-3" />
                  <span>Submit</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
