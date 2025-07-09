"use client";

import React, { useState, useEffect } from 'react';
import {
  CheckCircle,
  HelpCircle,
  RotateCcw,
  Lightbulb
} from 'lucide-react';
import { QuestionType } from '@/types/reviewSession';
import { QuestionRenderer } from '@/components/review/QuestionRenderer';

// Question data interface adapted for unified session
export interface UnifiedLevel1QuestionData {
  atomId: string;
  level: number;
  questionType: QuestionType;
  text: string;
  correctAnswer: string;
  options?: string[];
  hint?: string;
  guidance?: string;
  front?: string;  // For flashcards
  back?: string;   // For flashcards
  pairs?: Array<{ term: string; description: string }>; // For matching
}

// Component props adapted for unified session
interface UnifiedLevel1QuestionRendererProps {
  question: UnifiedLevel1QuestionData;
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
  showHint?: boolean;
  onRequestHint?: () => void;
  onGiveUp?: () => void;
  feedback?: {
    isCorrect: boolean;
    score: number;
    feedback: string;
    explanation?: string;
    correctAnswer?: string;
  } | null;
}

export default function UnifiedLevel1QuestionRenderer({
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
  isLoading,
  showHint = false,
  onRequestHint,
  onGiveUp,
  feedback
}: UnifiedLevel1QuestionRendererProps) {

  // Reset flashcard state when question changes
  useEffect(() => {
    setShowFlashcardBack(false);
  }, [question.atomId, question.questionType, setShowFlashcardBack]);

  return (
    <div className="bg-[var(--card)] rounded-lg p-6 border border-[var(--border)]">
      {/* Question type header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
            <CheckCircle className="w-4 h-4 text-blue-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">
            Level 1 - {question.questionType.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
          </h3>
        </div>
        <div className="text-sm text-gray-500">
          Attempt {currentAttempt} of {maxAttempts}
        </div>
      </div>

      {/* Question text */}
      <div className="mb-6">
        <h4 className="text-lg font-medium text-gray-900 mb-4">
          {question.text}
        </h4>
        {question.guidance && (
          <p className="text-sm text-gray-600 mb-4">{question.guidance}</p>
        )}
      </div>

      {/* Question content using QuestionRenderer */}
      <div className={`mb-6 ${hasAnswered && feedback ? 'filter blur-sm pointer-events-none' : ''}`}>
        <QuestionRenderer
          currentQuestion={question}
          selectedAnswer={selectedAnswer}
          setSelectedAnswer={setSelectedAnswer}
          showFlashcardBack={showFlashcardBack}
          setShowFlashcardBack={setShowFlashcardBack}
          hasAnswered={hasAnswered}
          currentAttempt={currentAttempt}
          maxAttempts={maxAttempts}
          onFlashcardAnswer={onFlashcardAnswer}
        />
      </div>

      {/* Submit button for non-flashcard questions */}
      {question.questionType !== 'flashcard' && question.questionType !== 'matching' && selectedAnswer && !hasAnswered && (
        <button
          onClick={onSubmitAnswer}
          disabled={isLoading}
          className="w-full bg-[var(--primary)] text-white py-3 px-6 rounded-lg hover:bg-[var(--primary)]/90 transition-colors font-medium disabled:opacity-50"
        >
          {isLoading ? 'Submitting...' : 'Submit Answer'}
        </button>
      )}

      {/* Hint section */}
      {showHint && question.hint && (
        <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <div className="flex items-start space-x-2">
            <Lightbulb className="w-5 h-5 text-yellow-600 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-yellow-800">Hint:</p>
              <p className="text-sm text-yellow-700">{question.hint}</p>
            </div>
          </div>
        </div>
      )}

      {/* Action buttons */}
      {(onRequestHint || onGiveUp) && (
        <div className="flex justify-between mt-6">
          <div className="flex space-x-2">
            {!showHint && question.hint && onRequestHint && (
              <button
                onClick={onRequestHint}
                disabled={isLoading}
                className="flex items-center space-x-2 px-4 py-2 text-[var(--muted)] hover:text-[var(--foreground)] transition-colors disabled:opacity-50"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Hint</span>
              </button>
            )}
          </div>

          {onGiveUp && (
            <button
              onClick={onGiveUp}
              disabled={isLoading}
              className="flex items-center space-x-2 px-4 py-2 text-red-600 hover:text-red-700 transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Give Up</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
