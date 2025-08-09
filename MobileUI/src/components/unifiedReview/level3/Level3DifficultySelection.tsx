import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';

interface Level3DifficultySelectionProps {
  onDifficultySelect: (difficulty: 'easy' | 'medium' | 'hard') => void;
  isLoading?: boolean;
  atomTitle?: string;
}

const difficultyOptions = [
  {
    value: 'easy' as const,
    label: 'Easy',
    description: 'Clear scenarios with step-by-step guidance',
    icon: 'checkmark-circle' as const,
    color: '#059669',
    bgColor: '#ecfdf5',
    borderColor: '#bbf7d0',
  },
  {
    value: 'medium' as const,
    label: 'Medium',
    description: 'Real-world problems requiring analytical thinking',
    icon: 'radio-button-on' as const,
    color: '#d97706',
    bgColor: '#fffbeb',
    borderColor: '#fed7aa',
  },
  {
    value: 'hard' as const,
    label: 'Hard',
    description: 'Complex challenges with multiple variables',
    icon: 'flash' as const,
    color: '#dc2626',
    bgColor: '#fef2f2',
    borderColor: '#fecaca',
  }
];

export function Level3DifficultySelection({
  onDifficultySelect,
  isLoading = false,
  atomTitle = 'Unknown Atom'
}: Level3DifficultySelectionProps) {

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Compact Header */}
      <View style={styles.header}>
        <View style={styles.headerIconContainer}>
          <Ionicons name="apps" size={28} color="#7c3aed" />
        </View>
        <Text style={[styles.headerSubtitle, { color: currentColors.muted }]}>
          Choose your challenge level for:
        </Text>
        <Text style={styles.atomTitle}>
          {atomTitle}
        </Text>
      </View>

      {/* Enhanced Difficulty Options */}
      <View style={styles.optionsContainer}>
        {difficultyOptions.map((option) => (
          <TouchableOpacity
            key={option.value}
            onPress={() => onDifficultySelect(option.value)}
            disabled={isLoading}
            style={[
              styles.optionCard,
              {
                backgroundColor: option.bgColor,
                borderColor: option.borderColor,
                opacity: isLoading ? 0.6 : 1,
              }
            ]}
            activeOpacity={0.7}
          >
            <View style={styles.optionContent}>
              <View style={styles.optionIconContainer}>
                <Ionicons
                  name={option.icon}
                  size={24}
                  color={option.color}
                />
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={[styles.optionLabel, { color: option.color }]}>
                  {option.label}
                </Text>
                <Text style={[styles.optionDescription, { color: option.color }]}>
                  {option.description}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={currentColors.muted}
              />
            </View>
          </TouchableOpacity>
        ))}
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
    paddingHorizontal: 8,
    paddingVertical: 16,
    paddingBottom: 40,
  },

  // Compact Header
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  headerIconContainer: {
    width: 56,
    height: 56,
    backgroundColor: '#f3f4f6',
    borderRadius: BorderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    ...Shadows.sm,
  },
  headerSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 4,
  },
  atomTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#7c3aed',
    textAlign: 'center',
  },

  // Enhanced Options
  optionsContainer: {
    gap: 12,
    marginBottom: 20,
  },
  optionCard: {
    borderRadius: BorderRadius.lg,
    padding: 18,
    borderWidth: 1,
    ...Shadows.sm,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionIconContainer: {
    width: 40,
    height: 40,
    backgroundColor: 'white',
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    ...Shadows.sm,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 2,
  },
  optionDescription: {
    fontSize: 13,
    opacity: 0.8,
    lineHeight: 18,
  },


});