'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Brain, ArrowRight, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { unifiedReviewService, AtomProgression } from '@/services/unifiedReviewService';
import { getCurrentUserId } from '@/utils/auth';

interface UnifiedAtom {
  atomId: string;
  title: string;
  content: string;
  currentReviewLevel: number;
  progressionStatus: string;
  canProgress: boolean;
  progression?: AtomProgression;
}

interface UnifiedSessionState {
  sessionId: string | null;
  atoms: UnifiedAtom[];
  currentAtomIndex: number;
  loading: boolean;
  error: string | null;
  sessionStats: {
    totalAtoms: number;
    level1Atoms: number;
    level2Atoms: number;
    level3Atoms: number;
    completedAtoms: number;
  } | null;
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
    error: null,
    sessionStats: null
  });

  // Initialize unified session and load atoms
  useEffect(() => {
    if (initializationRef.current) return;
    initializationRef.current = true;

    const initializeUnifiedSession = async () => {
      try {
        const sessionId = searchParams.get('sessionId');
        const userId = getCurrentUserId();

        if (!sessionId) {
          setState(prev => ({
            ...prev,
            error: 'No session ID provided',
            loading: false
          }));
          return;
        }

        console.log('🚀 Initializing unified session with progression system:', sessionId);

        // Try to get existing session first, then create new one if needed
        let sessionData;
        try {
          // Try to retrieve existing session
          console.log('🔍 Attempting to retrieve existing unified session:', sessionId);
          sessionData = await unifiedReviewService.getUnifiedSession(sessionId);
          console.log('✅ Retrieved existing unified session:', sessionData.sessionId);
        } catch (error) {
          console.log('⚠️ Session not found, creating new unified session. Error:', error);
          // Create new session if not found
          try {
            sessionData = await unifiedReviewService.startUnifiedSession(userId, 20);
            console.log('✅ Created new unified session:', sessionData.sessionId);
            // Update the URL with the new session ID
            const newUrl = `/review/session/unified?sessionId=${sessionData.sessionId}`;
            window.history.replaceState({}, '', newUrl);
          } catch (createError) {
            console.error('❌ Failed to create new unified session:', createError);
            throw createError;
          }
        }

        if (!sessionData || !sessionData.atoms || sessionData.atoms.length === 0) {
          setState(prev => ({
            ...prev,
            error: 'No atoms found for review',
            loading: false
          }));
          return;
        }

        // Get detailed progression for each atom
        const atomsWithProgression = await Promise.all(
          sessionData.atoms.map(async (atom) => {
            try {
              const progression = await unifiedReviewService.getAtomProgression(atom.atomId);
              return {
                atomId: atom.atomId,
                title: atom.title,
                content: atom.content,
                currentReviewLevel: progression.currentReviewLevel,
                progressionStatus: progression.progressionStatus,
                canProgress: progression.canProgress,
                progression
              };
            } catch (err) {
              console.warn(`Failed to get progression for atom ${atom.atomId}:`, err);
              return {
                atomId: atom.atomId,
                title: atom.title,
                content: atom.content,
                currentReviewLevel: atom.currentReviewLevel,
                progressionStatus: atom.progressionStatus,
                canProgress: false,
                progression: undefined
              };
            }
          })
        );

        // Calculate session stats
        const sessionStats = {
          totalAtoms: atomsWithProgression.length,
          level1Atoms: atomsWithProgression.filter(a => a.currentReviewLevel === 1).length,
          level2Atoms: atomsWithProgression.filter(a => a.currentReviewLevel === 2).length,
          level3Atoms: atomsWithProgression.filter(a => a.currentReviewLevel === 3).length,
          completedAtoms: atomsWithProgression.filter(a => a.progressionStatus === 'AllLevelsCompleted').length
        };

        setState(prev => ({
          ...prev,
          sessionId: sessionData.sessionId,
          atoms: atomsWithProgression,
          sessionStats,
          loading: false,
          error: null
        }));

        console.log('✅ Unified session initialized with progression data:', {
          atoms: atomsWithProgression.length,
          stats: sessionStats
        });

      } catch (err) {
        console.error('❌ Error initializing unified session:', err);
        setState(prev => ({
          ...prev,
          error: 'Failed to load session with progression data',
          loading: false
        }));
      }
    };

    initializeUnifiedSession();
  }, [searchParams]);

  // Smart routing function with progression awareness - routes to existing level-specific components
  const routeToLevel = useCallback((atom: UnifiedAtom) => {
    const level = atom.currentReviewLevel;
    const status = atom.progressionStatus;

    console.log(`🎯 Smart routing atom "${atom.title}" to Level ${level} (Status: ${status})`);

    // Check if atom can progress
    if (!atom.canProgress) {
      if (status === 'WaitingForRetry') {
        setState(prev => ({
          ...prev,
          error: `Atom "${atom.title}" is waiting for retry at Level ${level}. Please try again later.`
        }));
        return;
      } else if (status === 'AllLevelsCompleted') {
        setState(prev => ({
          ...prev,
          error: `Atom "${atom.title}" has been mastered at all levels!`
        }));
        return;
      }
    }

    // Smart route to appropriate level-specific component with unified session ID
    switch (level) {
      case 1:
        router.push(`/review/session/level1?sessionId=${state.sessionId}&atomId=${atom.atomId}&unified=true`);
        break;
      case 2:
        router.push(`/review/session/level2?sessionId=${state.sessionId}&atomId=${atom.atomId}&unified=true`);
        break;
      case 3:
        router.push(`/review/session/level3?sessionId=${state.sessionId}&atomId=${atom.atomId}&unified=true`);
        break;
      default:
        console.error('❌ Unknown review level:', level);
        setState(prev => ({
          ...prev,
          error: `Unknown review level: ${level}`
        }));
    }
  }, [router, state.sessionId]);

  // Show session overview instead of auto-routing
  const handleStartReview = useCallback(() => {
    if (state.atoms.length > 0) {
      const currentAtom = state.atoms[state.currentAtomIndex];
      if (currentAtom) {
        routeToLevel(currentAtom);
      }
    }
  }, [state.atoms, state.currentAtomIndex, routeToLevel]);

  const handleAtomSelect = useCallback((atomIndex: number) => {
    const atom = state.atoms[atomIndex];
    if (atom && atom.canProgress) {
      setState(prev => ({ ...prev, currentAtomIndex: atomIndex }));
      routeToLevel(atom);
    }
  }, [state.atoms, routeToLevel]);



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

  // Show session overview with level progression
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-[var(--foreground)] mb-2">
                Multi-Level Review Session
              </h1>
              <p className="text-[var(--foreground-secondary)]">
                Atoms are automatically routed to their appropriate review level
              </p>
            </div>
            <button
              onClick={handleBackToReview}
              className="px-4 py-2 text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors"
            >
              ← Back to Review
            </button>
          </div>

          {/* Session Stats */}
          {state.sessionStats && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
              <div className="bg-[var(--background)] p-4 rounded-lg border border-[var(--border)]">
                <div className="text-2xl font-bold text-[var(--primary)]">{state.sessionStats.totalAtoms}</div>
                <div className="text-sm text-[var(--foreground-secondary)]">Total Atoms</div>
              </div>
              <div className="bg-[var(--background)] p-4 rounded-lg border border-[var(--border)]">
                <div className="text-2xl font-bold text-green-600">{state.sessionStats.level1Atoms}</div>
                <div className="text-sm text-[var(--foreground-secondary)]">Level 1</div>
              </div>
              <div className="bg-[var(--background)] p-4 rounded-lg border border-[var(--border)]">
                <div className="text-2xl font-bold text-blue-600">{state.sessionStats.level2Atoms}</div>
                <div className="text-sm text-[var(--foreground-secondary)]">Level 2</div>
              </div>
              <div className="bg-[var(--background)] p-4 rounded-lg border border-[var(--border)]">
                <div className="text-2xl font-bold text-purple-600">{state.sessionStats.level3Atoms}</div>
                <div className="text-sm text-[var(--foreground-secondary)]">Level 3</div>
              </div>
              <div className="bg-[var(--background)] p-4 rounded-lg border border-[var(--border)]">
                <div className="text-2xl font-bold text-[var(--success)]">{state.sessionStats.completedAtoms}</div>
                <div className="text-sm text-[var(--foreground-secondary)]">Completed</div>
              </div>
            </div>
          )}

          {/* Start Review Button */}
          <div className="text-center mb-8">
            <button
              onClick={handleStartReview}
              className="px-8 py-4 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors font-semibold text-lg"
            >
              Start Review Session
            </button>
          </div>

          {/* Atoms List with Level Indicators */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-[var(--foreground)] mb-4">
              Atoms in This Session
            </h2>
            {state.atoms.map((atom, index) => (
              <div
                key={atom.atomId}
                className={`p-4 bg-[var(--background)] rounded-lg border border-[var(--border)] cursor-pointer hover:border-[var(--primary)] transition-colors ${
                  !atom.canProgress ? 'opacity-50 cursor-not-allowed' : ''
                }`}
                onClick={() => atom.canProgress && handleAtomSelect(index)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="font-medium text-[var(--foreground)] mb-1">
                      {atom.title}
                    </h3>
                    <p className="text-sm text-[var(--foreground-secondary)] line-clamp-2">
                      {atom.content.substring(0, 100)}...
                    </p>
                  </div>
                  <div className="flex items-center space-x-3 ml-4">
                    {/* Level Badge */}
                    <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                      atom.currentReviewLevel === 1 ? 'bg-green-100 text-green-800' :
                      atom.currentReviewLevel === 2 ? 'bg-blue-100 text-blue-800' :
                      'bg-purple-100 text-purple-800'
                    }`}>
                      Level {atom.currentReviewLevel}
                    </div>

                    {/* Status Icon */}
                    {atom.progressionStatus === 'ReadyForReview' && atom.canProgress && (
                      <ArrowRight className="w-5 h-5 text-[var(--primary)]" />
                    )}
                    {atom.progressionStatus === 'AllLevelsCompleted' && (
                      <CheckCircle className="w-5 h-5 text-[var(--success)]" />
                    )}
                    {atom.progressionStatus === 'WaitingForRetry' && (
                      <Clock className="w-5 h-5 text-orange-500" />
                    )}
                    {!atom.canProgress && atom.progressionStatus !== 'AllLevelsCompleted' && (
                      <AlertCircle className="w-5 h-5 text-red-500" />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

// Export the main component without provider wrapper
// The provider will be handled at the page level if needed
export function UnifiedSessionContent() {
  return <UnifiedSessionContentInner />;
}
