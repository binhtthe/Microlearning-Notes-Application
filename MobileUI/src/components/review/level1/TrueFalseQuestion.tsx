import React from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { UnifiedQuestionData } from '@/src/types/unifiedReviewSession';

interface TrueFalseQuestionProps {
  question: UnifiedQuestionData;
  selectedAnswer: string;
  onAnswerChange: (answer: string) => void;
  disabled?: boolean;
}

export function TrueFalseQuestion({
  question,
  selectedAnswer,
  onAnswerChange,
  disabled = false
}: TrueFalseQuestionProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const options = [
    {
      value: 'true',
      label: 'True',
      icon: 'checkmark-circle-outline',
      color: '#10B981',
      description: 'This statement is correct'
    },
    {
      value: 'false',
      label: 'False',
      icon: 'close-circle-outline',
      color: '#EF4444',
      description: 'This statement is incorrect'
    }
  ];

  return (
    <View style={styles.container}>
      <ThemedText style={styles.instruction}>
        Is this statement true or false?
      </ThemedText>
      
      <View style={styles.statementContainer}>
        <ThemedText style={styles.statementText}>
          {question.question || question.text}
        </ThemedText>
      </View>
      
      <View style={styles.optionsContainer}>
        {options.map((option) => {
          const isSelected = selectedAnswer === option.value;
          
          return (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                {
                  borderColor: isSelected ? option.color : 'rgba(0, 0, 0, 0.2)',
                  backgroundColor: isSelected ? option.color + '10' : 'transparent',
                  opacity: disabled ? 0.6 : 1
                }
              ]}
              onPress={() => !disabled && onAnswerChange(option.value)}
              disabled={disabled}
            >
              <View style={styles.optionContent}>
                <View style={[
                  styles.iconContainer,
                  {
                    backgroundColor: isSelected ? option.color + '20' : 'rgba(0, 0, 0, 0.05)'
                  }
                ]}>
                  <Ionicons 
                    name={option.icon as any} 
                    size={32} 
                    color={isSelected ? option.color : colors.tabIconDefault} 
                  />
                </View>
                
                <View style={styles.textContainer}>
                  <ThemedText style={[
                    styles.optionLabel,
                    { color: isSelected ? option.color : colors.text }
                  ]}>
                    {option.label}
                  </ThemedText>
                  <ThemedText style={styles.optionDescription}>
                    {option.description}
                  </ThemedText>
                </View>
                
                {isSelected && (
                  <View style={styles.selectedIndicator}>
                    <Ionicons 
                      name="checkmark" 
                      size={20} 
                      color={option.color} 
                    />
                  </View>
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
            You selected: {selectedAnswer === 'true' ? 'True' : 'False'}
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
  instruction: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  statementContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    padding: 20,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  statementText: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    fontWeight: '500',
  },
  optionsContainer: {
    gap: 16,
  },
  optionButton: {
    borderWidth: 2,
    borderRadius: 16,
    padding: 20,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  optionDescription: {
    fontSize: 14,
    opacity: 0.7,
    lineHeight: 18,
  },
  selectedIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  selectionText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
