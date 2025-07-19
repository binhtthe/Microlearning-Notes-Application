import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';

interface ProgressBarProps {
  completed: number;
  total: number;
  averageScore?: number;
}

export function ProgressBar({ completed, total, averageScore }: ProgressBarProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const progressPercentage = total > 0 ? (completed / total) * 100 : 0;
  const remainingAtoms = total - completed;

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

  return (
    <View style={styles.container}>
      {/* Progress Bar */}
      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBar, { backgroundColor: colors.background }]}>
          <View 
            style={[
              styles.progressFill, 
              { 
                width: `${progressPercentage}%`,
                backgroundColor: colors.tint 
              }
            ]} 
          />
        </View>
        <ThemedText style={styles.progressText}>
          {Math.round(progressPercentage)}%
        </ThemedText>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        {/* Completed Atoms */}
        <View style={styles.statItem}>
          <View style={[styles.statIcon, { backgroundColor: colors.tint + '20' }]}>
            <Ionicons name="checkmark" size={16} color={colors.tint} />
          </View>
          <View style={styles.statText}>
            <ThemedText style={styles.statNumber}>{completed}</ThemedText>
            <ThemedText style={styles.statLabel}>Completed</ThemedText>
          </View>
        </View>

        {/* Remaining Atoms */}
        <View style={styles.statItem}>
          <View style={[styles.statIcon, { backgroundColor: 'rgba(107, 114, 128, 0.2)' }]}>
            <Ionicons name="time-outline" size={16} color="#6B7280" />
          </View>
          <View style={styles.statText}>
            <ThemedText style={styles.statNumber}>{remainingAtoms}</ThemedText>
            <ThemedText style={styles.statLabel}>Remaining</ThemedText>
          </View>
        </View>

        {/* Average Score */}
        {averageScore !== undefined && completed > 0 && (
          <View style={styles.statItem}>
            <View style={[styles.statIcon, { backgroundColor: getScoreColor(averageScore) + '20' }]}>
              <Ionicons 
                name={getScoreIcon(averageScore)} 
                size={16} 
                color={getScoreColor(averageScore)} 
              />
            </View>
            <View style={styles.statText}>
              <ThemedText style={styles.statNumber}>{Math.round(averageScore)}%</ThemedText>
              <ThemedText style={styles.statLabel}>Avg Score</ThemedText>
            </View>
          </View>
        )}
      </View>

      {/* Motivational Message */}
      {completed > 0 && (
        <View style={styles.motivationContainer}>
          {remainingAtoms === 0 ? (
            <ThemedText style={styles.motivationText}>
              🎉 Excellent work! You've completed all atoms in this session.
            </ThemedText>
          ) : remainingAtoms <= 3 ? (
            <ThemedText style={styles.motivationText}>
              🔥 Almost there! Just {remainingAtoms} more to go.
            </ThemedText>
          ) : progressPercentage >= 50 ? (
            <ThemedText style={styles.motivationText}>
              💪 Great progress! You're over halfway done.
            </ThemedText>
          ) : (
            <ThemedText style={styles.motivationText}>
              🚀 Keep going! You're building momentum.
            </ThemedText>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
    padding: 16,
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.1)',
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  progressBar: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    minWidth: 2,
  },
  progressText: {
    fontSize: 14,
    fontWeight: '600',
    minWidth: 40,
    textAlign: 'right',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statText: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 11,
    opacity: 0.7,
  },
  motivationContainer: {
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(59, 130, 246, 0.1)',
  },
  motivationText: {
    fontSize: 13,
    textAlign: 'center',
    opacity: 0.8,
    fontStyle: 'italic',
  },
});
