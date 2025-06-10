"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import AtomReviewFlow from '../../../components/review/AtomReviewFlow';
import { ExtractedAtom } from '../../../types/atom';
import { reviewService, ReviewAtom } from '../../../services/reviewService';
import { AtomReviewResult, ReviewSessionResult } from '../../../types/reviewSession';
import { getCurrentUserId } from '../../../utils/auth';
import {
  RefreshCw,
  CheckCircle,
  Award,
  ArrowLeft,
  Target,
  X
} from 'lucide-react';

function ReviewSessionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [atoms, setAtoms] = useState<ExtractedAtom[]>([]);
  const [currentAtomIndex, setCurrentAtomIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [atomResults, setAtomResults] = useState<AtomReviewResult[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);

  // Convert ReviewAtom to ExtractedAtom
  const convertReviewAtomToExtractedAtom = (reviewAtom: ReviewAtom): ExtractedAtom => {
    return {
      atomId: reviewAtom.AtomId || '',
      title: reviewAtom.Title || 'Untitled Atom',
      content: reviewAtom.Content || '',
      tags: reviewAtom.Tags || [],
      source: `Note ${reviewAtom.NoteId || 'Unknown'}`,
      difficulty: Math.round((reviewAtom.DifficultyScore || 0.5) * 5),
      masteryLevel: Math.round((reviewAtom.EaseFactor || 2.5) * 20),
      lastReviewed: reviewAtom.LastReviewDate || null,
      nextReview: reviewAtom.NextReviewDate || null,
      reviewCount: reviewAtom.ReviewCount || 0
    };
  };

  // Start review session and load atoms
  useEffect(() => {
    const startSession = async () => {
      try {
        setLoading(true);
        setError(null);

        const userId = getCurrentUserId();

        // Check if we already have a session ID from URL parameters
        const existingSessionId = searchParams.get('sessionId');

        if (existingSessionId) {
          console.log('Using existing session ID from URL:', existingSessionId);
          setSessionId(existingSessionId);

          // Load atoms for the existing session (fallback to due atoms)
          // In a full implementation, we could call GET /reviews/sessions/{sessionId} to get session atoms
          const metadata = await reviewService.getDueReviewsWithMetadata(userId);

          if (metadata && metadata.DueAtoms.length > 0) {
            const convertedAtoms = metadata.DueAtoms.map(convertReviewAtomToExtractedAtom);
            setAtoms(convertedAtoms);
          } else {
            setAtoms([]);
          }
        } else {
          // Start a new review session
          console.log('Starting new review session...');
          const sessionData = await reviewService.startReviewSession(userId, 20);

          setSessionId(sessionData.sessionId);
          console.log('Review session started with ID:', sessionData.sessionId);

          // If we have atoms from the session, use them
          if (sessionData.atomsToReview && sessionData.atomsToReview.length > 0) {
            // Convert session atoms to ExtractedAtom format
            // Use a double type assertion to avoid 'any'
            const convertedAtoms = (sessionData.atomsToReview as unknown as ReviewAtom[]).map((atom, index) => ({
              atomId: atom.AtomId || `atom-${index}`,
              title: atom.Content?.substring(0, 50) + '...' || 'Untitled Atom',
              content: atom.Content || '',
              tags: atom.Tags || [],
              source: `Note ${atom.NoteId || 'Unknown'}`,
              difficulty: Math.round((atom.DifficultyScore || 0.5) * 5),
              masteryLevel: Math.round((atom.EaseFactor || 2.5) * 20),
              lastReviewed: atom.LastReviewDate || null,
              nextReview: atom.NextReviewDate || null,
              reviewCount: atom.ReviewCount || 0
            }));
            setAtoms(convertedAtoms);
          } else {
            // Fallback: get due atoms if session didn't return any
            console.log('No atoms from session, fetching due atoms...');
            const metadata = await reviewService.getDueReviewsWithMetadata(userId);

            if (metadata && metadata.DueAtoms.length > 0) {
              const convertedAtoms = metadata.DueAtoms.map(convertReviewAtomToExtractedAtom);
              setAtoms(convertedAtoms);
            } else {
              setAtoms([]);
            }
          }
        }
      } catch (err) {
        console.error('Error starting review session:', err);
        setError('Failed to start review session. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    startSession();
  }, [searchParams]);

  const handleAtomComplete = async (result: AtomReviewResult) => {
    const newResults = [...atomResults, result];
    setAtomResults(newResults);

    // Move to next atom or complete session
    if (currentAtomIndex < atoms.length - 1) {
      setCurrentAtomIndex(currentAtomIndex + 1);
    } else {
      // Session complete
      setSessionComplete(true);

      // Create session result
      const sessionResult: ReviewSessionResult = {
        sessionId: sessionId || `session-${Date.now()}`,
        atomResults: newResults,
        sessionDuration: 0, // Calculate based on start time
        totalScore: newResults.reduce((sum, r) => sum + r.levelResults.reduce((s, l) => s + l.score, 0), 0) / newResults.length,
        completionRate: newResults.length / atoms.length
      };

      console.log('Session completed:', sessionResult);

      // Optionally call the backend to complete the session
      if (sessionId) {
        try {
          const apiSessionResult = {
            totalAtoms: atoms.length,
            completedAtoms: newResults.length,
            averageScore: newResults.reduce((sum, r) => sum + r.levelResults.reduce((s, l) => s + l.score, 0), 0) / newResults.length
          };
          await reviewService.completeReviewSession(sessionId, apiSessionResult);
        } catch (error) {
          console.error('Error completing session on backend:', error);
          // Don't fail the UI if backend completion fails
        }
      }
    }
  };

  const handleGiveUp = (atomId: string, level: number) => {
    // Create a "gave up" result
    const gaveUpResult: AtomReviewResult = {
      atomId,
      levelResults: [{
        level: level as 1 | 2 | 3,
        score: 0,
        timeSpent: 0,
        attempts: 1,
        passed: false,
        gaveUp: true
      }],
      finalStatus: 'needs-review',
      nextReviewDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // Review tomorrow
    };

    handleAtomComplete(gaveUpResult);
  };

  const handleBackToReview = () => {
    router.push('/review');
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
              <p className="text-[var(--muted)]">Loading review session...</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <X className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Error Loading Session</h3>
              <p className="text-[var(--foreground-secondary)] mb-4">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="bg-[var(--primary)] text-white px-4 py-2 rounded-md hover:bg-[var(--primary)]/90 transition-colors"
              >
                Try Again
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // No atoms state
  if (atoms.length === 0) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <Target className="w-12 h-12 text-[var(--foreground-secondary)] mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No Atoms to Review</h3>
              <p className="text-[var(--foreground-secondary)] mb-4">Great job! You&apos;re all caught up.</p>
              <button
                onClick={handleBackToReview}
                className="bg-[var(--primary)] text-white px-4 py-2 rounded-md hover:bg-[var(--primary)]/90 transition-colors flex items-center space-x-2 mx-auto"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Review</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Session complete state
  if (sessionComplete) {
    const averageScore = atomResults.length > 0
      ? Math.round((atomResults.reduce((sum, result) =>
          sum + result.levelResults.reduce((s, l) => s + l.score, 0) / result.levelResults.length, 0
        ) / atomResults.length) * 100)
      : 0;

    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
          <div className="max-w-2xl mx-auto text-center py-12">
            <Award className="w-16 h-16 text-emerald-500 mx-auto mb-6" />
            <h1 className="text-3xl font-bold text-[var(--foreground)] mb-4">
              Session Complete!
            </h1>
            <p className="text-[var(--foreground-secondary)] mb-8">
              You&apos;ve completed {atomResults.length} atoms with an average score of {averageScore}%
            </p>

            <div className="grid grid-cols-3 gap-4 mb-8">
              <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4">
                <div className="text-2xl font-bold text-emerald-500">{atomResults.length}</div>
                <div className="text-sm text-[var(--foreground-secondary)]">Atoms Completed</div>
              </div>
              <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4">
                <div className="text-2xl font-bold text-blue-500">{averageScore}%</div>
                <div className="text-sm text-[var(--foreground-secondary)]">Average Score</div>
              </div>
              <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4">
                <div className="text-2xl font-bold text-purple-500">
                  {atomResults.filter(r => r.finalStatus === 'mastered').length}
                </div>
                <div className="text-sm text-[var(--foreground-secondary)]">Mastered</div>
              </div>
            </div>

            <button
              onClick={handleBackToReview}
              className="bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center space-x-2 mx-auto shadow-lg hover:shadow-xl"
            >
              <CheckCircle className="w-5 h-5" />
              <span>Back to Review Dashboard</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  // Main review flow
  const currentAtom = atoms[currentAtomIndex];

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="bg-[var(--background-secondary)] min-h-screen">
        <AtomReviewFlow
          atom={currentAtom}
          onAtomComplete={handleAtomComplete}
          onGiveUp={handleGiveUp}
          onBackToReview={handleBackToReview}
          atomIndex={currentAtomIndex}
          totalAtoms={atoms.length}
          sessionId={sessionId}
        />
      </main>
    </div>
  );
}

export default function ReviewSessionPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
              <p className="text-[var(--muted)]">Loading review session...</p>
            </div>
          </div>
        </main>
      </div>
    }>
      <ReviewSessionContent />
    </Suspense>
  );
}