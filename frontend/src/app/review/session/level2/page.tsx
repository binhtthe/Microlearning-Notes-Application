"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useReviewSession, ReviewSessionProvider } from '../../../../contexts/ReviewSessionContext';
import {
  RefreshCw,
  ArrowLeft,
  X
} from 'lucide-react';

function Level2SessionContent() {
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



  const handleBackToReview = () => {
    router.push('/review');
  };

  // Get current atom from session state
  const currentAtom = atomId ? state.atoms.find(a => a.atomId === atomId) : null;

  // Loading state
  if (state.isLoading) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
              <p className="text-[var(--muted)]">Loading Level 2...</p>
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
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Error Loading Level 2</h3>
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

  // Main Level 2 session - Symbolic page as mentioned in requirements
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="bg-[var(--background-secondary)] min-h-screen flex items-center justify-center">
        <div className="max-w-2xl mx-auto p-8 text-center">
          <div className="bg-[var(--card)] rounded-2xl shadow-xl p-8 border border-[var(--border)]">
            {/* Success Icon */}
            <div className="w-20 h-20 bg-gradient-to-r from-green-400 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>

            {/* Title */}
            <h1 className="text-3xl font-bold text-[var(--foreground)] mb-4">
              🎉 Congratulations!
            </h1>

            {/* Message */}
            <div className="space-y-4 mb-8">
              <p className="text-lg text-[var(--foreground-secondary)]">
                You answered Level 1 correctly! This atom is now unlocked for Level 2.
              </p>

              {currentAtom && (
                <div className="bg-[var(--accent)] rounded-lg p-4 border border-[var(--border)]">
                  <h3 className="font-semibold text-[var(--foreground)] mb-2">Atom Details:</h3>
                  <p className="text-[var(--foreground-secondary)] text-sm">
                    <strong>Title:</strong> {currentAtom.title}
                  </p>
                  <p className="text-[var(--foreground-secondary)] text-sm mt-1">
                    <strong>Status:</strong> Level 2 Unlocked ✅
                  </p>
                </div>
              )}

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-blue-800 text-sm">
                  <strong>Note:</strong> This is a symbolic Level 2 page. The actual Level 2 review logic
                  has not been implemented yet. The atom&apos;s next Level 1 review date has been updated
                  and Level 2 status has been unlocked in the database.
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={handleBackToReview}
                className="bg-[var(--primary)] text-white px-6 py-3 rounded-lg hover:bg-[var(--primary)]/90 transition-colors flex items-center justify-center space-x-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Review</span>
              </button>

              <button
                onClick={() => router.push('/review/atomDueReview')}
                className="bg-green-500 text-white px-6 py-3 rounded-lg hover:bg-green-600 transition-colors"
              >
                View Due Atoms
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function Level2SessionPage() {
  return (
    <ReviewSessionProvider>
      <Suspense fallback={
        <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
          <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
            <div className="flex items-center justify-center min-h-[400px]">
              <div className="text-center">
                <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
                <p className="text-[var(--muted)]">Loading Level 2...</p>
              </div>
            </div>
          </main>
        </div>
      }>
        <Level2SessionContent />
      </Suspense>
    </ReviewSessionProvider>
  );
}
