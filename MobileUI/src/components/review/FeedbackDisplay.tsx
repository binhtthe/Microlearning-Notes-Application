import React from 'react';
import { StyleSheet, View, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { UnifiedEvaluationResult } from '@/src/types/unifiedReviewSession';

interface FeedbackDisplayProps {
  feedback: UnifiedEvaluationResult;
  onNext?: () => void;
  onEndSession?: () => void;
  showNextButton?: boolean;
}

export function FeedbackDisplay({
  feedback,
  onNext,
  onEndSession,
  showNextButton = true
}: FeedbackDisplayProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const isCorrect = feedback.isCorrect;
  const score = feedback.score || 0;
  const level = feedback.level || 1;

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#10B981'; // Green
    if (score >= 60) return '#F59E0B'; // Orange
    return '#EF4444'; // Red
  };

  const getScoreIcon = (score: number) => {
    if (score >= 80) return 'checkmark-circle';
    if (score >= 60) return 'warning';
    return 'close-circle';
  };

  const getLevelIcon = (level: number) => {
    switch (level) {
      case 1: return 'eye';
      case 2: return 'create';
      case 3: return 'bulb';
      default: return 'help-circle';
    }
  };

  const getLevelName = (level: number) => {
    switch (level) {
      case 1: return 'Recognition';
      case 2: return 'Expression';
      case 3: return 'Application';
      default: return 'Unknown';
    }
  };

  const getLevelColor = (level: number) => {
    switch (level) {
      case 1: return '#10B981';
      case 2: return '#F59E0B';
      case 3: return '#8B5CF6';
      default: return '#6B7280';
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[
        styles.header,
        { backgroundColor: isCorrect ? '#10B981' : '#EF4444' }
      ]}>
        <View style={styles.headerLeft}>
          <Ionicons 
            name={isCorrect ? 'checkmark-circle' : 'close-circle'} 
            size={24} 
            color="white" 
          />
          <ThemedText style={styles.headerTitle}>
            {isCorrect ? 'Correct!' : 'Incorrect'}
          </ThemedText>
        </View>
        
        <View style={styles.levelBadge}>
          <Ionicons 
            name={getLevelIcon(level)} 
            size={14} 
            color="white" 
          />
          <ThemedText style={styles.levelText}>
            L{level}
          </ThemedText>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Score Display */}
        <View style={styles.scoreContainer}>
          <View style={[
            styles.scoreCircle,
            { backgroundColor: getScoreColor(score) + '20' }
          ]}>
            <Ionicons 
              name={getScoreIcon(score)} 
              size={32} 
              color={getScoreColor(score)} 
            />
          </View>
          <View style={styles.scoreInfo}>
            <ThemedText style={[
              styles.scoreValue,
              { color: getScoreColor(score) }
            ]}>
              {Math.round(score)}%
            </ThemedText>
            <ThemedText style={styles.scoreLabel}>
              {feedback.evaluationLevel || 'Score'}
            </ThemedText>
          </View>
        </View>

        {/* Main Feedback */}
        <View style={styles.feedbackContainer}>
          <ThemedText style={styles.feedbackText}>
            {feedback.feedback}
          </ThemedText>
        </View>

        {/* Detailed Feedback */}
        {feedback.detailedFeedback && (
          <View style={styles.detailedContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="document-text-outline" size={16} color={colors.tint} />
              <ThemedText style={styles.sectionTitle}>Detailed Analysis</ThemedText>
            </View>
            <ThemedText style={styles.detailedText}>
              {feedback.detailedFeedback}
            </ThemedText>
          </View>
        )}

        {/* Explanation */}
        {feedback.explanation && (
          <View style={styles.explanationContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="bulb-outline" size={16} color="#F59E0B" />
              <ThemedText style={styles.sectionTitle}>Explanation</ThemedText>
            </View>
            <ThemedText style={styles.explanationText}>
              {feedback.explanation}
            </ThemedText>
          </View>
        )}

        {/* Correct Answer */}
        {feedback.correctAnswer && !isCorrect && (
          <View style={styles.correctAnswerContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="checkmark-circle-outline" size={16} color="#10B981" />
              <ThemedText style={styles.sectionTitle}>Correct Answer</ThemedText>
            </View>
            <View style={styles.correctAnswerBox}>
              <ThemedText style={styles.correctAnswerText}>
                {feedback.correctAnswer}
              </ThemedText>
            </View>
          </View>
        )}

        {/* Strengths */}
        {feedback.strengths && feedback.strengths.length > 0 && (
          <View style={styles.strengthsContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="trophy-outline" size={16} color="#10B981" />
              <ThemedText style={styles.sectionTitle}>Strengths</ThemedText>
            </View>
            <View style={styles.listContainer}>
              {feedback.strengths.map((strength, index) => (
                <View key={index} style={styles.listItem}>
                  <Ionicons name="checkmark" size={16} color="#10B981" />
                  <ThemedText style={styles.listText}>
                    {strength}
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Areas for Improvement */}
        {feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
          <View style={styles.improvementContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="trending-up-outline" size={16} color="#F59E0B" />
              <ThemedText style={styles.sectionTitle}>Areas for Improvement</ThemedText>
            </View>
            <View style={styles.listContainer}>
              {feedback.areasForImprovement.map((area, index) => (
                <View key={index} style={styles.listItem}>
                  <Ionicons name="arrow-up" size={16} color="#F59E0B" />
                  <ThemedText style={styles.listText}>
                    {area}
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Next Steps */}
        {feedback.nextSteps && feedback.nextSteps.length > 0 && (
          <View style={styles.nextStepsContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="arrow-forward-outline" size={16} color="#3B82F6" />
              <ThemedText style={styles.sectionTitle}>Next Steps</ThemedText>
            </View>
            <View style={styles.listContainer}>
              {feedback.nextSteps.map((step, index) => (
                <View key={index} style={styles.listItem}>
                  <ThemedText style={styles.stepNumber}>
                    {index + 1}.
                  </ThemedText>
                  <ThemedText style={styles.listText}>
                    {step}
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Review Interval */}
        {feedback.reviewIntervalDays && (
          <View style={styles.intervalContainer}>
            <View style={styles.sectionHeader}>
              <Ionicons name="time-outline" size={16} color={colors.tint} />
              <ThemedText style={styles.sectionTitle}>Next Review</ThemedText>
            </View>
            <ThemedText style={styles.intervalText}>
              This concept will be reviewed again in {feedback.reviewIntervalDays} day{feedback.reviewIntervalDays !== 1 ? 's' : ''}.
              {feedback.reviewIntervalDescription && ` ${feedback.reviewIntervalDescription}`}
            </ThemedText>
          </View>
        )}
      </ScrollView>

      {/* Action Buttons */}
      {showNextButton && (
        <View style={styles.actionButtons}>
          {feedback.nextAction === 'session_complete' ? (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: colors.tint }]}
              onPress={onEndSession}
            >
              <Ionicons name="checkmark-done" size={20} color="white" />
              <ThemedText style={styles.actionButtonText}>
                Complete Session
              </ThemedText>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: colors.tint }]}
              onPress={onNext}
            >
              <Ionicons name="arrow-forward" size={20} color="white" />
              <ThemedText style={styles.actionButtonText}>
                Continue
              </ThemedText>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'white',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  levelText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  content: {
    padding: 16,
    maxHeight: 400,
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 0, 0, 0.1)',
  },
  scoreCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreInfo: {
    flex: 1,
  },
  scoreValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  scoreLabel: {
    fontSize: 14,
    opacity: 0.7,
  },
  feedbackContainer: {
    marginBottom: 16,
  },
  feedbackText: {
    fontSize: 16,
    lineHeight: 24,
  },
  detailedContainer: {
    marginBottom: 16,
  },
  explanationContainer: {
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  correctAnswerContainer: {
    marginBottom: 16,
  },
  correctAnswerBox: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#10B981',
  },
  correctAnswerText: {
    fontSize: 14,
    fontWeight: '500',
  },
  strengthsContainer: {
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  improvementContainer: {
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  nextStepsContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  intervalContainer: {
    backgroundColor: 'rgba(107, 114, 128, 0.05)',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  detailedText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.8,
  },
  explanationText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.8,
  },
  intervalText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.8,
  },
  listContainer: {
    gap: 6,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  listText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
    opacity: 0.8,
  },
  stepNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#3B82F6',
    minWidth: 20,
  },
  actionButtons: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  actionButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
