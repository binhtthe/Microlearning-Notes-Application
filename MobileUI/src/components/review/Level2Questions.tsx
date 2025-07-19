import React, { useState } from 'react';
import { StyleSheet, View, TouchableOpacity, ActivityIndicator, TextInput, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { UnifiedQuestionData } from '@/src/types/unifiedReviewSession';

interface Level2QuestionsProps {
  question: UnifiedQuestionData;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  hasAnswered: boolean;
}

export function Level2Questions({
  question,
  userAnswer,
  onAnswerChange,
  onSubmit,
  isSubmitting,
  hasAnswered
}: Level2QuestionsProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [isFocused, setIsFocused] = useState(false);

  const canSubmit = userAnswer.trim().length > 0 && !isSubmitting && !hasAnswered;
  const minWords = 20;
  const wordCount = userAnswer.trim().split(/\s+/).filter(word => word.length > 0).length;
  const hasMinWords = wordCount >= minWords;

  return (
    <View style={styles.container}>
      {/* Question Header */}
      <View style={styles.header}>
        <View style={styles.levelBadge}>
          <Ionicons name="create-outline" size={16} color="white" />
          <ThemedText style={styles.levelText}>Level 2 - Expression</ThemedText>
        </View>
      </View>

      {/* Note Context */}
      {question.noteParagraph && (
        <View style={styles.contextContainer}>
          <View style={styles.contextHeader}>
            <Ionicons name="document-text-outline" size={16} color={colors.tint} />
            <ThemedText style={styles.contextTitle}>Context from your notes:</ThemedText>
          </View>
          <ScrollView style={styles.contextScroll} showsVerticalScrollIndicator={false}>
            <ThemedText style={styles.contextText}>
              {question.noteParagraph}
            </ThemedText>
          </ScrollView>
        </View>
      )}

      {/* Key Concepts */}
      {question.keyConcepts && question.keyConcepts.length > 0 && (
        <View style={styles.conceptsContainer}>
          <ThemedText style={styles.conceptsTitle}>Key concepts to address:</ThemedText>
          <View style={styles.conceptsList}>
            {question.keyConcepts.map((concept, index) => (
              <View key={index} style={[styles.conceptChip, { backgroundColor: colors.tint + '20' }]}>
                <Ionicons name="checkmark-circle-outline" size={14} color={colors.tint} />
                <ThemedText style={[styles.conceptText, { color: colors.tint }]}>
                  {concept}
                </ThemedText>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Question */}
      <View style={styles.questionContainer}>
        <ThemedText type="subtitle" style={styles.questionText}>
          {question.question || question.text || question.primaryQuestion}
        </ThemedText>
      </View>

      {/* Answer Input */}
      <View style={styles.answerContainer}>
        <View style={styles.answerHeader}>
          <ThemedText style={styles.answerLabel}>Your explanation:</ThemedText>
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
          placeholder={`Explain your understanding in your own words (minimum ${minWords} words)...`}
          placeholderTextColor={colors.tabIconDefault}
          multiline
          numberOfLines={8}
          textAlignVertical="top"
          editable={!hasAnswered}
          scrollEnabled={true}
        />

        {!hasMinWords && userAnswer.length > 0 && (
          <View style={styles.guidanceContainer}>
            <Ionicons name="information-circle-outline" size={16} color="#F59E0B" />
            <ThemedText style={styles.guidanceText}>
              Please provide a more detailed explanation. Aim for at least {minWords} words to demonstrate your understanding.
            </ThemedText>
          </View>
        )}
      </View>

      {/* Writing Tips */}
      {userAnswer.length === 0 && (
        <View style={styles.tipsContainer}>
          <View style={styles.tipsHeader}>
            <Ionicons name="bulb-outline" size={16} color="#F59E0B" />
            <ThemedText style={styles.tipsTitle}>Writing tips:</ThemedText>
          </View>
          <View style={styles.tipsList}>
            <View style={styles.tipItem}>
              <ThemedText style={styles.tipBullet}>•</ThemedText>
              <ThemedText style={styles.tipText}>
                Explain the concept in your own words
              </ThemedText>
            </View>
            <View style={styles.tipItem}>
              <ThemedText style={styles.tipBullet}>•</ThemedText>
              <ThemedText style={styles.tipText}>
                Include examples or applications
              </ThemedText>
            </View>
            <View style={styles.tipItem}>
              <ThemedText style={styles.tipBullet}>•</ThemedText>
              <ThemedText style={styles.tipText}>
                Connect to other concepts you know
              </ThemedText>
            </View>
            <View style={styles.tipItem}>
              <ThemedText style={styles.tipBullet}>•</ThemedText>
              <ThemedText style={styles.tipText}>
                Be specific and detailed
              </ThemedText>
            </View>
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
              <Ionicons name="send" size={20} color="white" />
              <ThemedText style={styles.submitButtonText}>
                Submit Explanation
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

const styles = StyleSheet.create({
  container: {
    gap: 20,
  },
  header: {
    alignItems: 'flex-start',
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F59E0B',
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
  contextContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  contextHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  contextTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  contextScroll: {
    maxHeight: 120,
  },
  contextText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.8,
  },
  conceptsContainer: {
    gap: 12,
  },
  conceptsTitle: {
    fontSize: 14,
    fontWeight: '500',
  },
  conceptsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  conceptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  conceptText: {
    fontSize: 12,
    fontWeight: '500',
  },
  questionContainer: {
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  questionText: {
    lineHeight: 24,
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
    minHeight: 120,
    maxHeight: 200,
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
  tipsContainer: {
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
    padding: 16,
    borderRadius: 12,
  },
  tipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F59E0B',
  },
  tipsList: {
    gap: 8,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  tipBullet: {
    fontSize: 16,
    color: '#F59E0B',
    fontWeight: 'bold',
  },
  tipText: {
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
