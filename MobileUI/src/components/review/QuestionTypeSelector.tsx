import React from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { questionTypeOptions } from '@/src/utils/unifiedReviewUtils';

interface QuestionTypeSelectorProps {
  onSelect: (questionType: string) => void;
  disabled?: boolean;
}

export function QuestionTypeSelector({ onSelect, disabled = false }: QuestionTypeSelectorProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  return (
    <View style={styles.container}>
      <ThemedText type="subtitle" style={styles.title}>
        Choose Question Type
      </ThemedText>
      <ThemedText style={styles.subtitle}>
        Select how you'd like to be tested on this concept
      </ThemedText>
      
      <View style={styles.grid}>
        {questionTypeOptions.map((option) => (
          <TouchableOpacity
            key={option.id}
            style={[
              styles.optionButton,
              { 
                borderColor: option.color,
                backgroundColor: option.color + '10',
                opacity: disabled ? 0.6 : 1
              }
            ]}
            onPress={() => !disabled && onSelect(option.id)}
            disabled={disabled}
          >
            <View style={[styles.iconContainer, { backgroundColor: option.color + '20' }]}>
              <Ionicons 
                name={option.icon as any} 
                size={28} 
                color={option.color} 
              />
            </View>
            <ThemedText style={styles.optionName}>
              {option.name}
            </ThemedText>
            <ThemedText style={styles.optionDescription}>
              {option.description}
            </ThemedText>
          </TouchableOpacity>
        ))}
      </View>
      
      <View style={styles.helpContainer}>
        <Ionicons name="information-circle-outline" size={16} color={colors.icon} />
        <ThemedText style={styles.helpText}>
          Each question type tests your knowledge differently. Choose the one you feel most comfortable with.
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  title: {
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    textAlign: 'center',
    opacity: 0.7,
    marginBottom: 24,
    fontSize: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    marginBottom: 20,
  },
  optionButton: {
    borderWidth: 2,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    width: '45%',
    minHeight: 140,
    justifyContent: 'center',
    gap: 8,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  optionName: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  optionDescription: {
    fontSize: 11,
    opacity: 0.7,
    textAlign: 'center',
    lineHeight: 14,
  },
  helpContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 12,
    borderRadius: 8,
  },
  helpText: {
    flex: 1,
    fontSize: 12,
    opacity: 0.8,
    lineHeight: 16,
  },
});
