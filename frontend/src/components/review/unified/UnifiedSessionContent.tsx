'use client';

'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Brain, RefreshCw } from 'lucide-react';
import { level1ApiService } from '@/services/level1ApiService';

interface UnifiedSessionState {
  sessionId: string | null;
  atoms: Array<{
    atomId: string;
    title: string;
    content: string;
    reviewLevel: number;
  }>;
  currentAtomIndex: number;
  loading: boolean;
  error: string | null;
}

function UnifiedSessionContentInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initializationRef = useRef(false);

  const [state, setState] = useState<UnifiedSessionState>({
    sessionId: null,
    atoms: [],
    currentAtomIndex: 0,
    loading: true,
    error: null
  });

  // Initialize unified session and load atoms
  useEffect(() => {
    if (initializationRef.current) return;
    initializationRef.current = true;

    const initializeUnifiedSession = async () => {
      try {
        const sessionId = searchParams.get('sessionId');
        if (!sessionId) {
          setState(prev => ({
            ...prev,
            error: 'No session ID provided',
            loading: false
          }));
          return;
        }

        console.log('🚀 Initializing unified session orchestrator:', sessionId);

        // Load session data from Level 1 service (it handles mixed-level sessions)
        const sessionData = await level1ApiService.getSession(sessionId);

        if (!sessionData || !sessionData.atomsToReview) {
          setState(prev => ({
            ...prev,
            error: 'No atoms found in session',
            loading: false
          }));
          return;
        }

        // Convert session atoms to unified format
        const unifiedAtoms = sessionData.atomsToReview.map((atom: {
          atomId: string;
          title?: string;
          content?: string;
          currentLevel?: number;
        }) => ({
          atomId: atom.atomId,
          title: atom.title || atom.content?.substring(0, 50) + '...' || 'Untitled Atom',
          content: atom.content || '',
          reviewLevel: atom.currentLevel || 1 // Use currentLevel from backend
        }));

        setState(prev => ({
          ...prev,
          sessionId,
          atoms: unifiedAtoms,
          loading: false,
          error: null
        }));

        console.log('✅ Unified session initialized with atoms:', unifiedAtoms);

      } catch (err) {
        console.error('❌ Error initializing unified session:', err);
        setState(prev => ({
          ...prev,
          error: 'Failed to load session',
          loading: false
        }));
      }
    };

    initializeUnifiedSession();
  }, [searchParams]);

  // Smart routing function
  const routeToLevel = useCallback((atom: typeof state.atoms[0]) => {
    const level = atom.reviewLevel;

    console.log(`🎯 Routing atom "${atom.title}" to Level ${level}`);

    switch (level) {
      case 1:
        // Level 1 handles its own session management
        router.push(`/review/session/level1?sessionId=${state.sessionId}`);
        break;
      case 2:
        // Level 2 needs specific atom ID
        router.push(`/review/session/level2?sessionId=${state.sessionId}&atomId=${atom.atomId}`);
        break;
      case 3:
        // Level 3 needs specific atom ID (placeholder for future)
        router.push(`/review/session/level3?sessionId=${state.sessionId}&atomId=${atom.atomId}`);
        break;
      default:
        console.error('❌ Unknown review level:', level);
        setState(prev => ({
          ...prev,
          error: `Unknown review level: ${level}`
        }));
    }
  }, [router, state.sessionId]);

  // Auto-route to appropriate level when session is ready
  useEffect(() => {
    if (state.sessionId && state.atoms.length > 0 && !state.loading && !state.error) {
      const currentAtom = state.atoms[state.currentAtomIndex];
      if (currentAtom) {
        routeToLevel(currentAtom);
      }
    }
  }, [state.sessionId, state.atoms, state.currentAtomIndex, state.loading, state.error, routeToLevel]);



  const handleBackToReview = () => {
    router.push('/review');
  };

  // Loading state
  if (state.loading) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <Brain className="w-8 h-8 text-[var(--primary)]" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">Loading unified session...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (state.error) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Brain className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            Session Error
          </h3>
          <p className="text-[var(--foreground-secondary)] mb-6">
            {state.error}
          </p>
          <button
            onClick={handleBackToReview}
            className="w-full px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // No atoms state
  if (!state.atoms || state.atoms.length === 0) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Brain className="w-8 h-8 text-blue-600" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            No Atoms to Review
          </h3>
          <p className="text-[var(--foreground-secondary)] mb-6">
            There are no atoms available for review in this session.
          </p>
          <button
            onClick={handleBackToReview}
            className="w-full px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Get current atom
  const currentAtom = state.atoms[state.currentAtomIndex];
  if (!currentAtom) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
          <p className="text-[var(--muted)]">Loading atom...</p>
        </div>
      </div>
    );
  }

  // Show routing progress
  const currentLevel = currentAtom.reviewLevel || 1;

  return (
    <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
          <Brain className="w-8 h-8 text-[var(--primary)]" />
        </div>
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
          Starting Level {currentLevel} Review
        </h3>
        <p className="text-[var(--foreground-secondary)] mb-2">
          Routing to: {currentAtom.title}
        </p>
        <div className="text-sm text-[var(--muted)]">
          Session: {state.sessionId}
        </div>
      </div>
    </div>
  );
}

// Export the main component without provider wrapper
// The provider will be handled at the page level if needed
export function UnifiedSessionContent() {
  return <UnifiedSessionContentInner />;
}
