"use client";

import { useState, useEffect } from 'react';
import { ExtractedAtom } from '../../types/atom';
import { ReviewResult, reviewService } from '../../services/reviewService';
import { LevelResult } from '../../types/reviewSession';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import {
  Lightbulb,
  CheckCircle,
  XCircle,
  Clock,
  Trophy,
  Brain,
  Star,
  ArrowLeft,
  RotateCcw
} from 'lucide-react';

// Import the types from the session page
export type ReviewLevel = 1 | 2 | 3;

export interface LevelProgress {
  level: ReviewLevel;
  correctCount: number;
  totalAttempts: number;
  isUnlocked: boolean;
  isCompleted: boolean;
}

// New single-atom interface
interface SingleAtomLevel1Props {
  atom: ExtractedAtom;
  onLevelComplete: (result: LevelResult) => void;
  onGiveUp: () => void;
  onBackToReview: () => void;
  atomIndex: number;
  totalAtoms: number;
}

// Legacy multi-atom interface
interface Level1FlashcardSessionProps {
  atoms: ExtractedAtom[];
  levelProgress: Map<string, LevelProgress[]>;
  onSessionComplete: (results: ReviewResult[]) => void;
  onLevelProgress: (atomId: string, level: ReviewLevel, wasCorrect: boolean) => void;
  className?: string;
}

