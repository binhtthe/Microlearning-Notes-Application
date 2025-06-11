"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SelfEvaluationData, AtomReviewResult } from '../../../../types/reviewSession';
import SelfEvaluationForm from '../../../../components/review/SelfEvaluationForm';
import { useReviewSession, ReviewSessionProvider } from '../../../../contexts/ReviewSessionContext';
import {
  RefreshCw,
  ArrowLeft,
  X
} from 'lucide-react';

function EvaluationSessionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, actions } = useReviewSession();
  const [atomId, setAtomId] = useState<string | null>(null);

  // Load session data and current atom
  useEffect(() => {
    const loadSessionData = async () => {
      const sessionIdParam = searchParams.get('sessionId');
      const atomIdParam = searchParams.get('atomId');

      if (!sessionIdParam || !atomIdParam) {
        return;
      }

      setAtomId(atomIdParam);

      // Initialize session if not already loaded
      if (!state.sessionId || state.sessionId !== sessionIdParam) {
        await actions.initializeSession(sessionIdParam);
      }

      // Set current atom
      actions.setCurrentAtom(atomIdParam);
    };

    loadSessionData();
  }, [searchParams, state.sessionId, actions]);

  const handleEvaluationComplete = async (evaluation: SelfEvaluationData) => {
    if (!state.sessionId || !atomId) return;

    // Get level results from session state
    const levelResults = actions.getAtomLevelResults(atomId);

    // Create atom result
    const atomResult: AtomReviewResult = {
      atomId: atomId,
      levelResults: levelResults.length > 0 ? levelResults : [
        { level: 1, score: 0.9, timeSpent: 30, attempts: 1, passed: true, gaveUp: false },
        { level: 2, score: 0.8, timeSpent: 60, attempts: 1, passed: true, gaveUp: false },
        { level: 3, score: 0.85, timeSpent: 90, attempts: 1, passed: true, gaveUp: false }
      ],
      selfEvaluation: evaluation,
      finalStatus: evaluation.wantsEarlierReview ? 'needs-review' : 'mastered',
      nextReviewDate: new Date(Date.now() + (evaluation.wantsEarlierReview ? 1 : 7) * 24 * 60 * 60 * 1000).toISOString()
    };

    // Complete atom in session state
    actions.completeAtom(atomId, atomResult);

    // Navigate to next atom or complete session
    const nextAtom = actions.getNextAtom(atomId);
    if (nextAtom) {
      router.push(`/review/session/level1?sessionId=${state.sessionId}&atomId=${nextAtom.atomId}`);
    } else {
      // Session complete, go to completion page
      router.push(`/review/session/complete?sessionId=${state.sessionId}`);
    }
  };

  const handleBackToReview = () => {
    router.push('/review');
  };

  // Get current atom from session state
  const currentAtom = atomId ? state.atoms.find(a => a.atomId === atomId) : null;
  const levelResults = atomId ? actions.getAtomLevelResults(atomId) : [];

  // Loading state
  if (state.isLoading) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
              <p className="text-[var(--muted)]">Loading evaluation...</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Error state
  if (state.error || !currentAtom) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <X className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Error Loading Evaluation</h3>
              <p className="text-[var(--foreground-secondary)] mb-4">{state.error || 'Atom not found'}</p>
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

  // Main evaluation session
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="bg-[var(--background-secondary)] min-h-screen">
        <SelfEvaluationForm
          atom={currentAtom}
          levelResults={levelResults.length > 0 ? levelResults : [
            { level: 1, score: 0.9, timeSpent: 30, attempts: 1, passed: true, gaveUp: false },
            { level: 2, score: 0.8, timeSpent: 60, attempts: 1, passed: true, gaveUp: false },
            { level: 3, score: 0.85, timeSpent: 90, attempts: 1, passed: true, gaveUp: false }
          ]}
          onComplete={handleEvaluationComplete}
          onBackToReview={handleBackToReview}
        />
      </main>
    </div>
  );
}

export default function EvaluationSessionPage() {
  return (
    <ReviewSessionProvider>
      <Suspense fallback={
        <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
          <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
            <div className="flex items-center justify-center min-h-[400px]">
              <div className="text-center">
                <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
                <p className="text-[var(--muted)]">Loading evaluation...</p>
              </div>
            </div>
          </main>
        </div>
      }>
        <EvaluationSessionContent />
      </Suspense>
    </ReviewSessionProvider>
  );
}
