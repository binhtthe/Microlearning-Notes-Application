"use client";

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import DashboardLayout from '../../../components/DashboardLayout';
import ReviewSession from '../../../components/review/ReviewSession';
import { ExtractedAtom } from '../../../types/atom';
import { ReviewResult, reviewService } from '../../../services/reviewService';
import { Button } from '../../../components/ui/Button';
import { Card, CardContent } from '../../../components/ui/Card';
import {
  RefreshCw,
  ArrowLeft,
  CheckCircle,
  TrendingUp,
  Target,
  Clock,
  Award
} from 'lucide-react';

function ReviewSessionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [atoms, setAtoms] = useState<ExtractedAtom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [sessionResults, setSessionResults] = useState<ReviewResult[]>([]);

  const loadAtoms = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const atomId = searchParams.get('atomId');
      
      if (atomId) {
        // Single atom review
        const allAtoms = await reviewService.getScheduledAtoms();
        const singleAtom = allAtoms.find(atom => atom.atomId === atomId);
        if (singleAtom) {
          setAtoms([singleAtom]);
        } else {
          setError('Atom not found');
        }
      } else {
        // Full session review
        const scheduledAtoms = await reviewService.getScheduledAtoms();
        if (scheduledAtoms.length === 0) {
          setError('No atoms available for review');
        } else {
          // Sort by due date (overdue first)
          const sortedAtoms = scheduledAtoms.sort((a, b) => {
            const aOverdue = new Date(a.nextReviewDate!) < new Date();
            const bOverdue = new Date(b.nextReviewDate!) < new Date();
            if (aOverdue && !bOverdue) return -1;
            if (!aOverdue && bOverdue) return 1;
            return new Date(a.nextReviewDate!).getTime() - new Date(b.nextReviewDate!).getTime();
          });
          setAtoms(sortedAtoms);
        }
      }
    } catch (err) {
      setError('Failed to load atoms for review. Please try again.');
      console.error('Error loading atoms:', err);
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    loadAtoms();
  }, [loadAtoms]);

  const handleSessionComplete = (results: ReviewResult[]) => {
    setSessionResults(results);
    setSessionComplete(true);
  };

  const handleBackToReview = () => {
    router.push('/review');
  };

  const handleStartNewSession = () => {
    setSessionComplete(false);
    setSessionResults([]);
    loadAtoms();
  };

  const calculateSessionStats = () => {
    const totalReviewed = sessionResults.length;
    const correctAnswers = sessionResults.filter(r => r.wasCorrect).length;
    const averageTime = totalReviewed > 0 
      ? Math.round(sessionResults.reduce((sum, r) => sum + r.responseTime, 0) / totalReviewed)
      : 0;
    const accuracy = totalReviewed > 0 ? Math.round((correctAnswers / totalReviewed) * 100) : 0;
    
    return {
      totalReviewed,
      correctAnswers,
      averageTime,
      accuracy
    };
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
            <p className="text-[var(--muted)]">Preparing your review session...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center max-w-md">
            <div className="w-12 h-12 bg-[var(--error)]/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Target className="w-6 h-6 text-[var(--error)]" />
            </div>
            <h3 className="text-lg font-medium text-[var(--foreground)] mb-2">
              Unable to Start Review Session
            </h3>
            <p className="text-[var(--muted)] mb-6">{error}</p>
            <div className="flex items-center justify-center space-x-3">
              <Button variant="outline" onClick={handleBackToReview}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Review
              </Button>
              <Button onClick={loadAtoms}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Try Again
              </Button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (sessionComplete) {
    const stats = calculateSessionStats();
    
    return (
      <DashboardLayout>
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-[var(--success)]/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-[var(--success)]" />
            </div>
            <h1 className="text-2xl font-bold text-[var(--foreground)] mb-2">
              Session Complete!
            </h1>
            <p className="text-[var(--muted)]">
              Great job! You&apos;ve completed your review session.
            </p>
          </div>

          {/* Session Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-2xl font-bold text-[var(--primary)] mb-1">
                  {stats.totalReviewed}
                </div>
                <div className="text-sm text-[var(--muted)]">Atoms Reviewed</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-2xl font-bold text-[var(--success)] mb-1">
                  {stats.accuracy}%
                </div>
                <div className="text-sm text-[var(--muted)]">Accuracy</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-2xl font-bold text-[var(--foreground)] mb-1">
                  {stats.averageTime}s
                </div>
                <div className="text-sm text-[var(--muted)]">Avg Time</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6 text-center">
                <div className="text-2xl font-bold text-[var(--warning)] mb-1">
                  {stats.correctAnswers}
                </div>
                <div className="text-sm text-[var(--muted)]">Correct</div>
              </CardContent>
            </Card>
          </div>

          {/* Performance Feedback */}
          <Card className="mb-8">
            <CardContent className="p-6">
              <div className="flex items-center space-x-2 mb-4">
                <TrendingUp className="w-5 h-5 text-[var(--primary)]" />
                <h3 className="text-lg font-medium text-[var(--foreground)]">
                  Performance Summary
                </h3>
              </div>
              
              <div className="space-y-3">
                {stats.accuracy >= 80 && (
                  <div className="flex items-center space-x-2 text-[var(--success)]">
                    <Award className="w-4 h-4" />
                    <span className="text-sm">Excellent recall! Your memory is strong for these concepts.</span>
                  </div>
                )}
                
                {stats.accuracy >= 60 && stats.accuracy < 80 && (
                  <div className="flex items-center space-x-2 text-[var(--warning)]">
                    <Target className="w-4 h-4" />
                    <span className="text-sm">Good progress! Some concepts may need more review.</span>
                  </div>
                )}
                
                {stats.accuracy < 60 && (
                  <div className="flex items-center space-x-2 text-[var(--error)]">
                    <RefreshCw className="w-4 h-4" />
                    <span className="text-sm">These concepts need more practice. Don&apos;t worry, that&apos;s how learning works!</span>
                  </div>
                )}

                {stats.averageTime <= 10 && (
                  <div className="flex items-center space-x-2 text-[var(--success)]">
                    <Clock className="w-4 h-4" />
                    <span className="text-sm">Fast recall times indicate strong memory consolidation.</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex items-center justify-center space-x-4">
            <Button variant="outline" onClick={handleBackToReview}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Review
            </Button>
            <Button onClick={handleStartNewSession}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Start New Session
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button variant="ghost" onClick={handleBackToReview}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-[var(--foreground)]">
                Review Session
              </h1>
              <p className="text-[var(--muted)]">
                {atoms.length === 1 ? 'Single atom review' : `${atoms.length} atoms to review`}
              </p>
            </div>
          </div>
        </div>

        {/* Review Session */}
        <ReviewSession 
          atoms={atoms}
          onSessionComplete={handleSessionComplete}
        />
      </div>
    </DashboardLayout>
  );
}

export default function ReviewSessionPage() {
  return (
    <Suspense fallback={
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
            <p className="text-[var(--muted)]">Loading review session...</p>
          </div>
        </div>
      </DashboardLayout>
    }>
      <ReviewSessionContent />
    </Suspense>
  );
}
