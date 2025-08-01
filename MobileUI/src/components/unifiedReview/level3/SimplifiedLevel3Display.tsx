import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { ReviewQuestion } from '@/src/types/unifiedReviewSession';

// UnifiedQuestionData interface (matching web version)
interface UnifiedQuestionData {
  questionId: string;
  atomId: string;
  level: number;
  questionType: string;
  question?: string;
  text?: string;
  options?: string[];
  correctAnswer?: string;
  hints?: string[];
  hint?: string;
  guidance?: string;
  front?: string;
  back?: string;
  pairs?: Array<{ term: string; description: string }>;
  noteParagraph?: string;
  keyConcepts?: string[];
  scenario?: string;
  task?: string;
  constraints?: string[];
  expectedOutput?: string;
  evaluationCriteria?: Array<{
    criterion: string;
    description: string;
    maxPoints: number;
    weight: number;
  }>;
  primaryQuestion?: string;
  aiThinking?: string;
  approachReasoning?: string;
  deepeningQuestions?: string[];
  successIndicators?: string;
  challengeLevel?: string;
  metadata?: Record<string, any>;
}

interface SimplifiedLevel3DisplayProps {
  question: UnifiedQuestionData;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  onSwapQuestion?: () => void;
  isSubmitting: boolean;
  hasAnswered: boolean;
  isSwappingQuestion?: boolean;
  questionSwapCount?: number;
  maxQuestionSwaps?: number;
}

// Validation function for application answers
function validateLevel3Answer(answer: string) {
  const wordCount = answer.trim().split(/\s+/).filter(word => word.length > 0).length;
  const characterCount = answer.length;

  const errors: string[] = [];
  const warnings: string[] = [];

  // No minimum requirements - users can submit any length response
  // Removed minimum word and character requirements to allow flexible responses

  // Recommendations (optional guidance)
  if (wordCount > 0 && wordCount < 50) {
    warnings.push('Consider adding more detail for a comprehensive response. 50+ words recommended.');
  }

  if (wordCount >= 50 && wordCount < 100) {
    warnings.push('Good start! Consider adding examples for an even stronger response.');
  }

  return {
    isValid: true, // Always valid - no minimum requirements
    errors,
    warnings,
    wordCount,
    characterCount
  };
}

