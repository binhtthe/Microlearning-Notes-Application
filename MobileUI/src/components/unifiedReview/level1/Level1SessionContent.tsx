import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Animated,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { useUnifiedSession } from '@/src/hooks/unifiedReview/useUnifiedSession';
import { QuestionContentRenderer } from './QuestionContentRenderer';
import { QuestionTypeSidebar } from './QuestionTypeSidebar';
import { questionTypeOptions } from '@/src/utils/unifiedReviewUtils';
import { QuestionType } from '@/src/types/unifiedReviewSession';

export function Level1SessionContent() {
  const [selectedQuestionType, setSelectedQuestionType] = useState<QuestionType | null>(null);
  const spinValue = useRef(new Animated.Value(0)).current;

  const {
    // Session state
    status,
    currentAtom,
    currentQuestion,
    selectedAnswer,
    setSelectedAnswer,
    showFlashcardBack,
    setShowFlashcardBack,
    hasAnswered,
    feedback,
    isSubmitting,
    error,
    isWaitingForQuestionTypeSelection,

    // Session management
    submitAnswer,
    handleFlashcardAnswer,
    generateLevel1Question,

    // Attempt tracking
    getCurrentAttemptNumber,
    getMaxAttempts
  } = useUnifiedSession();

  useEffect(() => {
    const startRotation = () => {
      Animated.loop(
        Animated.timing(spinValue, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        })
      ).start();
    };

    if (status === 'loading') {
      startRotation();
    } else {
      spinValue.setValue(0);
    }
  }, [status, spinValue]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // Handle question type selection
  const handleQuestionTypeSelect = (questionType: QuestionType) => {
    console.log('🎯 Selected question type:', questionType);
    console.log('🔍 isSubmitting before generateLevel1Question:', isSubmitting);
    setSelectedQuestionType(questionType);
    generateLevel1Question(questionType);
  };

  // Handle back to review
  const handleBackToReview = () => {
    // TODO: Implement navigation back to reviews
    console.log('Navigate back to reviews');
  };

  // Handle skip atom
  const handleSkipAtom = () => {
    Alert.alert(
      'Skip Atom',
      'Are you sure you want to skip this atom? It will be scheduled for review later.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Skip', style: 'destructive', onPress: () => {
          // TODO: Implement skip atom functionality
          console.log('Skip atom functionality to be implemented');
        }}
      ]
    );
  };

  // Handle report question
  const handleReportQuestion = () => {
    Alert.alert(
      'Report Question',
      'Report this question as problematic? This helps us improve AI-generated content.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Report', style: 'destructive', onPress: () => {
          // TODO: Implement report question API call
          Alert.alert('Thank you!', 'Thank you for your feedback! We will review this question.');
        }}
      ]
    );
  };

  // Loading state
  if (status === 'loading') {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <View style={styles.loadingContainer}>
          <View style={styles.loadingIconContainer}>
            <Animated.View 
              style={[
                styles.loadingRing, 
                { 
                  backgroundColor: '#e9d5ff',
                  transform: [{ rotate: spin }]
                }
              ]} 
            />
            <View style={[styles.loadingInner, { backgroundColor: currentColors.card }]}>
              <MaterialCommunityIcons name="refresh" size={24} color="#7c3aed" />
            </View>
          </View>
          <Text style={[styles.loadingText, { color: currentColors.muted }]}>
            Starting your Level 1 session...
          </Text>
        </View>
      </View>
    );
  }

  // Error state
  if (status === 'error' || error) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <View style={[styles.errorContainer, { backgroundColor: currentColors.card }]}>
          <Ionicons name="close-circle" size={64} color={currentColors.muted} />
          <Text style={[styles.errorTitle, { color: currentColors.foreground }]}>
            Session Error
          </Text>
          <Text style={[styles.errorMessage, { color: currentColors.muted }]}>
            {error || 'An error occurred'}
          </Text>
          <TouchableOpacity
            onPress={() => {
              // TODO: Implement retry logic
              console.log('Retry session');
            }}
            style={[styles.retryButton, { backgroundColor: '#2563eb' }]}
            activeOpacity={0.8}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // No session data
  if (!currentAtom) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <View style={[styles.noDataContainer, { backgroundColor: currentColors.card }]}>
          <MaterialCommunityIcons name="brain" size={64} color={currentColors.muted} />
          <Text style={[styles.noDataMessage, { color: currentColors.muted }]}>
            No atoms available for review
          </Text>
          <TouchableOpacity
            onPress={handleBackToReview}
            style={[styles.backButton, { borderColor: currentColors.border }]}
            activeOpacity={0.8}
          >
            <Text style={[styles.backButtonText, { color: currentColors.muted }]}>
              Back to Review
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Main render
  return (
    <View style={[styles.container, { backgroundColor: currentColors.background }]}>
      {/* Error Notification */}
      {error && (
        <View style={styles.errorNotification}>
          <View style={[styles.errorNotificationContent, { backgroundColor: '#fef2f2' }]}>
            <Text style={[styles.errorNotificationText, { color: '#991b1b' }]}>
              {error}
            </Text>
            <TouchableOpacity
              onPress={() => {/* Clear error */}}
              style={styles.errorNotificationClose}
              activeOpacity={0.7}
            >
              <Text style={[styles.errorNotificationCloseText, { color: '#dc2626' }]}>×</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Question Types Sidebar */}
          <QuestionTypeSidebar
            selectedQuestionType={selectedQuestionType}
            questionTypesLocked={false} // TODO: Implement locking logic
            currentAttempt={getCurrentAttemptNumber()}
            maxAttempts={getMaxAttempts()}
            hasAnswered={hasAnswered}
            feedback={feedback}
            onQuestionTypeSelect={handleQuestionTypeSelect}
          />

          {/* Main Question Area */}
          <View style={styles.questionArea}>
            {isSubmitting ? (
              // Loading question
              <View style={[styles.questionLoadingContainer, { backgroundColor: currentColors.card }]}>
                <View style={styles.questionLoadingContent}>
                  <View style={[styles.questionLoadingIcon, { backgroundColor: currentColors.primary + '20' }]}>
                    <ActivityIndicator size="large" color={currentColors.primary} />
                  </View>
                  <Text style={[styles.questionLoadingTitle, { color: currentColors.foreground }]}>
                    Generating challenge question...
                  </Text>
                  <Text style={[styles.questionLoadingSubtitle, { color: currentColors.muted }]}>
                    Creating a practical scenario for you
                  </Text>
                </View>
              </View>
            ) : isWaitingForQuestionTypeSelection || (!selectedQuestionType && !currentQuestion) ? (
              // Welcome message
              <View style={[styles.welcomeContainer, { backgroundColor: currentColors.card }]}>
                <View style={[styles.welcomeIcon, { backgroundColor: '#dbeafe' }]}>
                  <MaterialCommunityIcons name="brain" size={32} color="#2563eb" />
                </View>
                <Text style={[styles.welcomeTitle, { color: currentColors.foreground }]}>
                  Ready to Learn?
                </Text>
                <Text style={[styles.welcomeMessage, { color: currentColors.muted }]}>
                  Choose a question type from the sidebar to get started with your review session.
                </Text>
              </View>
            ) : currentQuestion ? (
              // Show question content
              <View style={[styles.questionContainer, { backgroundColor: currentColors.card }]}>
                {/* Question Type Header */}
                <View style={[styles.questionHeader, { backgroundColor: '#eff6ff' }]}>
                  <View style={styles.questionHeaderContent}>
                    <View style={styles.questionHeaderLeft}>
                      <View style={[styles.questionHeaderIcon, { backgroundColor: '#2563eb' }]}>
                        <Ionicons
                          name={(questionTypeOptions.find(q => q.id === selectedQuestionType)?.icon || 'checkmark-circle-outline') as any}
                          size={16}
                          color="white"
                        />
                      </View>
                      <View style={styles.questionHeaderText}>
                        <Text style={[styles.questionHeaderTitle, { color: '#2563eb' }]}>
                          {questionTypeOptions.find(q => q.id === selectedQuestionType)?.name}
                        </Text>
                        <Text style={[styles.questionHeaderDescription, { color: '#3b82f6' }]}>
                          {questionTypeOptions.find(q => q.id === selectedQuestionType)?.description}
                        </Text>
                      </View>
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.questionHeaderActions}>
                      {/* Report Question Button */}
                      <TouchableOpacity
                        onPress={handleReportQuestion}
                        disabled={isSubmitting}
                        style={[styles.actionButton, {
                          borderColor: '#ea580c',
                          opacity: isSubmitting ? 0.5 : 1
                        }]}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="flag" size={12} color="#ea580c" />
                        <Text style={[styles.actionButtonText, { color: '#ea580c' }]}>
                          Report
                        </Text>
                      </TouchableOpacity>

                      {/* Skip Atom Button */}
                      <TouchableOpacity
                        onPress={handleSkipAtom}
                        disabled={isSubmitting}
                        style={[styles.actionButton, {
                          borderColor: '#dc2626',
                          opacity: isSubmitting ? 0.5 : 1
                        }]}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="play-skip-forward" size={12} color="#dc2626" />
                        <Text style={[styles.actionButtonText, { color: '#dc2626' }]}>
                          Skip Atom
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* Question Content */}
                <View style={styles.questionContent}>
                  <View style={styles.questionTextContainer}>
                    {/* Only show question header for non-flashcard types */}
                    {currentQuestion && currentQuestion.questionType !== 'flashcard' && (
                      <Text style={[styles.questionText, { color: currentColors.foreground }]}>
                        {currentQuestion.question}
                      </Text>
                    )}
                  </View>

                  {/* Question content rendered based on type */}
                  <View style={styles.questionRenderer}>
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
                  </View>

                  {/* Enhanced Feedback Section */}
                  {feedback && (
                    <View style={[
                      styles.feedbackContainer,
                      {
                        backgroundColor: feedback.isCorrect ? '#f0fdf4' : '#fef2f2',
                        borderColor: feedback.isCorrect ? '#bbf7d0' : '#fecaca',
                      }
                    ]}>
                      <View style={styles.feedbackContent}>
                        <View style={[
                          styles.feedbackIcon,
                          { backgroundColor: feedback.isCorrect ? '#16a34a' : '#dc2626' }
                        ]}>
                          <Ionicons
                            name={feedback.isCorrect ? 'checkmark-circle' : 'close-circle'}
                            size={20}
                            color="white"
                          />
                        </View>
                        <View style={styles.feedbackText}>
                          <Text style={[
                            styles.feedbackMessage,
                            { color: feedback.isCorrect ? '#15803d' : '#b91c1c' }
                          ]}>
                            {feedback.feedback}
                          </Text>
                          {feedback.explanation && (
                            <Text style={[
                              styles.feedbackExplanation,
                              { color: feedback.isCorrect ? '#166534' : '#991b1b' }
                            ]}>
                              {feedback.explanation}
                            </Text>
                          )}
                        </View>
                      </View>
                    </View>
                  )}

                  {/* Action Buttons */}
                  <View style={styles.questionActions}>
                    <View style={styles.questionActionsLeft}>
                      {currentQuestion && currentQuestion.hints && currentQuestion.hints.length > 0 && !hasAnswered && (
                        <TouchableOpacity
                          onPress={() => {/* TODO: Implement hint functionality */}}
                          style={[styles.hintButton, { borderColor: currentColors.border }]}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="help-circle" size={12} color={currentColors.muted} />
                          <Text style={[styles.hintButtonText, { color: currentColors.muted }]}>
                            Hint
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    <View style={styles.questionActionsRight}>
                      {!hasAnswered && selectedAnswer && currentQuestion && currentQuestion.questionType !== 'flashcard' && currentQuestion.questionType !== 'matching' && (
                        <TouchableOpacity
                          onPress={() => submitAnswer()}
                          disabled={isSubmitting}
                          style={[styles.submitButton, {
                            backgroundColor: '#2563eb',
                            opacity: isSubmitting ? 0.5 : 1
                          }]}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.submitButtonText}>
                            {isSubmitting ? 'Submitting...' : 'Submit Answer'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </View>
              </View>
            ) : (
              // No question available
              <View style={[styles.noQuestionContainer, { backgroundColor: currentColors.card }]}>
                <MaterialCommunityIcons name="brain" size={48} color={currentColors.muted} />
                <Text style={[styles.noQuestionText, { color: currentColors.muted }]}>
                  No question available
                </Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  // Loading states
  loadingContainer: {
    alignItems: 'center',
  },
  loadingIconContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  loadingRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    position: 'absolute',
  },
  loadingInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    textAlign: 'center',
  },

  // Error states
  errorContainer: {
    alignItems: 'center',
    padding: 24,
    borderRadius: BorderRadius.lg,
    ...Shadows.md,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: BorderRadius.md,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },

  // No data states
  noDataContainer: {
    alignItems: 'center',
    padding: 24,
    borderRadius: BorderRadius.lg,
    ...Shadows.md,
  },
  noDataMessage: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 16,
  },
  backButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },

  // Error notification
  errorNotification: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  errorNotificationContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    margin: 16,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  errorNotificationText: {
    flex: 1,
    fontSize: 14,
  },
  errorNotificationClose: {
    padding: 4,
  },
  errorNotificationCloseText: {
    fontSize: 18,
    fontWeight: 'bold',
  },

  // Main layout
  scrollView: {
    flex: 1,
  },
  mainContent: {
    flexDirection: 'row',
    padding: 16,
    gap: 16,
  },



  // Question area
  questionArea: {
    flex: 1,
  },

  // Question loading
  questionLoadingContainer: {
    borderRadius: BorderRadius.lg,
    padding: 32,
    ...Shadows.md,
    alignItems: 'center',
  },
  questionLoadingContent: {
    alignItems: 'center',
  },
  questionLoadingIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  questionLoadingTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  questionLoadingSubtitle: {
    fontSize: 14,
    textAlign: 'center',
  },

  // Welcome
  welcomeContainer: {
    borderRadius: BorderRadius.lg,
    padding: 32,
    ...Shadows.md,
    alignItems: 'center',
  },
  welcomeIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  welcomeTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  welcomeMessage: {
    fontSize: 14,
    textAlign: 'center',
  },

  // Question container
  questionContainer: {
    borderRadius: BorderRadius.lg,
    ...Shadows.md,
    overflow: 'hidden',
  },
  questionHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  questionHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  questionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  questionHeaderIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  questionHeaderText: {
    flex: 1,
  },
  questionHeaderTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  questionHeaderDescription: {
    fontSize: 12,
  },
  questionHeaderActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    gap: 4,
  },
  actionButtonText: {
    fontSize: 10,
    fontWeight: '500',
  },

  // Question content
  questionContent: {
    padding: 16,
  },
  questionTextContainer: {
    marginBottom: 16,
  },
  questionText: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
  },
  questionRenderer: {
    marginBottom: 16,
  },
  placeholderText: {
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    padding: 20,
  },

  // Feedback
  feedbackContainer: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  feedbackContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  feedbackIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  feedbackText: {
    flex: 1,
  },
  feedbackMessage: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  feedbackExplanation: {
    fontSize: 12,
    lineHeight: 16,
  },

  // Question actions
  questionActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  questionActionsLeft: {
    flexDirection: 'row',
  },
  questionActionsRight: {
    flexDirection: 'row',
  },
  hintButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    gap: 4,
  },
  hintButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  submitButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: BorderRadius.md,
  },
  submitButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },

  // No question
  noQuestionContainer: {
    borderRadius: BorderRadius.lg,
    padding: 32,
    ...Shadows.md,
    alignItems: 'center',
  },
  noQuestionText: {
    fontSize: 16,
    marginTop: 16,
  },
});