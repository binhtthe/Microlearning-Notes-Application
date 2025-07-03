'use client';

import React, { useState, useEffect } from 'react';
import {
  Send,
  AlertCircle,
  CheckCircle,
  Clock,
  FileText,
  Lightbulb,
  Target,
  Trophy,
  Briefcase,
  Settings,
  CheckSquare,
  Crown
} from 'lucide-react';
import { Level3QuestionResponse, AtomForLevel3Review } from '@/services/level3ApiService';

export interface Level3QuestionDisplayProps {
  question: Level3QuestionResponse;
  currentAtom?: AtomForLevel3Review | null;
  userResponse?: string;
  onResponseChange?: (response: string) => void;
  onSubmit?: () => void;
  isSubmitting?: boolean;
  showContentPreview?: boolean;
  contentPreviewTimeLeft?: number;
  canStartTyping?: boolean;
  previewPhase?: 'preview' | 'wait' | 'ready';
  config?: {
    previewDurationSeconds: number;
    waitDurationSeconds: number;
    showProgressBar: boolean;
    allowSkipPreview: boolean;
    allowSkipWait: boolean;
  };

  // Unified session props
  atomData?: {
    atomId: string;
    title: string;
    content: string;
    currentReviewLevel: number;
    progressionStatus: string;
  };
  onSubmitResponse?: (userAnswer: string, responseTimeMs: number) => Promise<{
    isCorrect: boolean;
    score: number;
    feedback: string;
  }>;
  isLoading?: boolean;
  hasAnswered?: boolean;
  feedback?: {
    isCorrect: boolean;
    score: number;
    feedback: string;
    message?: string;
  };
  isUnified?: boolean;
}

// Level 3 validation constants
const LEVEL3_CONSTANTS = {
  MIN_WORDS: 100,
  RECOMMENDED_WORDS: 200,
  MAX_CHARACTERS: 2000,
  MIN_CHARACTERS: 50
};

interface Level3ValidationResult {
  isValid: boolean;
  wordCount: number;
  characterCount: number;
  errors: string[];
  warnings: string[];
}

function validateLevel3Response(response: string): Level3ValidationResult {
  const wordCount = response.trim().split(/\s+/).filter(word => word.length > 0).length;
  const characterCount = response.length;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (characterCount < LEVEL3_CONSTANTS.MIN_CHARACTERS) {
    errors.push(`Response too short (minimum ${LEVEL3_CONSTANTS.MIN_CHARACTERS} characters)`);
  }

  if (wordCount < LEVEL3_CONSTANTS.MIN_WORDS) {
    errors.push(`Response needs at least ${LEVEL3_CONSTANTS.MIN_WORDS} words`);
  }

  if (characterCount > LEVEL3_CONSTANTS.MAX_CHARACTERS) {
    errors.push(`Response too long (maximum ${LEVEL3_CONSTANTS.MAX_CHARACTERS} characters)`);
  }

  if (wordCount < LEVEL3_CONSTANTS.RECOMMENDED_WORDS && wordCount >= LEVEL3_CONSTANTS.MIN_WORDS) {
    warnings.push(`Consider expanding your response (recommended: ${LEVEL3_CONSTANTS.RECOMMENDED_WORDS}+ words)`);
  }

  return {
    isValid: errors.length === 0,
    wordCount,
    characterCount,
    errors,
    warnings
  };
}

