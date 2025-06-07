"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ExtractedAtom } from '../../types/atom';
import { ReviewResult, reviewService } from '../../services/reviewService';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { 
  Eye, 
  RotateCcw, 
  ArrowRight, 
  CheckCircle, 
  XCircle,
  Clock,
  Target,
  Brain
} from 'lucide-react';

interface ReviewSessionProps {
  atoms: ExtractedAtom[];
  onSessionComplete: (results: ReviewResult[]) => void;
  className?: string;
}

export default function ReviewSession({ 
  atoms, 
  onSessionComplete, 
  className = "" 
}: ReviewSessionProps) {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [sessionResults, setSessionResults] = useState<ReviewResult[]>([]);
  const [currentAtomStartTime, setCurrentAtomStartTime] = useState(Date.now());

  const currentAtom = atoms[currentIndex];
  const isLastAtom = currentIndex === atoms.length - 1;

  useEffect(() => {
    setCurrentAtomStartTime(Date.now());
    setShowAnswer(false);
  }, [currentIndex]);

  const handleShowAnswer = () => {
    setShowAnswer(true);
  };

  const handleQualityRating = async (quality: number) => {
    const responseTime = Math.round((Date.now() - currentAtomStartTime) / 1000);
    const result: ReviewResult = {
      atomId: currentAtom.atomId,
      quality,
      responseTime,
      wasCorrect: quality >= 3 // Consider 3+ as correct
    };

    // Submit result to backend
    try {
      await reviewService.submitReviewResult(result);
    } catch (error) {
      console.error('Error submitting review result:', error);
    }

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

  const getQualityLabel = (quality: number) => {
    switch (quality) {
      case 1: return 'Complete blackout';
      case 2: return 'Incorrect, but familiar';
      case 3: return 'Correct with effort';
      case 4: return 'Correct with hesitation';
      case 5: return 'Perfect recall';
      default: return '';
    }
  };

  const getQualityColor = (quality: number) => {
    if (quality <= 2) return 'bg-[var(--error)] hover:bg-[var(--error)]/90';
    if (quality === 3) return 'bg-[var(--warning)] hover:bg-[var(--warning)]/90';
    return 'bg-[var(--success)] hover:bg-[var(--success)]/90';
  };

  if (!currentAtom) {
    return (
      <div className="text-center py-12">
        <CheckCircle className="w-12 h-12 text-[var(--success)] mx-auto mb-4" />
        <h3 className="text-lg font-medium text-[var(--foreground)] mb-2">
          Session Complete!
        </h3>
        <p className="text-[var(--muted)]">
          All atoms have been reviewed.
        </p>
      </div>
    );
  }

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

      {/* Main Review Card */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center space-x-2">
              <Brain className="w-5 h-5 text-[var(--primary)]" />
              <span>{currentAtom.title}</span>
            </CardTitle>
            <div className="flex items-center space-x-4 text-sm text-[var(--muted)]">
              <div className="flex items-center space-x-1">
                <Target className="w-4 h-4" />
                <span>Review #{currentAtom.reviewCount + 1}</span>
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
                Try to recall what you know about:
              </h3>
              <div className="text-xl font-semibold text-[var(--primary)] mb-8">
                {currentAtom.title}
              </div>
              <p className="text-[var(--muted)] mb-8">
                Think about the key concepts, definitions, and details you remember.
              </p>
              <Button onClick={handleShowAnswer} size="lg">
                <Eye className="w-4 h-4 mr-2" />
                Show Answer
              </Button>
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
                      className="px-2 py-1 bg-[var(--accent)] text-[var(--muted)] rounded text-sm"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Quality Rating */}
              <div className="space-y-4">
                <h4 className="font-medium text-[var(--foreground)]">
                  How well did you remember this?
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((quality) => (
                    <Button
                      key={quality}
                      onClick={() => handleQualityRating(quality)}
                      className={`
                        ${getQualityColor(quality)}
                        text-white p-3 text-sm font-medium
                        flex flex-col items-center space-y-1
                      `}
                    >
                      <span className="text-lg font-bold">{quality}</span>
                      <span className="text-xs text-center leading-tight">
                        {getQualityLabel(quality)}
                      </span>
                    </Button>
                  ))}
                </div>
                <p className="text-xs text-[var(--muted)] text-center">
                  Your rating helps optimize future review intervals
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Session Stats */}
      <div className="grid grid-cols-3 gap-4 text-center">
        <div className="p-4 bg-[var(--card)] rounded-lg border border-[var(--border)]">
          <div className="text-2xl font-bold text-[var(--foreground)]">
            {sessionResults.filter(r => r.wasCorrect).length}
          </div>
          <div className="text-sm text-[var(--muted)]">Correct</div>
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
