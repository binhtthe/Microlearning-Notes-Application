import React from 'react';
import { StyleSheet, View, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { UnifiedQuestionData } from '@/src/types/unifiedReviewSession';

// Import individual question type components
import { MultipleChoiceQuestion } from './level1/MultipleChoiceQuestion';
import { TrueFalseQuestion } from './level1/TrueFalseQuestion';
import { FillInBlankQuestion } from './level1/FillInBlankQuestion';
import { FlashcardQuestion } from './level1/FlashcardQuestion';
import { MatchingQuestion } from './level1/MatchingQuestion';

interface Level1QuestionsProps {
  question: UnifiedQuestionData;
  userAnswer: string;
  selectedAnswer: string;
  showFlashcardBack: boolean;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  hasAnswered: boolean;
  attemptNumber: number;
  maxAttempts: number;
}

export function Level1Questions({
  question,
  userAnswer,
  selectedAnswer,
  showFlashcardBack,
  onAnswerChange,
  onSubmit,
  isSubmitting,
  hasAnswered,
  attemptNumber,
  maxAttempts
}: Level1QuestionsProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const canSubmit = (userAnswer || selectedAnswer) && !isSubmitting && !hasAnswered;
  const showAttemptInfo = maxAttempts > 1;

  const renderQuestionByType = () => {
    switch (question.questionType) {
      case 'multiple_choice':
        return (
          <MultipleChoiceQuestion
            question={question}
            selectedAnswer={userAnswer || selectedAnswer}
            onAnswerChange={onAnswerChange}
            disabled={hasAnswered || isSubmitting}
          />
        );

      case 'true_false':
        return (
          <TrueFalseQuestion
            question={question}
            selectedAnswer={userAnswer || selectedAnswer}
            onAnswerChange={onAnswerChange}
            disabled={hasAnswered || isSubmitting}
          />
        );

      case 'fill_in_blank':
        return (
          <FillInBlankQuestion
            question={question}
            userAnswer={userAnswer}
            onAnswerChange={onAnswerChange}
            disabled={hasAnswered || isSubmitting}
          />
        );

      case 'flashcard':
        return (
          <FlashcardQuestion
            question={question}
            showBack={showFlashcardBack}
            onAnswerChange={onAnswerChange}
            disabled={hasAnswered || isSubmitting}
          />
        );

      case 'matching':
        return (
          <MatchingQuestion
            question={question}
            userAnswer={userAnswer}
            onAnswerChange={onAnswerChange}
            disabled={hasAnswered || isSubmitting}
          />
        );

      default:
        return (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle-outline" size={48} color={colors.tint} />
            <ThemedText style={styles.errorText}>
              Unknown question type: {question.questionType}
            </ThemedText>
          </View>
        );
    }
  };

  return (
    <View style={styles.container}>
      {/* Question Header */}
      <View style={styles.header}>
        <View style={styles.levelBadge}>
          <Ionicons name="eye-outline" size={16} color="white" />
          <ThemedText style={styles.levelText}>Level 1 - Recognition</ThemedText>
        </View>
        
        {showAttemptInfo && (
          <View style={styles.attemptInfo}>
            <ThemedText style={styles.attemptText}>
              Attempt {attemptNumber} of {maxAttempts}
            </ThemedText>
          </View>
        )}
      </View>

      {/* Question Content */}
      <View style={styles.questionContent}>
        {question.question && (
          <ThemedText type="subtitle" style={styles.questionText}>
            {question.question}
          </ThemedText>
        )}

        {question.guidance && (
          <View style={styles.guidanceContainer}>
            <Ionicons name="information-circle-outline" size={16} color={colors.tint} />
            <ThemedText style={styles.guidanceText}>
              {question.guidance}
            </ThemedText>
          </View>
        )}

        {renderQuestionByType()}
      </View>

      {/* Hint Section */}
      {question.hint && (
        <View style={styles.hintContainer}>
          <View style={styles.hintHeader}>
            <Ionicons name="bulb-outline" size={16} color="#F59E0B" />
            <ThemedText style={styles.hintTitle}>Hint</ThemedText>
          </View>
          <ThemedText style={styles.hintText}>
            {question.hint}
          </ThemedText>
        </View>
      )}

      {/* Submit Button */}
      {!hasAnswered && (
        <TouchableOpacity
          style={[
            styles.submitButton,
            { 
              backgroundColor: canSubmit ? colors.tint : colors.tabIconDefault,
              opacity: canSubmit ? 1 : 0.6
            }
          ]}
          onPress={onSubmit}
          disabled={!canSubmit}
        >
          {isSubmitting ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <>
              <Ionicons name="checkmark" size={20} color="white" />
              <ThemedText style={styles.submitButtonText}>
                Submit Answer
              </ThemedText>
            </>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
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
    backgroundColor: '#10B981',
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
  attemptInfo: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  attemptText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#3B82F6',
  },
  questionContent: {
    gap: 16,
  },
  questionText: {
    lineHeight: 24,
  },
  guidanceContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 12,
    borderRadius: 8,
  },
  guidanceText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
    opacity: 0.8,
  },
  hintContainer: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
  },
  hintHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  hintTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F59E0B',
  },
  hintText: {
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
  errorContainer: {
    alignItems: 'center',
    padding: 32,
    gap: 16,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.7,
  },
});
