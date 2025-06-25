"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LevelResult } from '../../../../types/reviewSession';
import Level3ApplicationSession from '../../../../components/review/level3/Level3ApplicationSession';
import { useReviewSession, ReviewSessionProvider } from '../../../../contexts/ReviewSessionContext';
import {
  RefreshCw,
  ArrowLeft,
  X
} from 'lucide-react';

function Level3SessionContent() {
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

  const handleLevelComplete = async (result: LevelResult) => {
    if (!state.sessionId || !atomId) return;

    // Add level result to session state
    actions.addLevelResult(atomId, result);

    if (result.passed) {
      // Navigate to self-evaluation
      router.push(`/review/session/evaluation?sessionId=${state.sessionId}&atomId=${atomId}`);
    } else {
      // Handle failure - could retry or move to next atom
      handleGiveUp();
    }
  };

  const handleGiveUp = () => {
    if (!atomId) return;

    // Get next atom
    const nextAtom = actions.getNextAtom(atomId);
    if (nextAtom) {
      router.push(`/review/session/level1?sessionId=${state.sessionId}&atomId=${nextAtom.atomId}`);
    } else {
      // Session complete, go back to main review page
      router.push('/review');
    }
  };

  const handleBackToReview = () => {
    router.push('/review');
  };

  // Get current atom from session state
  const currentAtom = atomId ? state.atoms.find(a => a.atomId === atomId) : null;
  const currentAtomIndex = atomId ? state.atoms.findIndex(a => a.atomId === atomId) : -1;

  // Loading state
  if (state.isLoading) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
              <p className="text-[var(--muted)]">Loading Level 3...</p>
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
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Error Loading Level 3</h3>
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

  // Main Level 3 session
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="bg-[var(--background-secondary)] min-h-screen">
        <Level3ApplicationSession
          atom={currentAtom}
          onLevelComplete={handleLevelComplete}
          onGiveUp={handleGiveUp}
          onBackToReview={handleBackToReview}
          atomIndex={currentAtomIndex}
          totalAtoms={state.atoms.length}
        />
      </main>
    </div>
  );
}

export default function Level3SessionPage() {
  return (
    <ReviewSessionProvider>
      <Suspense fallback={
        <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
          <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
            <div className="flex items-center justify-center min-h-[400px]">
              <div className="text-center">
                <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
                <p className="text-[var(--muted)]">Loading Level 3...</p>
              </div>
            </div>
          </main>
        </div>
      }>
        <Level3SessionContent />
      </Suspense>
    </ReviewSessionProvider>
  );
}
