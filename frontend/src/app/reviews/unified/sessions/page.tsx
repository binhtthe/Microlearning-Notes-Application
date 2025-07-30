'use client';

import React, { Suspense } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams, useRouter } from 'next/navigation';
import { Brain, ArrowLeft, CheckCircle, XCircle, ArrowRight, Pause, SkipForward, Flag, RefreshCw } from 'lucide-react';
import { useUnifiedSession } from '@/hooks/useUnifiedSession';
import { QuestionTypeSidebar, QuestionContentRenderer } from '@/components/review/level1';
import { Level2SessionOrchestrator } from '@/components/review/level2';
import { Level3SessionOrchestrator } from '@/components/review/level3';
import CompletionChoice from '@/components/review/CompletionChoice';
import SkipAtomConfirmation from '@/components/review/SkipAtomConfirmation';
import SkipLoadingOverlay from '@/components/review/SkipLoadingOverlay';
import ReportPopup from '@/components/review/ReportPopup';
import { NotificationSystem, useNotifications } from '@/components/notes/NotificationSystem';
import SegmentedProgressBar from '@/components/review/SegmentedProgressBar';
import { QuestionType } from '@/types/unifiedReviewSession';
import { SubmitReportRequest, SubmitReportResponse } from '@/types/report';
import reportService from '@/services/reportService';






function UnifiedSessionPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const sessionId = searchParams.get('sessionId') || undefined;

  // Use the unified session hook - native state management
  const {
    status,
    currentAtomIndex,
    currentAtom,
    currentQuestion,
    userAnswer,
    hasAnswered,
    isSubmitting,
    isLoading,
    isSwappingQuestion,
    isPausing,
    questionSwapCount,
    feedback,
    sessionMetrics,
    error,
    selectedAnswer,
    showFlashcardBack,
    isWaitingForQuestionTypeSelection,
    selectedDifficulty,
    showDifficultySelection,
    pendingProgression,
    currentAction,
    allAtoms,
    sessionType,
    noteId,
    submitAnswer,
    handleFlashcardAnswer,
    setUserAnswer,
    setSelectedAnswer,
    setShowFlashcardBack,
    generateLevel1Question,
    generateLevel2Question,
    generateLevel3Question,
    swapLevel3Question,
    selectDifficulty,
    showLevel3DifficultySelection,
    continueAfterSuccess,
    getCurrentAttemptNumber,
    getMaxAttempts,
    continueToNextAtom,
    pauseSession,
    resetCurrentAction,
    skipAtom
  } = useUnifiedSession(sessionId);

  // Question type selection state
  const [selectedQuestionType, setSelectedQuestionType] = React.useState<QuestionType | null>(null);
  const [questionTypesLocked, setQuestionTypesLocked] = React.useState(false);
  const [isGeneratingLevel1Question, setIsGeneratingLevel1Question] = React.useState(false);
  const [userHasSelectedQuestionType, setUserHasSelectedQuestionType] = React.useState(false);

  // Skip confirmation state
  const [showSkipConfirmation, setShowSkipConfirmation] = React.useState(false);
  const [isSkipping, setIsSkipping] = React.useState(false);
  const [skipProgress, setSkipProgress] = React.useState({ current: 0, total: 0, message: '' });

  // Report popup state
  const [showReportPopup, setShowReportPopup] = React.useState(false);
  const [isSubmittingReport, setIsSubmittingReport] = React.useState(false);

  // Notification system
  const {
    notifications,
    showNotification,
    removeNotification,
  } = useNotifications();

  // Skip confirmation handlers
  const handleSkipAtomClick = () => {
    console.log('🚀 Skip Atom button clicked', {
      currentLevel: currentAtom?.currentLevel,
      isSkipping,
      hasCurrentQuestion: !!currentQuestion,
      isWaitingForQuestionTypeSelection,
      showDifficultySelection
    });
    setShowSkipConfirmation(true);
  };

  const handleSkipConfirm = async () => {
    console.log('✅ Skip confirmed - starting skip process', {
      currentLevel: currentAtom?.currentLevel,
      currentAtomId: currentAtom?.atomId
    });
    setShowSkipConfirmation(false);
    setIsSkipping(true);

    // Custom skip function with progress tracking
    await skipAtomWithProgress();

    // Note: Don't reset isSkipping here - let the skip process handle its own state
    // Only reset on error, successful skip should transition to next atom
  };

  const skipAtomWithProgress = async () => {
    console.log('🔄 skipAtomWithProgress called', {
      hasCurrentAtom: !!currentAtom,
      currentLevel: currentAtom?.currentLevel,
      currentAtomId: currentAtom?.atomId
    });
    
    if (!currentAtom) {
      // Reset state if no current atom
      console.log('❌ No current atom, resetting skip state');
      setIsSkipping(false);
      setSkipProgress({ current: 0, total: 0, message: '' });
      return;
    }

    try {
      // Progress callback to update the UI
      const progressCallback = (current: number, total: number, message: string) => {
        setSkipProgress({ current, total, message });
      };

      if (currentAtom.currentLevel === 1) {
        console.log('🔄 Processing Level 1 skip');
        const currentAttempts = currentAtom.level1Attempts?.length || 0;
        const maxAttempts = 3;
        const remainingAttempts = maxAttempts - currentAttempts;

        setSkipProgress({
          current: 0,
          total: remainingAttempts,
          message: 'Preparing your study session...'
        });

        // Call the skipAtom function from the hook with progress callback
        await skipAtom(progressCallback);
      } else {
        console.log(`🔄 Processing Level ${currentAtom.currentLevel} skip`);
        setSkipProgress({
          current: 0,
          total: 1,
          message: 'Preparing your study session...'
        });

        await skipAtom(progressCallback);
      }

      // If we reach here, the skip was successful
      console.log('✅ Skip process completed successfully');
      // Reset the loading state and progress after a short delay to allow UI transition
      setTimeout(() => {
        setIsSkipping(false);
        setSkipProgress({ current: 0, total: 0, message: '' });
        console.log('✅ Skip state reset after successful completion');
      }, 500);

    } catch (error) {
      console.error('❌ Error skipping atom:', error);
      // Only reset state on error
      setIsSkipping(false);
      setSkipProgress({ current: 0, total: 0, message: '' });

      // Show error notification
      showNotification(
        'Skip Failed',
        'Failed to skip atom. Please try again.',
        'error'
      );
    }
  };

  const handleSkipCancel = () => {
    setShowSkipConfirmation(false);
  };

  // Report handlers
  const handleReportClick = () => {
    setShowReportPopup(true);
  };

  const handleReportClose = () => {
    setShowReportPopup(false);
  };

  const handleReportSubmit = async (reportRequest: SubmitReportRequest) => {
    setIsSubmittingReport(true);
    try {
      const response: SubmitReportResponse = await reportService.submitReport(reportRequest);

      // Show success notification with clear report ID display
      showNotification(
        'Report Submitted Successfully! 🎉',
        `Thank you for your feedback!`,
        'success'
      );

      console.log('Report submitted successfully:', response);
    } catch (error: unknown) {
      console.error('Failed to submit report:', error);

      // Show error notification
      const errorMessage = error instanceof Error ? error.message : 'Failed to submit report. Please try again.';
      showNotification(
        'Report Submission Failed',
        errorMessage,
        'error'
      );

      throw error; // Re-throw to let the popup handle the error
    } finally {
      setIsSubmittingReport(false);
    }
  };

  // Calculate next atom information for skip confirmation
  const getNextAtomInfo = () => {
    if (!sessionMetrics || !currentAtom) return null;

    // Check if this is the last atom using the available data
    const totalAtoms = sessionMetrics.totalAtoms || 0;
    const currentIndex = currentAtomIndex || 0;
    const isLastAtom = currentIndex >= totalAtoms - 1;

    if (isLastAtom) {
      return { isLastAtom: true, nextAtom: null };
    }

    // For now, we don't have access to the full atom list in the frontend
    // We'll show generic next atom info
    return {
      isLastAtom: false,
      nextAtom: {
        title: "Next atom in your learning sequence",
        currentLevel: 1 // Most atoms start at level 1
      }
    };
  };

  const nextAtomInfo = getNextAtomInfo();

  // Level 1 popup state - track if user closed the failure popup
  const [level1PopupClosed, setLevel1PopupClosed] = React.useState(false);
  
  // Level 2 popup state - track if user closed the failure popup
  const [level2PopupClosed, setLevel2PopupClosed] = React.useState(false);
  
  // Level 3 popup state - track if user closed the failure popup
  const [level3PopupClosed, setLevel3PopupClosed] = React.useState(false);

  // Level 2 preview state management
  const [level2PreviewState, setLevel2PreviewState] = React.useState({
    showContentPreview: false,
    contentPreviewTimeLeft: 0,
    canStartTyping: false,
    previewPhase: 'showing' as 'showing' | 'waiting' | 'ready' | 'completed'
  });

  // Generate Level 2 question if missing
  React.useEffect(() => {
    if (currentAtom && currentAtom.currentLevel === 2 && !currentQuestion && !hasAnswered && !isSubmitting) {
      generateLevel2Question();
    }
  }, [currentAtom, currentQuestion, hasAnswered, isSubmitting, generateLevel2Question]);

  // Show difficulty selection for Level 3 if no question and not already showing difficulty selection
  React.useEffect(() => {
    if (currentAtom && currentAtom.currentLevel === 3 && !currentQuestion && !hasAnswered && !isSubmitting && !showDifficultySelection) {
      console.log('🎯 Triggering Level 3 difficulty selection - no question exists');
      showLevel3DifficultySelection();
    } else if (currentAtom && currentAtom.currentLevel === 3 && currentQuestion) {
      console.log('✅ Level 3 question already exists, skipping difficulty selection', {
        questionId: currentQuestion.questionId,
        difficultyLevel: currentQuestion.difficultyLevel
      });
    }
  }, [currentAtom, currentQuestion, hasAnswered, isSubmitting, showDifficultySelection, showLevel3DifficultySelection]);

  // Function to handle back navigation based on sessionType
  const handleBackNavigation = () => {
    if (sessionType === 'note-specific' && noteId) {
      // Navigate to note statistics page
      router.push(`/notes/${noteId}/statistics`);
    } else {
      // Navigate to daily review page for daily sessions or fallback
      router.push('/reviews/unified/atomDueReview');
    }
  };

  // Auto-redirect when session is paused based on session type
  React.useEffect(() => {
    if (status === 'paused') {
      // Determine redirect destination based on session type
      if (sessionType === 'note-specific' && noteId) {
        // For note-specific sessions, redirect back to the note statistics page
        const params = new URLSearchParams({
          fromPause: 'true',
          sessionId: sessionId || '',
          atomTitle: currentAtom?.title || 'Unknown Atom',
          currentLevel: currentAtom?.currentLevel?.toString() || '1'
        });

        console.log('🔄 Redirecting to note statistics page for note-specific session:', {
          noteId,
          sessionType,
          sessionId
        });

        router.push(`/notes/${noteId}/statistics?${params.toString()}`);
      } else {
        // For daily sessions or fallback, redirect to daily review page
        const params = new URLSearchParams({
          fromPause: 'true',
          sessionId: sessionId || '',
          atomTitle: currentAtom?.title || 'Unknown Atom',
          currentLevel: currentAtom?.currentLevel?.toString() || '1'
        });

        console.log('🔄 Redirecting to daily review page for daily session:', {
          sessionType: sessionType || 'daily (fallback)',
          sessionId
        });

        router.push(`/reviews/unified/atomDueReview?${params.toString()}`);
      }
    }
  }, [status, router, sessionId, currentAtom, sessionType, noteId]);

  // Initialize Level 2 preview when question loads
  React.useEffect(() => {
    if (currentQuestion && currentQuestion.level === 2 && !hasAnswered) {
      setLevel2PreviewState({
        showContentPreview: true,
        contentPreviewTimeLeft: 8,
        canStartTyping: false,
        previewPhase: 'showing'
      });

      // Start preview timer
      const previewTimer = setTimeout(() => {
        setLevel2PreviewState(prev => ({
          ...prev,
          showContentPreview: false,
          contentPreviewTimeLeft: 3,
          previewPhase: 'waiting'
        }));

        // Start wait timer
        const waitTimer = setTimeout(() => {
          setLevel2PreviewState(prev => ({
            ...prev,
            canStartTyping: true,
            contentPreviewTimeLeft: 0,
            previewPhase: 'ready'
          }));
        }, 3000);

        return () => clearTimeout(waitTimer);
      }, 8000);

      return () => clearTimeout(previewTimer);
    }
  }, [currentQuestion, hasAnswered]);

  // Countdown timer for Level 2 preview
  React.useEffect(() => {
    if (level2PreviewState.contentPreviewTimeLeft > 0) {
      const timer = setInterval(() => {
        setLevel2PreviewState(prev => ({
          ...prev,
          contentPreviewTimeLeft: Math.max(0, prev.contentPreviewTimeLeft - 1)
        }));
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [level2PreviewState.contentPreviewTimeLeft]);





  // Lock question types after question is generated for Level 1, unlock after incorrect answer
  React.useEffect(() => {
    console.log('🔄 useEffect triggered:', {
      currentQuestion: currentQuestion?.questionType,
      selectedQuestionType,
      feedback: !!feedback,
      hasAnswered,
      isWaitingForQuestionTypeSelection,
      userHasSelectedQuestionType
    });

    if (currentQuestion && currentQuestion.level === 1) {
      // When user submits answer and gets it wrong, clear selection and unlock for retry
      if (feedback && !feedback.isCorrect && hasAnswered) {
        console.log('🔄 Clearing selection after wrong answer');
        setQuestionTypesLocked(false);
        setSelectedQuestionType(null); // Clear highlight immediately after wrong answer
        setUserHasSelectedQuestionType(false); // Reset user selection flag
      } else if (!hasAnswered) {
        // Lock when question is active and not yet answered (all attempts)
        setQuestionTypesLocked(true);
      }

      // Set initial question type only when first loading a question (not after user selections)
      // This handles the case when resuming a session with an existing question
      if (!selectedQuestionType && !feedback && !userHasSelectedQuestionType && !isGeneratingLevel1Question) {
        console.log('🔄 Setting selectedQuestionType to:', currentQuestion.questionType);
        setSelectedQuestionType(currentQuestion.questionType as QuestionType);
      }
    } else if (isWaitingForQuestionTypeSelection) {
      console.log('🔄 Resetting for question type selection');
      // Reset question type selection when waiting for user to select
      setSelectedQuestionType(null);
      setQuestionTypesLocked(false);
      setUserHasSelectedQuestionType(false); // Reset user selection flag
    }
  }, [currentQuestion, selectedQuestionType, feedback, hasAnswered, isWaitingForQuestionTypeSelection, userHasSelectedQuestionType, isGeneratingLevel1Question, getCurrentAttemptNumber]);

  // Sync selectedQuestionType with newly generated question
  React.useEffect(() => {
    if (currentQuestion && currentQuestion.level === 1 && userHasSelectedQuestionType && !isGeneratingLevel1Question) {
      // When question generation completes, ensure selectedQuestionType matches the generated question
      if (selectedQuestionType !== currentQuestion.questionType) {
        console.log('🔄 Syncing selectedQuestionType with generated question:', {
          from: selectedQuestionType,
          to: currentQuestion.questionType
        });
        setSelectedQuestionType(currentQuestion.questionType as QuestionType);
      }
    }
  }, [currentQuestion, selectedQuestionType, userHasSelectedQuestionType, isGeneratingLevel1Question]);

  // Reset level1PopupClosed when currentAction changes
  React.useEffect(() => {
    if (currentAction !== 'show_level1_failure_feedback') {
      setLevel1PopupClosed(false);
    }
  }, [currentAction]);

  // Reset level2PopupClosed when currentAction changes
  React.useEffect(() => {
    if (currentAction !== 'show_level2_failure_feedback') {
      setLevel2PopupClosed(false);
    }
  }, [currentAction]);

  // Reset level3PopupClosed when currentAction changes
  React.useEffect(() => {
    if (currentAction !== 'show_level3_feedback') {
      setLevel3PopupClosed(false);
    }
  }, [currentAction]);





  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
            <Brain className="w-8 h-8 text-blue-600" />
          </div>
          <p className="text-gray-600">Loading unified session...</p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Session Error</h3>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={handleBackNavigation}
            className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  if (status === 'completed') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Session Complete!</h3>
          <p className="text-gray-600 mb-6">
            You&apos;ve completed all atoms in this unified session.
          </p>
          {sessionMetrics && (
            <div className="bg-white rounded-lg p-4 mb-6 text-left">
              <h4 className="font-medium text-gray-900 mb-2">Session Summary</h4>
              <div className="space-y-1 text-sm text-gray-600">
                <div>Total Atoms: {sessionMetrics.totalAtoms}</div>
                <div>Completed: {sessionMetrics.completedAtoms}</div>
                <div>Average Score: {sessionMetrics.averageScore.toFixed(1)}%</div>
                <div>Duration: {sessionMetrics.sessionDurationMinutes} minutes</div>
              </div>
            </div>
          )}
          <button
            onClick={handleBackNavigation}
            className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Remove the pause UI display - redirect happens immediately in useEffect above
  if (status === 'paused') {
    return null; // Don't render anything when paused, redirect happens immediately
  }

  // Continue with the main session UI in the next part...
  return (
    <div className={`bg-gray-50 ${hasAnswered && feedback && feedback.level === 2 ? 'min-h-fit' : 'min-h-screen'}`}>

      {/* Header Section - Compact - Always visible */}
      <div className={hasAnswered && feedback && feedback.level === 3 ? "w-full px-4 pt-2 pb-2 bg-white border-b border-gray-200 fixed top-0 left-0 right-0 z-50" : "max-w-7xl mx-auto px-4 pt-2 pb-2"}>
        <div className="mb-2">
          <div className="flex items-center justify-between">
            {/* Left: Navigation and Title */}
            <div className="flex items-center space-x-2">
              <button
                onClick={handleBackNavigation}
                className="p-1.5 rounded-lg border border-gray-300 hover:bg-gray-100 transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-gray-600" />
              </button>
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 bg-primary-light rounded-lg flex items-center justify-center">
                  <Brain className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h1 className="text-base font-bold text-gray-900">
                    Level {
                      // Show appropriate level based on context
                      (currentQuestion?.level === 2 || (hasAnswered && feedback?.level === 2)) ? 2 :
                      (currentQuestion?.level === 3 || (hasAnswered && feedback?.level === 3)) ? 3 :
                      currentAtom?.currentLevel || 1
                    }: {
                      // Show appropriate level name based on context
                      (currentQuestion?.level === 2 || (hasAnswered && feedback?.level === 2)) ? 'Comprehension' :
                      (currentQuestion?.level === 3 || (hasAnswered && feedback?.level === 3)) ? 'Application' :
                      currentAtom?.currentLevel === 1 ? 'Recognition' :
                      currentAtom?.currentLevel === 2 ? 'Comprehension' :
                      currentAtom?.currentLevel === 3 ? 'Application' : 'Recognition'
                    }
                  </h1>
                  <p className="text-xs text-gray-600 truncate max-w-[200px]">{currentAtom?.title || 'Loading...'}</p>
                </div>
              </div>
            </div>

            {/* Center Section - Current Atom Info */}
            {currentAtom && (
              <div className="hidden md:flex items-center space-x-3 bg-gray-100 rounded-lg px-3 py-1.5 border border-gray-200 max-w-xs">
                <Brain className="w-4 h-4 text-primary flex-shrink-0" />
                <div className="text-center min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {currentAtom.title}
                  </p>
                  <div className="flex items-center justify-center space-x-2 text-xs text-gray-600">
                    <span>Level {
                      // Show appropriate level based on context
                      (currentQuestion?.level === 2 || (hasAnswered && feedback?.level === 2)) ? 2 :
                      (currentQuestion?.level === 3 || (hasAnswered && feedback?.level === 3)) ? 3 :
                      currentAtom?.currentLevel || 1
                    }</span>
                    <span>•</span>
                    <span className="text-orange-600">Active</span>
                  </div>
                </div>
              </div>
            )}

            {/* Right: Progress Section */}
            <div className="flex items-center space-x-4">
              {/* Progress Indicator */}
              <div className="hidden sm:flex items-center space-x-2 text-sm text-gray-600">
                <Brain className="w-4 h-4 text-primary" />
                <span>
                  {sessionMetrics && allAtoms ?
                    `${(() => {
                      // Find the current active atom using the same logic as SegmentedProgressBar
                      for (let atomIndex = 0; atomIndex < sessionMetrics.totalAtoms; atomIndex++) {
                        const atomData = allAtoms[atomIndex];
                        if (atomData && !atomData.isCompleted && atomIndex === currentAtomIndex) {
                          return atomIndex + 1; // This matches the tooltip: "Atom X of Y"
                        }
                      }
                      return (currentAtomIndex || 0) + 1; // Fallback
                    })()} / ${sessionMetrics.totalAtoms}` :
                    '1 / 1'
                  }
                </span>
              </div>

              {/* Segmented Progress Bar */}
              {sessionMetrics && (
                <div className="hidden md:flex items-center space-x-2 text-sm text-gray-600 min-w-0 flex-1 max-w-xs">
                  <SegmentedProgressBar
                    totalAtoms={sessionMetrics.totalAtoms}
                    currentAtomIndex={currentAtomIndex || 0}
                    currentAtom={currentAtom}
                    allAtoms={allAtoms}
                    size="md"
                    className="w-full"
                  />
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center space-x-0.5">
                {/* Pause Session Button */}
                <button
                  onClick={pauseSession}
                  disabled={isSkipping || isPausing}
                  className="p-2 rounded-md border border-amber-200 text-amber-600 hover:bg-amber-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Pause Session"
                >
                  <Pause className="w-4 h-4" />
                </button>

                {/* Skip Atom Button */}
                <button
                  onClick={handleSkipAtomClick}
                  disabled={isSkipping}
                  className="p-2 rounded-md border border-blue-200 text-blue-600 hover:bg-blue-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Skip Atom"
                >
                  <SkipForward className="w-4 h-4" />
                </button>

                {/* Report Button */}
                <button
                  onClick={handleReportClick}
                  disabled={isSkipping}
                  className="p-2 rounded-md border border-red-200 text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Report Issue"
                >
                  <Flag className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Atom Info */}
          {currentAtom && (
            <div className="md:hidden mt-3 p-3 bg-gray-100 rounded-lg border border-gray-200">
              <div className="flex items-center space-x-2 mb-2">
                <Brain className="w-4 h-4 text-primary" />
                <p className="text-sm font-medium text-gray-900 truncate">
                  {currentAtom.title}
                </p>
              </div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-4 text-xs text-gray-600">
                  <span>Level {
                    // Show appropriate level based on context
                    (currentQuestion?.level === 2 || (hasAnswered && feedback?.level === 2)) ? 2 :
                    (currentQuestion?.level === 3 || (hasAnswered && feedback?.level === 3)) ? 3 :
                    currentAtom?.currentLevel || 1
                  }</span>
                  <span>Active</span>
                </div>
                <div className="text-xs text-gray-600">
                  {sessionMetrics && allAtoms ?
                    `${(() => {
                      // Find the current active atom using the same logic as SegmentedProgressBar
                      for (let atomIndex = 0; atomIndex < sessionMetrics.totalAtoms; atomIndex++) {
                        const atomData = allAtoms[atomIndex];
                        if (atomData && !atomData.isCompleted && atomIndex === currentAtomIndex) {
                          return atomIndex + 1; // This matches the tooltip: "Atom X of Y"
                        }
                      }
                      return (currentAtomIndex || 0) + 1; // Fallback
                    })()} / ${sessionMetrics.totalAtoms}` :
                    '1 / 1'
                  }
                </div>
              </div>

              {/* Mobile Segmented Progress Bar */}
              {sessionMetrics && (
                <div className="w-full min-w-0">
                  <SegmentedProgressBar
                    totalAtoms={sessionMetrics.totalAtoms}
                    currentAtomIndex={currentAtomIndex || 0}
                    currentAtom={currentAtom}
                    allAtoms={allAtoms}
                    size="sm"
                    className="w-full"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main content - Unified question rendering - Hide when Level 3 feedback is shown */}
      {!(hasAnswered && feedback && feedback.level === 3) && (
        <div className="max-w-7xl mx-auto px-4 pt-2">


        {/* Handle Level 1 question type selection */}
        {isWaitingForQuestionTypeSelection && currentAtom && (
          <div className="flex gap-6">
            {/* Sidebar for Level 1 question type selection */}
            <div className="w-80 flex-shrink-0">
              <QuestionTypeSidebar
                selectedQuestionType={selectedQuestionType}
                questionTypesLocked={false} // Not locked during initial selection
                currentAttempt={getCurrentAttemptNumber()}
                maxAttempts={getMaxAttempts()}
                hasAnswered={hasAnswered}
                feedback={feedback}
                onQuestionTypeSelect={(questionType) => {
                  console.log('🔥 FIRST SIDEBAR - Selected question type:', questionType);
                  console.log('🔥 FIRST SIDEBAR - Before setting state:', { selectedQuestionType, userHasSelectedQuestionType });
                  setSelectedQuestionType(questionType);
                  setUserHasSelectedQuestionType(true); // Mark that user has made an active selection
                  console.log('🔥 FIRST SIDEBAR - After setting state (should be):', { selectedQuestionType: questionType, userHasSelectedQuestionType: true });

                  // Force React to render the loading state immediately
                  flushSync(() => {
                    setIsGeneratingLevel1Question(true);
                  });

                  // Call generateLevel1Question with a timeout to allow React to render
                  setTimeout(async () => {
                    try {
                      console.log('🔥 FIRST SIDEBAR - About to call generateLevel1Question with:', questionType);
                      await generateLevel1Question(questionType);
                      console.log('🔥 FIRST SIDEBAR - generateLevel1Question completed');
                    } catch (error) {
                      console.error('Failed to generate Level 1 question:', error);
                    } finally {
                      setIsGeneratingLevel1Question(false);
                    }
                  }, 1000); // 1 second delay to show loading screen
                }}
              />
            </div>

            {/* Main area showing selection prompt or loading - Level 1 only */}
            <div className="flex-1">
              {isGeneratingLevel1Question ? (
                // Loading screen for attempt 1
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                  <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
                    <RefreshCw className="w-8 h-8 text-purple-600 animate-spin" />
                  </div>
                  <p className="text-gray-700 font-medium">Generating recognition question...</p>
                  <p className="text-sm text-gray-500 mt-2">Preparing your knowledge check</p>
                </div>
              ) : (
                // Initial selection prompt
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{backgroundColor: 'var(--primary-light)'}}>
                    <Brain className="w-6 h-6 text-primary" />
                  </div>
                  <h2 className="text-base font-bold text-gray-900 mb-3">Ready to Learn?</h2>
                  <div className="flex justify-center">
                    <p className="text-gray-500 text-sm max-w-md text-center">
                      Choose a question type from the sidebar to get started with your review session.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Handle Level 2 rendering - full width */}
        {((currentQuestion && currentQuestion.level === 2) || (currentAtom && currentAtom.currentLevel === 2 && !currentQuestion)) && !isWaitingForQuestionTypeSelection && (
          <Level2SessionOrchestrator
            state={{
              isLoading: isSubmitting || !currentQuestion,
              error: error || null,
              currentAtom: currentAtom,
              currentQuestion: currentQuestion,
              userAnswer: userAnswer,
              hasAnswered: hasAnswered,
              feedback: feedback,
              showFeedback: hasAnswered && !!feedback,
              showCelebration: false,
              sessionComplete: false,
              isSubmitting: isSubmitting,
              showContentPreview: level2PreviewState.showContentPreview,
              contentPreviewTimeLeft: level2PreviewState.contentPreviewTimeLeft,
              canStartTyping: level2PreviewState.canStartTyping,
              previewPhase: level2PreviewState.previewPhase,
              currentAction: currentAction || undefined
            }}
            atomIndex={0} // TODO: Get actual atom index
            totalAtoms={1} // TODO: Get actual total atoms
            onAnswerChange={setUserAnswer}
            onSubmitAnswer={submitAnswer}
            onContinueAfterFeedback={continueAfterSuccess}
            onBackToReview={handleBackNavigation}
            onEndSession={handleBackNavigation}
            onStartLevel2={generateLevel2Question}
            onContinueToNextAtom={continueToNextAtom}
            onPauseSession={pauseSession}
            onCloseCompletionChoice={() => setLevel2PopupClosed(true)}
            level2PopupClosed={level2PopupClosed}
          />
        )}

        {/* Continue and Pause buttons for Level 2 when popup is closed but failure action is still active */}
        {Boolean(currentAction === 'show_level2_failure_feedback' && level2PopupClosed) && (
          <div className="max-w-7xl mx-auto px-4 pt-4">
            <div className="flex justify-center space-x-3">
              <button
                onClick={() => {
                  resetCurrentAction();
                  continueToNextAtom();
                }}
                disabled={isSubmitting}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              >
                <ArrowRight className="w-4 h-4" />
                <span>Continue Learning</span>
              </button>
              <button
                onClick={() => {
                  resetCurrentAction();
                  pauseSession();
                }}
                disabled={isPausing}
                className="px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              >
                <Pause className="w-4 h-4" />
                <span>Take a Break</span>
              </button>
            </div>
          </div>
        )}



        {/* Handle Level 1 rendering with sidebar layout */}
        {currentQuestion && currentAtom && !isWaitingForQuestionTypeSelection && currentQuestion.level === 1 && (
          <div className="flex gap-6">
            {/* Sidebar for Level 1 question type selection (after question is generated) */}
            {currentQuestion.level === 1 && (
              <div className="w-80 flex-shrink-0">
                <QuestionTypeSidebar
                  selectedQuestionType={selectedQuestionType}
                  questionTypesLocked={questionTypesLocked}
                  currentAttempt={getCurrentAttemptNumber()}
                  maxAttempts={getMaxAttempts()}
                  hasAnswered={hasAnswered}
                  feedback={feedback}
                  onQuestionTypeSelect={(questionType) => {
                    console.log('🔥 SECOND SIDEBAR - Selected question type:', questionType);
                    setSelectedQuestionType(questionType);
                    setUserHasSelectedQuestionType(true); // Mark that user has made an active selection

                    // Force React to render the loading state immediately
                    flushSync(() => {
                      setIsGeneratingLevel1Question(true);
                    });

                    // Call generateLevel1Question with a timeout to allow React to render
                    setTimeout(async () => {
                      try {
                        await generateLevel1Question(questionType);
                      } catch (error) {
                        console.error('Failed to generate Level 1 question:', error);
                      } finally {
                        setIsGeneratingLevel1Question(false);
                      }
                    }, 1000); // 1 second delay to show loading screen
                  }}
                />
              </div>
            )}

            {/* Main question area */}
            <div className="flex-1 space-y-6">

            {/* Level-specific question rendering - embedded logic */}

            {/* Level 1 loading state */}
            {(() => {
              console.log('🔍 Loading screen check:', {
                isGeneratingLevel1Question,
                currentQuestion: !!currentQuestion,
                level: currentQuestion?.level,
                shouldShow: isGeneratingLevel1Question
              });
              return isGeneratingLevel1Question;
            })() && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
                  <RefreshCw className="w-8 h-8 text-purple-600 animate-spin" />
                </div>
                <p className="text-gray-700 font-medium">Generating recognition question...</p>
                <p className="text-sm text-gray-500 mt-2">Preparing your knowledge check</p>
              </div>
            )}
            
            {currentQuestion && currentQuestion.level === 1 && !isGeneratingLevel1Question && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                {/* Question Text Display */}
                <div className="text-center mb-6">
                  {currentQuestion.questionType !== 'flashcard' && (
                    <h2 className="text-xl font-bold text-gray-900 mb-3 leading-relaxed">
                      {currentQuestion.question || currentQuestion.text}
                    </h2>
                  )}
                </div>

                {/* Question Content Renderer */}
                <QuestionContentRenderer
                  currentQuestion={currentQuestion}
                  selectedAnswer={selectedAnswer}
                  setSelectedAnswer={setSelectedAnswer}
                  showFlashcardBack={showFlashcardBack}
                  setShowFlashcardBack={setShowFlashcardBack}
                  hasAnswered={hasAnswered}
                  currentAttempt={getCurrentAttemptNumber()}
                  maxAttempts={getMaxAttempts()}
                  onFlashcardAnswer={handleFlashcardAnswer}
                  onSubmitAnswer={submitAnswer}
                />

                {/* Enhanced Feedback Section for Level 1 */}
                {feedback && (
                  <div className={`mt-6 p-5 rounded-xl border-2 ${
                    feedback.isCorrect
                      ? 'bg-green-50 border-green-200'
                      : 'bg-red-50 border-red-200'
                  }`}>
                    <div className="flex items-start space-x-4">
                      {feedback.isCorrect ? (
                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                          <CheckCircle className="w-5 h-5 text-white" />
                        </div>
                      ) : (
                        <div className="w-8 h-8 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
                          <XCircle className="w-5 h-5 text-white" />
                        </div>
                      )}
                      <div className="flex-1">
                        {/* Main feedback message */}
                        <p className={`font-semibold mb-2 text-sm ${
                          feedback.isCorrect ? 'text-green-700' : 'text-red-700'
                        }`}>
                          {feedback.feedback}
                        </p>

                        {/* Detailed explanation */}
                        {feedback.explanation && (
                          <div className={`text-xs leading-relaxed ${
                            feedback.isCorrect ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {/* Parse and render explanation with formatting */}
                            {feedback.explanation.split('**').map((part, index) => {
                              if (index % 2 === 1) {
                                // Bold text between **
                                return <strong key={index} className="font-semibold">{part}</strong>;
                              }
                              return <span key={index}>{part}</span>;
                            })}
                          </div>
                        )}

                        {/* Show correct answer prominently for incorrect responses */}
                        {!feedback.isCorrect && currentQuestion?.correctAnswer && (
                          <div className="mt-3 p-3 bg-white/20 rounded-lg border border-white/30">
                            <p className="text-xs font-medium text-red-700 mb-1">
                              💡 Correct Answer:
                            </p>
                            <p className="text-sm font-semibold text-red-700">
                              {currentQuestion.correctAnswer}
                            </p>
                          </div>
                        )}

                        {/* Learning tip for correct answers */}
                        {feedback.isCorrect && currentQuestion?.hints && currentQuestion.hints.length > 0 && (
                          <div className="mt-3 p-3 bg-white/20 rounded-lg border border-white/30">
                            <p className="text-xs font-medium text-green-700 mb-1">
                              🎯 Keep Learning:
                            </p>
                            <p className="text-xs text-green-700">
                              {currentQuestion.hints[0]}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Action buttons for Level 1 - Moved outside feedback section */}
                {feedback && feedback.isCorrect && (
                  <div className="mt-4 flex justify-center">
                    <button
                      onClick={continueAfterSuccess}
                      className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-bold flex items-center space-x-2 text-base shadow-lg"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>Continue to Level {pendingProgression?.currentAtom?.currentLevel || (currentAtom?.currentLevel || 1) + 1}</span>
                    </button>
                  </div>
                )}
                
                {/* Show completion choice when Level 1 failed after 3 attempts */}
                <CompletionChoice
                  onContinue={continueToNextAtom}
                  onPause={pauseSession}
                  onClose={() => {
                    setLevel1PopupClosed(true);
                  }}
                  isSubmitting={isSubmitting}
                  atomTitle={currentAtom?.title || 'Unknown Atom'}
                  level={1}
                  isSuccess={false}
                  failureReason="You've used all 3 attempts for this atom without getting a correct answer."
                  isOpen={Boolean(currentAction === 'show_level1_failure_feedback' && !level1PopupClosed)}
                />

                {/* Show Continue and Pause buttons when popup is closed but failure action is still active */}
                {Boolean(currentAction === 'show_level1_failure_feedback' && level1PopupClosed) && (
                  <div className="mt-6 flex justify-center space-x-3">
                    <button
                      onClick={() => {
                        resetCurrentAction();
                        continueToNextAtom();
                      }}
                      disabled={isSubmitting}
                      className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>Continue Learning</span>
                    </button>
                    <button
                      onClick={() => {
                        resetCurrentAction();
                        pauseSession();
                      }}
                      disabled={isPausing}
                      className="px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                    >
                      <Pause className="w-4 h-4" />
                      <span>Take a Break</span>
                    </button>
                  </div>
                )}

              </div>
            )}




            </div>
          </div>
        )}

        {/* Skip Atom Confirmation Modal */}
        <SkipAtomConfirmation
          isOpen={showSkipConfirmation}
          onConfirm={handleSkipConfirm}
          onCancel={handleSkipCancel}
          atomTitle={currentAtom?.title}
          currentLevel={currentAtom?.currentLevel}
          nextAtom={nextAtomInfo?.nextAtom || undefined}
          isLastAtom={nextAtomInfo?.isLastAtom || false}
        />

        {/* Skip Loading Overlay */}
        <SkipLoadingOverlay
          isOpen={isSkipping}
          progress={skipProgress}
          atomTitle={currentAtom?.title}
          currentLevel={currentAtom?.currentLevel}
        />

        {/* Report Popup */}
        <ReportPopup
          isOpen={showReportPopup}
          onClose={handleReportClose}
          onSubmit={handleReportSubmit}
          isSubmitting={isSubmittingReport}
          atomId={currentAtom?.atomId}
          atomTitle={currentAtom?.title}
          sessionId={sessionId}
          questionId={currentQuestion?.questionId}
          currentLevel={currentAtom?.currentLevel || 1}
          questionText={currentQuestion?.question || currentQuestion?.text}
          userAnswer={userAnswer}
          feedback={feedback?.feedback}
        />

        {/* Notifications */}
        <NotificationSystem
          notifications={notifications}
          onRemoveNotification={removeNotification}
        />
        </div>
      )}

      {/* Handle Level 3 rendering - full screen when feedback is shown */}
      {((currentQuestion && currentQuestion.level === 3) || (currentAtom && currentAtom.currentLevel === 3 && !currentQuestion) || (hasAnswered && feedback && feedback.level === 3)) && !isWaitingForQuestionTypeSelection && (
        <div className={hasAnswered && feedback && feedback.level === 3 ? "fixed top-20 left-0 right-0 bottom-0 z-50 bg-white overflow-y-auto" : ""}>
          <Level3SessionOrchestrator
          state={{
            isLoading: isLoading, // Use the correct isLoading state from useUnifiedSession
            error: error || null,
            currentAtom: currentAtom,
            currentQuestion: currentQuestion,
            userAnswer: userAnswer,
            hasAnswered: hasAnswered,
            feedback: feedback,
            showFeedback: hasAnswered && !!feedback,
            isSubmitting: isSubmitting,
            isPausing: isPausing,
            isSwappingQuestion: isSwappingQuestion,
            questionSwapCount: questionSwapCount,
            ragContextLoading: false, // TODO: Add RAG context loading state
            selectedDifficulty: selectedDifficulty,
            showDifficultySelection: showDifficultySelection
          }}
          atomIndex={0} // TODO: Get actual atom index
          totalAtoms={1} // TODO: Get actual total atoms
          onAnswerChange={setUserAnswer}
          onSubmitAnswer={submitAnswer}
          onContinueAfterFeedback={continueAfterSuccess}
          onBackToReview={handleBackNavigation}
          onEndSession={handleBackNavigation}
          onGenerateLevel3Question={generateLevel3Question}
          onSwapQuestion={swapLevel3Question}
          onContinueToNextAtom={continueToNextAtom}
          onPauseSession={pauseSession}
          onDifficultySelect={selectDifficulty}
          onCloseCompletionChoice={() => setLevel3PopupClosed(true)}
          onResetCurrentAction={resetCurrentAction}
          currentAction={currentAction}
          level3PopupClosed={level3PopupClosed}
          />
        </div>
      )}
    </div>
  );
}

export default function UnifiedSessionPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <UnifiedSessionPageContent />
    </Suspense>
  )
}