import React, { useState, useEffect } from 'react';
import { UnifiedQuestionData } from '@/hooks/useUnifiedSession';
import { Level3ContextDisplay } from './Level3ContextDisplay';
import { AlertCircle, Clock, FileText, Target, Lightbulb, BookOpen, ChevronDown, CheckCircle } from 'lucide-react';

interface Level3QuestionDisplayProps {
  question: UnifiedQuestionData;
  currentAtom: any;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  hasAnswered: boolean;
  hideContext?: boolean;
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

export function Level3QuestionDisplay({
  question,
  currentAtom,
  userAnswer,
  onAnswerChange,
  onSubmit,
  isSubmitting,
  hasAnswered,
  hideContext = false
}: Level3QuestionDisplayProps) {
  const [validation, setValidation] = useState(validateLevel3Answer(''));

  // Update validation when answer changes
  useEffect(() => {
    setValidation(validateLevel3Answer(userAnswer));
  }, [userAnswer]);

  // Mock RAG context data - in real implementation, this would come from the question data
  const mockContext = {
    relevantContent: question.guidance || "This concept relates to the fundamental principles discussed in your notes. The key is to understand how theoretical knowledge applies to real-world scenarios.",
    sourceSection: "Chapter 3: Practical Applications",
    confidenceScore: 0.85,
    keyPoints: [
      "Focus on practical implementation",
      "Consider real-world constraints",
      "Think about scalability and efficiency"
    ],
    relatedConcepts: ["Implementation", "Best Practices", "Problem Solving"]
  };

  const handleSubmit = () => {
    if (validation.isValid && !isSubmitting && !hasAnswered) {
      onSubmit();
    }
  };

  return (
    <div className="space-y-3">
      {/* Vivid Professional Header */}
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 border-l-4 border-purple-800 shadow-lg">
        <div className="px-4 py-3">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center space-x-2 mb-2">
                <div className="w-6 h-6 bg-white/20 rounded-md flex items-center justify-center">
                  <Target className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-white">Level 3: Application</h1>
                  <p className="text-xs text-purple-100">Real-world Problem Solving</p>
                </div>
              </div>
              <p className="text-sm text-purple-100 leading-relaxed max-w-2xl">
                Apply knowledge to solve practical problems. Demonstrate how concepts translate into real-world solutions.
              </p>
            </div>
            <div className="flex flex-col items-end space-y-1">
              <div className="px-2 py-1 bg-white/20 text-white text-xs font-medium rounded-md">
                Application
              </div>
              <div className="flex items-center space-x-3 text-xs text-purple-100">
                <span className="flex items-center space-x-1">
                  <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></div>
                  <span>Ready</span>
                </span>
                <span className="flex items-center space-x-1">
                  <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse"></div>
                  <span>Active</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Mobile Context Display */}
      {hideContext && (
        <div className="lg:hidden mb-3">
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
            <details className="group">
              <summary className="flex items-center justify-between cursor-pointer list-none p-3 hover:bg-gray-50 transition-colors">
                <div className="flex items-center space-x-2">
                  <div className="w-5 h-5 bg-gray-100 rounded-md flex items-center justify-center">
                    <BookOpen className="w-3 h-3 text-gray-600" />
                  </div>
                  <span className="font-medium text-gray-900 text-sm">Reference Context</span>
                  <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-md">
                    85%
                  </span>
                </div>
                <ChevronDown className="w-4 h-4 text-gray-500 group-open:rotate-180 transition-transform" />
              </summary>
              <div className="px-3 pb-3">
                <div className="pt-2 border-t border-gray-200">
                  <Level3ContextDisplay
                    context={mockContext}
                    atomContent={currentAtom?.content || ''}
                    isLoading={false}
                    isCompact={true}
                  />
                </div>
              </div>
            </details>
          </div>
        </div>
      )}

      {/* Compact Question Content */}
      <div className="space-y-3">
        {/* Vivid Scenario Section */}
        {question.scenario && (
          <div className="bg-white border border-blue-200 rounded-lg shadow-md">
            <div className="px-4 py-2 border-b border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50">
              <div className="flex items-center space-x-2">
                <FileText className="w-3 h-3 text-blue-600" />
                <h3 className="font-medium text-blue-900 text-sm">Scenario</h3>
                <div className="ml-auto px-2 py-0.5 bg-blue-500 text-white text-xs font-medium rounded-md">
                  Context
                </div>
              </div>
            </div>
            <div className="p-4 bg-gradient-to-br from-blue-50/30 to-white">
              <p className="text-sm text-blue-900 leading-relaxed m-0">
                {question.scenario}
              </p>
            </div>
          </div>
        )}

        {/* Vivid Task Section */}
        <div className="bg-white border border-emerald-200 rounded-lg shadow-md">
          <div className="px-4 py-2 border-b border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50">
            <div className="flex items-center space-x-2">
              <Target className="w-3 h-3 text-emerald-600" />
              <h3 className="font-medium text-emerald-900 text-sm">Your Task</h3>
              <div className="ml-auto px-2 py-0.5 bg-emerald-500 text-white text-xs font-medium rounded-md">
                Required
              </div>
            </div>
          </div>
          <div className="p-4 bg-gradient-to-br from-emerald-50/30 to-white">
            <p className="text-sm text-emerald-900 leading-relaxed font-medium m-0">
              {question.task || question.question}
            </p>
          </div>
        </div>

        {/* Vivid Constraints/Requirements */}
        {question.constraints && question.constraints.length > 0 && (
          <div className="bg-white border border-orange-200 rounded-lg shadow-md">
            <div className="px-4 py-2 border-b border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-3 h-3 text-orange-600" />
                <h3 className="font-medium text-orange-900 text-sm">Requirements & Constraints</h3>
                <div className="ml-auto px-2 py-0.5 bg-orange-500 text-white text-xs font-medium rounded-md">
                  Important
                </div>
              </div>
            </div>
            <div className="p-4 bg-gradient-to-br from-orange-50/30 to-white">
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

        {/* Vivid Expected Output Guidance */}
        {question.expectedOutput && (
          <div className="bg-white border border-purple-200 rounded-lg shadow-md">
            <div className="px-4 py-2 border-b border-purple-200 bg-gradient-to-r from-purple-50 to-violet-50">
              <div className="flex items-center space-x-2">
                <Lightbulb className="w-3 h-3 text-purple-600" />
                <h3 className="font-medium text-purple-900 text-sm">Expected Output</h3>
                <div className="ml-auto px-2 py-0.5 bg-purple-500 text-white text-xs font-medium rounded-md">
                  Guidance
                </div>
              </div>
            </div>
            <div className="p-4 bg-gradient-to-br from-purple-50/30 to-white">
              <p className="text-sm text-purple-900 leading-relaxed m-0">{question.expectedOutput}</p>
            </div>
          </div>
        )}
      </div>

      {/* Vivid Answer Input Section */}
      <div className="bg-white border border-indigo-200 rounded-lg shadow-lg">
        <div className="px-4 py-2 border-b border-indigo-200 bg-gradient-to-r from-indigo-50 to-blue-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <FileText className="w-3 h-3 text-indigo-600" />
              <h3 className="font-medium text-indigo-900 text-sm">Your Response</h3>
              {userAnswer.length > 0 && (
                <div className="flex items-center space-x-1 ml-3">
                  <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse"></div>
                  <span className="text-xs text-indigo-600 font-medium">Analyzing</span>
                </div>
              )}
            </div>
            <div className="flex items-center space-x-2 text-xs text-indigo-700">
              <span className={`font-medium px-2 py-0.5 rounded-md ${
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
        <div className="p-4 bg-gradient-to-br from-indigo-50/20 to-white">

          {/* Compact Text Area */}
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

            {/* Compact character count */}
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

          {/* Compact Submit Button */}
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
