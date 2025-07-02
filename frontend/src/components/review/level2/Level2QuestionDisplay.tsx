'use client';

import React, { useState, useEffect } from 'react';
import { Send, AlertCircle, CheckCircle, Clock, FileText, Lightbulb, Target, RefreshCw } from 'lucide-react';
import { Level2ContentPreview } from './Level2ContentPreview';
import {
  Level2QuestionDisplayProps,
  validateLevel2Response,
  LEVEL2_CONSTANTS,
  DEFAULT_CONTENT_PREVIEW_CONFIG
} from '@/types/level2Session';

export function Level2QuestionDisplay({
  question,
  currentAtom,
  userAnswer = '',
  onAnswerChange,
  onSubmit,
  isSubmitting = false,
  showContentPreview = false,
  contentPreviewTimeLeft = 0,
  canStartTyping = true,
  previewPhase = 'ready',
  config = DEFAULT_CONTENT_PREVIEW_CONFIG,
  // Unified session props
  atomData: _atomData, // eslint-disable-line @typescript-eslint/no-unused-vars
  onSubmitResponse,
  isLoading = false,
  hasAnswered = false,
  feedback,
  isUnified = false
}: Level2QuestionDisplayProps) {
  const [validation, setValidation] = useState(validateLevel2Response(''));
  const [showValidation, setShowValidation] = useState(false);
  const [unifiedAnswer, setUnifiedAnswer] = useState('');
  const [startTime] = useState(Date.now());

  // Get the current answer based on session type
  const currentAnswer = isUnified ? unifiedAnswer : userAnswer;

  // Update validation when answer changes
  useEffect(() => {
    const newValidation = validateLevel2Response(currentAnswer);
    setValidation(newValidation);
    setShowValidation(currentAnswer.length > 0);
  }, [currentAnswer]);

  const handleSubmit = () => {
    const currentValidation = validateLevel2Response(currentAnswer);
    if (currentValidation.isValid) {
      if (isUnified && onSubmitResponse) {
        const responseTime = Date.now() - startTime;
        onSubmitResponse(currentAnswer, responseTime);
      } else if (onSubmit) {
        onSubmit();
      }
    } else {
      setShowValidation(true);
    }
  };

  const handleAnswerChange = (answer: string) => {
    if (isUnified) {
      setUnifiedAnswer(answer);
    } else if (onAnswerChange) {
      onAnswerChange(answer);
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

  // Handle unified session rendering
  if (isUnified) {
    return (
      <div className="space-y-6">
        {/* Unified Session Question Display */}
        <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-6">
          <div className="flex items-center space-x-2 mb-4">
            <FileText className="w-5 h-5 text-[var(--primary)]" />
            <h3 className="text-lg font-semibold text-[var(--foreground)]">Level 2 Expression</h3>
          </div>

          <div className="space-y-4">
            <div className="p-4 bg-[var(--background)] rounded-lg border border-[var(--border)]">
              <p className="text-[var(--foreground)] leading-relaxed">
                {question.questionText}
              </p>
            </div>

            {/* Answer Input */}
            <div className="space-y-3">
              <label className="block text-sm font-medium text-[var(--foreground)]">
                Your Response
              </label>
              <textarea
                value={currentAnswer}
                onChange={(e) => handleAnswerChange(e.target.value)}
                placeholder="Express the concept in your own words..."
                className="w-full h-40 p-4 border border-[var(--border)] rounded-lg resize-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent"
                disabled={isLoading || hasAnswered}
              />

              {/* Character Count */}
              <div className="flex justify-between items-center text-sm">
                <span className={getCharacterCountColor()}>
                  {validation.characterCount} / {LEVEL2_CONSTANTS.MAX_CHARACTERS} characters
                </span>
                <span className="text-[var(--foreground-secondary)]">
                  {validation.wordCount} words
                </span>
              </div>

              {/* Validation Messages */}
              {showValidation && !validation.isValid && (
                <div className="space-y-2">
                  {validation.errors.map((error, index) => (
                    <div key={index} className="flex items-center space-x-2 text-red-600 text-sm">
                      <AlertCircle className="w-4 h-4" />
                      <span>{error}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Submit Button */}
            <div className="flex justify-end">
              <button
                onClick={handleSubmit}
                disabled={!validation.isValid || isLoading || hasAnswered}
                className="px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit Response</span>
                  </>
                )}
              </button>
            </div>

            {/* Feedback Display */}
            {hasAnswered && feedback && (
              <div className="mt-6 p-4 bg-[var(--background)] rounded-lg border border-[var(--border)]">
                <h4 className="font-medium text-[var(--foreground)] mb-2">Feedback</h4>
                <p className="text-[var(--foreground-secondary)]">{feedback.message || 'Response submitted successfully!'}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Determine if we should show the horizontal layout (after preview phase)
  const showHorizontalLayout = previewPhase === 'ready' || previewPhase === 'completed';
  const showContentPreviewSection = previewPhase === 'showing' || previewPhase === 'waiting';

  // During preview phases, show ONLY the content preview component
  if (showContentPreviewSection) {
    return (
      <div className="w-full">
        <Level2ContentPreview
          content={currentAtom?.content || question.noteParagraph}
          title={currentAtom?.title || 'Atom Content'}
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
            <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
              {/* Task Instructions - More prominent color */}
              <div className="bg-indigo-100 rounded-xl border border-indigo-300 p-4 mb-6">
                <div className="flex items-start space-x-3">
                  <FileText className="w-5 h-5 text-indigo-700 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-indigo-900 mb-1">Your Task</h3>
                    <p className="text-indigo-800 text-sm leading-relaxed">
                      {question.questionText ||
                        "Express the content you just saw in your own words. Demonstrate your understanding by rephrasing the key concepts and ideas from memory."
                      }
                    </p>
                  </div>
                </div>
              </div>

              {/* Response Input - Enhanced for horizontal layout */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-[var(--foreground)]">Your Response</h3>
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
                    onChange={(e) => onAnswerChange?.(e.target.value)}
                    disabled={isSubmitting}
                    placeholder="Express the content in your own words from memory. Focus on the key concepts and demonstrate your understanding..."
                    className={`w-full h-64 p-4 border-2 border-gray-300 rounded-lg resize-none transition-colors ${
                      isSubmitting
                        ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'bg-white text-[var(--foreground)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20'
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
                        : 'bg-[var(--primary)] text-white hover:bg-[var(--primary)]/90 shadow-lg hover:shadow-xl'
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
      ) : (
        /* Vertical Layout for Preview Phase */
        <div className="space-y-6">
          {/* Combined Task and Response with border */}
          <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
            {/* Question Instructions */}
            <div className="bg-indigo-100 rounded-xl border border-indigo-300 p-4 mb-6">
              <div className="flex items-start space-x-3">
                <FileText className="w-5 h-5 text-indigo-700 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-indigo-900 mb-2">Your Task</h3>
                  <p className="text-indigo-800 leading-relaxed">
                    {question.questionText ||
                      "Express the content you just saw in your own words. Demonstrate your understanding by rephrasing the key concepts and ideas from memory."
                    }
                  </p>
                </div>
              </div>

              {/* Key Concepts Hint */}
              {question.keyConcepts && question.keyConcepts.length > 0 && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4 mt-4">
                  <div className="flex items-center space-x-2 mb-3">
                    <Target className="w-4 h-4 text-green-600" />
                    <h4 className="font-medium text-green-800 text-sm">Key Concepts to Address</h4>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {question.keyConcepts.map((concept: string, index: number) => (
                      <span
                        key={index}
                        className="px-3 py-2 bg-green-100 border border-green-300 text-green-700 text-sm rounded-lg"
                      >
                        {concept}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Response Input - Vertical Layout */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-[var(--foreground)]">Your Response</h3>
                <div className="flex items-center space-x-4 text-sm">
                  <span className={`${getWordCountColor()} font-medium`}>
                    {validation.wordCount} words {LEVEL2_CONSTANTS.RECOMMENDED_WORDS > 0 ? `(${LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ recommended)` : ''}
                  </span>
                  <span className={`${getCharacterCountColor()}`}>
                    {validation.characterCount} / {LEVEL2_CONSTANTS.MAX_CHARACTERS} chars
                  </span>
                </div>
              </div>

              {/* Text Area - Always has border */}
              <div className="relative">
                <textarea
                  value={userAnswer}
                  onChange={(e) => onAnswerChange?.(e.target.value)}
                  disabled={!canStartTyping || isSubmitting}
                  placeholder={
                    !canStartTyping
                      ? "Please wait for the content preview to complete before typing..."
                      : "Express the content in your own words from memory. Focus on the key concepts and demonstrate your understanding..."
                  }
                  className={`w-full h-48 p-4 border-2 border-gray-300 rounded-lg resize-none transition-colors ${
                    !canStartTyping || isSubmitting
                      ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                      : 'bg-white text-[var(--foreground)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20'
                  }`}
                  maxLength={LEVEL2_CONSTANTS.MAX_CHARACTERS}
                />

                {!canStartTyping && (
                  <div className="absolute inset-0 flex items-center justify-center bg-gray-50/80 rounded-lg">
                    <div className="text-center">
                      <Clock className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-gray-500 font-medium">
                        Please wait for the content preview to complete...
                      </p>
                      <p className="text-sm text-gray-400">
                        {contentPreviewTimeLeft > 0 && `${contentPreviewTimeLeft}s remaining`}
                      </p>
                    </div>
                  </div>
                )}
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
                  disabled={!canStartTyping || isSubmitting || !validation.isValid}
                  className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 flex items-center space-x-2 ${
                    !canStartTyping || isSubmitting || !validation.isValid
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      : 'bg-[var(--primary)] text-white hover:bg-[var(--primary)]/90 shadow-lg hover:shadow-xl'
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

              {/* Guidelines */}
              <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
                <div className="flex items-center space-x-2 mb-2">
                  <Lightbulb className="w-4 h-4 text-yellow-600" />
                  <h4 className="font-medium text-yellow-800 text-sm">Response Guidelines</h4>
                </div>
                <ul className="text-sm text-yellow-700 space-y-1">
                  <li>• No minimum length required - quality over quantity</li>
                  <li>• {LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ words recommended for detailed responses</li>
                  <li>• Express ideas in your own words, don&apos;t copy verbatim</li>
                  <li>• Address the key concepts mentioned above</li>
                  <li>• Demonstrate understanding, not just memorization</li>
                  <li>• Be clear and well-structured in your explanation</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
