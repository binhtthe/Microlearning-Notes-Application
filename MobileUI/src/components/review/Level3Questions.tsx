import React, { useState } from 'react';
import { StyleSheet, View, TouchableOpacity, ActivityIndicator, TextInput, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { UnifiedQuestionData } from '@/src/types/unifiedReviewSession';

interface Level3QuestionsProps {
  question: UnifiedQuestionData;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  hasAnswered: boolean;
}

export function Level3Questions({
  question,
  userAnswer,
  onAnswerChange,
  onSubmit,
  isSubmitting,
  hasAnswered
}: Level3QuestionsProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [isFocused, setIsFocused] = useState(false);

  const canSubmit = userAnswer.trim().length > 0 && !isSubmitting && !hasAnswered;
  const minWords = 50;
  const wordCount = userAnswer.trim().split(/\s+/).filter(word => word.length > 0).length;
  const hasMinWords = wordCount >= minWords;

  return (
    <View style={styles.container}>
      {/* Question Header */}
      <View style={styles.header}>
        <View style={styles.levelBadge}>
          <Ionicons name="bulb-outline" size={16} color="white" />
          <ThemedText style={styles.levelText}>Level 3 - Application</ThemedText>
        </View>
        
        {question.difficultyLevel && (
          <View style={[
            styles.difficultyBadge,
            { backgroundColor: getDifficultyColor(question.difficultyLevel) + '20' }
          ]}>
            <ThemedText style={[
              styles.difficultyText,
              { color: getDifficultyColor(question.difficultyLevel) }
            ]}>
              {question.difficultyLevel.toUpperCase()}
            </ThemedText>
          </View>
        )}
      </View>

      {/* AI Thinking Process */}
      {question.aiThinking && (
        <View style={styles.thinkingContainer}>
          <View style={styles.thinkingHeader}>
            <Ionicons name="brain-outline" size={16} color="#8B5CF6" />
            <ThemedText style={styles.thinkingTitle}>AI Analysis:</ThemedText>
          </View>
          <ScrollView style={styles.thinkingScroll} showsVerticalScrollIndicator={false}>
            <ThemedText style={styles.thinkingText}>
              {question.aiThinking}
            </ThemedText>
          </ScrollView>
        </View>
      )}

      {/* Scenario */}
      {question.scenario && (
        <View style={styles.scenarioContainer}>
          <View style={styles.scenarioHeader}>
            <Ionicons name="globe-outline" size={16} color={colors.tint} />
            <ThemedText style={styles.scenarioTitle}>Scenario:</ThemedText>
          </View>
          <ThemedText style={styles.scenarioText}>
            {question.scenario}
          </ThemedText>
        </View>
      )}

      {/* Main Question */}
      <View style={styles.questionContainer}>
        <ThemedText type="subtitle" style={styles.questionText}>
          {question.primaryQuestion || question.question || question.text}
        </ThemedText>
      </View>

      {/* Task Description */}
      {question.task && (
        <View style={styles.taskContainer}>
          <View style={styles.taskHeader}>
            <Ionicons name="clipboard-outline" size={16} color="#F59E0B" />
            <ThemedText style={styles.taskTitle}>Your Task:</ThemedText>
          </View>
          <ThemedText style={styles.taskText}>
            {question.task}
          </ThemedText>
        </View>
      )}

      {/* Constraints */}
      {question.constraints && question.constraints.length > 0 && (
        <View style={styles.constraintsContainer}>
          <View style={styles.constraintsHeader}>
            <Ionicons name="warning-outline" size={16} color="#EF4444" />
            <ThemedText style={styles.constraintsTitle}>Constraints:</ThemedText>
          </View>
          <View style={styles.constraintsList}>
            {question.constraints.map((constraint, index) => (
              <View key={index} style={styles.constraintItem}>
                <ThemedText style={styles.constraintBullet}>•</ThemedText>
                <ThemedText style={styles.constraintText}>
                  {constraint}
                </ThemedText>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Success Indicators */}
      {question.successIndicators && (
        <View style={styles.successContainer}>
          <View style={styles.successHeader}>
            <Ionicons name="checkmark-done-outline" size={16} color="#10B981" />
            <ThemedText style={styles.successTitle}>Success Indicators:</ThemedText>
          </View>
          <ThemedText style={styles.successText}>
            {question.successIndicators}
          </ThemedText>
        </View>
      )}

      {/* Answer Input */}
      <View style={styles.answerContainer}>
        <View style={styles.answerHeader}>
          <ThemedText style={styles.answerLabel}>Your solution:</ThemedText>
          <View style={styles.wordCounter}>
            <ThemedText style={[
              styles.wordCountText,
              { color: hasMinWords ? '#10B981' : colors.tabIconDefault }
            ]}>
              {wordCount} words
            </ThemedText>
            {hasMinWords && (
              <Ionicons name="checkmark-circle" size={16} color="#10B981" />
            )}
          </View>
        </View>

        <TextInput
          style={[
            styles.answerInput,
            {
              borderColor: isFocused ? colors.tint : 'rgba(0, 0, 0, 0.3)',
              backgroundColor: hasAnswered ? 'rgba(0, 0, 0, 0.05)' : colors.background,
              color: colors.text
            }
          ]}
          value={userAnswer}
          onChangeText={onAnswerChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={`Provide a detailed solution and explanation (minimum ${minWords} words)...`}
          placeholderTextColor={colors.tabIconDefault}
          multiline
          numberOfLines={10}
          textAlignVertical="top"
          editable={!hasAnswered}
          scrollEnabled={true}
        />

        {!hasMinWords && userAnswer.length > 0 && (
          <View style={styles.guidanceContainer}>
            <Ionicons name="information-circle-outline" size={16} color="#F59E0B" />
            <ThemedText style={styles.guidanceText}>
              Please provide a more comprehensive solution. Aim for at least {minWords} words to demonstrate thorough application of the concept.
            </ThemedText>
          </View>
        )}
      </View>

      {/* Deepening Questions */}
      {question.deepeningQuestions && question.deepeningQuestions.length > 0 && userAnswer.length === 0 && (
        <View style={styles.deepeningContainer}>
          <View style={styles.deepeningHeader}>
            <Ionicons name="help-circle-outline" size={16} color="#8B5CF6" />
            <ThemedText style={styles.deepeningTitle}>Consider these questions:</ThemedText>
          </View>
          <View style={styles.deepeningList}>
            {question.deepeningQuestions.map((q, index) => (
              <View key={index} style={styles.deepeningItem}>
                <ThemedText style={styles.deepeningBullet}>?</ThemedText>
                <ThemedText style={styles.deepeningText}>
                  {q}
                </ThemedText>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Submit Button */}
      {!hasAnswered && (
        <TouchableOpacity
          style={[
            styles.submitButton,
            { 
              backgroundColor: canSubmit && hasMinWords ? colors.tint : colors.tabIconDefault,
              opacity: canSubmit && hasMinWords ? 1 : 0.6
            }
          ]}
          onPress={onSubmit}
          disabled={!canSubmit || !hasMinWords}
        >
          {isSubmitting ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <>
              <Ionicons name="rocket" size={20} color="white" />
              <ThemedText style={styles.submitButtonText}>
                Submit Solution
              </ThemedText>
            </>
          )}
        </TouchableOpacity>
      )}

      {/* Progress Indicator */}
      {userAnswer.length > 0 && !hasAnswered && (
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View 
              style={[
                styles.progressFill,
                { 
                  width: `${Math.min((wordCount / minWords) * 100, 100)}%`,
                  backgroundColor: hasMinWords ? '#10B981' : colors.tint
                }
              ]}
            />
          </View>
          <ThemedText style={styles.progressText}>
            {hasMinWords ? 'Ready to submit!' : `${Math.max(0, minWords - wordCount)} more words needed`}
          </ThemedText>
        </View>
      )}
    </View>
  );
}

// Helper function to get difficulty color
function getDifficultyColor(difficulty: string): string {
  switch (difficulty.toLowerCase()) {
    case 'easy': return '#10B981';
    case 'medium': return '#F59E0B';
    case 'hard': return '#EF4444';
    default: return '#6B7280';
  }
}

const styles = StyleSheet.create({
  container: {
    gap: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  levelText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  difficultyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  difficultyText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  thinkingContainer: {
    backgroundColor: 'rgba(139, 92, 246, 0.05)',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#8B5CF6',
  },
  thinkingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  thinkingTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  thinkingScroll: {
    maxHeight: 100,
  },
  thinkingText: {
    fontSize: 13,
    lineHeight: 18,
    opacity: 0.8,
    fontStyle: 'italic',
  },
  scenarioContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  scenarioHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  scenarioTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  scenarioText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.8,
  },
  questionContainer: {
    backgroundColor: 'rgba(139, 92, 246, 0.05)',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#8B5CF6',
  },
  questionText: {
    lineHeight: 24,
  },
  taskContainer: {
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F59E0B',
  },
  taskText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.8,
  },
  constraintsContainer: {
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  constraintsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  constraintsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#EF4444',
  },
  constraintsList: {
    gap: 6,
  },
  constraintItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  constraintBullet: {
    fontSize: 16,
    color: '#EF4444',
    fontWeight: 'bold',
  },
  constraintText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
    opacity: 0.8,
  },
  successContainer: {
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#10B981',
  },
  successHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  successTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10B981',
  },
  successText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.8,
  },
  answerContainer: {
    gap: 12,
  },
  answerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  answerLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  wordCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  wordCountText: {
    fontSize: 12,
    fontWeight: '500',
  },
  answerInput: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 150,
    maxHeight: 250,
  },
  guidanceContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    padding: 12,
    borderRadius: 8,
  },
  guidanceText: {
    flex: 1,
    fontSize: 12,
    opacity: 0.8,
    lineHeight: 16,
  },
  deepeningContainer: {
    backgroundColor: 'rgba(139, 92, 246, 0.05)',
    padding: 16,
    borderRadius: 12,
  },
  deepeningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  deepeningTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  deepeningList: {
    gap: 8,
  },
  deepeningItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  deepeningBullet: {
    fontSize: 16,
    color: '#8B5CF6',
    fontWeight: 'bold',
  },
  deepeningText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
    opacity: 0.8,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  submitButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  progressContainer: {
    gap: 8,
  },
  progressBar: {
    height: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: 2,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  progressText: {
    fontSize: 12,
    textAlign: 'center',
    opacity: 0.7,
  },
});
