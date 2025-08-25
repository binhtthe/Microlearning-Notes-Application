import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Animated,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, BorderRadius } from '@/src/constants';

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
  const [showHints, setShowHints] = useState(false);

  // Rotation animation for loading icons
  const rotationValue = useRef(new Animated.Value(0)).current;

  // Start rotation animation when loading
  useEffect(() => {
    if (isSwappingQuestion || isSubmitting) {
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
  }, [isSwappingQuestion, isSubmitting, rotationValue]);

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
      {/* Scenario Context (if provided) - Moved above challenge */}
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
                        color="#9ca3af"
                      />
                    </Animated.View>
                    <Text style={[styles.swapButtonText, { color: '#9ca3af' }]}>
                      Generating...
                    </Text>
                  </>
                ) : (
                  <MaterialCommunityIcons
                    name="refresh"
                    size={16}
                    color={(isSubmitting || hasAnswered || isSwappingQuestion) ? '#9ca3af' : 'white'}
                  />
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

      {/* Hints (if provided) */}
      {question.hints && question.hints.length > 0 && (
        <View style={styles.hintsCard}>
          <View style={styles.hintsHeader}>
            <View style={styles.hintsHeaderLeft}>
              <Ionicons name="help-circle-outline" size={12} color="#d97706" />
              <Text style={styles.hintsTitle}>Helpful Tips</Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowHints(!showHints)}
              style={styles.showHintsButton}
              activeOpacity={0.7}
            >
              <Text style={styles.showHintsButtonText}>
                {showHints ? 'Hide' : 'Show'}
              </Text>
              <Ionicons
                name={showHints ? "chevron-up" : "chevron-down"}
                size={14}
                color="#d97706"
              />
            </TouchableOpacity>
          </View>
          {showHints && (
            <View style={styles.hintsContent}>
              {question.hints.map((hint, index) => (
                <View key={index} style={styles.hintItem}>
                  <View style={styles.hintBullet} />
                  <Text style={styles.hintText}>{hint}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Answer Input Section */}
      <View style={styles.textInputCard}>
        <View style={styles.answerHeader}>
          <View style={styles.answerHeaderLeft}>
            <View style={styles.answerIcon}>
              <MaterialCommunityIcons name="file-document-outline" size={12} color="#1d4ed8" />
            </View>
            <Text style={styles.answerTitle}>Your Response</Text>
          </View>
        </View>
        <View style={styles.textInputContainer}>
          <TextInput
            value={userAnswer}
            onChangeText={onAnswerChange}
            editable={!hasAnswered}
            placeholder="Provide a clear and structured response with practical examples..."
            placeholderTextColor="#9ca3af"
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
        </View>


      </View>

      {/* Submit Button - Outside of Your Response container */}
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
              <Text style={[styles.submitButtonText, { color: 'white' }]}>Evaluating Response...</Text>
            </>
          ) : hasAnswered ? (
            <>
              <Text style={[styles.submitButtonText, { color: '#9ca3af' }]}>Submitted</Text>
            </>
          ) : (
            <>
              <Text style={[styles.submitButtonText, { color: userAnswer.trim().length === 0 ? '#9ca3af' : 'white' }]}>Submit Response</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  contentContainer: {
    padding: 12,
    gap: 12,
    paddingBottom: 24,
  },

  // Question Card
  questionCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fef2f2',
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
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
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    gap: 4,
  },
  swapButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  questionContent: {
    padding: 12,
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
    borderColor: '#e5e7eb',
  },
  scenarioHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#eff6ff',
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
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
    borderColor: '#e5e7eb',
  },
  hintsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#fffbeb',
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
  },
  hintsHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hintsTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#92400e',
  },
  showHintsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#fef3c7',
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: '#f59e0b',
    gap: 4,
  },
  showHintsButtonText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#d97706',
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

  // Text Input Card (combined with answer header)
  textInputCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 0,
  },
  answerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#eff6ff',
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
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
  textInputContainer: {
    position: 'relative',
  },
  textInput: {
    minHeight: 180,
    maxHeight: 300,
    padding: 12,
    borderWidth: 0,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: 'top',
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



  // Submit Button
  submitContainer: {
    alignItems: 'center',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: BorderRadius.lg,
  },
  submitButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
});