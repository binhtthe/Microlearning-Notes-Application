import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { currentColors, Typography } from '@/src/constants';

interface ReadySlideProps {
  atomsCount: number;
  estimatedTime: number;
  onStartReview: () => void;
  isStarting: boolean;
}

export const ReadySlide = ({ atomsCount, estimatedTime, onStartReview, isStarting }: ReadySlideProps) => {
  return (
    <View style={styles.container}>
      {/* Progress Journey */}
      <View style={styles.journeyContainer}>
        <LinearGradient
          colors={[currentColors.primary, currentColors.secondary]}
          style={styles.titleGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Text style={styles.title}>Your Learning Journey</Text>
        </LinearGradient>

        <View style={styles.progressLine}>
          <LinearGradient
            colors={[currentColors.primary, currentColors.secondary]}
            style={styles.progressFill}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          />
        </View>

        <View style={styles.levelsContainer}>
          {[
            { icon: 'lightbulb', title: 'Recognition', desc: 'Remember key concepts', color: currentColors.primary },
            { icon: 'star', title: 'Expression', desc: 'Explain in your words', color: currentColors.secondary },
            { icon: 'trophy', title: 'Application', desc: 'Apply practically', color: currentColors.accent }
          ].map((level, index) => (
            <View key={index} style={styles.levelItem}>
              <View style={[styles.levelIcon, { backgroundColor: level.color }]}>
                <MaterialCommunityIcons name={level.icon} size={28} color="#FFFFFF" />
              </View>
              <Text style={styles.levelTitle}>{level.title}</Text>
              <Text style={styles.levelDesc}>{level.desc}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Features Grid */}
      <View style={styles.featuresContainer}>
        <View style={styles.featureCard}>
          <View style={styles.featureHeader}>
            <MaterialCommunityIcons name="brain" size={24} color={currentColors.primary} />
            <Text style={styles.featureTitle}>Adaptive Learning</Text>
          </View>
          <Text style={styles.featureDesc}>
            AI-powered system adapts to your learning pace and brings back challenging concepts at optimal intervals.
          </Text>
        </View>

        <View style={styles.featureCard}>
          <View style={styles.featureHeader}>
            <MaterialCommunityIcons name="target" size={24} color={currentColors.secondary} />
            <Text style={styles.featureTitle}>Spaced Repetition</Text>
          </View>
          <Text style={styles.featureDesc}>
            Scientifically proven technique that maximizes retention and minimizes study time.
          </Text>
        </View>
      </View>

      {/* Pro Tip */}
      <View style={styles.tipContainer}>
        <View style={styles.tipHeader}>
          <View style={styles.tipIcon}>
            <MaterialCommunityIcons name="sparkles" size={20} color="#FFFFFF" />
          </View>
          <Text style={styles.tipTitle}>Pro Learning Tip</Text>
        </View>
        <Text style={styles.tipText}>
          Don't worry if you don't master everything on the first try! Our intelligent system learns from your performance and will re-present challenging concepts at the perfect moment for optimal retention.
        </Text>
      </View>

      {/* Start Button or Error Message */}
      {atomsCount === 0 ? (
        <View style={styles.errorContainer}>
          <View style={styles.errorIcon}>
            <MaterialCommunityIcons name="lightbulb" size={12} color="#92400E" />
          </View>
          <Text style={styles.errorText}>No atoms available. Create some notes first!</Text>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.startButton}
          onPress={onStartReview}
          disabled={isStarting}
        >
          {isStarting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <MaterialCommunityIcons name="rocket-launch" size={24} color="#FFFFFF" />
              <Text style={styles.startButtonText}>Begin Your Journey</Text>
            </>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    gap: 24,
  },
  journeyContainer: {
    alignItems: 'center',
  },
  titleGradient: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 24,
  },
  title: {
    fontSize: Typography.fontSize['2xl'],
    fontWeight: Typography.fontWeight.bold,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  progressLine: {
    width: '100%',
    height: 4,
    backgroundColor: currentColors.border,
    borderRadius: 2,
    marginBottom: 24,
    overflow: 'hidden',
  },
  progressFill: {
    width: '100%',
    height: '100%',
    borderRadius: 2,
  },
  levelsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  levelItem: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    padding: 8,
  },
  levelIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  levelTitle: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.text,
    textAlign: 'center',
  },
  levelDesc: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
    textAlign: 'center',
  },
  featuresContainer: {
    gap: 16,
  },
  featureCard: {
    backgroundColor: `${currentColors.primary}10`,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: `${currentColors.primary}20`,
  },
  featureHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  featureTitle: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.text,
  },
  featureDesc: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
    lineHeight: 20,
  },
  tipContainer: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  tipIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: '#92400E',
  },
  tipText: {
    fontSize: Typography.fontSize.sm,
    color: '#92400E',
    lineHeight: 20,
    textAlign: 'center',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 12,
  },
  errorIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.medium,
    color: '#92400E',
  },
  startButton: {
    backgroundColor: currentColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignSelf: 'center',
  },
  startButtonText: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: '#FFFFFF',
  },
});

export default ReadySlide; 