import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { currentColors, Typography } from '@/src/constants';

export const Level1Slide = () => {
  return (
    <View style={styles.container}>
      {/* Instructions */}
      <View style={styles.instructionsContainer}>
        <LinearGradient
          colors={[currentColors.primary, currentColors.secondary]}
          style={styles.gradientCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="eye" size={20} color="#fff" />
            <Text style={styles.cardTitle}>Recognition Challenge</Text>
          </View>
          <Text style={styles.cardDescription}>
            Test your understanding with interactive questions: multiple choice, true/false, flashcards, and more!
          </Text>
        </LinearGradient>

        <View style={styles.questionTypes}>
          <View style={styles.questionTypesHeader}>
            <MaterialCommunityIcons name="lightbulb" size={16} color="#FFB800" />
            <Text style={styles.questionTypesTitle}>5 Question Types:</Text>
          </View>

          {[
            { icon: 'checkbox-marked-circle', text: 'Multiple Choice - Select the best answer', color: '#3B82F6' },
            { icon: 'target', text: 'True/False - Verify statements', color: '#22C55E' },
            { icon: 'message', text: 'Fill in Blanks - Complete sentences', color: '#F97316' },
            { icon: 'brain', text: 'Flashcards - Quick recall practice', color: '#EC4899' },
            { icon: 'star', text: 'Matching - Connect related concepts', color: '#8B5CF6' }
          ].map((item, index) => (
            <View key={index} style={styles.questionTypeItem}>
              <View style={[styles.questionTypeIcon, { backgroundColor: `${item.color}20` }]}>
                <MaterialCommunityIcons name={item.icon} size={14} color={item.color} />
              </View>
              <Text style={styles.questionTypeText}>{item.text}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Interactive Demo */}
      <View style={styles.demoContainer}>
        <View style={styles.demoHeader}>
          <MaterialCommunityIcons name="lightbulb" size={28} color={currentColors.primary} style={styles.demoIcon} />
          <Text style={styles.demoTitle}>Interactive Question Demo</Text>
        </View>

        <View style={styles.questionDemo}>
          <View style={styles.questionHeader}>
            <Text style={styles.questionText}>What does the useState Hook do in React?</Text>
            <Text style={styles.questionProgress}>1/5</Text>
          </View>
          <View style={styles.questionType}>
            <Text style={styles.questionTypeLabel}>Multiple Choice</Text>
          </View>

          <View style={styles.optionsContainer}>
            {[
              { text: 'Adds state to functional components', correct: true },
              { text: 'Handles HTTP requests', correct: false },
              { text: 'Manages CSS styling', correct: false },
              { text: 'Controls page routing', correct: false }
            ].map((option, index) => (
              <View
                key={index}
                style={[
                  styles.optionItem,
                  option.correct && styles.optionCorrect
                ]}
              >
                <View style={[styles.optionDot, option.correct && styles.optionDotCorrect]} />
                <Text style={[styles.optionText, option.correct && styles.optionTextCorrect]}>
                  {option.text}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.feedback}>
            <MaterialCommunityIcons name="check-circle" size={12} color="#22C55E" />
            <Text style={styles.feedbackText}>✨ Correct! useState adds state management.</Text>
          </View>
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>5</Text>
            <Text style={styles.statLabel}>Questions</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>2min</Text>
            <Text style={styles.statLabel}>Average</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>85%</Text>
            <Text style={styles.statLabel}>Pass Rate</Text>
          </View>
        </View>

        <View style={styles.tipContainer}>
          <View style={styles.tipIcon}>
            <Text>💡</Text>
          </View>
          <View>
            <Text style={styles.tipTitle}>Pro Tip</Text>
            <Text style={styles.tipText}>Read each option carefully for best results.</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  instructionsContainer: {
    marginBottom: 24,
  },
  gradientCard: {
    padding: 20,
    borderRadius: 12,
    marginBottom: 24,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: '#fff',
  },
  cardDescription: {
    fontSize: Typography.fontSize.sm,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 20,
  },
  questionTypes: {
    gap: 12,
  },
  questionTypesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  questionTypesTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.text,
  },
  questionTypeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  questionTypeIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionTypeText: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
  },
  demoContainer: {
    backgroundColor: currentColors.card,
    borderRadius: 12,
    padding: 20,
    gap: 16,
  },
  demoHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  demoIcon: {
    marginBottom: 8,
  },
  demoTitle: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
  },
  questionDemo: {
    backgroundColor: currentColors.background,
    borderRadius: 8,
    padding: 12,
    gap: 12,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  questionText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.text,
    flex: 1,
  },
  questionProgress: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.secondary,
  },
  questionType: {
    alignSelf: 'flex-start',
    backgroundColor: '#3B82F620',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  questionTypeLabel: {
    fontSize: Typography.fontSize.xs,
    color: '#3B82F6',
    fontWeight: Typography.fontWeight.medium,
  },
  optionsContainer: {
    gap: 6,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 8,
    backgroundColor: currentColors.card,
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  optionCorrect: {
    backgroundColor: '#22C55E20',
    borderColor: '#22C55E',
  },
  optionDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: currentColors.border,
  },
  optionDotCorrect: {
    backgroundColor: '#22C55E',
    borderColor: '#22C55E',
  },
  optionText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.text,
  },
  optionTextCorrect: {
    color: '#22C55E',
  },
  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    backgroundColor: '#22C55E20',
    borderWidth: 1,
    borderColor: '#22C55E40',
    borderRadius: 8,
  },
  feedbackText: {
    fontSize: Typography.fontSize.xs,
    color: '#22C55E',
    fontWeight: Typography.fontWeight.medium,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  statItem: {
    flex: 1,
    backgroundColor: '#3B82F610',
    borderRadius: 8,
    padding: 6,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
    color: '#3B82F6',
  },
  statLabel: {
    fontSize: Typography.fontSize.xs,
    color: '#3B82F6',
  },
  tipContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  tipIcon: {
    width: 12,
    height: 12,
    backgroundColor: '#F59E0B',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTitle: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.semibold,
    color: '#92400E',
  },
  tipText: {
    fontSize: Typography.fontSize.xs,
    color: '#92400E',
  },
});

export default Level1Slide; 