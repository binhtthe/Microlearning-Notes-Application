import React from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { UnifiedQuestionData } from '@/src/types/unifiedReviewSession';

interface MultipleChoiceQuestionProps {
  question: UnifiedQuestionData;
  selectedAnswer: string;
  onAnswerChange: (answer: string) => void;
  disabled?: boolean;
}

export function MultipleChoiceQuestion({
  question,
  selectedAnswer,
  onAnswerChange,
  disabled = false
}: MultipleChoiceQuestionProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  if (!question.options || question.options.length === 0) {
    return (
      <View style={styles.errorContainer}>
        <ThemedText style={styles.errorText}>
          No options available for this question.
        </ThemedText>
      </View>
    );
  }

  const optionLabels = ['A', 'B', 'C', 'D', 'E'];

  return (
    <View style={styles.container}>
      <ThemedText style={styles.instruction}>
        Select the best answer:
      </ThemedText>
      
      <View style={styles.optionsContainer}>
        {question.options.map((option, index) => {
          const isSelected = selectedAnswer === option;
          const label = optionLabels[index] || `${index + 1}`;
          
          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.optionButton,
                {
                  borderColor: isSelected ? colors.tint : 'rgba(0, 0, 0, 0.2)',
                  backgroundColor: isSelected ? colors.tint + '10' : 'transparent',
                  opacity: disabled ? 0.6 : 1
                }
              ]}
              onPress={() => !disabled && onAnswerChange(option)}
              disabled={disabled}
            >
              <View style={styles.optionContent}>
                <View style={[
                  styles.optionLabel,
                  {
                    backgroundColor: isSelected ? colors.tint : 'rgba(0, 0, 0, 0.1)',
                    borderColor: isSelected ? colors.tint : 'rgba(0, 0, 0, 0.2)'
                  }
                ]}>
                  <ThemedText style={[
                    styles.optionLabelText,
                    { color: isSelected ? 'white' : colors.text }
                  ]}>
                    {label}
                  </ThemedText>
                </View>
                
                <ThemedText style={[
                  styles.optionText,
                  { color: isSelected ? colors.tint : colors.text }
                ]}>
                  {option}
                </ThemedText>
                
                {isSelected && (
                  <Ionicons 
                    name="checkmark-circle" 
                    size={24} 
                    color={colors.tint} 
                  />
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
      
      {selectedAnswer && (
        <View style={styles.selectionIndicator}>
          <Ionicons name="checkmark-circle" size={16} color={colors.tint} />
          <ThemedText style={[styles.selectionText, { color: colors.tint }]}>
            Answer selected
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
    marginBottom: 4,
  },
  optionsContainer: {
    gap: 12,
  },
  optionButton: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 16,
    minHeight: 60,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  optionLabel: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLabelText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  optionText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
  },
  selectionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  selectionText: {
    fontSize: 12,
    fontWeight: '500',
  },
  errorContainer: {
    padding: 20,
    alignItems: 'center',
  },
  errorText: {
    fontSize: 14,
    opacity: 0.7,
    textAlign: 'center',
  },
});
