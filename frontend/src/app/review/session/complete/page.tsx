"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useReviewSession, ReviewSessionProvider } from '../../../../contexts/ReviewSessionContext';
import { reviewService } from '../../../../services/unifiedReviewService';
import {
  RefreshCw,
  Award,
  CheckCircle,
  Target,
  TrendingUp
} from 'lucide-react';

function SessionCompleteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, actions } = useReviewSession();
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const completeSession = async () => {
      const sessionId = searchParams.get('sessionId');
      if (!sessionId || !state.sessionId) return;

      setIsSubmitting(true);
      try {
        // Calculate session statistics
        const completedAtoms = Array.from(state.atomResults.values());
        const totalScore = completedAtoms.reduce((sum, result) => 
          sum + result.levelResults.reduce((s, l) => s + l.score, 0) / result.levelResults.length, 0
        );
        const averageScore = completedAtoms.length > 0 ? totalScore / completedAtoms.length : 0;

        // Submit session completion to backend
        const sessionResult = {
          totalAtoms: state.atoms.length,
          completedAtoms: completedAtoms.length,
          averageScore: averageScore
        };

        await reviewService.completeReviewSession(sessionId, sessionResult);
        console.log('Session completed successfully');
      } catch (error) {
        console.error('Error completing session:', error);
      } finally {
        setIsSubmitting(false);
      }
    };

    completeSession();
  }, [searchParams, state.sessionId, state.atomResults, state.atoms.length]);

  const handleBackToReview = () => {
    actions.clearSession();
    router.push('/review');
  };

  const handleStartNewSession = () => {
    actions.clearSession();
    router.push('/review');
  };

  // Calculate statistics
  const completedAtoms = Array.from(state.atomResults.values());
  const totalAtoms = state.atoms.length;
  const completionRate = totalAtoms > 0 ? (completedAtoms.length / totalAtoms) * 100 : 0;
  
  const totalScore = completedAtoms.reduce((sum, result) => 
    sum + result.levelResults.reduce((s, l) => s + l.score, 0) / result.levelResults.length, 0
  );
  const averageScore = completedAtoms.length > 0 ? (totalScore / completedAtoms.length) * 100 : 0;
  
  const masteredAtoms = completedAtoms.filter(result => result.finalStatus === 'mastered').length;
  const needsReviewAtoms = completedAtoms.filter(result => result.finalStatus === 'needs-review').length;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <Award className="w-20 h-20 text-emerald-500 mx-auto mb-6" />
            <h1 className="text-4xl font-bold text-[var(--foreground)] mb-4">
              Session Complete!
            </h1>
            <p className="text-xl text-[var(--foreground-secondary)]">
              Great job! You&apos;ve completed your review session.
            </p>
          </div>

          {/* Statistics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 text-center">
              <div className="text-3xl font-bold text-emerald-500 mb-2">{completedAtoms.length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Atoms Completed</div>
            </div>
            
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 text-center">
              <div className="text-3xl font-bold text-blue-500 mb-2">{Math.round(averageScore)}%</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Average Score</div>
            </div>
            
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 text-center">
              <div className="text-3xl font-bold text-purple-500 mb-2">{masteredAtoms}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Mastered</div>
            </div>
            
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 text-center">
              <div className="text-3xl font-bold text-orange-500 mb-2">{Math.round(completionRate)}%</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Completion Rate</div>
            </div>
          </div>

          {/* Progress Summary */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 mb-8">
            <h2 className="text-xl font-semibold text-[var(--foreground)] mb-4 flex items-center">
              <TrendingUp className="w-5 h-5 mr-2" />
              Session Summary
            </h2>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[var(--foreground-secondary)]">Total Atoms</span>
                <span className="font-medium text-[var(--foreground)]">{totalAtoms}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-[var(--foreground-secondary)]">Completed</span>
                <span className="font-medium text-emerald-600">{completedAtoms.length}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-[var(--foreground-secondary)]">Mastered</span>
                <span className="font-medium text-purple-600">{masteredAtoms}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-[var(--foreground-secondary)]">Need Review</span>
                <span className="font-medium text-orange-600">{needsReviewAtoms}</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={handleBackToReview}
              className="bg-[var(--primary)] text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center justify-center space-x-2 shadow-lg hover:shadow-xl"
              disabled={isSubmitting}
            >
              <CheckCircle className="w-5 h-5" />
              <span>Back to Review Dashboard</span>
            </button>
            
            <button
              onClick={handleStartNewSession}
              className="bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center justify-center space-x-2 shadow-lg hover:shadow-xl"
              disabled={isSubmitting}
            >
              <Target className="w-5 h-5" />
              <span>Start New Session</span>
            </button>
          </div>

          {isSubmitting && (
            <div className="text-center mt-4">
              <RefreshCw className="w-5 h-5 animate-spin text-[var(--primary)] mx-auto mb-2" />
              <p className="text-sm text-[var(--foreground-secondary)]">Saving session results...</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function SessionCompletePage() {
  return (
    <ReviewSessionProvider>
      <Suspense fallback={
        <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
          <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
            <div className="flex items-center justify-center min-h-[400px]">
              <div className="text-center">
                <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
                <p className="text-[var(--muted)]">Loading session results...</p>
              </div>
            </div>
          </main>
        </div>
      }>
        <SessionCompleteContent />
      </Suspense>
    </ReviewSessionProvider>
  );
}
