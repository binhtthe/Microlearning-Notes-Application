import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  BackHandler,
  Dimensions,
  Animated,
  Modal,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { ThemedView, ThemedText } from '@/src/components/shared/common';

// Import mobile dependencies
import { useUnifiedSession } from '@/src/hooks/unifiedReview/useUnifiedSession';
import { QuestionType } from '@/src/types/unifiedReviewSession';
import { SubmitReportRequest, SubmitReportResponse } from '@/src/types/report';
import reportService from '@/src/services/api/reportService';
import { useAuth } from '@/src/context/AuthContext';
import { useToastContext } from '@/src/contexts/ToastContext';

// Import mobile components
import SkipAtomConfirmation from '@/src/components/unifiedReview/SkipAtomConfirmation';
import SkipLoadingOverlay from '@/src/components/unifiedReview/SkipLoadingOverlay';
import ReportPopup from '@/src/components/unifiedReview/ReportPopup';
import SegmentedProgressBar from '@/src/components/unifiedReview/SegmentedProgressBar';
import CompletionChoice from '@/src/components/unifiedReview/CompletionChoice';

// Import level-specific components
import { Level2SessionOrchestrator } from '@/src/components/unifiedReview/level2/Level2SessionOrchestrator';
import { Level3SessionOrchestrator } from '@/src/components/unifiedReview/level3/Level3SessionOrchestrator';
import { QuestionContentRenderer } from '@/src/components/unifiedReview/level1/QuestionContentRenderer';

// Note: Using ToastContext for notifications instead of custom notification system

// Auto-adjusting text component
function AutoAdjustText({ 
  text, 
  style, 
  maxWidth, 
  minFontSize = 10, 
  maxFontSize = 16 
}: { 
  text: string; 
  style?: any; 
  maxWidth: number; 
  minFontSize?: number; 
  maxFontSize?: number; 
}) {
  const [fontSize, setFontSize] = useState(maxFontSize);
  const screenWidth = Dimensions.get('window').width;

  useEffect(() => {
    if (!text) return;
    
    // Calculate available width (accounting for back button and action icons)
    const availableWidth = maxWidth || (screenWidth - 120); // 120px for back button + action icons
    
    // Start with max font size and reduce until text fits
    let currentFontSize = maxFontSize;
    const textLength = text.length;
    
    // Simple heuristic: longer text needs smaller font
    if (textLength > 50) currentFontSize = 12;
    else if (textLength > 30) currentFontSize = 14;
    else if (textLength > 20) currentFontSize = 15;
    else currentFontSize = 16;
    
    // Ensure font size is within bounds
    currentFontSize = Math.max(minFontSize, Math.min(maxFontSize, currentFontSize));
    
    setFontSize(currentFontSize);
  }, [text, maxWidth, minFontSize, maxFontSize, screenWidth]);

  return (
    <Text style={[style, { fontSize }]} numberOfLines={1}>
      {text}
    </Text>
  );
}

// Note: NotificationSystem component removed - using ToastContext instead

