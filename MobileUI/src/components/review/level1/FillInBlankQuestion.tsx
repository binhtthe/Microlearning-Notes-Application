import React, { useState } from 'react';
import { StyleSheet, View, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { UnifiedQuestionData } from '@/src/types/unifiedReviewSession';

interface FillInBlankQuestionProps {
  question: UnifiedQuestionData;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  disabled?: boolean;
}

export function FillInBlankQuestion({
  question,
  userAnswer,
  onAnswerChange,
  disabled = false
}: FillInBlankQuestionProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [isFocused, setIsFocused] = useState(false);

  // Parse the question text to find blanks (marked with ___ or [blank])
  const parseQuestionWithBlanks = (text: string) => {
    const parts = text.split(/(___|___+|\[blank\]|\[_+\])/gi);
    return parts.map((part, index) => {
      const isBlank = /^(___|___+|\[blank\]|\[_+\])$/i.test(part);
      return { text: part, isBlank, index };
    });
  };

  const questionParts = parseQuestionWithBlanks(question.question || question.text || '');
  const hasMultipleBlanks = questionParts.filter(part => part.isBlank).length > 1;

  const renderQuestionWithBlanks = () => {
    return (
      <View style={styles.questionContainer}>
        <View style={styles.questionTextContainer}>
          {questionParts.map((part, index) => {
            if (part.isBlank) {
              return (
                <View key={index} style={styles.blankContainer}>
                  <TextInput
                    style={[
                      styles.blankInput,
                      {
                        borderColor: isFocused ? colors.tint : 'rgba(0, 0, 0, 0.3)',
                        backgroundColor: disabled ? 'rgba(0, 0, 0, 0.05)' : colors.background,
                        color: colors.text
                      }
                    ]}
                    value={userAnswer}
                    onChangeText={onAnswerChange}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    placeholder="Type your answer"
                    placeholderTextColor={colors.tabIconDefault}
                    editable={!disabled}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              );
            } else {
              return (
                <ThemedText key={index} style={styles.questionPart}>
                  {part.text}
                </ThemedText>
              );
            }
          })}
        </View>
      </View>
    );
  };

  const renderSeparateInput = () => {
    return (
      <View style={styles.separateInputContainer}>
        <ThemedText style={styles.questionText}>
          {question.question || question.text}
        </ThemedText>
        
        <View style={styles.inputContainer}>
          <ThemedText style={styles.inputLabel}>
            Your answer:
          </ThemedText>
          <TextInput
            style={[
              styles.answerInput,
              {
                borderColor: isFocused ? colors.tint : 'rgba(0, 0, 0, 0.3)',
                backgroundColor: disabled ? 'rgba(0, 0, 0, 0.05)' : colors.background,
                color: colors.text
              }
            ]}
            value={userAnswer}
            onChangeText={onAnswerChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder="Type your answer here"
            placeholderTextColor={colors.tabIconDefault}
            editable={!disabled}
            autoCapitalize="none"
            autoCorrect={false}
            multiline={false}
          />
        </View>
      </View>
    );
  };

  const clearAnswer = () => {
    onAnswerChange('');
  };

  return (
    <View style={styles.container}>
      <ThemedText style={styles.instruction}>
        Fill in the blank{hasMultipleBlanks ? 's' : ''}:
      </ThemedText>
      
      {questionParts.some(part => part.isBlank) ? renderQuestionWithBlanks() : renderSeparateInput()}
      
      {userAnswer.length > 0 && (
        <View style={styles.answerActions}>
          <View style={styles.answerPreview}>
            <Ionicons name="create-outline" size={16} color={colors.tint} />
            <ThemedText style={[styles.answerPreviewText, { color: colors.tint }]}>
              "{userAnswer}"
            </ThemedText>
          </View>
          
          {!disabled && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={clearAnswer}
            >
              <Ionicons name="close-circle" size={20} color={colors.tabIconDefault} />
            </TouchableOpacity>
          )}
        </View>
      )}
      
      {question.hint && userAnswer.length === 0 && (
        <View style={styles.hintContainer}>
          <Ionicons name="bulb-outline" size={16} color="#F59E0B" />
          <ThemedText style={styles.hintText}>
            Hint: {question.hint}
          </ThemedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  instruction: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  questionContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    padding: 20,
    borderRadius: 12,
  },
  questionTextContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  questionPart: {
    fontSize: 16,
    lineHeight: 24,
  },
  blankContainer: {
    marginHorizontal: 4,
  },
  blankInput: {
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    minWidth: 100,
    textAlign: 'center',
  },
  separateInputContainer: {
    gap: 16,
  },
  questionText: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    padding: 16,
    borderRadius: 12,
  },
  inputContainer: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    opacity: 0.8,
  },
  answerInput: {
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 48,
  },
  answerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 12,
    borderRadius: 8,
  },
  answerPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  answerPreviewText: {
    fontSize: 14,
    fontWeight: '500',
    fontStyle: 'italic',
  },
  clearButton: {
    padding: 4,
  },
  hintContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    padding: 12,
    borderRadius: 8,
  },
  hintText: {
    flex: 1,
    fontSize: 14,
    opacity: 0.8,
    lineHeight: 18,
  },
});
