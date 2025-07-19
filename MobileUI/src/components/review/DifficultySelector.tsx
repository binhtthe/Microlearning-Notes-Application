import React from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';

interface DifficultySelectorProps {
  onSelect: (difficulty: 'easy' | 'medium' | 'hard') => void;
  disabled?: boolean;
}

const difficultyOptions = [
  {
    id: 'easy' as const,
    name: 'Easy',
    description: 'Basic application with clear guidance',
    color: '#10B981',
    icon: 'leaf-outline',
  },
  {
    id: 'medium' as const,
    name: 'Medium',
    description: 'Moderate challenge requiring analysis',
    color: '#F59E0B',
    icon: 'flash-outline',
  },
  {
    id: 'hard' as const,
    name: 'Hard',
    description: 'Complex scenario requiring deep thinking',
    color: '#EF4444',
    icon: 'flame-outline',
  },
];

export function DifficultySelector({ onSelect, disabled = false }: DifficultySelectorProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  return (
    <View style={styles.container}>
      <ThemedText type="subtitle" style={styles.title}>
        Choose Difficulty Level
      </ThemedText>
      <ThemedText style={styles.subtitle}>
        Select the challenge level for this application question
      </ThemedText>
      
      <View style={styles.optionsContainer}>
        {difficultyOptions.map((option) => (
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
            <View style={styles.optionLeft}>
              <View style={[styles.iconContainer, { backgroundColor: option.color + '20' }]}>
                <Ionicons 
                  name={option.icon as any} 
                  size={24} 
                  color={option.color} 
                />
              </View>
              <View style={styles.textContainer}>
                <ThemedText style={styles.optionName}>
                  {option.name}
                </ThemedText>
                <ThemedText style={styles.optionDescription}>
                  {option.description}
                </ThemedText>
              </View>
            </View>
            <Ionicons 
              name="chevron-forward" 
              size={20} 
              color={option.color} 
            />
          </TouchableOpacity>
        ))}
      </View>
      
      <View style={styles.helpContainer}>
        <Ionicons name="information-circle-outline" size={16} color={colors.icon} />
        <ThemedText style={styles.helpText}>
          Level 3 questions test your ability to apply knowledge in real-world scenarios. 
          Choose a difficulty that challenges you appropriately.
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
  optionsContainer: {
    gap: 12,
    marginBottom: 20,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderRadius: 12,
    padding: 16,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
  },
  optionName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  optionDescription: {
    fontSize: 13,
    opacity: 0.7,
    lineHeight: 16,
  },
  helpContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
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
