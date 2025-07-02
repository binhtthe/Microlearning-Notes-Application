'use client';

import React, { useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, X, Trophy, Crown } from 'lucide-react';
import { useLevel3Session } from '@/hooks/useLevel3Session';
import { useUnifiedLevelSession } from '@/hooks/useUnifiedLevelSession';
import { Level3SessionHeader } from './Level3SessionHeader';
import { Level3QuestionDisplay } from './Level3QuestionDisplay';
import { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
import AtomFailureChoice from '@/components/review/AtomFailureChoice';

export function Level3SessionContent() {
  const searchParams = useSearchParams();

  // Check if this is part of a unified session
  const isUnifiedSession = searchParams.get('unified') === 'true';
  const sessionId = searchParams.get('sessionId');
  const atomId = searchParams.get('atomId');

  console.log('🎯 Level3SessionContent initialized:', {
    isUnifiedSession,
    sessionId,
    atomId
  });

  // Use different hooks based on session type
  const regularLevel3Session = useLevel3Session();
  const unifiedLevelSession = useUnifiedLevelSession();

  // Choose which session to use based on context
  const { state, actions } = isUnifiedSession ? {
    // For unified sessions, create a bridge to use Level 3 functionality
    state: {
      ...regularLevel3Session.state,
      // Override with unified session data when available
      sessionId: unifiedLevelSession.state.sessionId,
      sessionData: unifiedLevelSession.state.sessionId ? {
        sessionId: unifiedLevelSession.state.sessionId,
        atomsToReview: unifiedLevelSession.state.atomData ? [unifiedLevelSession.state.atomData] : []
      } : null,
      currentAtom: unifiedLevelSession.state.atomData ? {
        atomId: unifiedLevelSession.state.atomData.atomId,
        title: unifiedLevelSession.state.atomData.title,
        content: unifiedLevelSession.state.atomData.content,
        level3Status: unifiedLevelSession.state.atomData.progressionStatus,
        currentLevel: unifiedLevelSession.state.atomData.currentReviewLevel,
        maxLevel: 3,
        keyConcepts: [],
        lastLevel3Score: undefined,
        level3CompletionDate: undefined
      } : null,
      currentQuestion: unifiedLevelSession.state.currentQuestion ? {
        question: {
          questionId: 'unified-question',
          atomId: unifiedLevelSession.state.atomData?.atomId || '',
          questionType: 'scenario',
          scenario: unifiedLevelSession.state.currentQuestion.questionText,
          task: 'Provide a comprehensive response demonstrating your understanding and application of the concept.',
          constraints: ['Minimum 100 words', 'Maximum 2000 characters', 'Include practical examples'],
          expectedOutput: 'A detailed response showing mastery-level understanding',
          evaluationCriteria: [
            { criterion: 'Understanding', description: 'Demonstrates clear comprehension', maxPoints: 25, weight: 0.3 },
            { criterion: 'Application', description: 'Shows practical application', maxPoints: 25, weight: 0.3 },
            { criterion: 'Analysis', description: 'Provides thoughtful analysis', maxPoints: 25, weight: 0.2 },
            { criterion: 'Communication', description: 'Clear and effective communication', maxPoints: 25, weight: 0.2 }
          ],
          difficultyLevel: 'advanced',
          estimatedTimeMinutes: 15,
          hints: unifiedLevelSession.state.currentQuestion.hint ? [unifiedLevelSession.state.currentQuestion.hint] : [],
          usedContext: undefined
        },
        atomId: unifiedLevelSession.state.atomData?.atomId || '',
        atomTitle: unifiedLevelSession.state.atomData?.title || '',
        atomContent: unifiedLevelSession.state.atomData?.content || '',
        context: {
          combinedContext: unifiedLevelSession.state.atomData?.content || '',
          sources: [],
          relevanceScore: 1.0
        },
        showHint: false,
        guidance: unifiedLevelSession.state.currentQuestion.explanation || '',
        metadata: {
          source: 'unified_session',
          generatedAt: new Date().toISOString()
        }
      } : null,
      hasAnswered: unifiedLevelSession.state.hasAnswered,
      feedback: unifiedLevelSession.state.feedback ? {
        isCorrect: unifiedLevelSession.state.hasCorrectAnswer,
        score: unifiedLevelSession.state.hasCorrectAnswer ? 85 : 55,
        feedback: unifiedLevelSession.state.feedback,
        detailedFeedback: unifiedLevelSession.state.feedback,
        evaluationLevel: unifiedLevelSession.state.hasCorrectAnswer ? 'proficient' : 'developing',
        criterionScores: [
          { criterion: 'Understanding', score: unifiedLevelSession.state.hasCorrectAnswer ? 22 : 15, maxScore: 25, feedback: 'Good comprehension shown' },
          { criterion: 'Application', score: unifiedLevelSession.state.hasCorrectAnswer ? 21 : 14, maxScore: 25, feedback: 'Practical application demonstrated' },
          { criterion: 'Analysis', score: unifiedLevelSession.state.hasCorrectAnswer ? 20 : 13, maxScore: 25, feedback: 'Analytical thinking evident' },
          { criterion: 'Communication', score: unifiedLevelSession.state.hasCorrectAnswer ? 22 : 13, maxScore: 25, feedback: 'Clear communication' }
        ],
        nextAction: unifiedLevelSession.state.hasCorrectAnswer ? 'mastery_achieved' : 'needs_improvement',
        hasAchievedMastery: unifiedLevelSession.state.hasCorrectAnswer,
        conceptualUnderstanding: unifiedLevelSession.state.hasCorrectAnswer ? 0.85 : 0.55,
        applicationSkill: unifiedLevelSession.state.hasCorrectAnswer ? 0.80 : 0.50,
        practicalRelevance: unifiedLevelSession.state.hasCorrectAnswer ? 0.90 : 0.60,
        confidenceScore: unifiedLevelSession.state.hasCorrectAnswer ? 0.85 : 0.55,
        performance: {
          overallAccuracy: unifiedLevelSession.state.hasCorrectAnswer ? 0.85 : 0.55,
          averageScore: unifiedLevelSession.state.hasCorrectAnswer ? 85 : 55,
          totalTimeSpent: 5000,
          averageTimePerQuestion: 5000,
          conceptualMastery: unifiedLevelSession.state.hasCorrectAnswer ? 0.85 : 0.55,
          applicationSkill: unifiedLevelSession.state.hasCorrectAnswer ? 0.80 : 0.50,
          practicalRelevance: unifiedLevelSession.state.hasCorrectAnswer ? 0.90 : 0.60
        },
        reviewIntervalDescription: unifiedLevelSession.state.hasCorrectAnswer ? 'Mastery achieved' : 'Needs improvement'
      } : null,
      isLoading: unifiedLevelSession.state.isLoading,
      error: unifiedLevelSession.state.error
    },
    actions: {
      ...regularLevel3Session.actions,
      initializeSession: async (sessionId?: string) => {
        if (sessionId && atomId) {
          await unifiedLevelSession.initializeUnifiedLevelSession(sessionId, atomId, 3);
        }
        return sessionId || '';
      },
      loadQuestion: async () => {
        // For unified sessions, use the unified hook
        await unifiedLevelSession.getNextQuestion();
      },
      submitResponse: async () => {
        // For unified sessions, the Level3QuestionDisplay component will handle the submission
        // through the onSubmitResponse prop, so this function should not be called
        console.warn('Regular submitResponse called in unified session - this should not happen');
      },
      handleBackToReview: () => {
        unifiedLevelSession.backToUnifiedSession();
      }
    }
  } : regularLevel3Session;

  const initializationRef = useRef(false);

  // Initialize session on mount
  useEffect(() => {
    if (initializationRef.current) return;
    initializationRef.current = true;

    if (!sessionId || !atomId) {
      console.error('❌ Missing sessionId or atomId in URL:', { sessionId, atomId });
      unifiedLevelSession.updateState({
        error: 'Session ID hoặc Atom ID không tồn tại. Vui lòng quay lại và thử lại.',
        isLoading: false
      });
      return;
    }

    console.log('🚀 Initializing Level 3 session:', { sessionId, atomId, isUnifiedSession });

    if (isUnifiedSession) {
      // For unified sessions, initialize the unified session hook
      console.log('🔗 Initializing unified Level 3 session');
      unifiedLevelSession.initializeUnifiedLevelSession(sessionId, atomId, 3).then(() => {
        console.log('✅ UnifiedLevelSession state after init:', unifiedLevelSession.state);
        if (!unifiedLevelSession.state.error) {
          console.log('✅ Unified Level 3 session initialized, now getting question');
          unifiedLevelSession.getNextQuestion().then(() => {
            console.log('✅ getNextQuestion called successfully');
          }).catch((err) => {
            console.error('❌ Error in getNextQuestion:', err);
          });
        } else {
          console.error('❌ Error after unified session init:', unifiedLevelSession.state.error);
        }
      }).catch((error) => {
        console.error('❌ Failed to initialize unified Level 3 session:', error);
        unifiedLevelSession.updateState({
          error: 'Không thể khởi tạo phiên Level 3. Vui lòng thử lại.',
          isLoading: false
        });
      });
    } else {
      // For regular Level 3 sessions, use the regular hook
      console.log('🔗 Initializing regular Level 3 session');
      regularLevel3Session.actions.initializeSession(sessionId).then((initializedSessionId) => {
        console.log('✅ Level 3 session initialized, now loading question for atom:', atomId);
        // Load question for the specific atom
        regularLevel3Session.actions.loadQuestion(atomId, initializedSessionId);
      }).catch((error) => {
        console.error('❌ Failed to initialize Level 3 session:', error);
      });
    }
  }, [searchParams, actions, isUnifiedSession, sessionId, atomId, unifiedLevelSession, regularLevel3Session.actions]);

  // New: Only call getNextQuestion when unifiedLevelSession.state.sessionId and atomId are both set
  useEffect(() => {
    if (!isUnifiedSession) return;
    const sid = unifiedLevelSession.state.sessionId;
    const aid = unifiedLevelSession.state.atomId;
    if (sid && aid) {
      // Only call if currentQuestion is not set and not loading
      if (!unifiedLevelSession.state.currentQuestion && !unifiedLevelSession.state.isLoading) {
        console.log('[Level3Unified] Calling getNextQuestion after state is ready:', { sid, aid });
        unifiedLevelSession.getNextQuestion().then(() => {
          console.log('[Level3Unified] getNextQuestion finished');
        });
      }
    } else {
      console.log('[Level3Unified] Waiting for state.sessionId and atomId to be set:', { sid, aid });
    }
  }, [isUnifiedSession, unifiedLevelSession.state.sessionId, unifiedLevelSession.state.atomId, unifiedLevelSession.state.currentQuestion, unifiedLevelSession.state.isLoading]);

  // Fallback: If currentQuestion is still null after init, try to get question again
  useEffect(() => {
    // Helper to get atomId for both session types
    let fallbackAtomId: string | null = null;
    if (isUnifiedSession && (state as any).atomData) {
      fallbackAtomId = (state as any).atomData?.atomId || null;
    } else if (!isUnifiedSession && (state as any).currentAtom) {
      fallbackAtomId = (state as any).currentAtom?.atomId || null;
    }
    if (isUnifiedSession && state.sessionId && fallbackAtomId && !state.currentQuestion && !state.isLoading && !state.error) {
      console.warn('[Fallback] currentQuestion is null after init, retrying getNextQuestion');
      unifiedLevelSession.getNextQuestion().then(() => {
        console.log('[Fallback] getNextQuestion called successfully');
      }).catch((err) => {
        console.error('[Fallback] Error in getNextQuestion:', err);
      });
    }
  }, [isUnifiedSession, state.sessionId, state.currentQuestion, state.isLoading, state.error, state, unifiedLevelSession]);

  // Loading state
  if (state.isLoading && !state.sessionData) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">Loading Level 3 session...</p>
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
            <X className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            Error Loading Level 3
          </h3>
          <p className="text-[var(--foreground-secondary)] mb-6">
            {state.error}
          </p>
          <button
            onClick={actions.handleBackToReview}
            className="px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // No session data
  if (!state.sessionData || !state.currentAtom) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-8 h-8 text-yellow-600" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            No Session Data
          </h3>
          <p className="text-[var(--foreground-secondary)] mb-6">
            Unable to load Level 3 session data. Please try starting a new session.
          </p>
          <button
            onClick={actions.handleBackToReview}
            className="px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Session complete
  if (state.sessionComplete) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-gradient-to-r from-yellow-100 to-orange-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Crown className="w-8 h-8 text-yellow-600" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            Level 3 Complete!
          </h3>
          <p className="text-[var(--foreground-secondary)] mb-6">
            You&apos;ve completed your Level 3 review session. Excellent work on reaching mastery level!
          </p>
          <button
            onClick={actions.handleBackToReview}
            className="px-6 py-3 bg-gradient-to-r from-pink-500 to-purple-500 text-white rounded-lg hover:from-pink-600 hover:to-purple-600 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Get current atom index for regular sessions
  const currentAtomIndex = state.sessionData ?
    state.sessionData.atomsToReview.findIndex(
      (atom: { atomId: string }) => atom.atomId === state.currentAtom?.atomId
    ) : 0;


  // Main session interface (regular Level 3 sessions)
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Header */}
      <Level3SessionHeader
        atomIndex={currentAtomIndex}
        totalAtoms={state.sessionData?.atomsToReview.length || 1}
        currentAtom={state.currentAtom}
        sessionId={state.sessionId || undefined}
        atomTitle={state.currentAtom?.title}
        isUnified={isUnifiedSession}
        onBackToReview={actions.handleBackToReview}
        onBackToUnified={isUnifiedSession ? unifiedLevelSession.backToUnifiedSession : undefined}
        onEndSession={actions.handleSessionComplete}
      />

      {/* Main Content */}
      <div className="min-h-[calc(100vh-200px)]">
        {/* Main Question Area */}
        <div className="w-full overflow-y-auto">
          <div className="max-w-7xl mx-auto p-6">
            {state.showFailureChoice && state.currentAtomForChoice ? (
              // Show failure choice (like Level 1 and Level 2)
              <AtomFailureChoice
                atom={{
                  ...state.currentAtomForChoice,
                  reviewCount: 1, // Level 3 is single-attempt only
                  tags: state.currentAtomForChoice.keyConcepts || []
                }}
                onChoice={actions.handleFailureChoice}
                onBackToReview={actions.handleBackToReview}
                level={3}
                atomIndex={0} // Single atom progression
                totalAtoms={1} // Single atom progression
                hasNextAtom={false} // Single atom progression
              />
            ) : !state.currentQuestion ? (
              // Loading question
              <div className="flex items-center justify-center min-h-[400px]">
                <div className="text-center">
                  <div className="w-16 h-16 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <Trophy className="w-8 h-8 text-white" />
                  </div>
                  <p className="text-[var(--foreground-secondary)]">Loading Level 3 question...</p>
                </div>
              </div>
            ) : state.showFeedback && state.feedback ? (
              // Show feedback
              <Level3FeedbackDisplay
                feedback={state.feedback}
                onNext={actions.handleNext}
                isLoading={state.isLoading}
              />
            ) : (
              // Show question
              <Level3QuestionDisplay
                question={state.currentQuestion}
                currentAtom={state.currentAtom}
                userResponse={state.userResponse}
                onResponseChange={actions.handleResponseChange}
                onSubmit={actions.submitResponse}
                onSubmitResponse={isUnifiedSession ? async (userAnswer: string, responseTimeMs: number) => {
                  const result = await unifiedLevelSession.submitResponse(userAnswer, responseTimeMs, false);
                  // Transform the result to match the expected type
                  return {
                    isCorrect: result?.isCorrect || false,
                    score: result?.score || 0,
                    feedback: result?.feedback || 'Response submitted'
                  };
                } : undefined}
                isSubmitting={state.isSubmitting}
                showContentPreview={state.showContentPreview}
                contentPreviewTimeLeft={state.contentPreviewTimeLeft}
                canStartTyping={state.canStartTyping}
                previewPhase={state.previewPhase}
                isUnified={isUnifiedSession}
                config={{
                  previewDurationSeconds: 8,
                  waitDurationSeconds: 3,
                  showProgressBar: true,
                  allowSkipPreview: false,
                  allowSkipWait: false,
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
