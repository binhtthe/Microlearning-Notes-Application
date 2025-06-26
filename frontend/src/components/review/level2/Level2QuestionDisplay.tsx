'use client';

import React, { useState, useEffect } from 'react';
import { Send, AlertCircle, CheckCircle, Clock, FileText } from 'lucide-react';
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

  return (
    <div className="space-y-6">
      {/* Content Preview */}
      <Level2ContentPreview
        content={currentAtom?.content || question.noteParagraph}
        title={currentAtom?.title || 'Atom Content'}
        showContent={showContentPreview}
        timeLeft={contentPreviewTimeLeft}
        phase={previewPhase}
        config={config}
      />

      {/* Question Instructions */}
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
        <div className="flex items-start space-x-3 mb-4">
          <FileText className="w-5 h-5 text-[var(--primary)] mt-1" />
          <div>
            <h3 className="font-semibold text-[var(--foreground)] mb-2">Your Task</h3>
            <p className="text-[var(--foreground-secondary)] leading-relaxed">
              {question.questionText ||
                "Express the content you just saw in your own words. Demonstrate your understanding by rephrasing the key concepts and ideas from memory."
              }
            </p>
          </div>
        </div>

        {/* Key Concepts Hint */}
        {question.keyConcepts && question.keyConcepts.length > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
            <h4 className="font-medium text-blue-800 mb-2">Key Concepts to Address:</h4>
            <div className="flex flex-wrap gap-2">
              {question.keyConcepts.map((concept: string, index: number) => (
                <span
                  key={index}
                  className="px-2 py-1 bg-blue-100 text-blue-700 text-sm rounded-md"
                >
                  {concept}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Response Input */}
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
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

        {/* Text Area */}
        <div className="relative">
          <textarea
            value={userAnswer}
            onChange={(e) => onAnswerChange(e.target.value)}
            disabled={!canStartTyping || isSubmitting}
            placeholder={
              !canStartTyping 
                ? "Please wait for the content preview to complete before typing..."
                : "Express the content in your own words from memory. Focus on the key concepts and demonstrate your understanding..."
            }
            className={`w-full h-48 p-4 border rounded-lg resize-none transition-colors ${
              !canStartTyping 
                ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-white border-gray-300 text-[var(--foreground)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20'
            }`}
            maxLength={LEVEL2_CONSTANTS.MAX_CHARACTERS}
          />
          
          {!canStartTyping && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-50/80 rounded-lg">
              <div className="text-center">
                <Clock className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-500 font-medium">
                  {previewPhase === 'showing' && 'Study the content above'}
                  {previewPhase === 'waiting' && 'Please wait...'}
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
        <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
          <h4 className="font-medium text-gray-800 mb-2">Response Guidelines:</h4>
          <ul className="text-sm text-gray-600 space-y-1">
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
  );
}
