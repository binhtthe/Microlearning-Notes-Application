import React, { useState, useEffect } from 'react';
import { UnifiedQuestionData } from '@/hooks/useUnifiedSession';
import { Level3ContextDisplay } from './Level3ContextDisplay';
import { AlertCircle, Clock, FileText, Target, Lightbulb } from 'lucide-react';

interface Level3QuestionDisplayProps {
  question: UnifiedQuestionData;
  currentAtom: any;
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

export function Level3QuestionDisplay({
  question,
  currentAtom,
  userAnswer,
  onAnswerChange,
  onSubmit,
  isSubmitting,
  hasAnswered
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
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center space-x-2 mb-2">
          <Target className="w-5 h-5 text-purple-600" />
          <h1 className="text-xl font-bold text-gray-900">Level 3: Application</h1>
          <span className="text-sm bg-purple-100 text-purple-800 px-2 py-1 rounded-full font-medium">
            Real-world Application
          </span>
        </div>
        <p className="text-sm text-gray-600">
          Apply your knowledge to solve a practical problem or scenario.
        </p>
      </div>

      {/* RAG Context Display */}
      <Level3ContextDisplay 
        context={mockContext}
        atomContent={currentAtom?.content || ''}
        isLoading={false}
      />

      {/* Question Content */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
        {/* Scenario Section */}
        {question.scenario && (
          <div className="mb-6">
            <div className="flex items-center space-x-2 mb-3">
              <FileText className="w-5 h-5 text-blue-600" />
              <h3 className="font-semibold text-gray-900">Scenario</h3>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-gray-700 leading-relaxed">{question.scenario}</p>
            </div>
          </div>
        )}

        {/* Task Section */}
        <div className="mb-6">
          <div className="flex items-center space-x-2 mb-3">
            <Target className="w-5 h-5 text-green-600" />
            <h3 className="font-semibold text-gray-900">Your Task</h3>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-gray-700 leading-relaxed font-medium">
              {question.task || question.question}
            </p>
          </div>
        </div>

        {/* Constraints/Requirements */}
        {question.constraints && question.constraints.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center space-x-2 mb-3">
              <AlertCircle className="w-5 h-5 text-orange-600" />
              <h3 className="font-semibold text-gray-900">Requirements & Constraints</h3>
            </div>
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
              <ul className="space-y-2">
                {question.constraints.map((constraint, index) => (
                  <li key={index} className="flex items-start space-x-2 text-gray-700">
                    <span className="w-1.5 h-1.5 bg-orange-400 rounded-full mt-2 flex-shrink-0"></span>
                    <span>{constraint}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Expected Output Guidance */}
        {question.expectedOutput && (
          <div className="mb-6">
            <div className="flex items-center space-x-2 mb-3">
              <Lightbulb className="w-5 h-5 text-yellow-600" />
              <h3 className="font-semibold text-gray-900">Expected Output</h3>
            </div>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-gray-700 leading-relaxed">{question.expectedOutput}</p>
            </div>
          </div>
        )}
      </div>

      {/* Answer Input Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center space-x-2 mb-4">
          <FileText className="w-5 h-5 text-gray-600" />
          <h3 className="font-semibold text-gray-900">Your Response</h3>
        </div>

        <textarea
          value={userAnswer}
          onChange={(e) => onAnswerChange(e.target.value)}
          placeholder="Provide a detailed response that addresses the scenario and task. Consider the context from your notes and explain your reasoning step by step..."
          className="w-full h-48 p-4 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          disabled={hasAnswered || isSubmitting}
        />

        {/* Answer Statistics */}
        <div className="flex items-center justify-between mt-3 text-sm text-gray-600">
          <div className="flex items-center space-x-4">
            <span>Words: {validation.wordCount}</span>
            <span>Characters: {validation.characterCount}</span>
          </div>
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4" />
            <span>Take your time to think through the application</span>
          </div>
        </div>

        {/* Validation Messages */}
        {validation.errors.length > 0 && (
          <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center space-x-2 mb-2">
              <AlertCircle className="w-4 h-4 text-red-600" />
              <span className="text-sm font-medium text-red-800">Please address these issues:</span>
            </div>
            <ul className="space-y-1">
              {validation.errors.map((error, index) => (
                <li key={index} className="text-sm text-red-700">• {error}</li>
              ))}
            </ul>
          </div>
        )}

        {validation.warnings.length > 0 && validation.errors.length === 0 && (
          <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center space-x-2 mb-2">
              <Lightbulb className="w-4 h-4 text-yellow-600" />
              <span className="text-sm font-medium text-yellow-800">Suggestions:</span>
            </div>
            <ul className="space-y-1">
              {validation.warnings.map((warning, index) => (
                <li key={index} className="text-sm text-yellow-700">• {warning}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Submit Button */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={handleSubmit}
            disabled={!validation.isValid || isSubmitting || hasAnswered}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${
              validation.isValid && !isSubmitting && !hasAnswered
                ? 'bg-purple-600 text-white hover:bg-purple-700'
                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
            }`}
          >
            {isSubmitting ? 'Evaluating...' : hasAnswered ? 'Submitted' : 'Submit Response'}
          </button>
        </div>
      </div>
    </div>
  );
}
