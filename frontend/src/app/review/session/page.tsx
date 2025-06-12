"use client";

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ExtractedAtom } from '../../../types/atom';
import { reviewService, ReviewAtom } from '../../../services/reviewService';
import { getCurrentUserId } from '../../../utils/auth';
import {
  RefreshCw,
  ArrowLeft,
  Target,
  X,
  Play
} from 'lucide-react';

function ReviewSessionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [atoms, setAtoms] = useState<ExtractedAtom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);

  // Convert ReviewAtom to ExtractedAtom
  const convertReviewAtomToExtractedAtom = (reviewAtom: ReviewAtom): ExtractedAtom => {
    return {
      atomId: reviewAtom.atomId || '',
      title: reviewAtom.title || 'Untitled Atom',
      content: reviewAtom.content || '',
      tags: reviewAtom.tags || [],
      source: `Note ${reviewAtom.noteId || 'Unknown'}`,
      difficulty: Math.round((reviewAtom.difficultyScore || 0.5) * 5),
      masteryLevel: Math.round((reviewAtom.easeFactor || 2.5) * 20),
      lastReviewed: reviewAtom.lastReviewDate || null,
      nextReview: reviewAtom.nextReviewDate || null,
      reviewCount: reviewAtom.reviewCount || 0
    };
  };

  // Load session data and atoms
  useEffect(() => {
    const loadSession = async () => {
      try {
        setLoading(true);
        setError(null);

        const userId = getCurrentUserId();
        const existingSessionId = searchParams.get('sessionId');

        console.log('🔍 Session page loading...');
        console.log('📋 URL search params:', searchParams.toString());
        console.log('🆔 Session ID from URL:', existingSessionId);
        console.log('👤 User ID:', userId);

        if (existingSessionId) {
          console.log('✅ Using existing session ID from URL:', existingSessionId);
          setSessionId(existingSessionId);

          // Load atoms for the existing session
          console.log('📊 Loading atoms for existing session...');
          const metadata = await reviewService.getDueReviewsWithMetadata(userId);
          console.log('📋 Metadata received:', metadata);

          if (metadata && metadata.dueAtoms.length > 0) {
            const convertedAtoms = metadata.dueAtoms.map(convertReviewAtomToExtractedAtom);
            setAtoms(convertedAtoms);
            console.log('✅ Loaded atoms for existing session:', convertedAtoms.length);
          } else {
            setAtoms([]);
            console.log('⚠️ No atoms found for existing session');
          }
        } else {
          // Start a new review session
          console.log('🚀 Starting new review session...');
          const sessionData = await reviewService.startReviewSession(userId, 20);
          setSessionId(sessionData.sessionId);
          console.log('✅ New session created:', sessionData.sessionId);

          // Load atoms from session or fallback to due atoms
          if (sessionData.atomsToReview && sessionData.atomsToReview.length > 0) {
            const convertedAtoms = (sessionData.atomsToReview as unknown as ReviewAtom[]).map((atom, index) => ({
              atomId: atom.atomId || `atom-${index}`,
              title: atom.content?.substring(0, 50) + '...' || 'Untitled Atom',
              content: atom.content || '',
              tags: atom.tags || [],
              source: `Note ${atom.noteId || 'Unknown'}`,
              difficulty: Math.round((atom.difficultyScore || 0.5) * 5),
              masteryLevel: Math.round((atom.easeFactor || 2.5) * 20),
              lastReviewed: atom.lastReviewDate || null,
              nextReview: atom.nextReviewDate || null,
              reviewCount: atom.reviewCount || 0
            }));
            setAtoms(convertedAtoms);
            console.log('✅ Loaded atoms from new session:', convertedAtoms.length);
          } else {
            console.log('📊 No atoms in session data, loading due atoms...');
            const metadata = await reviewService.getDueReviewsWithMetadata(userId);
            if (metadata && metadata.dueAtoms.length > 0) {
              const convertedAtoms = metadata.dueAtoms.map(convertReviewAtomToExtractedAtom);
              setAtoms(convertedAtoms);
              console.log('✅ Loaded due atoms as fallback:', convertedAtoms.length);
            } else {
              setAtoms([]);
              console.log('⚠️ No due atoms available');
            }
          }
        }
      } catch (err) {
        console.error('❌ Error loading review session:', err);
        setError('Failed to load review session. Please try again.');
      } finally {
        setLoading(false);
        console.log('🏁 Session loading completed');
      }
    };

    loadSession();
  }, [searchParams]);

  const handleStartReview = useCallback(() => {
    console.log('🎯 Starting review session...');
    console.log('📊 Atoms available:', atoms.length);
    console.log('🆔 Session ID:', sessionId);

    if (atoms.length > 0 && sessionId) {
      // Navigate to Level 1 with the first atom
      const firstAtom = atoms[0];
      const level1Url = `/review/session/level1?sessionId=${sessionId}&atomId=${firstAtom.atomId}`;
      console.log('🔗 Navigating to Level 1:', level1Url);
      console.log('🎯 First atom:', firstAtom);

      router.push(level1Url);
    } else {
      console.log('❌ Cannot start review - missing atoms or session ID');
      console.log('📊 Atoms:', atoms.length);
      console.log('🆔 Session ID:', sessionId);
    }
  }, [atoms, sessionId, router]);

  // Auto-redirect to Level 1 if we have atoms and session ID
  useEffect(() => {
    if (!loading && !error && atoms.length > 0 && sessionId) {
      console.log('🔄 Auto-redirecting to Level 1...');
      handleStartReview();
    }
  }, [loading, error, atoms.length, sessionId, handleStartReview]);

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

  // Session overview - show atoms and start button
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-4">
              <button
                onClick={handleBackToReview}
                className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-[var(--foreground)]">Review Session</h1>
                <p className="text-[var(--foreground-secondary)]">
                  {atoms.length} atoms ready for review
                </p>
              </div>
            </div>
            <button
              onClick={handleStartReview}
              className="bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium py-3 px-6 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-lg hover:shadow-xl"
            >
              <Play className="w-5 h-5" />
              <span>Start Review</span>
            </button>
          </div>

          {/* Session Info */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4">
              <div className="text-2xl font-bold text-emerald-500">{atoms.length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Atoms to Review</div>
            </div>
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4">
              <div className="text-2xl font-bold text-blue-500">3</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Levels per Atom</div>
            </div>
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4">
              <div className="text-2xl font-bold text-purple-500">
                {Math.round(atoms.length * 2.5)}
              </div>
              <div className="text-sm text-[var(--foreground-secondary)]">Est. Minutes</div>
            </div>
          </div>

          {/* Atoms List */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6">
            <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4">Atoms in This Session</h2>
            <div className="space-y-3">
              {atoms.slice(0, 5).map((atom, index) => (
                <div key={atom.atomId} className="flex items-center space-x-3 p-3 bg-[var(--background)] rounded-md">
                  <div className="w-8 h-8 bg-[var(--primary)] text-white rounded-full flex items-center justify-center text-sm font-medium">
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium text-[var(--foreground)]">{atom.title}</div>
                    <div className="text-sm text-[var(--foreground-secondary)]">{atom.source}</div>
                  </div>
                  <div className="text-xs text-[var(--foreground-secondary)]">
                    Difficulty: {atom.difficulty}/5
                  </div>
                </div>
              ))}
              {atoms.length > 5 && (
                <div className="text-center text-[var(--foreground-secondary)] text-sm py-2">
                  ... and {atoms.length - 5} more atoms
                </div>
              )}
            </div>
          </div>
        </div>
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