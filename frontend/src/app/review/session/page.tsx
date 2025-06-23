"use client";

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ExtractedAtom } from '../../../types/atom';
import { reviewService, ReviewAtom } from '../../../services/reviewService';
import { getCurrentUserId } from '../../../utils/auth';

// Import session components
import SessionLoader from '@/components/review/session/SessionLoader';
import SessionError from '@/components/review/session/SessionError';
import NoAtomsState from '@/components/review/session/NoAtomsState';
import SessionHeader from '@/components/review/session/SessionHeader';
import SessionStats from '@/components/review/session/SessionStats';
import AtomsList from '@/components/review/session/AtomsList';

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
      nextReview: null, // Using priority-based algorithm instead of fixed dates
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
              nextReview: null, // Using priority-based algorithm instead of fixed dates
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
    return <SessionLoader />;
  }

  // Error state
  if (error) {
    return <SessionError error={error} />;
  }

  // No atoms state
  if (atoms.length === 0) {
    return <NoAtomsState onBackToReview={handleBackToReview} />;
  }

  // Session overview - show atoms and start button
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <SessionHeader
            atomsCount={atoms.length}
            onBackToReview={handleBackToReview}
            onStartReview={handleStartReview}
          />

          {/* Session Info */}
          <SessionStats atomsCount={atoms.length} />

          {/* Atoms List */}
          <AtomsList atoms={atoms} />
        </div>
      </main>
    </div>
  );


}

export default function ReviewSessionPage() {
  return (
    <Suspense fallback={<SessionLoader />}>
      <ReviewSessionContent />
    </Suspense>
  );
}