import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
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
    description: 'Straightforward application with clear guidance',
    icon: 'brain' as const,
    iconLibrary: 'MaterialCommunityIcons' as const,
    colors: {
      background: '#ecfdf5',
      border: '#bbf7d0',
      text: '#065f46',
      icon: '#059669',
      button: '#059669',
      buttonHover: '#047857',
    }
  },
  {
    value: 'medium' as const,
    label: 'Medium',
    description: 'Moderate complexity requiring deeper thinking',
    icon: 'target' as const,
    iconLibrary: 'MaterialCommunityIcons' as const,
    colors: {
      background: '#fffbeb',
      border: '#fed7aa',
      text: '#92400e',
      icon: '#d97706',
      button: '#d97706',
      buttonHover: '#b45309',
    }
  },
  {
    value: 'hard' as const,
    label: 'Hard',
    description: 'Complex scenarios requiring advanced analysis',
    icon: 'flash' as const,
    iconLibrary: 'Ionicons' as const,
    colors: {
      background: '#fef2f2',
      border: '#fecaca',
      text: '#991b1b',
      icon: '#dc2626',
      button: '#dc2626',
      buttonHover: '#b91c1c',
    }
  }
];

export function Level3DifficultySelection({
  onDifficultySelect,
  isLoading = false,
  atomTitle = 'Unknown Atom'
}: Level3DifficultySelectionProps) {

  const renderIcon = (option: typeof difficultyOptions[0], size: number = 32) => {
    if (option.iconLibrary === 'MaterialCommunityIcons') {
      return (
        <MaterialCommunityIcons
          name={option.icon as any}
          size={size}
          color={option.colors.icon}
        />
      );
    } else {
      return (
        <Ionicons
          name={option.icon as any}
          size={size}
          color={option.colors.icon}
        />
      );
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <View style={styles.headerIconContainer}>
            <MaterialCommunityIcons name="target" size={32} color="#7c3aed" />
          </View>
          <Text style={[styles.headerTitle, { color: currentColors.foreground }]}>
            Level 3: Application
          </Text>
        </View>

        <Text style={[styles.headerSubtitle, { color: currentColors.muted }]}>
          Choose your challenge level for:
        </Text>
        <Text style={styles.atomTitle}>
          {atomTitle}
        </Text>
        <Text style={[styles.headerDescription, { color: currentColors.muted }]}>
          Select the difficulty level that matches your confidence and learning goals.
          Each level provides different complexity and depth of application scenarios.
        </Text>
      </View>

      {/* Difficulty Options */}
      <View style={styles.optionsContainer}>
        {difficultyOptions.map((option) => (
          <TouchableOpacity
            key={option.value}
            onPress={() => onDifficultySelect(option.value)}
            disabled={isLoading}
            style={[
              styles.optionCard,
              {
                backgroundColor: option.colors.background,
                borderColor: option.colors.border,
                opacity: isLoading ? 0.6 : 1,
              }
            ]}
            activeOpacity={0.8}
          >
            {/* Icon and Title */}
            <View style={styles.optionHeader}>
              <View style={styles.optionIconContainer}>
                {renderIcon(option, 32)}
              </View>
              <Text style={[styles.optionTitle, { color: option.colors.text }]}>
                {option.label}
              </Text>
              <Text style={[styles.optionDescription, { color: option.colors.text }]}>
                {option.description}
              </Text>
            </View>

            {/* Select Button */}
            <View style={styles.optionButtonContainer}>
              <View
                style={[
                  styles.optionButton,
                  { backgroundColor: option.colors.button }
                ]}
              >
                <Text style={styles.optionButtonText}>
                  Select {option.label}
                </Text>
                <Ionicons name="arrow-forward" size={20} color="white" />
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* Additional Info */}
      <View style={[styles.infoCard, { backgroundColor: currentColors.card }]}>
        <View style={styles.infoContent}>
          <View style={styles.infoIconContainer}>
            <MaterialCommunityIcons name="brain" size={20} color="#3b82f6" />
          </View>
          <View style={styles.infoTextContainer}>
            <Text style={[styles.infoTitle, { color: currentColors.foreground }]}>
              What to Expect
            </Text>
            <View style={styles.infoList}>
              <View style={styles.infoItem}>
                <Text style={styles.infoBullet}>•</Text>
                <Text style={[styles.infoText, { color: currentColors.muted }]}>
                  <Text style={styles.infoBold}>Easy:</Text> Clear scenarios with step-by-step guidance
                </Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoBullet}>•</Text>
                <Text style={[styles.infoText, { color: currentColors.muted }]}>
                  <Text style={styles.infoBold}>Medium:</Text> Real-world problems requiring analytical thinking
                </Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoBullet}>•</Text>
                <Text style={[styles.infoText, { color: currentColors.muted }]}>
                  <Text style={styles.infoBold}>Hard:</Text> Complex challenges with multiple variables and constraints
                </Text>
              </View>
            </View>
            <Text style={[styles.infoFooter, { color: currentColors.muted }]}>
              You can always swap questions up to 3 times if you want to try a different approach.
            </Text>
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
    paddingBottom: 32,
  },

  // Header
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  headerIcon: {
    alignItems: 'center',
    marginBottom: 24,
  },
  headerIconContainer: {
    width: 64,
    height: 64,
    backgroundColor: '#f3f4f6',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 8,
  },
  atomTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#7c3aed',
    textAlign: 'center',
    marginBottom: 16,
  },
  headerDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 16,
  },

  // Options
  optionsContainer: {
    gap: 16,
    marginBottom: 24,
  },
  optionCard: {
    borderRadius: BorderRadius.lg,
    padding: 24,
    borderWidth: 1,
    ...Shadows.md,
  },
  optionHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  optionIconContainer: {
    width: 64,
    height: 64,
    backgroundColor: 'white',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    ...Shadows.sm,
  },
  optionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  optionDescription: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  optionButtonContainer: {
    alignItems: 'center',
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderRadius: BorderRadius.lg,
    gap: 12,
    minWidth: 200,
    ...Shadows.lg,
  },
  optionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },

  // Info Card
  infoCard: {
    borderRadius: BorderRadius.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  infoContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoIconContainer: {
    width: 36,
    height: 36,
    backgroundColor: '#eff6ff',
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    flexShrink: 0,
  },
  infoTextContainer: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  infoList: {
    gap: 8,
    marginBottom: 12,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoBullet: {
    fontSize: 14,
    color: currentColors.muted,
    marginRight: 8,
    marginTop: 1,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  infoBold: {
    fontWeight: '600',
  },
  infoFooter: {
    fontSize: 12,
    lineHeight: 16,
  },
});