'use client';

import React, { useState, useEffect } from 'react';
import { Send, AlertCircle, CheckCircle, Clock, FileText, Lightbulb, Target } from 'lucide-react';
import { Level2ContentPreview } from './Level2ContentPreview';
import { UnifiedQuestionData } from '@/hooks/useUnifiedSession';

// Level 2 Constants
const LEVEL2_CONSTANTS = {
  MIN_WORDS: 0, // No minimum word requirement for Level 2
  MAX_CHARACTERS: 1000,
  RECOMMENDED_WORDS: 50, // Reduced recommended words
  PASSING_SCORE: 70,
  EXCELLENT_SCORE: 90,
  RESPONSE_TIME_WARNING_MS: 300000, // 5 minutes
};

// Content Preview Configuration
interface ContentPreviewConfig {
  previewDurationSeconds: number;
  waitDurationSeconds: number;
  showProgressBar: boolean;
  allowSkipPreview: boolean;
  allowSkipWait: boolean;
}

const DEFAULT_CONTENT_PREVIEW_CONFIG: ContentPreviewConfig = {
  previewDurationSeconds: 8,
  waitDurationSeconds: 3,
  showProgressBar: true,
  allowSkipPreview: false,
  allowSkipWait: false,
};

// Validation helpers
interface Level2ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  wordCount: number;
  characterCount: number;
}

function validateLevel2Response(answer: string): Level2ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  const wordCount = answer.trim().split(/\s+/).filter(word => word.length > 0).length;
  const characterCount = answer.length;

  // Required validations
  if (!answer.trim()) {
    errors.push('Response cannot be empty');
  }

  // Only check minimum words if MIN_WORDS > 0
  if (LEVEL2_CONSTANTS.MIN_WORDS > 0 && wordCount < LEVEL2_CONSTANTS.MIN_WORDS) {
    errors.push(`Response must be at least ${LEVEL2_CONSTANTS.MIN_WORDS} words (currently ${wordCount})`);
  }

  if (characterCount > LEVEL2_CONSTANTS.MAX_CHARACTERS) {
    errors.push(`Response must be less than ${LEVEL2_CONSTANTS.MAX_CHARACTERS} characters (currently ${characterCount})`);
  }

  // Warnings - only show if we have some content
  if (wordCount > 0 && wordCount < LEVEL2_CONSTANTS.RECOMMENDED_WORDS) {
    warnings.push(`Consider adding more detail. Recommended: ${LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ words`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    wordCount,
    characterCount
  };
}

interface Level2QuestionDisplayProps {
  question: UnifiedQuestionData;
  currentAtom: any;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  showContentPreview: boolean;
  contentPreviewTimeLeft: number;
  canStartTyping: boolean;
  previewPhase: 'showing' | 'waiting' | 'ready' | 'completed';
  config?: ContentPreviewConfig;
}