export function Level3QuestionDisplay({
  question,
  currentAtom,
  userResponse = '',
  onResponseChange,
  onSubmit,
  isSubmitting = false,
  showContentPreview = false,
  contentPreviewTimeLeft = 0,
  canStartTyping = true,
  previewPhase = 'ready',
  config: _config, // eslint-disable-line @typescript-eslint/no-unused-vars
  // Unified session props
  atomData: _atomData, // eslint-disable-line @typescript-eslint/no-unused-vars
  onSubmitResponse,
  isLoading = false,
  hasAnswered = false,
  feedback,
  isUnified = false
}: Level3QuestionDisplayProps) {
  const [validation, setValidation] = useState(validateLevel3Response(''));
  const [showValidation, setShowValidation] = useState(false);
  const [unifiedResponse, setUnifiedResponse] = useState('');
  const [startTime] = useState(Date.now());

  // Get the current response based on session type
  const currentResponse = isUnified ? unifiedResponse : userResponse;

  // Update validation when response changes
  useEffect(() => {
    const newValidation = validateLevel3Response(currentResponse);
    setValidation(newValidation);
    setShowValidation(currentResponse.length > 0);
  }, [currentResponse]);

  const handleSubmit = async () => {
    const currentValidation = validateLevel3Response(currentResponse);
    if (currentValidation.isValid) {
      if (isUnified && onSubmitResponse) {
        const responseTime = Date.now() - startTime;
        try {
          await onSubmitResponse(currentResponse, responseTime);
        } catch (error) {
          console.error('❌ Error submitting Level 3 response:', error);
        }
      } else if (onSubmit) {
        onSubmit();
      }
    } else {
      setShowValidation(true);
    }
  };

  const getCharacterCountColor = () => {
    const ratio = validation.characterCount / LEVEL3_CONSTANTS.MAX_CHARACTERS;
    if (ratio > 0.9) return 'text-red-600';
    if (ratio > 0.8) return 'text-orange-600';
    return 'text-gray-600';
  };

  const getWordCountColor = () => {
    if (validation.wordCount < LEVEL3_CONSTANTS.MIN_WORDS) return 'text-red-600';
    if (validation.wordCount < LEVEL3_CONSTANTS.RECOMMENDED_WORDS) return 'text-orange-600';
    return 'text-green-600';
  };

  const handleResponseChange = (response: string) => {
    if (isUnified) {
      setUnifiedResponse(response);
    } else if (onResponseChange) {
      onResponseChange(response);
    }
  };

  // Handle unified session rendering
  if (isUnified) {
    return (
      <div className="space-y-6">
        {/* Unified Session Question Display */}
        <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-6">
          <div className="flex items-center space-x-2 mb-6">
            <div className="w-8 h-8 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center">
              <Crown className="w-4 h-4 text-white" />
            </div>
            <h3 className="text-lg font-semibold text-[var(--foreground)]">Level 3 Application Challenge</h3>
          </div>

          <div className="space-y-6">
            {/* Scenario Section */}
            {question.question?.scenario && (
              <div className="p-4 bg-gradient-to-r from-pink-50 to-purple-50 rounded-lg border border-pink-200">
                <div className="flex items-center space-x-2 mb-3">
                  <Briefcase className="w-5 h-5 text-pink-600" />
                  <h4 className="font-semibold text-pink-800">Scenario</h4>
                </div>
                <p className="text-[var(--foreground)] leading-relaxed">
                  {question.question.scenario}
                </p>
              </div>
            )}

            {/* Task Section */}
            {question.question?.task && (
              <div className="p-4 bg-[var(--background)] rounded-lg border border-[var(--border)]">
                <div className="flex items-center space-x-2 mb-3">
                  <Target className="w-5 h-5 text-[var(--primary)]" />
                  <h4 className="font-semibold text-[var(--foreground)]">Your Task</h4>
                </div>
                <p className="text-[var(--foreground)] leading-relaxed">
                  {question.question.task}
                </p>
              </div>
            )}

            {/* Constraints */}
            {question.question?.constraints && question.question.constraints.length > 0 && (
              <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                <div className="flex items-center space-x-2 mb-3">
                  <Settings className="w-5 h-5 text-yellow-600" />
                  <h4 className="font-semibold text-yellow-800">Constraints & Requirements</h4>
                </div>
                <ul className="space-y-2">
                  {question.question.constraints.map((constraint: string, index: number) => (
                    <li key={index} className="flex items-start space-x-2 text-yellow-700">
                      <CheckSquare className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span>{constraint}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Response Input */}
            <div className="space-y-3">
              <label className="block text-sm font-medium text-[var(--foreground)]">
                Your Solution
              </label>
              <textarea
                value={currentResponse}
                onChange={(e) => handleResponseChange(e.target.value)}
                placeholder="Provide a comprehensive solution that addresses the scenario, task, and constraints..."
                className="w-full h-48 p-4 border border-[var(--border)] rounded-lg resize-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent"
                disabled={isLoading || hasAnswered}
              />

              {/* Character and Word Count */}
              <div className="flex justify-between items-center text-sm">
                <div className="flex items-center space-x-4">
                  <span className={getCharacterCountColor()}>
                    {validation.characterCount} / {LEVEL3_CONSTANTS.MAX_CHARACTERS} characters
                  </span>
                  <span className={getWordCountColor()}>
                    {validation.wordCount} words (min: {LEVEL3_CONSTANTS.MIN_WORDS})
                  </span>
                </div>
                <span className="text-[var(--foreground-secondary)]">
                  Recommended: {LEVEL3_CONSTANTS.RECOMMENDED_WORDS}+ words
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

              {/* Warnings */}
              {showValidation && validation.warnings.length > 0 && (
                <div className="space-y-2">
                  {validation.warnings.map((warning, index) => (
                    <div key={index} className="flex items-center space-x-2 text-orange-600 text-sm">
                      <Lightbulb className="w-4 h-4" />
                      <span>{warning}</span>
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
                className="px-6 py-3 bg-gradient-to-r from-pink-500 to-purple-500 text-white rounded-lg hover:from-pink-600 hover:to-purple-600 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              >
                {isLoading ? (
                  <>
                    <Clock className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit Solution</span>
                  </>
                )}
              </button>
            </div>

            {/* Feedback Display */}
            {hasAnswered && feedback && (
              <div className="mt-6 p-4 bg-[var(--background)] rounded-lg border border-[var(--border)]">
                <h4 className="font-medium text-[var(--foreground)] mb-2">Feedback</h4>
                <p className="text-[var(--foreground-secondary)]">{feedback.message || 'Solution submitted successfully!'}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Content preview phase
  if (previewPhase === 'preview' || previewPhase === 'wait') {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Content Preview */}
        <div className="bg-gradient-to-r from-pink-50 to-purple-50 border border-pink-200 rounded-xl p-6">
          <div className="flex items-center space-x-2 mb-4">
            <FileText className="w-5 h-5 text-pink-600" />
            <h3 className="text-lg font-semibold text-pink-800">Atom Content</h3>
            {previewPhase === 'preview' && (
              <div className="ml-auto flex items-center space-x-2 text-pink-600">
                <Clock className="w-4 h-4" />
                <span className="text-sm font-medium">{contentPreviewTimeLeft}s</span>
              </div>
            )}
          </div>
          
          {showContentPreview ? (
            <div className="prose prose-sm max-w-none text-gray-700">
              <h4 className="text-base font-medium text-gray-900 mb-2">
                {currentAtom?.title || (isUnified ? 'Atom Content' : 'Atom Content')}
              </h4>
              <div className="whitespace-pre-wrap">
                {currentAtom?.content || 'Loading content...'}
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8 text-pink-600 animate-pulse" />
              </div>
              <p className="text-pink-700 font-medium">
                {previewPhase === 'wait' ? 'Get ready to apply your knowledge...' : 'Content hidden'}
              </p>
              <p className="text-pink-600 text-sm mt-1">
                {previewPhase === 'wait' ? `Starting in ${contentPreviewTimeLeft}s` : 'Review time ended'}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Question Header */}
      <div className="bg-gradient-to-r from-pink-50 to-purple-50 border border-pink-200 rounded-xl p-6">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-8 h-8 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center">
            <Trophy className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-pink-800 flex items-center space-x-2">
              <span>Level 3: Application Challenge</span>
              <Crown className="w-5 h-5 text-yellow-500" />
            </h2>
            <p className="text-pink-600 text-sm">
              Question Type: {question.question.questionType} • Difficulty: {question.question.difficultyLevel}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Main Question Area */}
        <div className="lg:col-span-3 space-y-6">
          {/* Scenario Section */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
            <div className="flex items-center space-x-2 mb-4">
              <Briefcase className="w-5 h-5 text-blue-600" />
              <h3 className="text-lg font-semibold text-gray-900">Scenario</h3>
            </div>
            <div className="prose prose-sm max-w-none text-gray-700">
              <p className="whitespace-pre-wrap">{question.question.scenario}</p>
            </div>
          </div>

          {/* Task Section */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
            <div className="flex items-center space-x-2 mb-4">
              <Target className="w-5 h-5 text-green-600" />
              <h3 className="text-lg font-semibold text-gray-900">Your Task</h3>
            </div>
            <div className="prose prose-sm max-w-none text-gray-700">
              <p className="whitespace-pre-wrap">{question.question.task}</p>
            </div>
          </div>

          {/* Constraints (if any) */}
          {question.question.constraints && question.question.constraints.length > 0 && (
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-6">
              <div className="flex items-center space-x-2 mb-4">
                <Settings className="w-5 h-5 text-orange-600" />
                <h3 className="text-lg font-semibold text-orange-800">Constraints & Requirements</h3>
              </div>
              <ul className="space-y-2">
                {question.question.constraints.map((constraint, index) => (
                  <li key={index} className="flex items-start space-x-2 text-orange-700">
                    <CheckSquare className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span className="text-sm">{constraint}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Response Area */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <FileText className="w-5 h-5 text-purple-600" />
                <h3 className="text-lg font-semibold text-gray-900">Your Response</h3>
              </div>
              <div className="flex items-center space-x-4 text-sm">
                <span className={getWordCountColor()}>
                  {validation.wordCount} words
                </span>
                <span className={getCharacterCountColor()}>
                  {validation.characterCount}/{LEVEL3_CONSTANTS.MAX_CHARACTERS} chars
                </span>
              </div>
            </div>

            <textarea
              value={userResponse}
              onChange={(e) => onResponseChange?.(e.target.value)}
              placeholder="Provide a detailed response that demonstrates your understanding and application of the concept..."
              className="w-full h-64 p-4 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              disabled={!canStartTyping || isSubmitting}
            />

            {/* Validation Messages */}
            {showValidation && (validation.errors.length > 0 || validation.warnings.length > 0) && (
              <div className="mt-4 space-y-2">
                {validation.errors.map((error, index) => (
                  <div key={index} className="flex items-center space-x-2 text-red-600 text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>{error}</span>
                  </div>
                ))}
                {validation.warnings.map((warning, index) => (
                  <div key={index} className="flex items-center space-x-2 text-orange-600 text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>{warning}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Submit Button */}
            <div className="mt-6 flex justify-end">
              <button
                onClick={handleSubmit}
                disabled={!validation.isValid || isSubmitting || !canStartTyping}
                className="px-8 py-3 bg-gradient-to-r from-pink-500 to-purple-500 text-white font-semibold rounded-lg hover:from-pink-600 hover:to-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center space-x-2 shadow-lg"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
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
          </div>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-1 space-y-4">
          {/* Expected Output */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 lg:sticky lg:top-4">
            <div className="flex items-center space-x-2 mb-3">
              <CheckCircle className="w-4 h-4 text-blue-600" />
              <h4 className="font-medium text-blue-800 text-sm">Expected Output</h4>
            </div>
            <p className="text-blue-700 text-sm">
              {question.question.expectedOutput}
            </p>
          </div>

          {/* Evaluation Criteria */}
          {question.question.evaluationCriteria && question.question.evaluationCriteria.length > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <div className="flex items-center space-x-2 mb-3">
                <Target className="w-4 h-4 text-green-600" />
                <h4 className="font-medium text-green-800 text-sm">Evaluation Criteria</h4>
              </div>
              <div className="space-y-2">
                {question.question.evaluationCriteria.map((criterion, index) => (
                  <div key={index} className="text-sm">
                    <div className="font-medium text-green-800">{criterion.criterion}</div>
                    <div className="text-green-700 text-xs">{criterion.description}</div>
                    <div className="text-green-600 text-xs">Max: {criterion.maxPoints} points</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Hints */}
          {question.question.hints && question.question.hints.length > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
              <div className="flex items-center space-x-2 mb-3">
                <Lightbulb className="w-4 h-4 text-yellow-600" />
                <h4 className="font-medium text-yellow-800 text-sm">Hints</h4>
              </div>
              <div className="space-y-2">
                {question.question.hints.map((hint, index) => (
                  <p key={index} className="text-yellow-700 text-sm">
                    {hint}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Time Estimate */}
          <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
            <div className="flex items-center space-x-2 mb-2">
              <Clock className="w-4 h-4 text-purple-600" />
              <h4 className="font-medium text-purple-800 text-sm">Time Estimate</h4>
            </div>
            <p className="text-purple-700 text-sm">
              {question.question.estimatedTimeMinutes} minutes
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