function UnifiedSessionContent() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const sessionId = params.sessionId as string | undefined;
  const { user } = useAuth();

  // Debug logging for URL parameters
  useEffect(() => {
    console.log('🔍 [DEBUG] Session page loaded with URL params:', {
      params,
      sessionId,
      allParams: JSON.stringify(params)
    });
  }, [params, sessionId]);
  const insets = useSafeAreaInsets();
  const toast = useToastContext();

  // Use the unified session hook - native state management
  const {
    status,
    currentAtomIndex,
    currentAtom,
    currentQuestion,
    userAnswer,
    selectedAnswer,
    hasAnswered,
    isSubmitting,
    isLoading,
    isSwappingQuestion,
    isPausing,
    questionSwapCount,
    feedback,
    sessionMetrics,
    error,
    isWaitingForQuestionTypeSelection,
    selectedDifficulty,
    showDifficultySelection,
    currentAction,
    allAtoms,
    sessionType,
    noteId,
    pendingProgression,
    submitAnswer,
    setUserAnswer,
    setSelectedAnswer,
    generateLevel1Question,
    generateLevel2Question,
    generateLevel3Question,
    swapLevel3Question,
    selectDifficulty,
    showLevel3DifficultySelection,
    continueAfterSuccess,
    continueToNextAtom,
    pauseSession,
    resetCurrentAction,
    skipAtom,
    getCurrentAttemptNumber
  } = useUnifiedSession(sessionId, user?.userid);

  // Debug logging for session data
  useEffect(() => {
    console.log('🔍 [DEBUG] Session component loaded with:', {
      sessionId,
      sessionType,
      noteId,
      status,
      isPausing,
      currentAtom: currentAtom?.title,
      userId: user?.userid
    });
  }, [sessionId, sessionType, noteId, status, isPausing, currentAtom?.title, user?.userid]);

  // Question type selection state
  const [selectedQuestionType, setSelectedQuestionType] = useState<QuestionType | null>(null);
  const [isGeneratingLevel1Question, setIsGeneratingLevel1Question] = useState(false);
  const [userHasSelectedQuestionType, setUserHasSelectedQuestionType] = useState(false);
  const [questionTypesLocked, setQuestionTypesLocked] = useState(false);

  // Flashcard state for Level 1
  const [showFlashcardBack, setShowFlashcardBack] = useState(false);

  // Handle flashcard answer
  const handleFlashcardAnswer = (remembered: boolean) => {
    const answer = remembered ? 'correct' : 'incorrect';
    setSelectedAnswer(answer);
    submitAnswer(answer);
  };

  // Skip confirmation state
  const [showSkipConfirmation, setShowSkipConfirmation] = useState(false);
  const [isSkipping, setIsSkipping] = useState(false);
  const [skipProgress, setSkipProgress] = useState({ current: 0, total: 0, message: '' });

  // Report popup state
  const [showReportPopup, setShowReportPopup] = useState(false);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Note: Using ToastContext for notifications instead of custom notification system

  // Level popup states
  const [level1PopupClosed, setLevel1PopupClosed] = useState(false);
  const [level2PopupClosed, setLevel2PopupClosed] = useState(false);
  const [level3PopupClosed, setLevel3PopupClosed] = useState(false);

  // Debug report popup state
  useEffect(() => {
    console.log('🚩 Report popup state changed:', {
      showReportPopup,
      atomId: currentAtom?.atomId,
      atomTitle: currentAtom?.title,
      sessionId,
      currentLevel: currentAtom?.currentLevel
    });
  }, [showReportPopup, currentAtom?.atomId, currentAtom?.title, sessionId, currentAtom?.currentLevel]);

  // Rotation animation for loading icon
  const rotationValue = useRef(new Animated.Value(0)).current;

  // Start rotation animation when generating question
  useEffect(() => {
    if (isGeneratingLevel1Question) {
      const startRotation = () => {
        rotationValue.setValue(0);
        Animated.loop(
          Animated.timing(rotationValue, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          })
        ).start();
      };
      startRotation();
    } else {
      rotationValue.stopAnimation();
    }
  }, [isGeneratingLevel1Question, rotationValue]);

  // Level 2 preview state management
  const [level2PreviewState, setLevel2PreviewState] = useState({
    showContentPreview: false,
    contentPreviewTimeLeft: 0,
    canStartTyping: false,
    previewPhase: 'showing' as 'showing' | 'waiting' | 'ready' | 'completed'
  });

  // Handle Android back button
  useEffect(() => {
    const backAction = () => {
      handleBackNavigation();
      return true;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, []);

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
  };

  const skipAtomWithProgress = async () => {
    console.log('🔄 skipAtomWithProgress called', {
      hasCurrentAtom: !!currentAtom,
      currentLevel: currentAtom?.currentLevel,
      currentAtomId: currentAtom?.atomId
    });

    if (!currentAtom) {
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

      console.log('✅ Skip process completed successfully');
      setTimeout(() => {
        setIsSkipping(false);
        setSkipProgress({ current: 0, total: 0, message: '' });
        console.log('✅ Skip state reset after successful completion');
      }, 500);

    } catch (error) {
      console.error('❌ Error skipping atom:', error);
      setIsSkipping(false);
      setSkipProgress({ current: 0, total: 0, message: '' });

      // Use ToastContext for error notification
      toast.error('Failed to skip atom. Please try again.');
    }
  };

  const handleSkipCancel = () => {
    setShowSkipConfirmation(false);
  };

  // Report handlers (removed unused handlers)

  const handleReportSubmit = async (reportRequest: SubmitReportRequest) => {
    setIsSubmittingReport(true);
    try {
      const response: SubmitReportResponse = await reportService.submitReport(reportRequest);

      // Use ToastContext for success notification
      toast.success('Report submitted successfully! Thank you for your feedback!');

      console.log('Report submitted successfully:', response);
    } catch (error: unknown) {
      console.error('Failed to submit report:', error);

      const errorMessage = error instanceof Error ? error.message : 'Failed to submit report. Please try again.';

      // Use ToastContext for error notification
      toast.error(errorMessage);

      throw error;
    } finally {
      setIsSubmittingReport(false);
    }
  };

  // Function to handle back navigation based on sessionType
  const handleBackNavigation = async () => {
    console.log('🔙 [DEBUG] ===== BACK NAVIGATION FUNCTION CALLED =====');
    console.log('🔙 [DEBUG] Back navigation triggered:', {
      status,
      isPausing,
      sessionType,
      noteId,
      sessionId
    });

    // If session is being paused, wait a moment for it to complete
    if (isPausing) {
      console.log('⏳ Pause in progress, waiting for completion...');
      // Wait a bit for the pause to complete
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    // If session is paused or was being paused, navigate with pause parameters
    if (status === 'paused' || isPausing) {
      if (sessionType === 'note-specific' && noteId) {
        console.log('🔄 Back navigation during/after pause - redirecting to note statistics with pause params');
        router.push(`/notes/${noteId}/statistics?fromPause=true&sessionId=${sessionId || ''}&atomTitle=${currentAtom?.title || 'Unknown Atom'}&currentLevel=${currentAtom?.currentLevel?.toString() || '1'}`);
      } else {
        console.log('🔄 Back navigation during/after pause - redirecting to review tab with pause params');
        router.push(`/(tabs)/review?fromPause=true&sessionId=${sessionId || ''}&atomTitle=${currentAtom?.title || 'Unknown Atom'}&currentLevel=${currentAtom?.currentLevel?.toString() || '1'}`);
      }
    } else {
      // Normal back navigation
      if (sessionType === 'note-specific' && noteId) {
        console.log('🔙 Normal back navigation to note statistics page');
        router.push(`/notes/${noteId}/statistics`);
      } else {
        console.log('🔙 Normal back navigation to review tab');
        router.push('/(tabs)/review');
      }
    }
  };

  // Calculate next atom information for skip confirmation
  const getNextAtomInfo = () => {
    if (!sessionMetrics || !currentAtom) return null;

    const totalAtoms = sessionMetrics.totalAtoms || 0;
    const currentIndex = currentAtomIndex || 0;
    const isLastAtom = currentIndex >= totalAtoms - 1;

    if (isLastAtom) {
      return { isLastAtom: true, nextAtom: null };
    }

    return {
      isLastAtom: false,
      nextAtom: {
        title: "Next atom in your learning sequence",
        currentLevel: 1
      }
    };
  };

  const nextAtomInfo = getNextAtomInfo();

  // Generate Level 2 question if missing
  useEffect(() => {
    if (currentAtom && currentAtom.currentLevel === 2 && !currentQuestion && !hasAnswered && !isSubmitting) {
      generateLevel2Question();
    }
  }, [currentAtom, currentQuestion, hasAnswered, isSubmitting, generateLevel2Question]);

  // Show difficulty selection for Level 3 if no question and not already showing difficulty selection
  useEffect(() => {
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

  // Auto-redirect when session is paused or completed based on session type
  useEffect(() => {
    console.log('📊 Session status changed:', {
      status,
      isPausing,
      sessionType,
      noteId,
      sessionId
    });

    if (status === 'paused') {
      console.log('⏸️ Session paused detected, setting up auto-redirect');
      // Add a small delay to ensure the pause operation is fully complete
      const redirectTimer = setTimeout(() => {
        if (sessionType === 'note-specific' && noteId) {
          console.log('🔄 Auto-redirecting to note statistics page for paused note-specific session:', {
            noteId,
            sessionType,
            sessionId
          });
          router.push(`/notes/${noteId}/statistics?fromPause=true&sessionId=${sessionId || ''}&atomTitle=${currentAtom?.title || 'Unknown Atom'}&currentLevel=${currentAtom?.currentLevel?.toString() || '1'}`);
        } else {
          console.log('🔄 Auto-redirecting to review tab for paused daily session:', {
            sessionType: sessionType || 'daily (fallback)',
            sessionId
          });
          router.push(`/(tabs)/review?fromPause=true&sessionId=${sessionId || ''}&atomTitle=${currentAtom?.title || 'Unknown Atom'}&currentLevel=${currentAtom?.currentLevel?.toString() || '1'}`);
        }
      }, 100); // Small delay to ensure state is stable

      return () => clearTimeout(redirectTimer);
    } else if (status === 'completed') {
      if (sessionType === 'note-specific' && noteId) {
        console.log('🎉 Session completed - redirecting to results page for note-specific session:', {
          noteId,
          sessionType,
          sessionId
        });
        router.push(`/unifiedReview/results?sessionId=${sessionId || ''}&sessionType=note-specific&noteId=${noteId}`);
      } else {
        console.log('🎉 Session completed - redirecting to results page for daily session:', {
          sessionType: sessionType || 'daily (fallback)',
          sessionId
        });
        router.push(`/unifiedReview/results?sessionId=${sessionId || ''}&sessionType=daily`);
      }
    }
  }, [status, router, sessionId, currentAtom, sessionType, noteId]);

  // Initialize Level 2 preview when question loads
  useEffect(() => {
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
  useEffect(() => {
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

  // Handle question type state for Level 1
  useEffect(() => {
    console.log('🔄 useEffect triggered:', {
      currentQuestion: currentQuestion?.questionType,
      selectedQuestionType,
      feedback: !!feedback,
      hasAnswered,
      isWaitingForQuestionTypeSelection,
      userHasSelectedQuestionType
    });

    if (currentQuestion && currentQuestion.level === 1) {
      // When user submits answer and gets it wrong, unlock for retry
      if (feedback && !feedback.isCorrect && hasAnswered) {
        console.log('🔄 Unlocking question types after wrong answer');
        setQuestionTypesLocked(false);
        // Don't clear selection immediately - let user choose to change or retry
      } else if (!hasAnswered && currentQuestion) {
        // Lock when question is active and not yet answered
        setQuestionTypesLocked(true);
      }

      // Set initial question type only when first loading a question (not after user selections)
      if (!selectedQuestionType && !feedback && !userHasSelectedQuestionType && !isGeneratingLevel1Question) {
        console.log('🔄 Setting selectedQuestionType to:', currentQuestion.questionType);
        setSelectedQuestionType(currentQuestion.questionType as QuestionType);
      }
    } else if (isWaitingForQuestionTypeSelection) {
      console.log('🔄 Resetting for question type selection');
      setSelectedQuestionType(null);
      setUserHasSelectedQuestionType(false);
      setQuestionTypesLocked(false);
    }
  }, [currentQuestion, selectedQuestionType, feedback, hasAnswered, isWaitingForQuestionTypeSelection, userHasSelectedQuestionType, isGeneratingLevel1Question, getCurrentAttemptNumber]);

  // Sync selectedQuestionType with newly generated question
  useEffect(() => {
    if (currentQuestion && currentQuestion.level === 1 && userHasSelectedQuestionType && !isGeneratingLevel1Question) {
      if (selectedQuestionType !== currentQuestion.questionType) {
        console.log('🔄 Syncing selectedQuestionType with generated question:', {
          from: selectedQuestionType,
          to: currentQuestion.questionType
        });
        setSelectedQuestionType(currentQuestion.questionType as QuestionType);
      }
    }
  }, [currentQuestion, selectedQuestionType, userHasSelectedQuestionType, isGeneratingLevel1Question]);

  // Reset popup states when currentAction changes
  useEffect(() => {
    if (currentAction !== 'show_level1_failure_feedback') {
      setLevel1PopupClosed(false);
    }
  }, [currentAction]);

  useEffect(() => {
    if (currentAction !== 'show_level2_failure_feedback') {
      setLevel2PopupClosed(false);
    }
  }, [currentAction]);

  useEffect(() => {
    if (currentAction !== 'show_level3_feedback') {
      setLevel3PopupClosed(false);
    }
  }, [currentAction]);

  // Level 1 question type selection handlers
  const handleQuestionTypeSelect = async (questionType: QuestionType) => {
    console.log('🎯 Question type selected:', questionType);
    setSelectedQuestionType(questionType);
    setUserHasSelectedQuestionType(true);
    setQuestionTypesLocked(true); // Lock other question types after selection
    setIsGeneratingLevel1Question(true);

    try {
      await generateLevel1Question(questionType);
    } catch (error) {
      console.error('❌ Error generating Level 1 question:', error);

      // Use ToastContext for error notification
      toast.error('Failed to generate question. Please try again.');

      // Reset states on error
      setQuestionTypesLocked(false);
      setSelectedQuestionType(null);
      setUserHasSelectedQuestionType(false);
    } finally {
      setIsGeneratingLevel1Question(false);
    }
  };

  // Handle changing question type (for retry after wrong answer)
  const handleChangeQuestionType = () => {
    setQuestionTypesLocked(false);
    setSelectedQuestionType(null);
    setUserHasSelectedQuestionType(false);
    setShowFlashcardBack(false);
    // Reset the session to question type selection mode
    // The unified session hook will handle the state reset
    console.log('🔄 Changing question type - resetting to selection mode');
  };

  // Error state
  if (error) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <View style={styles.errorIcon}>
            <Ionicons name="alert-circle" size={32} color="#dc2626" />
          </View>
          <Text style={styles.errorTitle}>Session Error</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <TouchableOpacity
            onPress={handleBackNavigation}
            style={[styles.actionButton, styles.primaryButton]}
            activeOpacity={0.8}
          >
            <Text style={styles.actionButtonText}>Back to Review</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Loading state
  if (isLoading && !currentAtom) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7c3aed" />
          <Text style={styles.loadingText}>Loading session...</Text>
        </View>
      </View>
    );
  }

  // No current atom state
  if (!currentAtom) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <View style={styles.errorIcon}>
            <Ionicons name="help-circle" size={32} color="#6b7280" />
          </View>
          <Text style={styles.errorTitle}>No Atom Available</Text>
          <Text style={styles.errorMessage}>No atom is currently available for review.</Text>
          <TouchableOpacity
            onPress={handleBackNavigation}
            style={[styles.actionButton, styles.primaryButton]}
            activeOpacity={0.8}
          >
            <Text style={styles.actionButtonText}>Back to Review</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Main render
  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Custom Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              console.log('🔙 [DEBUG] Back button pressed!');
              handleBackNavigation();
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={24} color={currentColors.text} />
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
            <AutoAdjustText
              text={currentAtom?.title || 'Review Session'}
              style={styles.headerTitle}
              maxWidth={Dimensions.get('window').width - 140}
              minFontSize={10}
              maxFontSize={16}
            />
            {currentAtom && (
              <ThemedText style={styles.headerSubtitle}>
                Level {currentAtom.currentLevel}: {
                  currentAtom.currentLevel === 1 ? 'Recognition' :
                  currentAtom.currentLevel === 2 ? 'Expression' :
                  currentAtom.currentLevel === 3 ? 'Application' : 'Review'
                }
              </ThemedText>
            )}
          </View>
        </View>

        {/* Action Icons in Header */}
        <View style={styles.headerActionIcons}>
          {/* Skip Atom Button - only show when session data is available */}
          {sessionMetrics && currentAtom && (
            <TouchableOpacity
              onPress={handleSkipAtomClick}
              style={styles.headerActionIcon}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="play-skip-forward" size={16} color="#3b82f6" />
            </TouchableOpacity>
          )}

          {/* Pause Button - only show when session data is available */}
          {sessionMetrics && currentAtom && (
            <TouchableOpacity
              onPress={() => {
                console.log('⏸️ [DEBUG] Pause button pressed in header!');
                console.log('⏸️ [DEBUG] Current session state:', {
                  sessionId,
                  sessionType,
                  noteId,
                  status,
                  isPausing
                });
                pauseSession();
              }}
              style={styles.headerActionIcon}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="pause" size={16} color="#f59e0b" />
            </TouchableOpacity>
          )}

          {/* Report Button - always available */}
          <TouchableOpacity
            onPress={() => {
              console.log('🚩 Report button clicked, opening popup...', {
                atomId: currentAtom?.atomId,
                atomTitle: currentAtom?.title,
                currentLevel: currentAtom?.currentLevel,
                questionId: currentQuestion?.questionId,
                sessionId
              });
              setShowReportPopup(true);
            }}
            style={styles.headerActionIcon}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="flag" size={16} color="#ef4444" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Progress Bar */}
      {sessionMetrics && currentAtom && (
        <View style={styles.progressContainer}>
          <SegmentedProgressBar
            currentAtomIndex={currentAtomIndex || 0}
            totalAtoms={sessionMetrics.totalAtoms || 1}
            currentAtom={{
              atomId: currentAtom.atomId,
              isCompleted: false,
              completionStatus: 'in-progress'
            }}
            allAtoms={allAtoms}
          />
        </View>
      )}



      {/* Main Content */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Question Type Selection Row - Always Visible */}
        {currentAtom && currentAtom.currentLevel === 1 && currentAction !== 'show_level3_feedback' && (
          <View style={styles.questionTypeContainer}>
                          <View style={styles.questionTypeHeader}>
                <ThemedText style={styles.questionTypeTitle}>Question Types</ThemedText>
                <View style={styles.questionTypeSubtitleContainer}>
                  {getCurrentAttemptNumber() > 1 && (
                    <View style={[
                      styles.attemptBadge,
                      getCurrentAttemptNumber() > 3 ? styles.attemptBadgeError : styles.attemptBadgeWarning
                    ]}>
                      <ThemedText style={styles.attemptBadgeText}>
                        {Math.min(getCurrentAttemptNumber(), 3)}/3
                      </ThemedText>
                    </View>
                  )}
                  <ThemedText style={[
                    styles.questionTypeSubtitle,
                    getCurrentAttemptNumber() > 3 ? styles.questionTypeSubtitleError :
                    getCurrentAttemptNumber() > 1 ? styles.questionTypeSubtitleWarning :
                    styles.questionTypeSubtitleDefault
                  ]}>
                    {getCurrentAttemptNumber() > 3
                      ? 'Maximum attempts reached.'
                      : getCurrentAttemptNumber() > 1
                        ? 'Choose a question type to try again'
                        : 'Choose your preferred learning format'
                    }
                  </ThemedText>
                </View>
              </View>


            <View style={styles.questionTypeRow}>
              {(['multiple_choice', 'true_false', 'flashcard', 'fill_in_blank', 'matching'] as QuestionType[]).map((type) => {
                const isSelected = selectedQuestionType === type;
                const isLocked = questionTypesLocked && !isSelected;
                const isDisabled = isGeneratingLevel1Question || isLocked;

                return (
                <TouchableOpacity
                  key={type}
                  onPress={() => {
                    if (!isLocked) {
                      handleQuestionTypeSelect(type);
                    }
                  }}
                  disabled={isDisabled}
                  style={[
                    styles.questionTypeButton,
                    type === 'multiple_choice' && styles.multipleChoiceButton,
                    type === 'true_false' && styles.trueFalseButton,
                    type === 'flashcard' && styles.flashcardButton,
                    type === 'fill_in_blank' && styles.fillBlankButton,
                    type === 'matching' && styles.matchingButton,
                    isSelected && styles.questionTypeButtonSelected,
                    isDisabled && styles.questionTypeButtonDisabled,
                    isLocked && styles.questionTypeButtonDisabled // Use existing disabled style for locked state
                  ]}
                  activeOpacity={isLocked ? 1 : 0.8}
                >
                  <View style={styles.questionTypeButtonContent}>
                    <View style={styles.questionTypeButtonIcon}>
                      {type === 'multiple_choice' && <MaterialCommunityIcons name="view-grid" size={20} color={isLocked ? currentColors.muted : currentColors.primary} />}
                      {type === 'true_false' && <MaterialCommunityIcons name="close-circle" size={20} color={isLocked ? currentColors.muted : "#10b981"} />}
                      {type === 'flashcard' && <MaterialCommunityIcons name="swap-horizontal" size={20} color={isLocked ? currentColors.muted : "#3b82f6"} />}
                      {type === 'fill_in_blank' && <MaterialCommunityIcons name="text-box" size={20} color={isLocked ? currentColors.muted : currentColors.warning} />}
                      {type === 'matching' && <MaterialCommunityIcons name="connection" size={20} color={isLocked ? currentColors.muted : currentColors.error} />}
                    </View>
                    <ThemedText style={[
                      styles.questionTypeButtonText,
                      isLocked && { color: currentColors.muted },
                      !isLocked && type === 'multiple_choice' && { color: currentColors.primary },
                      !isLocked && type === 'true_false' && { color: '#10b981' },
                      !isLocked && type === 'flashcard' && { color: '#3b82f6' },
                      !isLocked && type === 'fill_in_blank' && { color: currentColors.warning },
                      !isLocked && type === 'matching' && { color: currentColors.error }
                    ]}>
                      {type === 'multiple_choice' && 'Multiple Choice'}
                      {type === 'true_false' && 'True/False'}
                      {type === 'flashcard' && 'Flashcard'}
                      {type === 'fill_in_blank' && 'Fill in Blank'}
                      {type === 'matching' && 'Matching'}
                    </ThemedText>
                  </View>
                </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Main Content Container */}
        <View style={styles.unifiedContainer}>
          {/* Level 1 Content - Unified Flow */}
          {currentAtom && currentAtom.currentLevel === 1 && currentAction !== 'show_level3_feedback' && (
            <>

              {/* Question Content Area */}
              {isGeneratingLevel1Question ? (
                <View style={styles.generationContainer}>
                  <View style={styles.generationIconContainer}>
                    <Animated.View style={{
                      transform: [{
                        rotate: rotationValue.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0deg', '360deg']
                        })
                      }]
                    }}>
                      <MaterialCommunityIcons
                        name="refresh"
                        size={16}
                        color="white"
                      />
                    </Animated.View>
                  </View>
                  <ThemedText style={styles.generationTitle}>
                    Generating recognition question...
                  </ThemedText>
                  <ThemedText style={styles.generationSubtitle}>
                    Preparing your knowledge check
                  </ThemedText>
                </View>
              ) : currentQuestion ? (
                <View style={styles.questionDisplayContainer}>
                  {/* Question Text - Hide for flashcard since it's shown in the card */}
                  {currentQuestion.questionType !== 'flashcard' && (
                    <ThemedText style={styles.questionText}>
                      {(() => {
                        const questionText = currentQuestion.question || currentQuestion.text || 'Question content';
                        // Always show English text for matching questions
                        if (currentQuestion.questionType === 'matching') {
                          return 'Match the following terms with their corresponding descriptions';
                        }
                        // Translate Vietnamese matching question text to English
                        if (questionText === 'Nối các thuật ngữ sau với mô tả tương ứng') {
                          return 'Match the following terms with their corresponding descriptions';
                        }
                        return questionText;
                      })()}
                    </ThemedText>
                  )}

                  {/* Answer Interface using QuestionContentRenderer */}
                  <QuestionContentRenderer
                    currentQuestion={currentQuestion}
                    selectedAnswer={selectedAnswer || ''}
                    setSelectedAnswer={setSelectedAnswer}
                    showFlashcardBack={showFlashcardBack}
                    setShowFlashcardBack={setShowFlashcardBack}
                    hasAnswered={hasAnswered}
                    currentAttempt={getCurrentAttemptNumber()}
                    maxAttempts={3}
                    onFlashcardAnswer={handleFlashcardAnswer}
                    onSubmitAnswer={submitAnswer}
                  />
                </View>
              ) : null}

              {/* Enhanced Feedback Display Section - Always show feedback for both correct and incorrect answers */}
              {hasAnswered && feedback && (
                <View style={[
                  styles.feedbackContainer,
                  feedback.isCorrect ? styles.feedbackCorrect : styles.feedbackIncorrect
                ]}>
                  <View style={styles.feedbackHeader}>
                    <View style={[
                      styles.feedbackIcon,
                      feedback.isCorrect ? styles.feedbackIconCorrect : styles.feedbackIconIncorrect
                    ]}>
                      <MaterialCommunityIcons
                        name={feedback.isCorrect ? "check-circle" : "close-circle"}
                        size={16}
                        color="white"
                      />
                    </View>
                    <View style={styles.feedbackContent}>
                      <ThemedText style={[
                        styles.feedbackTitle,
                        feedback.isCorrect ? styles.feedbackTitleCorrect : styles.feedbackTitleIncorrect
                      ]}>
                        {feedback.isCorrect ? 'Correct Answer' : 'Incorrect Answer'}
                      </ThemedText>

                      {/* Main feedback message */}
                      {feedback.feedback && (
                        <ThemedText style={[
                          styles.feedbackMessage,
                          feedback.isCorrect ? styles.feedbackMessageCorrect : styles.feedbackMessageIncorrect
                        ]}>
                          {feedback.feedback}
                        </ThemedText>
                      )}
                    </View>
                  </View>

                  {/* Show correct answer for incorrect responses */}
                  {!feedback.isCorrect && currentQuestion?.correctAnswer && (
                    <View style={styles.correctAnswerContainer}>
                      {currentQuestion.questionType === 'matching' ? (
                        // Special layout for matching questions
                        <>
                          <ThemedText style={styles.correctAnswerLabel}>
                            💡 Correct Answer:
                          </ThemedText>
                          <ThemedText style={styles.correctAnswerText}>
                            {currentQuestion.correctAnswer?.replace(/;/g, '\n')}
                          </ThemedText>
                        </>
                      ) : (
                        // Original layout for other question types
                        <View style={styles.correctAnswerRow}>
                          <ThemedText style={styles.correctAnswerLabel}>
                            💡 Correct Answer:
                          </ThemedText>
                          <ThemedText style={styles.correctAnswerText}>
                            {currentQuestion.correctAnswer}
                          </ThemedText>
                        </View>
                      )}
                    </View>
                  )}

                  {/* Learning tip for correct answers */}
                  {feedback.isCorrect && currentQuestion?.hints && currentQuestion.hints.length > 0 && (
                    <View style={styles.learningTipContainer}>
                      <View style={styles.learningTipRow}>
                        <ThemedText style={styles.learningTipLabel}>
                          🎯 Keep Learning:
                        </ThemedText>
                        <ThemedText style={styles.learningTipText}>
                          {currentQuestion.hints[0]}
                        </ThemedText>
                      </View>
                    </View>
                  )}
                </View>
              )}

              {/* Level 1 Failure Fallback Buttons - Show when popup is closed */}
              {hasAnswered && feedback && !feedback.isCorrect &&
               currentAction === 'show_level1_failure_feedback' && level1PopupClosed && (
                <View style={styles.fallbackButtonsContainer}>
                  <View style={styles.fallbackButtonsRow}>
                    <TouchableOpacity
                      onPress={continueToNextAtom}
                      disabled={isSubmitting}
                      style={[styles.fallbackButton, styles.fallbackButtonContinue]}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons name="arrow-right" size={16} color="#2563eb" />
                      <ThemedText style={[styles.fallbackButtonText, { color: '#2563eb' }]}>
                        Continue Learning
                      </ThemedText>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={pauseSession}
                      disabled={isSubmitting}
                      style={[styles.fallbackButton, styles.fallbackButtonPause]}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons name="pause" size={16} color="#d97706" />
                      <ThemedText style={[styles.fallbackButtonText, { color: '#d97706' }]}>
                        Take a Break
                      </ThemedText>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Continue Button for Correct Answers - Moved outside feedback section */}
              {(() => {
                const shouldShowContinue = hasAnswered && feedback && feedback.isCorrect;
                console.log('🔍 Mobile Continue Button Debug:', {
                  hasAnswered,
                  hasFeedback: !!feedback,
                  isCorrect: feedback?.isCorrect,
                  shouldShowContinue,
                  currentLevel: currentAtom?.currentLevel,
                  pendingProgression: !!pendingProgression
                });

                return shouldShowContinue && (
                  <View style={styles.continueButtonContainer}>
                    <TouchableOpacity
                      onPress={() => {
                        console.log('🎯 Mobile Continue Button Pressed - Manual Progression');
                        continueAfterSuccess();
                      }}
                      style={styles.continueButton}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons name="arrow-right" size={20} color="white" />
                      <ThemedText style={styles.continueButtonText}>
                        Continue to Level {(currentAtom?.currentLevel || 1) + 1}
                      </ThemedText>
                    </TouchableOpacity>
                  </View>
                );
              })()}

                  {/* Change Question Type Button - Show after wrong answer */}
                  {/* Temporarily hidden - button removed */}
            </>
          )}

          {/* Level 2 Content */}
          {((currentQuestion && currentQuestion.level === 2) || (currentAtom && currentAtom.currentLevel === 2 && !currentQuestion)) && (
            <View style={styles.levelSection}>
              <Level2SessionOrchestrator
                state={{
                  isLoading,
                  error: null,
                  currentAtom,
                  currentQuestion,
                  userAnswer,
                  hasAnswered,
                  feedback,
                  showFeedback: !!feedback,
                  showCelebration: false,
                  sessionComplete: false,
                  isSubmitting,
                  showContentPreview: level2PreviewState.showContentPreview,
                  contentPreviewTimeLeft: level2PreviewState.contentPreviewTimeLeft,
                  canStartTyping: level2PreviewState.canStartTyping,
                  previewPhase: level2PreviewState.previewPhase,
                  currentAction: currentAction || undefined
                }}
                atomIndex={currentAtomIndex || 0}
                totalAtoms={sessionMetrics?.totalAtoms || 1}
                onAnswerChange={setUserAnswer}
                onSubmitAnswer={submitAnswer}
                onContinueAfterFeedback={continueAfterSuccess}
                onBackToReview={handleBackNavigation}
                onEndSession={pauseSession}
                onStartLevel2={generateLevel2Question}
                onContinueToNextAtom={continueToNextAtom}
                onPauseSession={pauseSession}
                onCloseCompletionChoice={() => setLevel2PopupClosed(true)}
                level2PopupClosed={level2PopupClosed}
                onResetCurrentAction={resetCurrentAction}
              />
            </View>
          )}

          {/* Level 3 Content */}
          {((currentQuestion && currentQuestion.level === 3) || (currentAtom && currentAtom.currentLevel === 3 && !currentQuestion) || (hasAnswered && feedback && feedback.level === 3 && currentAction === 'show_level3_feedback')) && (
            <View style={styles.levelSection}>
              <Level3SessionOrchestrator
                state={{
                  isLoading,
                  error: null,
                  currentAtom,
                  currentQuestion,
                  userAnswer,
                  hasAnswered,
                  feedback,
                  showFeedback: !!feedback,
                  isSubmitting,
                  isPausing,
                  ragContextLoading: false,
                  isSwappingQuestion,
                  questionSwapCount,
                  selectedDifficulty,
                  showDifficultySelection,
                  showCompletionChoice: false
                }}
                atomIndex={currentAtomIndex || 0}
                totalAtoms={sessionMetrics?.totalAtoms || 1}
                onAnswerChange={setUserAnswer}
                onSubmitAnswer={submitAnswer}
                onContinueAfterFeedback={continueAfterSuccess}
                onBackToReview={handleBackNavigation}
                onEndSession={pauseSession}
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
            </View>
          )}
        </View>
      </ScrollView>

      {/* Overlays - Using ToastContext for notifications */}

      {/* Skip Confirmation */}
      <SkipAtomConfirmation
        isOpen={showSkipConfirmation}
        onConfirm={handleSkipConfirm}
        onCancel={handleSkipCancel}
        atomTitle={currentAtom?.title}
        currentLevel={currentAtom?.currentLevel || 1}
        nextAtom={nextAtomInfo?.nextAtom || undefined}
        isLastAtom={nextAtomInfo?.isLastAtom || false}
      />

      {/* Skip Loading Overlay */}
      <SkipLoadingOverlay
        isOpen={isSkipping}
        progress={skipProgress}
        atomTitle={currentAtom?.title}
        currentLevel={currentAtom?.currentLevel || 1}
      />

      {/* Report Popup - Using ReportPopup Component */}
      <ReportPopup
        isOpen={showReportPopup}
        onClose={() => setShowReportPopup(false)}
        onSubmit={handleReportSubmit}
        isSubmitting={isSubmittingReport}
        atomId={currentAtom?.atomId}
        atomTitle={currentAtom?.title}
        sessionId={sessionId}
        questionId={currentQuestion?.questionId}
        currentLevel={currentAtom?.currentLevel || 1}
        questionText={currentQuestion?.question || currentQuestion?.text}
        userAnswer={userAnswer || selectedAnswer}
        feedback={feedback?.feedback}
      />

      {/* Level 1 Failure Completion Choice */}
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
    </ThemedView>
  );
}

export default function UnifiedSessionPage() {
  return <UnifiedSessionContent />;
}

const styles = StyleSheet.create({
  // Main container
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },

  // Header styles (optimized for mobile with action buttons)
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 2,
    paddingHorizontal: 4,
    paddingTop: 4,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  backButton: {
    padding: 8,
    marginTop: 4,
    marginLeft: -4,
  },
  headerTitleContainer: {
    marginLeft: 8,
    flex: 1,
  },
  headerTitle: {
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  headerSubtitle: {
    fontSize: 12,
    opacity: 0.7,
    textAlign: 'center',
  },
  headerActionIcons: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 0,
    marginTop: 12,
  },
  headerActionIcon: {
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressContainer: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  progressBarContainer: {
    flex: 1,
    maxWidth: '60%',
    marginRight: 16,
  },
  progressActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
    minWidth: 120,
  },
  progressActionButton: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: currentColors.border,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },


  // Content styles
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 0,
    paddingBottom: 20, // Reduced bottom padding for better spacing
    flexGrow: 1, // Allow content to expand and use full height
  },

  // Unified container
  unifiedContainer: {
    gap: 8,
  },

  // Section styles
  questionTypeSection: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  generationContainer: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  questionSection: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },

  levelSection: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    padding: 12,
    // borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowOpacity: 0,
    elevation: 0,
  },
  answerSection: {
    backgroundColor: currentColors.card,
    borderRadius: BorderRadius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: currentColors.border,
    marginVertical: 8,
  },
  instructionSection: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowOpacity: 0,
    elevation: 0,
  },
  instructionText: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.7,
    lineHeight: 24,
  },

  // Text styles
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  sectionSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 24,
    opacity: 0.7,
  },
  generationText: {
    fontSize: 16,
    marginTop: 8,
    textAlign: 'center',
    opacity: 0.7,
  },
  generationIconContainer: {
    padding: 4, // Match headerActionIcon padding
    backgroundColor: '#7c3aed', // Match primary color
    borderRadius: 6, // Match border radius style
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    flexDirection: 'row',
    gap: 0,
  },
  spinningIcon: {
    // Animation will be handled by React Native Reanimated if needed
  },
  generationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.foreground,
    textAlign: 'center',
    marginBottom: 8,
  },
  generationSubtitle: {
    fontSize: 14,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },

  // Instruction bar (subtle notification)
  instructionBar: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    backgroundColor: currentColors.card,
  },
  instructionBarText: {
    fontSize: 13,
    textAlign: 'center',
    opacity: 0.5,
    fontWeight: '400',
    color: '#6b7280',
  },

  // Question type selection (horizontal row - styled like action buttons)
  questionTypeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 0,
    paddingVertical: 6,
    backgroundColor: 'white',
    gap: 4,
  },
  questionTypeButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: currentColors.card,
    position: 'relative',
  },
  multipleChoiceButton: {
    borderColor: '#d1d5db',
    borderWidth: 0.5,
    backgroundColor: `${currentColors.primary}08`,
  },
  trueFalseButton: {
    borderColor: '#d1d5db',
    borderWidth: 0.5,
    backgroundColor: '#10b98108',
  },
  flashcardButton: {
    borderColor: '#d1d5db',
    borderWidth: 0.5,
    backgroundColor: '#3b82f608',
  },
  fillBlankButton: {
    borderColor: '#d1d5db',
    borderWidth: 0.5,
    backgroundColor: `${currentColors.warning}08`,
  },
  matchingButton: {
    borderColor: '#d1d5db',
    borderWidth: 0.5,
    backgroundColor: `${currentColors.error}08`,
  },
  questionTypeButtonSelected: {
    borderColor: currentColors.primary,
    borderWidth: 0.5,
    backgroundColor: `${currentColors.primary}08`,
  },
  questionTypeButtonDisabled: {
    opacity: 0.6,
  },
  questionTypeButtonContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  questionTypeButtonIcon: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  questionTypeButtonText: {
    fontSize: 11,
    fontWeight: '600',
    color: currentColors.text,
    textAlign: 'center',
  },
  questionTypeButtonLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 12,
  },

  // Question type selection (legacy - keep for compatibility)
  questionTypeContainer: {
    alignItems: 'center',
    marginTop: 4, // Changed from negative to positive for better spacing
    marginBottom: 12, // Increased bottom margin for better separation
  },
  questionTypeHeader: {
    alignItems: 'center',
    marginBottom: 8, // Increased bottom margin for better spacing
    paddingHorizontal: 8,
  },
  questionTypeTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: currentColors.text,
    marginBottom: 2,
    textAlign: 'center',
  },
  questionTypeSubtitle: {
    fontSize: 12,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: 16,
  },
  questionTypeSubtitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  attemptBadge: {
    width: 28,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  attemptBadgeWarning: {
    backgroundColor: '#f97316', // orange-500 (đậm hơn)
  },
  attemptBadgeError: {
    backgroundColor: '#ef4444', // red-500
  },
  attemptBadgeText: {
    color: 'white',
    fontSize: 9,
    fontWeight: 'bold',
    textAlign: 'center',
    lineHeight: 20,
  },
  questionTypeSubtitleDefault: {
    color: currentColors.muted,
  },
  questionTypeSubtitleWarning: {
    color: '#ea580c', // orange-600
  },
  questionTypeSubtitleError: {
    color: '#dc2626', // red-600
  },



  // Attempt progress indicator styles (for feedback section)
  attemptProgressContainer: {
    marginTop: 20, // Increased top margin for better separation
    marginBottom: 8, // Added bottom margin
    padding: 16, // Increased padding for better content spacing
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  attemptProgressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12, // Increased gap for better spacing
    marginBottom: 16, // Increased bottom margin for better separation
  },
  attemptProgressText: {
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  attemptProgressTextWarning: {
    color: '#ea580c', // orange-600
  },
  attemptProgressTextError: {
    color: '#dc2626', // red-600
  },
  attemptDotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  attemptDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  attemptDotUsed: {
    backgroundColor: '#ea580c', // orange-500
    borderColor: '#ea580c',
  },
  attemptDotError: {
    backgroundColor: '#dc2626', // red-500
    borderColor: '#dc2626',
  },
  attemptDotRemaining: {
    backgroundColor: 'transparent',
    borderColor: '#d1d5db', // gray-300
  },
  questionTypeGrid: {
    width: '100%',
    gap: 16,
  },
  questionTypeCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: currentColors.border,
    padding: 20,
    alignItems: 'center',
    position: 'relative',
    ...Shadows.sm,
  },
  questionTypeCardSelected: {
    borderColor: '#7c3aed',
    backgroundColor: '#faf5ff',
  },
  questionTypeCardDisabled: {
    opacity: 0.6,
  },
  questionTypeIcon: {
    width: 48,
    height: 48,
    backgroundColor: '#f3f4f6',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  questionTypeCardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: currentColors.foreground,
    marginBottom: 8,
  },
  questionTypeCardDescription: {
    fontSize: 14,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  questionTypeLoading: {
    position: 'absolute',
    top: 16,
    right: 16,
  },

  // Question container
  questionContainer: {
    gap: 16,
    paddingHorizontal: 16,
  },
  questionDisplayContainer: {
    backgroundColor: '#ffffff',
    borderRadius: BorderRadius.lg,
    padding: 20, // Increased padding for better content spacing
    marginHorizontal: 8, // Slightly increased horizontal margin
    marginBottom: 8, // Reduced bottom margin to decrease spacing with feedback
    // Simple border without shadow effects
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowOpacity: 0,
    elevation: 0,
  },
  questionText: {
    fontSize: 14, // Reduced font size for more compact display
    lineHeight: 20, // Adjusted line height for smaller font
    fontWeight: '600',
    color: '#1f2937', // Dark gray for excellent readability
    marginBottom: 16, // Reduced bottom margin to make room for instruction text
    textAlign: 'center',
    letterSpacing: -0.1,
  },
  placeholderText: {
    fontSize: 14,
    color: currentColors.muted,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  placeholderContainer: {
    backgroundColor: currentColors.card,
    borderRadius: BorderRadius.lg,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: currentColors.border,
  },

  // Submit button
  submitButton: {
    backgroundColor: currentColors.primary,
    borderRadius: BorderRadius.lg,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginTop: 16,
    ...Shadows.md,
  },
  submitButtonDisabled: {
    backgroundColor: currentColors.muted,
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
  },

  // Loading states
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loadingText: {
    fontSize: 16,
    color: currentColors.muted,
    marginTop: 16,
    textAlign: 'center',
  },

  // Error states
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorIcon: {
    width: 64,
    height: 64,
    backgroundColor: '#fef2f2',
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: currentColors.foreground,
    marginBottom: 8,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 14,
    color: currentColors.muted,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },

  // Action buttons
  actionButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    ...Shadows.sm,
  },
  primaryButton: {
    backgroundColor: '#3b82f6',
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },

  // Note: Notification styles removed - using ToastContext instead

  // Change question type styles
  changeQuestionTypeContainer: {
    marginTop: 24, // Increased top margin for better separation
    marginBottom: 16, // Added bottom margin for better spacing
    alignItems: 'center',
  },
  changeQuestionTypeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    backgroundColor: '#ffffff',
    gap: 8,
  },
  changeQuestionTypeText: {
    fontSize: 14,
    fontWeight: '500',
    color: currentColors.primary,
  },

  // Feedback styles
  feedbackContainer: {
    marginTop: 4, // Reduced top margin to decrease spacing with question
    marginHorizontal: 8, // Added horizontal margin to match question container
    marginBottom: 2, // Reduced bottom margin to bring button closer
    borderRadius: BorderRadius.lg,
    padding: 12, // Reduced padding for more compact display
    borderWidth: 2,
  },
  feedbackCorrect: {
    backgroundColor: '#f0fdf4', // green-50
    borderColor: '#bbf7d0', // green-200
  },
  feedbackIncorrect: {
    backgroundColor: '#fef2f2', // red-50
    borderColor: '#fecaca', // red-200
  },
  feedbackHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12, // Reduced gap for more compact spacing
    marginBottom: 6, // Reduced bottom margin for tighter spacing
  },
  feedbackIcon: {
    width: 20, // Reduced icon size for more compact display
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  feedbackIconCorrect: {
    backgroundColor: '#22c55e', // green-500
  },
  feedbackIconIncorrect: {
    backgroundColor: '#ef4444', // red-500
  },
  feedbackContent: {
    flex: 1,
  },
  feedbackTitle: {
    fontSize: 14, // Reduced font size for more compact display
    fontWeight: '600',
    marginBottom: 4, // Reduced margin for tighter spacing
  },
  feedbackTitleCorrect: {
    color: '#15803d', // green-700
  },
  feedbackTitleIncorrect: {
    color: '#dc2626', // red-700
  },
  feedbackMessage: {
    fontSize: 13, // Reduced font size for better fit
    lineHeight: 20, // Adjusted line height for smaller font
    marginBottom: 4, // Added margin for better spacing
  },
  feedbackMessageCorrect: {
    color: '#16a34a', // green-600
  },
  feedbackMessageIncorrect: {
    color: '#dc2626', // red-600
  },
  correctAnswerContainer: {
    marginTop: -2, // Reduced top margin for tighter spacing
    marginBottom: 1, // Reduced bottom margin
    padding: 2, // Reduced padding for more compact display
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  correctAnswerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 4,
  },
  correctAnswerLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#dc2626', // red-700
  },
  correctAnswerText: {
    fontSize: 12, // Reduced font size for more compact display
    fontWeight: '600',
    color: '#dc2626', // red-700
    flex: 1,
  },


  learningTipContainer: {
    marginTop: 20, // Increased top margin for better separation
    marginBottom: 8, // Added bottom margin
    padding: 16, // Increased padding for better content spacing
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  learningTipLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#15803d', // green-700
    marginBottom: 4,
  },
  learningTipText: {
    fontSize: 12,
    color: '#15803d', // green-700
    lineHeight: 16,
  },
  continueButtonContainer: {
    marginTop: 2, // Reduced top margin to move button closer to feedback
    marginBottom: 16, // Added bottom margin for better spacing
    alignItems: 'center',
  },
  continueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20, // Reduced horizontal padding for more compact button
    paddingVertical: 12, // Reduced vertical padding for more compact button
    backgroundColor: '#7c3aed', // purple-600
    borderRadius: BorderRadius.lg,
    gap: 8, // Reduced gap for more compact spacing
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  continueButtonText: {
    fontSize: 14, // Reduced font size for more compact button
    fontWeight: '700',
    color: 'white',
  },

  // Learning tip row style
  learningTipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },

  // Level 1 Failure Fallback Buttons
  fallbackButtonsContainer: {
    marginTop: 0,
    padding: 12,
    backgroundColor: 'white',
    borderRadius: BorderRadius.md,
  },
  fallbackButtonsTitle: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 10,
    color: currentColors.foreground,
  },
  fallbackButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  fallbackButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.sm,
    borderWidth: 2,
    gap: 6,
  },
  fallbackButtonContinue: {
    backgroundColor: '#f0f9ff',
    borderColor: '#bfdbfe',
  },
  fallbackButtonPause: {
    backgroundColor: '#fffbeb',
    borderColor: '#fcd34d',
  },
  fallbackButtonText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
