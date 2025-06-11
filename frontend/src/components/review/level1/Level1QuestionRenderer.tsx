"use client";

import React, { useState, useEffect } from 'react';
import {
  CheckCircle,
  XCircle,
  HelpCircle,
  RotateCcw,
  Eye,
  Lightbulb
} from 'lucide-react';

// Question types supported
export type QuestionType = 
  | 'multiple_choice' 
  | 'true_false' 
  | 'fill_in_blank' 
  | 'flashcard' 
  | 'matching';

// Question data interface
export interface Level1QuestionData {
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

// Component props
interface Level1QuestionRendererProps {
  question: Level1QuestionData;
  onAnswer: (answer: string, isCorrect: boolean, timeSpent: number) => void;
  onGiveUp: () => void;
  onRequestHint: () => void;
  showHint?: boolean;
  atomIndex: number;
  totalAtoms: number;
}

export default function Level1QuestionRenderer({
  question,
  onAnswer,
  onGiveUp,
  onRequestHint,
  showHint = false,
  atomIndex,
  totalAtoms
}: Level1QuestionRendererProps) {
  const [selectedAnswer, setSelectedAnswer] = useState<string>('');
  const [showFlashcardBack, setShowFlashcardBack] = useState(false);
  const [startTime] = useState(Date.now());
  const [hasAnswered, setHasAnswered] = useState(false);

  // Reset state when question changes
  useEffect(() => {
    setSelectedAnswer('');
    setShowFlashcardBack(false);
    setHasAnswered(false);
  }, [question.atomId, question.questionType]);

  const handleSubmitAnswer = () => {
    if (hasAnswered || !selectedAnswer) return;
    
    const timeSpent = Date.now() - startTime;
    const isCorrect = selectedAnswer === question.correctAnswer;
    
    setHasAnswered(true);
    onAnswer(selectedAnswer, isCorrect, timeSpent);
  };

  const handleFlashcardAnswer = (remembered: boolean) => {
    if (hasAnswered) return;
    
    const timeSpent = Date.now() - startTime;
    const answer = remembered ? 'remembered' : 'not_remembered';
    
    setHasAnswered(true);
    onAnswer(answer, remembered, timeSpent);
  };

  const renderMultipleChoice = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-xl font-semibold text-[var(--foreground)] mb-4">
          {question.text}
        </h3>
        {question.guidance && (
          <p className="text-sm text-[var(--muted)] mb-6">{question.guidance}</p>
        )}
      </div>

      <div className="space-y-3">
        {question.options?.map((option, index) => (
          <button
            key={index}
            onClick={() => setSelectedAnswer(option)}
            disabled={hasAnswered}
            className={`w-full p-4 text-left rounded-lg border-2 transition-all duration-200 ${
              selectedAnswer === option
                ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                : 'border-[var(--border)] hover:border-[var(--primary)]/50'
            } ${hasAnswered ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <div className="flex items-center space-x-3">
              <div className={`w-4 h-4 rounded-full border-2 ${
                selectedAnswer === option 
                  ? 'border-[var(--primary)] bg-[var(--primary)]' 
                  : 'border-[var(--border)]'
              }`}>
                {selectedAnswer === option && (
                  <div className="w-2 h-2 bg-white rounded-full m-0.5" />
                )}
              </div>
              <span className="text-[var(--foreground)]">{option}</span>
            </div>
          </button>
        ))}
      </div>

      {selectedAnswer && !hasAnswered && (
        <button
          onClick={handleSubmitAnswer}
          className="w-full bg-[var(--primary)] text-white py-3 px-6 rounded-lg hover:bg-[var(--primary)]/90 transition-colors font-medium"
        >
          Submit Answer
        </button>
      )}
    </div>
  );

  const renderTrueFalse = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-xl font-semibold text-[var(--foreground)] mb-4">
          {question.text}
        </h3>
        {question.guidance && (
          <p className="text-sm text-[var(--muted)] mb-6">{question.guidance}</p>
        )}
      </div>

      <div className="flex space-x-4">
        <button
          onClick={() => setSelectedAnswer('true')}
          disabled={hasAnswered}
          className={`flex-1 p-6 rounded-lg border-2 transition-all duration-200 ${
            selectedAnswer === 'true'
              ? 'border-green-500 bg-green-50'
              : 'border-[var(--border)] hover:border-green-400'
          } ${hasAnswered ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <div className="text-center">
            <CheckCircle className="w-8 h-8 mx-auto mb-2 text-green-600" />
            <span className="text-lg font-medium text-[var(--foreground)]">True</span>
          </div>
        </button>

        <button
          onClick={() => setSelectedAnswer('false')}
          disabled={hasAnswered}
          className={`flex-1 p-6 rounded-lg border-2 transition-all duration-200 ${
            selectedAnswer === 'false'
              ? 'border-red-500 bg-red-50'
              : 'border-[var(--border)] hover:border-red-400'
          } ${hasAnswered ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <div className="text-center">
            <XCircle className="w-8 h-8 mx-auto mb-2 text-red-600" />
            <span className="text-lg font-medium text-[var(--foreground)]">False</span>
          </div>
        </button>
      </div>

      {selectedAnswer && !hasAnswered && (
        <button
          onClick={handleSubmitAnswer}
          className="w-full bg-[var(--primary)] text-white py-3 px-6 rounded-lg hover:bg-[var(--primary)]/90 transition-colors font-medium"
        >
          Submit Answer
        </button>
      )}
    </div>
  );

  const renderFillInBlank = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-xl font-semibold text-[var(--foreground)] mb-4">
          {question.text}
        </h3>
        {question.guidance && (
          <p className="text-sm text-[var(--muted)] mb-6">{question.guidance}</p>
        )}
      </div>

      <div className="space-y-3">
        {question.options?.map((option, index) => (
          <button
            key={index}
            onClick={() => setSelectedAnswer(option)}
            disabled={hasAnswered}
            className={`w-full p-4 text-center rounded-lg border-2 transition-all duration-200 ${
              selectedAnswer === option
                ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                : 'border-[var(--border)] hover:border-[var(--primary)]/50'
            } ${hasAnswered ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <span className="text-lg font-medium text-[var(--foreground)]">{option}</span>
          </button>
        ))}
      </div>

      {selectedAnswer && !hasAnswered && (
        <button
          onClick={handleSubmitAnswer}
          className="w-full bg-[var(--primary)] text-white py-3 px-6 rounded-lg hover:bg-[var(--primary)]/90 transition-colors font-medium"
        >
          Submit Answer
        </button>
      )}
    </div>
  );

  const renderFlashcard = () => (
    <div className="space-y-6">
      <div className="relative">
        <div className={`bg-white rounded-xl shadow-lg border-2 border-[var(--border)] p-8 min-h-[200px] flex items-center justify-center transition-all duration-300 ${
          showFlashcardBack ? 'transform rotateY-180' : ''
        }`}>
          {!showFlashcardBack ? (
            <div className="text-center">
              <h3 className="text-xl font-semibold text-[var(--foreground)] mb-4">
                {question.front}
              </h3>
              <button
                onClick={() => setShowFlashcardBack(true)}
                className="flex items-center space-x-2 mx-auto text-[var(--primary)] hover:text-[var(--primary)]/80 transition-colors"
              >
                <Eye className="w-5 h-5" />
                <span>Show Answer</span>
              </button>
            </div>
          ) : (
            <div className="text-center">
              <h3 className="text-xl font-semibold text-[var(--foreground)] mb-6">
                {question.back}
              </h3>
              
              {!hasAnswered && (
                <div className="flex space-x-4">
                  <button
                    onClick={() => handleFlashcardAnswer(false)}
                    className="flex-1 bg-red-500 text-white py-3 px-6 rounded-lg hover:bg-red-600 transition-colors font-medium"
                  >
                    Didn&apos;t Remember
                  </button>
                  <button
                    onClick={() => handleFlashcardAnswer(true)}
                    className="flex-1 bg-green-500 text-white py-3 px-6 rounded-lg hover:bg-green-600 transition-colors font-medium"
                  >
                    Remembered!
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderQuestion = () => {
    switch (question.questionType) {
      case 'multiple_choice':
        return renderMultipleChoice();
      case 'true_false':
        return renderTrueFalse();
      case 'fill_in_blank':
        return renderFillInBlank();
      case 'flashcard':
        return renderFlashcard();
      default:
        return renderMultipleChoice(); // Fallback
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      {/* Progress indicator */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm text-[var(--muted)]">Level 1 - Recognition</span>
          <span className="text-sm text-[var(--muted)]">
            Atom {atomIndex + 1} of {totalAtoms}
          </span>
        </div>
        <div className="w-full bg-[var(--border)] rounded-full h-2">
          <div 
            className="bg-[var(--primary)] h-2 rounded-full transition-all duration-300"
            style={{ width: `${((atomIndex + 1) / totalAtoms) * 100}%` }}
          />
        </div>
      </div>

      {/* Question content */}
      <div className="bg-[var(--card)] rounded-lg p-6 border border-[var(--border)]">
        {renderQuestion()}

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
        <div className="flex justify-between mt-6">
          <div className="flex space-x-2">
            {!showHint && question.hint && (
              <button
                onClick={onRequestHint}
                className="flex items-center space-x-2 px-4 py-2 text-[var(--muted)] hover:text-[var(--foreground)] transition-colors"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Hint</span>
              </button>
            )}
          </div>

          <button
            onClick={onGiveUp}
            className="flex items-center space-x-2 px-4 py-2 text-red-600 hover:text-red-700 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Give Up</span>
          </button>
        </div>
      </div>
    </div>
  );
}