export function SimplifiedLevel3Display({
  question,
  userAnswer,
  onAnswerChange,
  onSubmit,
  onSwapQuestion,
  isSubmitting,
  hasAnswered,
  isSwappingQuestion = false,
  questionSwapCount = 0,
  maxQuestionSwaps = 3
}: SimplifiedLevel3DisplayProps) {
  const [validation, setValidation] = useState(validateLevel3Answer(''));

  // Update validation when answer changes
  useEffect(() => {
    setValidation(validateLevel3Answer(userAnswer));
  }, [userAnswer]);

  const handleSubmit = () => {
    if (!isSubmitting && !hasAnswered) {
      onSubmit();
    }
  };

  const handleSwapQuestion = () => {
    if (onSwapQuestion && !isSubmitting && !hasAnswered && !isSwappingQuestion && questionSwapCount < maxQuestionSwaps) {
      onSwapQuestion();
    }
  };

  const canSwapQuestion = questionSwapCount < maxQuestionSwaps;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Main Question */}
      <View style={styles.questionCard}>
        <View style={styles.questionHeader}>
          <View style={styles.questionHeaderLeft}>
            <View style={styles.questionIcon}>
              <MaterialCommunityIcons name="target" size={16} color="#b91c1c" />
            </View>
            <Text style={styles.questionTitle}>Your Challenge</Text>
          </View>

          {/* Question Switching Controls */}
          {canSwapQuestion && onSwapQuestion && (
            <View style={styles.swapControls}>
              <View style={styles.swapCounter}>
                <Text style={styles.swapCounterText}>
                  {questionSwapCount}/{maxQuestionSwaps}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleSwapQuestion}
                disabled={isSubmitting || hasAnswered || isSwappingQuestion}
                style={[
                  styles.swapButton,
                  {
                    backgroundColor: (isSubmitting || hasAnswered || isSwappingQuestion)
                      ? '#f3f4f6' : '#7c3aed',
                    borderColor: (isSubmitting || hasAnswered || isSwappingQuestion)
                      ? '#d1d5db' : '#7c3aed',
                  }
                ]}
                activeOpacity={0.8}
              >
                {isSwappingQuestion ? (
                  <>
                    <ActivityIndicator size="small" color="#9ca3af" />
                    <Text style={[styles.swapButtonText, { color: '#9ca3af' }]}>
                      Generating...
                    </Text>
                  </>
                ) : (
                  <>
                    <MaterialCommunityIcons
                      name="refresh"
                      size={12}
                      color={(isSubmitting || hasAnswered || isSwappingQuestion) ? '#9ca3af' : 'white'}
                    />
                    <Text style={[
                      styles.swapButtonText,
                      { color: (isSubmitting || hasAnswered || isSwappingQuestion) ? '#9ca3af' : 'white' }
                    ]}>
                      New Question
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
        <View style={styles.questionContent}>
          <Text style={styles.questionText}>
            {question.question}
          </Text>
        </View>
      </View>

      {/* Scenario Context (if provided) */}
      {question.scenario && question.scenario !== question.question && (
        <View style={styles.scenarioCard}>
          <View style={styles.scenarioHeader}>
            <MaterialCommunityIcons name="file-document-outline" size={12} color="#2563eb" />
            <Text style={styles.scenarioTitle}>Context</Text>
          </View>
          <View style={styles.scenarioContent}>
            <Text style={styles.scenarioText}>
              {question.scenario}
            </Text>
          </View>
        </View>
      )}

      {/* Hints (if provided) */}
      {question.hints && question.hints.length > 0 && (
        <View style={styles.hintsCard}>
          <View style={styles.hintsHeader}>
            <Ionicons name="help-circle-outline" size={12} color="#d97706" />
            <Text style={styles.hintsTitle}>Helpful Tips</Text>
          </View>
          <View style={styles.hintsContent}>
            {question.hints.map((hint, index) => (
              <View key={index} style={styles.hintItem}>
                <View style={styles.hintBullet} />
                <Text style={styles.hintText}>{hint}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Answer Input Section */}
      <View style={styles.answerCard}>
        <View style={styles.answerHeader}>
          <View style={styles.answerHeaderLeft}>
            <View style={styles.answerIcon}>
              <MaterialCommunityIcons name="file-document-outline" size={12} color="#1d4ed8" />
            </View>
            <Text style={styles.answerTitle}>Your Response</Text>
          </View>
          <View style={styles.answerStats}>
            <View style={styles.wordCount}>
              <Text style={styles.wordCountText}>
                {validation.wordCount}w
              </Text>
            </View>
            <Text style={styles.statsSeparator}>|</Text>
            <Text style={styles.statsText}>Any length accepted</Text>
          </View>
        </View>

        <View style={styles.answerContent}>
          {/* Text Input */}
          <View style={styles.textInputContainer}>
            <TextInput
              value={userAnswer}
              onChangeText={onAnswerChange}
              editable={!hasAnswered}
              placeholder="Provide a clear and structured response with practical examples..."
              placeholderTextColor={currentColors.muted}
              multiline
              textAlignVertical="top"
              style={[
                styles.textInput,
                {
                  backgroundColor: hasAnswered
                    ? '#f9fafb'
                    : userAnswer.length > 0
                      ? 'white'
                      : '#f9fafb',
                  borderColor: hasAnswered
                    ? '#d1d5db'
                    : userAnswer.length > 0
                      ? '#3b82f6'
                      : '#d1d5db',
                  color: hasAnswered ? '#9ca3af' : currentColors.foreground,
                }
              ]}
            />
            <View style={styles.characterCount}>
              <Text style={styles.characterCountText}>
                {validation.characterCount} characters
              </Text>
            </View>
          </View>

          {/* Validation Messages */}
          {validation.warnings.length > 0 && validation.errors.length === 0 && !hasAnswered && (
            <View style={styles.warningsContainer}>
              <View style={styles.warningsHeader}>
                <MaterialCommunityIcons name="lightbulb-outline" size={12} color="#d97706" />
                <Text style={styles.warningsTitle}>Suggestions:</Text>
              </View>
              <View style={styles.warningsList}>
                {validation.warnings.map((warning, index) => (
                  <View key={index} style={styles.warningItem}>
                    <View style={styles.warningBullet} />
                    <Text style={styles.warningText}>{warning}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Status Message */}
          {!hasAnswered && (
            <View style={[
              styles.statusContainer,
              {
                backgroundColor: userAnswer.trim().length > 0 ? '#f0fdf4' : '#eff6ff',
                borderColor: userAnswer.trim().length > 0 ? '#bbf7d0' : '#bfdbfe',
              }
            ]}>
              <Ionicons
                name="checkmark-circle"
                size={12}
                color={userAnswer.trim().length > 0 ? '#16a34a' : '#2563eb'}
              />
              <Text style={[
                styles.statusText,
                { color: userAnswer.trim().length > 0 ? '#15803d' : '#1d4ed8' }
              ]}>
                {userAnswer.trim().length > 0
                  ? 'Ready for submission.'
                  : 'Enter at least 1 character to submit your response.'
                }
              </Text>
            </View>
          )}

          {/* Submit Button */}
          <View style={styles.submitContainer}>
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={isSubmitting || hasAnswered || userAnswer.trim().length === 0}
              style={[
                styles.submitButton,
                {
                  backgroundColor: isSubmitting
                    ? '#3b82f6'
                    : (hasAnswered || userAnswer.trim().length === 0)
                      ? '#e5e7eb'
                      : '#3b82f6',
                  opacity: isSubmitting ? 0.9 : 1,
                }
              ]}
              activeOpacity={0.8}
            >
              {isSubmitting ? (
                <>
                  <ActivityIndicator size="small" color="white" />
                  <Text style={styles.submitButtonText}>Evaluating Response...</Text>
                </>
              ) : hasAnswered ? (
                <>
                  <Ionicons name="checkmark-circle" size={16} color="#9ca3af" />
                  <Text style={[styles.submitButtonText, { color: '#9ca3af' }]}>Submitted</Text>
                </>
              ) : (
                <>
                  <Ionicons
                    name="send"
                    size={16}
                    color={userAnswer.trim().length === 0 ? '#9ca3af' : 'white'}
                  />
                  <Text style={[
                    styles.submitButtonText,
                    { color: userAnswer.trim().length === 0 ? '#9ca3af' : 'white' }
                  ]}>
                    Submit Response
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const { width: screenWidth } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  contentContainer: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },

  // Question Card
  questionCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: '#f87171',
    ...Shadows.md,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fef2f2',
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#f87171',
  },
  questionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  questionIcon: {
    width: 24,
    height: 24,
    backgroundColor: '#fecaca',
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  questionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#991b1b',
  },
  swapControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swapCounter: {
    backgroundColor: '#fecaca',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  swapCounterText: {
    fontSize: 12,
    color: '#b91c1c',
    fontWeight: '500',
  },
  swapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    gap: 4,
  },
  swapButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  questionContent: {
    padding: 16,
    backgroundColor: '#fef2f2',
  },
  questionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
    lineHeight: 20,
  },

  // Scenario Card
  scenarioCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    ...Shadows.sm,
  },
  scenarioHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#eff6ff',
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#bfdbfe',
    gap: 8,
  },
  scenarioTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1e40af',
  },
  scenarioContent: {
    padding: 16,
    backgroundColor: '#f8fafc',
  },
  scenarioText: {
    fontSize: 12,
    color: '#1e3a8a',
    lineHeight: 18,
  },

  // Hints Card
  hintsCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#fed7aa',
    ...Shadows.sm,
  },
  hintsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#fffbeb',
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#fed7aa',
    gap: 8,
  },
  hintsTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#92400e',
  },
  hintsContent: {
    padding: 16,
    backgroundColor: '#fffbeb',
    gap: 8,
  },
  hintItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  hintBullet: {
    width: 4,
    height: 4,
    backgroundColor: '#d97706',
    borderRadius: 2,
    marginTop: 8,
    marginRight: 8,
    flexShrink: 0,
  },
  hintText: {
    fontSize: 12,
    color: '#92400e',
    lineHeight: 18,
    flex: 1,
  },

  // Answer Card
  answerCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    ...Shadows.md,
    flex: 1,
  },
  answerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#eff6ff',
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#bfdbfe',
  },
  answerHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  answerIcon: {
    width: 20,
    height: 20,
    backgroundColor: '#bfdbfe',
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  answerTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1e40af',
  },
  answerStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wordCount: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  wordCountText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#1d4ed8',
  },
  statsSeparator: {
    fontSize: 12,
    color: '#93c5fd',
  },
  statsText: {
    fontSize: 12,
    color: '#1d4ed8',
  },

  // Answer Content
  answerContent: {
    padding: 16,
    backgroundColor: '#f8fafc',
    gap: 12,
  },
  textInputContainer: {
    position: 'relative',
  },
  textInput: {
    minHeight: 120,
    maxHeight: 200,
    padding: 16,
    borderWidth: 2,
    borderRadius: BorderRadius.lg,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  characterCount: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'white',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    ...Shadows.sm,
  },
  characterCountText: {
    fontSize: 12,
    color: '#9ca3af',
  },

  // Warnings
  warningsContainer: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fed7aa',
    borderRadius: BorderRadius.lg,
    padding: 12,
  },
  warningsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  warningsTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400e',
  },
  warningsList: {
    gap: 4,
  },
  warningItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  warningBullet: {
    width: 4,
    height: 4,
    backgroundColor: '#d97706',
    borderRadius: 2,
    marginTop: 6,
    marginRight: 8,
    flexShrink: 0,
  },
  warningText: {
    fontSize: 12,
    color: '#b45309',
    lineHeight: 16,
    flex: 1,
  },

  // Status
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    gap: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Submit Button
  submitContainer: {
    alignItems: 'flex-end',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: BorderRadius.lg,
    gap: 12,
    ...Shadows.lg,
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});