export function Level2QuestionDisplay({
  question,
  currentAtom,
  userAnswer,
  onAnswerChange,
  onSubmit,
  isSubmitting,
  showContentPreview,
  contentPreviewTimeLeft,
  canStartTyping,
  previewPhase,
  config = DEFAULT_CONTENT_PREVIEW_CONFIG
}: Level2QuestionDisplayProps) {
  const [validation, setValidation] = useState(validateLevel2Response(''));
  const [showValidation, setShowValidation] = useState(false);

  // Update validation when answer changes
  useEffect(() => {
    const newValidation = validateLevel2Response(userAnswer);
    setValidation(newValidation);
    setShowValidation(userAnswer.length > 0);
  }, [userAnswer]);

  const handleSubmit = () => {
    const currentValidation = validateLevel2Response(userAnswer);
    if (currentValidation.isValid) {
      onSubmit();
    } else {
      setShowValidation(true);
    }
  };

  const getCharacterCountColor = () => {
    const ratio = validation.characterCount / LEVEL2_CONSTANTS.MAX_CHARACTERS;
    if (ratio > 0.9) return 'text-red-600';
    if (ratio > 0.8) return 'text-orange-600';
    return 'text-gray-600';
  };

  const getWordCountColor = () => {
    if (LEVEL2_CONSTANTS.MIN_WORDS > 0 && validation.wordCount < LEVEL2_CONSTANTS.MIN_WORDS) return 'text-red-600';
    if (validation.wordCount < LEVEL2_CONSTANTS.RECOMMENDED_WORDS) return 'text-orange-600';
    return 'text-green-600';
  };

  // Determine if we should show the horizontal layout (after preview phase)
  const showHorizontalLayout = previewPhase === 'ready' || previewPhase === 'completed';
  const showContentPreviewSection = previewPhase === 'showing' || previewPhase === 'waiting';



  // During preview phases, show ONLY the content preview component
  if (showContentPreviewSection) {
    const contentToShow = currentAtom?.content || question.noteParagraph || '';
    const titleToShow = currentAtom?.title || 'Atom Content';



    // Show warning if no content is available
    if (!contentToShow || contentToShow.trim().length === 0) {
      return (
        <div className="w-full">
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6 text-center">
            <div className="text-yellow-600 mb-2">⚠️ Content Loading Issue</div>
            <p className="text-sm text-yellow-700 mb-4">
              No content available for Level 2 preview. This might be a data loading issue.
            </p>
            <div className="text-xs text-yellow-600 space-y-1">
              <div>Current Atom Content: {currentAtom?.content ? 'Available' : 'Missing'}</div>
              <div>Question Note Paragraph: {question.noteParagraph ? 'Available' : 'Missing'}</div>
              <div>Question ID: {question.questionId}</div>
              <div>Atom ID: {currentAtom?.atomId}</div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full">
        <Level2ContentPreview
          content={contentToShow}
          title={titleToShow}
          showContent={showContentPreview}
          timeLeft={contentPreviewTimeLeft}
          phase={previewPhase}
          config={config}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Horizontal Layout for Answer Phase */}
      {showHorizontalLayout ? (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Mobile: Key Concepts at top, Desktop: Sidebar */}
          <div className="lg:col-span-1 lg:order-1 order-2 space-y-4">
            {/* Key Concepts Sidebar */}
            {question.keyConcepts && question.keyConcepts.length > 0 && (
              <div className="bg-green-50 rounded-xl border border-green-200 p-4 lg:sticky lg:top-4">
                <div className="flex items-center space-x-2 mb-3">
                  <Target className="w-4 h-4 text-green-600" />
                  <h4 className="font-medium text-green-800 text-sm">Key Concepts</h4>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                  {question.keyConcepts.map((concept: string, index: number) => (
                    <div
                      key={index}
                      className="px-3 py-2 bg-green-100 border border-green-300 text-green-700 text-sm rounded-lg"
                    >
                      {concept}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Guidelines Sidebar - Hidden on mobile to reduce clutter */}
            <div className="hidden lg:block bg-yellow-50 rounded-xl border border-yellow-200 p-4 sticky top-4">
              <div className="flex items-center space-x-2 mb-3">
                <Lightbulb className="w-4 h-4 text-yellow-600" />
                <h4 className="font-medium text-yellow-800 text-sm">Guidelines</h4>
              </div>
              <ul className="text-xs text-yellow-700 space-y-2">
                <li className="flex items-start space-x-2">
                  <span className="w-1 h-1 bg-yellow-600 rounded-full mt-2 flex-shrink-0"></span>
                  <span>No minimum length required</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="w-1 h-1 bg-yellow-600 rounded-full mt-2 flex-shrink-0"></span>
                  <span>{LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ words recommended</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="w-1 h-1 bg-yellow-600 rounded-full mt-2 flex-shrink-0"></span>
                  <span>Express in your own words</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="w-1 h-1 bg-yellow-600 rounded-full mt-2 flex-shrink-0"></span>
                  <span>Address key concepts</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="w-1 h-1 bg-yellow-600 rounded-full mt-2 flex-shrink-0"></span>
                  <span>Demonstrate understanding</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Main Answer Area - Combined Task and Response with border */}
          <div className="lg:col-span-3 lg:order-2 order-1">
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              {/* Task Instructions - More prominent color */}
              <div className="bg-indigo-100 rounded-xl border border-indigo-300 p-4 mb-6">
                <div className="flex items-start space-x-3">
                  <FileText className="w-5 h-5 text-indigo-700 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-indigo-900 mb-1">Your Task</h3>
                    <p className="text-indigo-800 text-sm leading-relaxed">
                      {question.question ||
                        "Express the content you just saw in your own words. Demonstrate your understanding by rephrasing the key concepts and ideas from memory."
                      }
                    </p>
                  </div>
                </div>
              </div>

              {/* Response Input - Enhanced for horizontal layout */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-gray-900">Your Response</h3>
                  <div className="flex items-center space-x-4 text-sm">
                    <span className={`${getWordCountColor()} font-medium`}>
                      {validation.wordCount} words {LEVEL2_CONSTANTS.RECOMMENDED_WORDS > 0 ? `(${LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ recommended)` : ''}
                    </span>
                    <span className={`${getCharacterCountColor()}`}>
                      {validation.characterCount} / {LEVEL2_CONSTANTS.MAX_CHARACTERS} chars
                    </span>
                  </div>
                </div>

                {/* Text Area - Always has border, larger for horizontal layout */}
                <div className="relative">
                  <textarea
                    value={userAnswer}
                    onChange={(e) => onAnswerChange(e.target.value)}
                    disabled={isSubmitting}
                    placeholder="Express the content in your own words from memory. Focus on the key concepts and demonstrate your understanding..."
                    className={`w-full h-64 p-4 border-2 border-gray-300 rounded-lg resize-none transition-colors ${
                      isSubmitting
                        ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'bg-white text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20'
                    }`}
                    maxLength={LEVEL2_CONSTANTS.MAX_CHARACTERS}
                  />
                </div>

                {/* Validation Messages */}
                {showValidation && (
                  <div className="mt-4 space-y-2">
                    {validation.errors.length > 0 && (
                      <div className="flex items-start space-x-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                        <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-red-800">Please address these issues:</p>
                          <ul className="text-sm text-red-700 mt-1 space-y-1">
                            {validation.errors.map((error, index) => (
                              <li key={index}>• {error}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {validation.warnings.length > 0 && validation.errors.length === 0 && (
                      <div className="flex items-start space-x-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <AlertCircle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-yellow-800">Suggestions:</p>
                          <ul className="text-sm text-yellow-700 mt-1 space-y-1">
                            {validation.warnings.map((warning, index) => (
                              <li key={index}>• {warning}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {validation.isValid && userAnswer.length > 0 && (
                      <div className="flex items-center space-x-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        <p className="text-sm text-green-700 font-medium">
                          Response looks good! Ready to submit.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Submit Button */}
                <div className="flex justify-end mt-6">
                  <button
                    onClick={handleSubmit}
                    disabled={isSubmitting || !validation.isValid}
                    className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 flex items-center space-x-2 ${
                      isSubmitting || !validation.isValid
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        : 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg hover:shadow-xl'
                    }`}
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Evaluating...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Submit Response</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Mobile Guidelines - Show only on mobile */}
                <div className="lg:hidden mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
                  <div className="flex items-center space-x-2 mb-2">
                    <Lightbulb className="w-4 h-4 text-yellow-600" />
                    <h4 className="font-medium text-yellow-800 text-sm">Quick Tips</h4>
                  </div>
                  <ul className="text-xs text-yellow-700 space-y-1">
                    <li>• No minimum length required - quality over quantity</li>
                    <li>• Express ideas in your own words</li>
                    <li>• Address the key concepts above</li>
                    <li>• Demonstrate understanding, not just memorization</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
