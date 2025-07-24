import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { useUnifiedSession } from '@/src/hooks/unifiedReview';
import { unifiedReviewService } from '@/src/services/api/unifiedReviewService';
import { useAuth } from '@/src/context/AuthContext';

// Import review components
import { QuestionTypeSelector } from '@/src/components/review/QuestionTypeSelector';
import { DifficultySelector } from '@/src/components/review/DifficultySelector';
import { Level1Questions } from '@/src/components/review/Level1Questions';
import { Level2Questions } from '@/src/components/review/Level2Questions';
import { Level3Questions } from '@/src/components/review/Level3Questions';
import { FeedbackDisplay } from '@/src/components/review/FeedbackDisplay';
import { ProgressBar } from '@/src/components/review/ProgressBar';

export default function UnifiedReviewSession() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const router = useRouter();
  const { user } = useAuth();

  const {
    sessionId,
    status,
    currentAtom,
    currentQuestion,
    userAnswer,
    hasAnswered,
    isSubmitting,
    feedback,
    sessionMetrics,
    error,
    responseStartTime,
    selectedAnswer,
    showFlashcardBack,
    isWaitingForQuestionTypeSelection,
    selectedDifficulty,
    showDifficultySelection,
    currentAction,
    getCurrentAttemptNumber,
    getMaxAttempts
  } = useUnifiedSession();

  const [localAnswer, setLocalAnswer] = useState('');

  useEffect(() => {
    if (error) {
      Alert.alert('Error', error);
    }
  }, [error]);

  const handleSubmitAnswer = async () => {
    if (!sessionId || !currentAtom || !currentQuestion) return;

    try {
      const responseTime = responseStartTime ? Date.now() - responseStartTime : 0;
      
      await unifiedReviewService.submitAnswer(sessionId, {
        atomId: currentAtom.atomId,
        level: currentQuestion.level,
        userAnswer: localAnswer || selectedAnswer,
        responseTimeMs: responseTime
      }, user?.userid || '');

      setLocalAnswer('');
    } catch (error) {
      console.error('Error submitting answer:', error);
      Alert.alert('Error', 'Failed to submit answer');
    }
  };

  const handleQuestionTypeSelection = async (questionType: string) => {
    if (!sessionId || !currentAtom) return;

    try {
      await unifiedReviewService.generateQuestion(sessionId, {
        atomId: currentAtom.atomId,
        level: currentAtom.currentLevel,
        questionType
      }, user?.userid || '');
    } catch (error) {
      console.error('Error generating question:', error);
      Alert.alert('Error', 'Failed to generate question');
    }
  };

  const handleDifficultySelection = async (difficulty: 'easy' | 'medium' | 'hard') => {
    if (!sessionId || !currentAtom) return;

    try {
      await unifiedReviewService.generateQuestion(sessionId, {
        atomId: currentAtom.atomId,
        level: currentAtom.currentLevel,
        difficulty
      }, user?.userid || '');
    } catch (error) {
      console.error('Error generating question:', error);
      Alert.alert('Error', 'Failed to generate question');
    }
  };

  const handleAnswerChange = (answer: string) => {
    setLocalAnswer(answer);
  };

  const handleNextQuestion = async () => {
    if (!sessionId) return;

    try {
      await unifiedReviewService.getSessionState(sessionId, user?.userid || '');
    } catch (error) {
      console.error('Error getting next question:', error);
      Alert.alert('Error', 'Failed to get next question');
    }
  };

  const handleEndSession = async () => {
    if (!sessionId) return;

    try {
      await unifiedReviewService.endSession(sessionId, user?.userid || '');
      router.back();
    } catch (error) {
      console.error('Error ending session:', error);
      Alert.alert('Error', 'Failed to end session');
    }
  };

  if (status === 'loading') {
    return (
      <ThemedView style={styles.container}>
        <Stack.Screen options={{ title: 'Loading...' }} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.tint} />
          <ThemedText style={styles.loadingText}>Loading review session...</ThemedText>
        </View>
      </ThemedView>
    );
  }

  if (status === 'error') {
    return (
      <ThemedView style={styles.container}>
        <Stack.Screen options={{ title: 'Error' }} />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.tint} />
          <ThemedText style={styles.errorText}>{error}</ThemedText>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: colors.tint }]}
            onPress={() => router.back()}
          >
            <ThemedText style={styles.retryButtonText}>Go Back</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  if (status === 'completed') {
    return (
      <ThemedView style={styles.container}>
        <Stack.Screen options={{ title: 'Session Complete' }} />
        <View style={styles.completedContainer}>
          <Ionicons name="checkmark-circle" size={64} color={colors.tint} />
          <ThemedText type="title" style={styles.completedTitle}>
            Session Complete!
          </ThemedText>
          {sessionMetrics && (
            <View style={styles.completedStats}>
              <ThemedText style={styles.completedStatsText}>
                Completed: {sessionMetrics.completedAtoms}/{sessionMetrics.totalAtoms} atoms
              </ThemedText>
              <ThemedText style={styles.completedStatsText}>
                Average Score: {Math.round(sessionMetrics.averageScore)}%
              </ThemedText>
              <ThemedText style={styles.completedStatsText}>
                Time: {Math.round(sessionMetrics.sessionDurationMinutes)} minutes
              </ThemedText>
            </View>
          )}
          <TouchableOpacity
            style={[styles.doneButton, { backgroundColor: colors.tint }]}
            onPress={() => router.back()}
          >
            <ThemedText style={styles.doneButtonText}>Done</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen 
        options={{ 
          title: currentAtom ? currentAtom.title : 'Review Session',
          headerRight: () => (
            <TouchableOpacity onPress={handleEndSession}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          )
        }} 
      />
      
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Progress Bar */}
        {sessionMetrics && (
          <ProgressBar
            completed={sessionMetrics.completedAtoms}
            total={sessionMetrics.totalAtoms}
            averageScore={sessionMetrics.averageScore}
          />
        )}

        {/* Current Atom Display */}
        {currentAtom && (
          <View style={styles.atomContainer}>
            <View style={styles.levelBadge}>
              <ThemedText style={styles.levelText}>
                Level {currentAtom.currentLevel}
              </ThemedText>
            </View>
            <ThemedText type="title" style={styles.atomTitle}>
              {currentAtom.title}
            </ThemedText>
            <ThemedText style={styles.atomContent}>
              {currentAtom.content}
            </ThemedText>
          </View>
        )}

        {/* Question Type Selection (Level 1) */}
        {isWaitingForQuestionTypeSelection && (
          <QuestionTypeSelector
            onSelect={handleQuestionTypeSelection}
            disabled={isSubmitting}
          />
        )}

        {/* Difficulty Selection (Level 3) */}
        {showDifficultySelection && (
          <DifficultySelector
            onSelect={handleDifficultySelection}
            disabled={isSubmitting}
          />
        )}

        {/* Question Display */}
        {currentQuestion && !isWaitingForQuestionTypeSelection && !showDifficultySelection && (
          <View style={styles.questionSection}>
            {currentQuestion.level === 1 && (
              <Level1Questions
                question={currentQuestion}
                userAnswer={localAnswer}
                selectedAnswer={selectedAnswer}
                showFlashcardBack={showFlashcardBack}
                onAnswerChange={handleAnswerChange}
                onSubmit={handleSubmitAnswer}
                isSubmitting={isSubmitting}
                hasAnswered={hasAnswered}
                attemptNumber={getCurrentAttemptNumber()}
                maxAttempts={getMaxAttempts()}
              />
            )}

            {currentQuestion.level === 2 && (
              <Level2Questions
                question={currentQuestion}
                userAnswer={localAnswer}
                onAnswerChange={handleAnswerChange}
                onSubmit={handleSubmitAnswer}
                isSubmitting={isSubmitting}
                hasAnswered={hasAnswered}
              />
            )}

            {currentQuestion.level === 3 && (
              <Level3Questions
                question={currentQuestion}
                userAnswer={localAnswer}
                onAnswerChange={handleAnswerChange}
                onSubmit={handleSubmitAnswer}
                isSubmitting={isSubmitting}
                hasAnswered={hasAnswered}
              />
            )}
          </View>
        )}

        {/* Feedback Display */}
        {feedback && (
          <FeedbackDisplay
            feedback={feedback}
            onNext={handleNextQuestion}
            onEndSession={handleEndSession}
            showNextButton={!isSubmitting}
          />
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1, padding: 16 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 },
  loadingText: { fontSize: 16 },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, padding: 32 },
  errorText: { fontSize: 16, textAlign: 'center' },
  retryButton: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  retryButtonText: { color: 'white', fontWeight: 'bold' },
  completedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 24, padding: 32 },
  completedTitle: { textAlign: 'center' },
  completedStats: { alignItems: 'center', gap: 8 },
  completedStatsText: { fontSize: 16, opacity: 0.8 },
  doneButton: { paddingHorizontal: 32, paddingVertical: 16, borderRadius: 8 },
  doneButtonText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  atomContainer: { marginBottom: 24 },
  levelBadge: { alignSelf: 'flex-start', backgroundColor: '#3B82F6', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, marginBottom: 12 },
  levelText: { color: 'white', fontSize: 12, fontWeight: 'bold' },
  atomTitle: { marginBottom: 12 },
  atomContent: { lineHeight: 24, opacity: 0.8 },
  questionSection: { marginBottom: 24 },
});