export default function Level1FlashcardSession({ 
  atoms, 
  levelProgress,
  onSessionComplete, 
  onLevelProgress,
  className = "" 
}: Level1FlashcardSessionProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [sessionResults, setSessionResults] = useState<ReviewResult[]>([]);
  const [currentAtomStartTime, setCurrentAtomStartTime] = useState(Date.now());
  const [showHint, setShowHint] = useState(false);

  const currentAtom = atoms[currentIndex];
  const isLastAtom = currentIndex === atoms.length - 1;

  useEffect(() => {
    setCurrentAtomStartTime(Date.now());
    setShowAnswer(false);
    setShowHint(false);
  }, [currentIndex]);

  const handleShowAnswer = () => {
    setShowAnswer(true);
  };

  const handleShowHint = () => {
    setShowHint(true);
  };

  const handleFlashcardResponse = async (remembered: boolean) => {
    const responseTime = Math.round((Date.now() - currentAtomStartTime) / 1000);
    const result: ReviewResult = {
      atomId: currentAtom.atomId,
      quality: remembered ? 4 : 2, // Map to quality scale
      responseTime,
      wasCorrect: remembered
    };

    // Submit result to backend
    try {
      await reviewService.submitReviewResult(result);
    } catch (error) {
      console.error('Error submitting review result:', error);
    }

    // Update level progress
    onLevelProgress(currentAtom.atomId, 1, remembered);

    const newResults = [...sessionResults, result];
    setSessionResults(newResults);

    if (isLastAtom) {
      // Session complete
      onSessionComplete(newResults);
    } else {
      // Move to next atom
      setCurrentIndex(currentIndex + 1);
    }
  };

  const getCurrentAtomProgress = () => {
    const atomProgress = levelProgress.get(currentAtom.atomId);
    return atomProgress ? atomProgress[0] : null; // Level 1 progress
  };

  const generateHint = (content: string) => {
    // Simple hint generation - first letter of key words
    const words = content.split(' ').filter(word => word.length > 3);
    const keyWords = words.slice(0, 3);
    return keyWords.map(word => word.charAt(0).toUpperCase() + '...').join(', ');
  };

  if (!currentAtom) {
    return (
      <div className="text-center py-12">
        <CheckCircle className="w-12 h-12 text-[var(--success)] mx-auto mb-4" />
        <h3 className="text-lg font-medium text-[var(--foreground)] mb-2">
          Level 1 Complete!
        </h3>
        <p className="text-[var(--muted)]">
          All flashcards have been reviewed.
        </p>
      </div>
    );
  }

  const atomProgress = getCurrentAtomProgress();
  const accuracy = atomProgress && atomProgress.totalAttempts > 0 
    ? Math.round((atomProgress.correctCount / atomProgress.totalAttempts) * 100) 
    : 0;

  return (
    <div className={`max-w-4xl mx-auto ${className}`}>
      {/* Progress Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-[var(--muted)]">
            Progress: {currentIndex + 1} of {atoms.length}
          </span>
          <span className="text-sm text-[var(--muted)]">
            {Math.round(((currentIndex + 1) / atoms.length) * 100)}% Complete
          </span>
        </div>
        <div className="w-full bg-[var(--accent)] rounded-full h-2">
          <div 
            className="bg-[var(--primary)] h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / atoms.length) * 100}%` }}
          ></div>
        </div>
      </div>

      {/* Level 1 Progress for Current Atom */}
      {atomProgress && (
        <Card className="mb-4">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Brain className="w-4 h-4 text-[var(--primary)]" />
                <span className="text-sm font-medium">Level 1 Progress</span>
              </div>
              <div className="flex items-center space-x-4 text-sm">
                <span className="text-[var(--muted)]">
                  {atomProgress.correctCount}/{atomProgress.totalAttempts} correct
                </span>
                <span className={`font-medium ${accuracy >= 80 ? 'text-[var(--success)]' : 'text-[var(--warning)]'}`}>
                  {accuracy}% accuracy
                </span>
                {atomProgress.isCompleted && (
                  <div className="flex items-center space-x-1 text-[var(--success)]">
                    <CheckCircle className="w-4 h-4" />
                    <span>Completed</span>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Flashcard */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center space-x-2">
              <Brain className="w-5 h-5 text-[var(--primary)]" />
              <span>Interactive Flashcard</span>
            </CardTitle>
            <div className="flex items-center space-x-4 text-sm text-[var(--muted)]">
              <div className="flex items-center space-x-1">
                <Target className="w-4 h-4" />
                <span>Attempt #{(atomProgress?.totalAttempts || 0) + 1}</span>
              </div>
              <div className="flex items-center space-x-1">
                <Clock className="w-4 h-4" />
                <span>{Math.round((Date.now() - currentAtomStartTime) / 1000)}s</span>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Question Phase */}
          {!showAnswer && (
            <div className="text-center py-8">
              <h3 className="text-lg font-medium text-[var(--foreground)] mb-4">
                What do you remember about:
              </h3>
              <div className="text-2xl font-bold text-[var(--primary)] mb-8 p-6 bg-[var(--accent)] rounded-lg">
                {currentAtom.title}
              </div>
              <p className="text-[var(--muted)] mb-8">
                Try to recall the key concepts, definitions, and details before revealing the answer.
              </p>
              
              <div className="flex items-center justify-center space-x-4">
                <Button onClick={handleShowAnswer} size="lg">
                  <Eye className="w-4 h-4 mr-2" />
                  Show Answer
                </Button>
                
                {!showHint && (
                  <Button variant="outline" onClick={handleShowHint}>
                    <Lightbulb className="w-4 h-4 mr-2" />
                    Need a Hint?
                  </Button>
                )}
              </div>

              {/* Hint */}
              {showHint && (
                <div className="mt-6 p-4 bg-[var(--warning)]/10 border border-[var(--warning)]/20 rounded-lg">
                  <div className="flex items-center space-x-2 mb-2">
                    <Lightbulb className="w-4 h-4 text-[var(--warning)]" />
                    <span className="text-sm font-medium text-[var(--warning)]">Hint</span>
                  </div>
                  <p className="text-sm text-[var(--muted)]">
                    Key words start with: {generateHint(currentAtom.content)}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Answer Phase */}
          {showAnswer && (
            <div className="space-y-6">
              <div className="p-6 bg-[var(--accent)] rounded-lg">
                <h4 className="font-medium text-[var(--foreground)] mb-3">Answer:</h4>
                <p className="text-[var(--foreground)] leading-relaxed">
                  {currentAtom.content}
                </p>
              </div>

              {/* Tags */}
              {currentAtom.tags.length > 0 && (
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-[var(--muted)]">Tags:</span>
                  {currentAtom.tags.map((tag, index) => (
                    <span 
                      key={index}
                      className="px-2 py-1 bg-[var(--primary)]/10 text-[var(--primary)] rounded text-sm"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Self-Evaluation */}
              <div className="space-y-4">
                <h4 className="font-medium text-[var(--foreground)]">
                  Did you remember this correctly?
                </h4>
                <p className="text-sm text-[var(--muted)]">
                  Be honest with yourself - this helps optimize your learning.
                </p>
                
                <div className="grid grid-cols-2 gap-4">
                  <Button
                    onClick={() => handleFlashcardResponse(true)}
                    className="bg-[var(--success)] hover:bg-[var(--success)]/90 text-white p-4 h-auto flex flex-col items-center space-y-2"
                  >
                    <CheckCircle className="w-6 h-6" />
                    <span className="font-medium">Remembered</span>
                    <span className="text-xs opacity-75">I recalled it correctly</span>
                  </Button>
                  
                  <Button
                    onClick={() => handleFlashcardResponse(false)}
                    className="bg-[var(--error)] hover:bg-[var(--error)]/90 text-white p-4 h-auto flex flex-col items-center space-y-2"
                  >
                    <XCircle className="w-6 h-6" />
                    <span className="font-medium">Didn&apos;t Remember</span>
                    <span className="text-xs opacity-75">I need more practice</span>
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Session Stats */}
      <div className="grid grid-cols-3 gap-4 text-center">
        <div className="p-4 bg-[var(--card)] rounded-lg border border-[var(--border)]">
          <div className="text-2xl font-bold text-[var(--success)]">
            {sessionResults.filter(r => r.wasCorrect).length}
          </div>
          <div className="text-sm text-[var(--muted)]">Remembered</div>
        </div>
        
        <div className="p-4 bg-[var(--card)] rounded-lg border border-[var(--border)]">
          <div className="text-2xl font-bold text-[var(--foreground)]">
            {sessionResults.length}
          </div>
          <div className="text-sm text-[var(--muted)]">Reviewed</div>
        </div>
        
        <div className="p-4 bg-[var(--card)] rounded-lg border border-[var(--border)]">
          <div className="text-2xl font-bold text-[var(--foreground)]">
            {atoms.length - currentIndex - 1}
          </div>
          <div className="text-sm text-[var(--muted)]">Remaining</div>
        </div>
      </div>
    </div>
  );
}

// Single atom Level 1 component for new review flow
export function SingleAtomLevel1Session({
  atom,
  onLevelComplete,
  onGiveUp,
  onBackToReview,
  atomIndex,
  totalAtoms
}: SingleAtomLevel1Props) {
  const [showAnswer, setShowAnswer] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [startTime] = useState(Date.now());
  const [attempts, setAttempts] = useState(1);

  const handleShowAnswer = () => {
    setShowAnswer(true);
  };

  const handleShowHint = () => {
    setShowHint(true);
  };

  const handleFlashcardResponse = async (remembered: boolean) => {
    const timeSpent = Math.round((Date.now() - startTime) / 1000);
    const result: LevelResult = {
      level: 1,
      score: remembered ? 1 : 0,
      timeSpent,
      attempts,
      passed: remembered,
      gaveUp: false
    };

    // Submit result to backend (legacy support)
    try {
      const reviewResult: ReviewResult = {
        atomId: atom.atomId,
        quality: remembered ? 4 : 2,
        responseTime: timeSpent,
        wasCorrect: remembered
      };
      await reviewService.submitReviewResult(reviewResult);
    } catch (error) {
      console.error('Error submitting review result:', error);
    }

    onLevelComplete(result);
  };

  const handleGiveUp = () => {
    const timeSpent = Math.round((Date.now() - startTime) / 1000);
    const result: LevelResult = {
      level: 1,
      score: 0,
      timeSpent,
      attempts,
      passed: false,
      gaveUp: true
    };

    onLevelComplete(result);
  };

  const generateHint = (content: string) => {
    const words = content.split(' ').filter(word => word.length > 3);
    const keyWords = words.slice(0, 3);
    return keyWords.map(word => word.charAt(0).toUpperCase() + '...').join(', ');
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-4">
          <button
            onClick={onBackToReview}
            className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-semibold text-[var(--foreground)]">
              Level 1: Recognition - Atom {atomIndex + 1} of {totalAtoms}
            </h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              Attempt {attempts} - Test your recall
            </p>
          </div>
        </div>
      </div>

      {/* Level Info */}
      <div className="bg-purple-50 border border-purple-200 rounded-xl p-6 mb-6">
        <div className="flex items-start space-x-3">
          <Lightbulb className="w-6 h-6 text-purple-600 flex-shrink-0 mt-1" />
          <div>
            <h3 className="font-semibold text-purple-800 mb-2">Level 1: Recognition</h3>
            <p className="text-purple-700 text-sm">
              Test your ability to recognize and recall key concepts. Try to remember the main points before revealing the answer.
            </p>
          </div>
        </div>
      </div>

      {/* Main Flashcard */}
      <Card className="mb-6">
        <CardContent className="space-y-6 p-8">
          {/* Question Phase */}
          {!showAnswer && (
            <div className="text-center py-8">
              <h3 className="text-lg font-medium text-[var(--foreground)] mb-4">
                What do you remember about:
              </h3>
              <div className="text-2xl font-bold text-[var(--primary)] mb-8 p-6 bg-[var(--accent)] rounded-lg">
                {atom.title}
              </div>
              <p className="text-[var(--muted)] mb-8">
                Try to recall the key concepts, definitions, and details before revealing the answer.
              </p>

              <div className="flex items-center justify-center space-x-4">
                <Button onClick={handleShowAnswer} size="lg">
                  <Lightbulb className="w-4 h-4 mr-2" />
                  Show Answer
                </Button>

                {!showHint && (
                  <Button variant="outline" onClick={handleShowHint}>
                    <Lightbulb className="w-4 h-4 mr-2" />
                    Need a Hint?
                  </Button>
                )}
              </div>

              {/* Hint */}
              {showHint && (
                <div className="mt-6 p-4 bg-[var(--warning)]/10 border border-[var(--warning)]/20 rounded-lg">
                  <div className="flex items-center space-x-2 mb-2">
                    <Lightbulb className="w-4 h-4 text-[var(--warning)]" />
                    <span className="text-sm font-medium text-[var(--warning)]">Hint</span>
                  </div>
                  <p className="text-sm text-[var(--muted)]">
                    Key words start with: {generateHint(atom.content)}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Answer Phase */}
          {showAnswer && (
            <div className="space-y-6">
              <div className="p-6 bg-[var(--accent)] rounded-lg">
                <h4 className="font-medium text-[var(--foreground)] mb-3">Answer:</h4>
                <p className="text-[var(--foreground)] leading-relaxed">
                  {atom.content}
                </p>
              </div>

              {/* Tags */}
              {atom.tags && atom.tags.length > 0 && (
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-[var(--muted)]">Tags:</span>
                  {atom.tags.map((tag, index) => (
                    <span
                      key={index}
                      className="px-2 py-1 bg-[var(--primary)]/10 text-[var(--primary)] rounded text-sm"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Self-Evaluation */}
              <div className="space-y-4">
                <h4 className="font-medium text-[var(--foreground)]">
                  Did you remember this correctly?
                </h4>
                <p className="text-sm text-[var(--muted)]">
                  Be honest with yourself - this helps optimize your learning.
                </p>

                <div className="grid grid-cols-2 gap-4">
                  <Button
                    onClick={() => handleFlashcardResponse(true)}
                    className="bg-[var(--success)] hover:bg-[var(--success)]/90 text-white p-4 h-auto flex flex-col items-center space-y-2"
                  >
                    <CheckCircle className="w-6 h-6" />
                    <span className="font-medium">Remembered</span>
                    <span className="text-xs opacity-75">I recalled it correctly</span>
                  </Button>

                  <Button
                    onClick={() => handleFlashcardResponse(false)}
                    className="bg-[var(--error)] hover:bg-[var(--error)]/90 text-white p-4 h-auto flex flex-col items-center space-y-2"
                  >
                    <XCircle className="w-6 h-6" />
                    <span className="font-medium">Didn&apos;t Remember</span>
                    <span className="text-xs opacity-75">I need more practice</span>
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Give Up Option */}
      <div className="text-center">
        <button
          onClick={handleGiveUp}
          className="text-sm text-[var(--foreground-secondary)] hover:text-red-500 transition-colors flex items-center space-x-1 mx-auto"
        >
          <RotateCcw className="w-3 h-3" />
          <span>I don't remember this - reschedule for later</span>
        </button>
      </div>
    </div>
  );
}
