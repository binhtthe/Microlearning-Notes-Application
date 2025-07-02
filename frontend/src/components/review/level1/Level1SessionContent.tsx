'use client';

import React, { useEffect, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ArrowLeft, Brain, CheckCircle, XCircle, HelpCircle, ChevronRight, Target, MessageSquare, Star, Flag, SkipForward } from 'lucide-react';
import { useLevel1Session } from '@/hooks/useLevel1Session';
import { useUnifiedLevelSession } from '@/hooks/useUnifiedLevelSession';
import { QuestionType } from '@/types/level1Session';
import { QuestionRenderer } from './QuestionRenderer';

import { ContinueChoiceModal } from './modals/ContinueChoiceModal';
import { MaxAttemptsModal } from './modals/MaxAttemptsModal';
import { questionTypeOptions, getNotificationStyle } from '@/utils/level1Utils';
import { reviewService } from '@/services/reviewService';
import { getCurrentUserId } from '@/utils/auth';

// Helper function to get icon component
const getIconComponent = (iconName: string) => {
  const icons = {
    CheckCircle,
    Brain,
    Target,
    MessageSquare,
    Star
  };
  return icons[iconName as keyof typeof icons] || CheckCircle;
};

export function Level1SessionContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [totalDueAtoms, setTotalDueAtoms] = React.useState(0);

  // Check if this is part of a unified session
  const isUnifiedSession = searchParams.get('unified') === 'true';
  const sessionId = searchParams.get('sessionId');
  const atomId = searchParams.get('atomId');

  console.log('🎯 Level1SessionContent initialized:', {
    isUnifiedSession,
    sessionId,
    atomId
  });

  // Use different hooks based on session type
  const regularLevel1Session = useLevel1Session();
  const unifiedLevelSession = useUnifiedLevelSession();



  // Choose which session to use based on context
  const {
    state,
    updateState,
    initializeSession,
    loadExistingSession,
    handleQuestionTypeSelect,
    handleSubmitAnswer,
    handleFlashcardAnswer,
    handleContinueChoice,
    handleMaxAttemptsChoice,
    handleBackToReview,
    handleNextLevel,
    handleSkipAtom,
    handleRequestHint
  } = isUnifiedSession ? {
    // For unified sessions, we'll create a bridge to use Level 1 functionality
    state: {
      ...regularLevel1Session.state,
      // Override with unified session data when available
      sessionId: unifiedLevelSession.state.sessionId,
      currentAtom: unifiedLevelSession.state.atomData ? {
        atomId: unifiedLevelSession.state.atomData.atomId,
        title: unifiedLevelSession.state.atomData.title,
        content: unifiedLevelSession.state.atomData.content,
        currentLevel: unifiedLevelSession.state.atomData.currentReviewLevel,
        userId: '',
        type: 'concept',
        maxLevel: 3,
        attemptCount: unifiedLevelSession.state.currentAttempt,
        maxAttempts: unifiedLevelSession.state.maxAttempts,
        priority: 0.5
      } : null,
      selectedQuestionType: unifiedLevelSession.state.selectedQuestionType as QuestionType | null,
      questionTypesLocked: unifiedLevelSession.state.questionTypesLocked,
      currentAttempt: unifiedLevelSession.state.currentAttempt,
      maxAttempts: unifiedLevelSession.state.maxAttempts,
      hasAnswered: unifiedLevelSession.state.hasAnswered,
      feedback: unifiedLevelSession.state.feedback ? {
        isCorrect: unifiedLevelSession.state.hasCorrectAnswer,
        message: unifiedLevelSession.state.feedback,
        explanation: undefined
      } : null,
      currentQuestion: (unifiedLevelSession.state.currentQuestion && unifiedLevelSession.state.selectedQuestionType) ? {
        level: 1,
        atomId: unifiedLevelSession.state.atomData?.atomId || '',
        question: unifiedLevelSession.state.currentQuestion.questionText,
        questionType: unifiedLevelSession.state.currentQuestion.questionType,
        options: unifiedLevelSession.state.currentQuestion.options || [],
        correctAnswer: unifiedLevelSession.state.currentQuestion.correctAnswer,
        guidance: unifiedLevelSession.state.currentQuestion.explanation || '',
        hint: unifiedLevelSession.state.currentQuestion.hint || '',
        showHint: false,
        attemptNumber: unifiedLevelSession.state.currentAttempt,
        maxAttempts: unifiedLevelSession.state.maxAttempts,
        front: unifiedLevelSession.state.currentQuestion.front,
        back: unifiedLevelSession.state.currentQuestion.back,
        pairs: (unifiedLevelSession.state.currentQuestion as { pairs?: Array<{ term: string; description: string }> })?.pairs || []
      } : null,
      isLoading: unifiedLevelSession.state.isLoading,
      error: unifiedLevelSession.state.error
    },
    updateState: regularLevel1Session.updateState,
    initializeSession: regularLevel1Session.initializeSession,
    loadExistingSession: regularLevel1Session.loadExistingSession,
    handleQuestionTypeSelect: unifiedLevelSession.handleQuestionTypeSelect,
    handleSubmitAnswer: isUnifiedSession ? async () => {
      // Bridge unified session submit response to Level 1 interface
      if (!unifiedLevelSession.state.sessionId || !unifiedLevelSession.state.atomId || !state.selectedAnswer) {
        console.error('❌ Missing data for unified session submit');
        return;
      }

      try {
        const responseTimeMs = Date.now() - state.questionStartTime;
        const submissionResponse = await unifiedLevelSession.submitResponse(
          state.selectedAnswer,
          responseTimeMs,
          state.showHint
        );

        if (submissionResponse) {
          // Update the regular Level 1 session state to reflect the submission
          updateState({
            hasAnswered: true,
            feedback: {
              isCorrect: submissionResponse.isCorrect,
              message: submissionResponse.feedback,
              explanation: submissionResponse.explanation || submissionResponse.feedback
            },
            hasCorrectAnswer: submissionResponse.isCorrect,
            currentAttempt: submissionResponse.currentAttempt || state.currentAttempt,
            maxAttempts: submissionResponse.maxAttempts || state.maxAttempts,
            // Unlock question types if incorrect and still has attempts
            questionTypesLocked: submissionResponse.isCorrect ||
              (submissionResponse.currentAttempt !== undefined && submissionResponse.maxAttempts !== undefined &&
               submissionResponse.currentAttempt >= submissionResponse.maxAttempts)
          });
        }
      } catch (error) {
        console.error('❌ Error submitting unified session response:', error);
        updateState({
          error: error instanceof Error ? error.message : 'Failed to submit answer'
        });
      }
    } : regularLevel1Session.handleSubmitAnswer,
    handleFlashcardAnswer: regularLevel1Session.handleFlashcardAnswer,
    handleContinueChoice: regularLevel1Session.handleContinueChoice,
    handleMaxAttemptsChoice: regularLevel1Session.handleMaxAttemptsChoice,
    handleBackToReview: unifiedLevelSession.backToUnifiedSession,
    handleNextLevel: isUnifiedSession ? async () => {
      // For unified sessions, navigate to Level 2 for this atom
      if (unifiedLevelSession.state.sessionId && unifiedLevelSession.state.atomId) {
        router.push(`/review/session/level2?sessionId=${unifiedLevelSession.state.sessionId}&atomId=${unifiedLevelSession.state.atomId}&unified=true`);
      } else {
        unifiedLevelSession.backToUnifiedSession();
      }
    } : regularLevel1Session.handleNextLevel,
    handleSkipAtom: regularLevel1Session.handleSkipAtom,
    handleRequestHint: regularLevel1Session.handleRequestHint
  } : regularLevel1Session;

  // Ref to prevent multiple initializations
  const initializationRef = useRef(false);

  // Fetch total due atoms count
  useEffect(() => {
    const fetchTotalDueAtoms = async () => {
      try {
        const userId = getCurrentUserId();
        const metadata = await reviewService.getDueReviewsWithMetadata(userId);
        setTotalDueAtoms(metadata?.totalCount || 0);
      } catch (error) {
        console.error('Error fetching total due atoms:', error);
      }
    };
    
    fetchTotalDueAtoms();
  }, []);

  // Initialize session on component mount
  useEffect(() => {
    if (!initializationRef.current) {
      initializationRef.current = true;

      if (isUnifiedSession && sessionId && atomId) {
        console.log('🎯 Loading unified session for Level 1 review:', { sessionId, atomId });
        // Initialize unified session for Level 1
        unifiedLevelSession.initializeUnifiedLevelSession(sessionId, atomId, 1);

        // Also initialize the regular Level 1 session state for UI consistency
        // This allows us to use the existing Level 1 interface components
        updateState({
          sessionId: sessionId,
          sessionData: {
            sessionId: sessionId,
            atomsToReview: [{
              atomId: atomId,
              title: 'Loading...',
              content: 'Loading...',
              userId: '',
              type: 'concept',
              currentLevel: 1,
              maxLevel: 3,
              attemptCount: 0,
              maxAttempts: 3,
              priority: 0.5
            }],
            progress: {
              totalAtoms: 1,
              completedAtoms: 0,
              currentAtomIndex: 0,
              sessionStartTime: new Date().toISOString(),
              estimatedTimeMinutes: 5
            },
            sessionSettings: {
              maxAtoms: 1,
              shuffleOrder: false,
              showHints: true,
              preferredQuestionTypes: [],
              disabledQuestionTypes: []
            }
          }
        });
      } else if (sessionId) {
        console.log('🔄 Loading existing Level 1 session:', sessionId);
        // If we have a session ID, load the existing session instead of creating a new one
        if (loadExistingSession) {
          loadExistingSession(sessionId);
        } else {
          // Fallback to initialize if loadExistingSession is not available
          initializeSession();
        }
      } else {
        console.log('🚀 No session ID provided, creating new Level 1 session');
        // No session ID provided, create a new session
        initializeSession();
      }
    }
  }, [searchParams, initializeSession, loadExistingSession, isUnifiedSession, sessionId, atomId, updateState, unifiedLevelSession]);



  // Get the appropriate state based on session type
  const currentState = isUnifiedSession ? unifiedLevelSession.state : state;

  // Loading state
  if (currentState.isLoading) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="relative mx-auto w-16 h-16 mb-6">
            <div className="absolute inset-0 bg-[var(--muted-light)] rounded-full animate-spin"></div>
            <div className="absolute inset-2 bg-[var(--card)] rounded-full flex items-center justify-center shadow-sm">
              <Brain className="w-6 h-6 text-[var(--primary)] animate-pulse" />
            </div>
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">
            {isUnifiedSession ? 'Loading unified Level 1 session...' : 'Starting your Level 1 session...'}
          </p>
        </div>
      </div>
    );
  }

  // Error state
  const hasSessionData = isUnifiedSession
    ? unifiedLevelSession.state.atomData
    : state.sessionData;

  if (currentState.error && !hasSessionData) {
    const handleErrorAction = () => {
      if (isUnifiedSession && sessionId) {
        // Navigate back to unified session
        unifiedLevelSession.backToUnifiedSession();
      } else {
        // Try again for regular sessions
        initializeSession();
      }
    };

    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8 bg-[var(--card)] rounded-xl shadow-sm">
          <XCircle className="w-16 h-16 text-[var(--muted)] mx-auto mb-4" />
          <h2 className="text-xl font-bold text-[var(--foreground)] mb-2">
            {isUnifiedSession ? 'Unified Session Error' : 'Session Error'}
          </h2>
          <p className="text-[var(--foreground-secondary)] mb-6">{currentState.error}</p>
          <button
            onClick={handleErrorAction}
            className="bg-[var(--primary)] text-white px-6 py-3 rounded-lg hover:bg-[var(--primary-hover)] transition-colors font-medium"
          >
            {isUnifiedSession ? 'Back to Unified Session' : 'Try Again'}
          </button>
        </div>
      </div>
    );
  }

  // No session data
  const hasAtomData = isUnifiedSession
    ? unifiedLevelSession.state.atomData
    : (state.sessionData && state.currentAtom);

  if (!hasAtomData) {
    const handleBackAction = () => {
      if (isUnifiedSession) {
        unifiedLevelSession.backToUnifiedSession();
      } else {
        handleBackToReview();
      }
    };

    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center bg-[var(--card)] p-8 rounded-xl shadow-sm">
          <Brain className="w-16 h-16 text-[var(--muted)] mx-auto mb-4" />
          <p className="text-[var(--foreground-secondary)] mb-6">
            {isUnifiedSession ? 'No atom data available for unified session' : 'No atoms available for review'}
          </p>
          <button
            onClick={handleBackAction}
            className="px-6 py-3 border border-[var(--border)] text-[var(--foreground-secondary)] rounded-lg hover:bg-[var(--accent)] transition-colors font-medium"
          >
            {isUnifiedSession ? 'Back to Unified Session' : 'Back to Review'}
          </button>
        </div>
      </div>
    );
  }



  // Main render for regular sessions
  return (
    <div className="min-h-screen bg-[var(--background-secondary)]">
      {/* Error Notification */}
      {state.error && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 max-w-md w-full mx-4">
          <div className={`p-4 rounded-lg shadow-lg border-l-4 animate-slide-down ${getNotificationStyle(state.error)}`}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">{state.error}</p>
              <button
                onClick={() => updateState({ error: null })}
                className="ml-3 text-[var(--muted)] hover:text-[var(--foreground-secondary)] transition-colors"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Layout - Clean Grid Structure */}
      <div className="max-w-7xl mx-auto px-4 pt-2 pb-4">
        {/* Header Section - Compact */}
        <div className="mb-4">
          <div className="flex items-center justify-between">
            {/* Left: Navigation and Title */}
            <div className="flex items-center space-x-2">
              <button
                onClick={handleBackToReview}
                className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--muted)]" />
              </button>
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 bg-[var(--primary-light)] rounded-lg flex items-center justify-center">
                  <Brain className="w-4 h-4 text-[var(--primary)]" />
                </div>
                <div>
                  <h1 className="text-base font-bold text-[var(--foreground)]">
                    Level 1: Recognition
                  </h1>
                  <p className="text-xs text-[var(--muted)] truncate max-w-[200px]">
                    {state.currentAtom?.title || 'Loading...'}
                    {isUnifiedSession && sessionId && (
                      <span className="ml-2 text-[var(--primary)]">
                        • {sessionId.substring(0, 8)}...
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Center Section - Current Atom Info */}
            {state.currentAtom && (
              <div className="hidden md:flex items-center space-x-4 bg-[var(--accent)] rounded-lg px-4 py-2 border border-[var(--border)]">
                <Brain className="w-4 h-4 text-[var(--primary)]" />
                <div className="text-center">
                  <p className="text-sm font-medium text-[var(--foreground)] truncate max-w-48">
                    {state.currentAtom.title}
                  </p>
                  <div className="flex items-center space-x-3 text-xs text-[var(--foreground-secondary)]">
                    <span>Level 1</span>
                    <span>•</span>
                    <span>Status: Active</span>
                  </div>
                </div>
              </div>
            )}

            {/* Right: Progress Section - Like Level 2 */}
            <div className="flex items-center space-x-4">
              {/* Progress Indicator */}
              <div className="hidden sm:flex items-center space-x-2 text-sm text-[var(--foreground-secondary)]">
                <Brain className="w-4 h-4" />
                <span>{(state.sessionData?.progress.currentAtomIndex || 0) + 1} / {totalDueAtoms}</span>
              </div>

              {/* Progress Bar */}
              <div className="hidden md:block w-24">
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-[var(--primary)] h-2 rounded-full transition-all duration-300"
                    style={{ width: `${totalDueAtoms > 0 ? (((state.sessionData?.progress.currentAtomIndex || 0) + 1) / totalDueAtoms) * 100 : 0}%` }}
                  />
                </div>
              </div>

              {/* End Session Button */}
              <button
                onClick={handleBackToReview}
                className="p-2 rounded-md border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
                title="End Session"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>

          </div>

          {/* Mobile Atom Info */}
          {state.currentAtom && (
            <div className="md:hidden mt-3 p-3 bg-[var(--accent)] rounded-lg border border-[var(--border)]">
              <div className="flex items-center space-x-2 mb-1">
                <Brain className="w-4 h-4 text-[var(--primary)]" />
                <p className="text-sm font-medium text-[var(--foreground)] truncate">
                  {state.currentAtom.title}
                </p>
              </div>
              <div className="flex items-center space-x-4 text-xs text-[var(--foreground-secondary)]">
                <span>Level 1</span>
                <span>Status: Active</span>
              </div>
            </div>
          )}
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Question Types Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-4">
              <h2 className="text-base font-semibold text-[var(--foreground)] mb-2">Question Types</h2>
              {/* Attempt counter */}
              <div className="mb-2 text-xs text-[var(--primary)] font-semibold">
                Attempt: {state.currentAttempt} / {state.maxAttempts}
              </div>
              {state.currentAttempt > state.maxAttempts ? (
                <p className="text-xs text-[var(--error)] mb-3">Maximum attempts reached. Please choose an option below.</p>
              ) : state.currentAttempt > 1 ? (
                <p className="text-xs text-[var(--warning)] mb-3">Choose a question type to try again</p>
              ) : (
                <p className="text-xs text-[var(--muted)] mb-3">Choose your preferred learning format</p>
              )}

              <div className="space-y-2">
                {questionTypeOptions.map((option) => {
                  const IconComponent = getIconComponent(option.icon);
                  const isSelected = state.selectedQuestionType === option.id;
                  const isLocked = state.questionTypesLocked && !isSelected;

                  return (
                    <button
                      key={option.id}
                      onClick={() => {
                        if (!isLocked) {
                          handleQuestionTypeSelect(option.id);
                        }
                      }}
                      disabled={isLocked}
                      className={`w-full p-3 rounded-lg border-2 transition-all text-left ${
                        isSelected
                          ? 'border-[var(--primary)] bg-[var(--primary-light)]'
                          : isLocked
                          ? 'border-[var(--border)] bg-[var(--accent)] opacity-50 cursor-not-allowed'
                          : 'border-[var(--border)] hover:border-[var(--border-light)] hover:bg-[var(--accent)]'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                          isSelected ? 'bg-[var(--primary)]' : 'bg-[var(--muted-light)]'
                        }`}>
                          <IconComponent className={`w-3 h-3 ${
                            isSelected ? 'text-white' : 'text-[var(--muted)]'
                          }`} />
                        </div>
                        <div>
                          <h3 className={`font-medium text-xs ${
                            isSelected ? 'text-[var(--primary)]' : 'text-[var(--foreground)]'
                          }`}>
                            {option.name}
                          </h3>
                          <p className={`text-xs ${
                            isSelected ? 'text-[var(--primary-hover)]' : 'text-[var(--muted)]'
                          }`}>
                            {option.description}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Main Question Area */}
          <div className="lg:col-span-3">
            {!state.selectedQuestionType ? (
              // Welcome message
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-8 text-center">
                <div className="w-12 h-12 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-4">
                  <Brain className="w-6 h-6 text-[var(--primary)]" />
                </div>
                <h2 className="text-xl font-bold text-[var(--foreground)] mb-2">Ready to Learn?</h2>
                <p className="text-[var(--foreground-secondary)] text-sm text-center">
                  Choose a question type from the sidebar to get started with your review session.
                </p>
              </div>
            ) : state.isLoading && !state.currentQuestion ? (
              // Loading question
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-8 text-center">
                <div className="w-12 h-12 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                  <Brain className="w-6 h-6 text-[var(--primary)]" />
                </div>
                <h3 className="text-base font-semibold text-[var(--foreground)] mb-2">Generating Question...</h3>
                <p className="text-[var(--foreground-secondary)] text-sm">
                  Creating your {questionTypeOptions.find(q => q.id === state.selectedQuestionType)?.name.toLowerCase()} question
                </p>
              </div>
            ) : state.currentQuestion && state.selectedQuestionType ? (
              // Show question content
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] overflow-hidden">
                {/* Question Type Header */}
                <div className="bg-[var(--primary-light)] px-4 py-3 border-b border-[var(--border-light)]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="w-8 h-8 bg-[var(--primary)] rounded-lg flex items-center justify-center">
                        {(() => {
                          const IconComponent = getIconComponent(questionTypeOptions.find(q => q.id === state.selectedQuestionType)?.icon || 'CheckCircle');
                          return <IconComponent className="w-4 h-4 text-white" />;
                        })()}
                      </div>
                      <div>
                        <h3 className="font-semibold text-[var(--primary)] text-sm">
                          {questionTypeOptions.find(q => q.id === state.selectedQuestionType)?.name}
                        </h3>
                        <p className="text-xs text-[var(--primary-hover)]">
                          {questionTypeOptions.find(q => q.id === state.selectedQuestionType)?.description}
                        </p>
                      </div>
                    </div>
                    {/* Action Buttons */}
                    <div className="flex space-x-2">
                      {/* Report Question Button */}
                      <button
                        onClick={() => {
                          // Handle report question functionality
                          if (window.confirm('Report this question as problematic? This helps us improve AI-generated content.')) {
                            // TODO: Implement report question API call
                            alert('Thank you for your feedback! We will review this question.');
                          }
                        }}
                        disabled={state.isLoading}
                        className="px-3 py-1.5 text-xs font-medium text-[var(--warning)] border border-[var(--warning)] rounded-lg hover:bg-[var(--warning-light)] transition-colors disabled:opacity-50 flex items-center space-x-1"
                        title="Report this question"
                      >
                        <Flag className="w-3 h-3" />
                        <span>Report</span>
                      </button>
                      {/* Skip Atom Button */}
                      <button
                        onClick={() => {
                          // Handle skip atom functionality
                          if (window.confirm('Are you sure you want to skip this atom? It will be scheduled for review later.')) {
                            handleSkipAtom();
                          }
                        }}
                        disabled={state.isLoading}
                        className="px-3 py-1.5 text-xs font-medium text-[var(--error)] border border-[var(--error)] rounded-lg hover:bg-[var(--error-light)] transition-colors disabled:opacity-50 flex items-center space-x-1"
                        title="Skip this atom"
                      >
                        <SkipForward className="w-3 h-3" />
                        <span>Skip Atom</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Question Content */}
                <div className="p-6">
                  <div className="text-center mb-6">
                    {/* Only show question header for non-flashcard types */}
                    {state.currentQuestion.questionType !== 'flashcard' && (
                      <h2 className="text-xl font-bold text-[var(--foreground)] mb-3 leading-relaxed">
                        {state.currentQuestion.question}
                      </h2>
                    )}
                    {state.currentQuestion.guidance && (
                      <p className="text-[var(--foreground-secondary)] text-sm">{state.currentQuestion.guidance}</p>
                    )}
                  </div>

                  {/* Question content rendered based on type */}
                  <QuestionRenderer
                    currentQuestion={state.currentQuestion}
                    selectedAnswer={state.selectedAnswer}
                    setSelectedAnswer={(answer) => updateState({ selectedAnswer: answer })}
                    showFlashcardBack={state.showFlashcardBack}
                    setShowFlashcardBack={(show) => updateState({ showFlashcardBack: show })}
                    hasAnswered={state.hasAnswered}
                    currentAttempt={state.currentAttempt}
                    maxAttempts={state.maxAttempts}
                    onFlashcardAnswer={handleFlashcardAnswer}
                  />

                  {/* Enhanced Feedback Section */}
                  {state.feedback && (
                    <div className={`mt-6 p-5 rounded-xl border-2 ${
                      state.feedback.isCorrect
                        ? 'bg-[var(--success-light)] border-[var(--success)]'
                        : 'bg-[var(--error-light)] border-[var(--error)]'
                    }`}>
                      <div className="flex items-start space-x-4">
                        {state.feedback.isCorrect ? (
                          <div className="w-8 h-8 bg-[var(--success)] rounded-full flex items-center justify-center flex-shrink-0">
                            <CheckCircle className="w-5 h-5 text-white" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 bg-[var(--error)] rounded-full flex items-center justify-center flex-shrink-0">
                            <XCircle className="w-5 h-5 text-white" />
                          </div>
                        )}
                        <div className="flex-1">
                          {/* Main feedback message */}
                          <p className={`font-semibold mb-2 text-sm ${
                            state.feedback.isCorrect ? 'text-[var(--success)]' : 'text-[var(--error)]'
                          }`}>
                            {state.feedback.message}
                          </p>

                          {/* Detailed explanation */}
                          {state.feedback.explanation && (
                            <div className={`text-xs leading-relaxed ${
                              state.feedback.isCorrect ? 'text-[var(--success)]' : 'text-[var(--error)]'
                            }`}>
                              {/* Parse and render explanation with formatting */}
                              {state.feedback.explanation.split('**').map((part, index) => {
                                if (index % 2 === 1) {
                                  // Bold text between **
                                  return <strong key={index} className="font-semibold">{part}</strong>;
                                }
                                return <span key={index}>{part}</span>;
                              })}
                            </div>
                          )}



                          {/* Learning tip for correct answers */}
                          {state.feedback.isCorrect && state.currentQuestion?.hint && (
                            <div className="mt-3 p-3 bg-white/20 rounded-lg border border-white/30">
                              <p className="text-xs font-medium text-[var(--success)] mb-1">
                                🎯 Keep Learning:
                              </p>
                              <p className="text-xs text-[var(--success)]">
                                {state.currentQuestion.hint}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex justify-between items-center mt-6 pt-4 border-t border-[var(--border-light)]">
                    <div>
                      {!state.showHint && state.currentQuestion.hint && !state.hasAnswered && (
                        <button
                          onClick={handleRequestHint}
                          className="flex items-center space-x-1 px-3 py-2 text-[var(--muted)] border border-[var(--border)] rounded-lg hover:bg-[var(--accent)] transition-colors text-xs font-medium"
                        >
                          <HelpCircle className="w-3 h-3" />
                          <span>Hint</span>
                        </button>
                      )}
                    </div>

                    <div className="flex space-x-2">
                      {!state.hasAnswered && state.selectedAnswer && state.currentQuestion.questionType !== 'flashcard' && state.currentQuestion.questionType !== 'matching' && (
                        <button
                          onClick={handleSubmitAnswer}
                          disabled={state.isLoading}
                          className="bg-[var(--primary)] text-white px-4 py-2 rounded-lg hover:bg-[var(--primary-hover)] transition-colors font-medium disabled:opacity-50 text-sm"
                        >
                          {state.isLoading ? 'Submitting...' : 'Submit Answer'}
                        </button>
                      )}

                      {/* Continue to Level 2 button - shows when answer is correct */}
                      {state.hasAnswered && (state.hasCorrectAnswer || state.feedback?.isCorrect) && (
                        <button
                          onClick={handleNextLevel}
                          className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-colors font-bold flex items-center space-x-2 text-base shadow-lg"
                        >
                          <span>🎉 Continue to Level 2</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                      {state.hasAnswered && !state.hasCorrectAnswer && state.currentAttempt > state.maxAttempts && (
                        <div className="flex flex-col space-y-2">
                          <div className="text-sm text-red-600 font-medium text-center">
                            Level 1 failed after 3 attempts. Choose your next action:
                          </div>
                          <div className="flex space-x-2">
                            <button
                              onClick={() => handleBackToReview()}
                              className="bg-[var(--muted)] text-white px-4 py-2 rounded-lg hover:bg-[var(--foreground-secondary)] transition-colors font-medium flex items-center space-x-1 text-sm"
                            >
                              <span>Back to Review</span>
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => {
                                // Skip this atom and continue with session
                                handleSkipAtom();
                              }}
                              className="bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 transition-colors font-medium flex items-center space-x-1 text-sm"
                            >
                              <span>Skip & Continue</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              // No question available
              <div className="bg-[var(--card)] rounded-xl shadow-sm border border-[var(--border)] p-8 text-center">
                <Brain className="w-12 h-12 text-[var(--muted)] mx-auto mb-4" />
                <p className="text-[var(--foreground-secondary)] text-sm">No question available</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <ContinueChoiceModal
        isOpen={state.showContinueChoice}
        remainingAttempts={state.remainingAttempts}
        isLoading={state.isLoading}
        onContinueChoice={handleContinueChoice}
      />

      <MaxAttemptsModal
        isOpen={state.showMaxAttemptsChoice}
        isLoading={state.isLoading}
        onMaxAttemptsChoice={handleMaxAttemptsChoice}
      />

      {/* Custom Animations Styles */}
      <style jsx>{`
        @keyframes slide-down {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .animate-slide-down { 
          animation: slide-down 0.4s ease-out; 
        }
      `}</style>
    </div>
  );
}
