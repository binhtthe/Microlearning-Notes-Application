import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Shadows, BorderRadius } from '@/src/constants';

interface TypingMetrics {
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  characterCount: number;
  readabilityScore: number;
  typingSpeed?: number; // words per minute
  pauseCount?: number;
}

interface Level2TypingAnalyticsProps {
  text: string;
  startTime?: number;
  isActive: boolean;
  style?: any;
}

export function Level2TypingAnalytics({
  text,
  startTime,
  isActive,
  style
}: Level2TypingAnalyticsProps) {
  const [metrics, setMetrics] = useState<TypingMetrics>({
    wordCount: 0,
    sentenceCount: 0,
    avgWordsPerSentence: 0,
    characterCount: 0,
    readabilityScore: 0
  });
  const [typingSpeed, setTypingSpeed] = useState<number>(0);

  useEffect(() => {
    const calculateMetrics = () => {
      if (!text || text.trim().length === 0) {
        setMetrics({
          wordCount: 0,
          sentenceCount: 0,
          avgWordsPerSentence: 0,
          characterCount: 0,
          readabilityScore: 0
        });
        return;
      }

      const words = text.trim().split(/\s+/).filter(w => w.length > 0);
      const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
      const avgWordsPerSentence = sentences.length > 0 ? words.length / sentences.length : 0;

      // Simple readability score (inverse of complexity)
      const readabilityScore = Math.min(100, Math.max(0, 100 - (avgWordsPerSentence * 2)));

      // Calculate typing speed if we have start time
      let speed = 0;
      if (startTime && words.length > 0) {
        const elapsedMinutes = (Date.now() - startTime) / (1000 * 60);
        speed = elapsedMinutes > 0 ? Math.round(words.length / elapsedMinutes) : 0;
      }

      setMetrics({
        wordCount: words.length,
        sentenceCount: sentences.length,
        avgWordsPerSentence: Math.round(avgWordsPerSentence * 10) / 10,
        characterCount: text.length,
        readabilityScore: Math.round(readabilityScore)
      });

      setTypingSpeed(speed);
    };

    calculateMetrics();
  }, [text, startTime]);

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#16a34a';
    if (score >= 60) return '#ca8a04';
    return '#dc2626';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 80) return '#16a34a';
    if (score >= 60) return '#ca8a04';
    return '#dc2626';
  };

  if (!isActive && metrics.wordCount === 0) {
    return null;
  }

  return (
    <View style={[styles.container, style]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.iconContainer}>
            <MaterialCommunityIcons name="chart-bar" size={16} color="#7c3aed" />
          </View>
          <Text style={styles.headerTitle}>Writing Analytics</Text>
        </View>
        {isActive && (
          <View style={styles.liveIndicator}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Live</Text>
          </View>
        )}
      </View>

      <View style={styles.content}>
        {/* Primary Metrics */}
        <View style={styles.primaryMetrics}>
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <MaterialCommunityIcons name="target" size={12} color="#7c3aed" />
              <Text style={styles.metricLabel}>Words</Text>
            </View>
            <Text style={styles.metricValue}>{metrics.wordCount}</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <MaterialCommunityIcons name="brain" size={12} color="#7c3aed" />
              <Text style={styles.metricLabel}>Sentences</Text>
            </View>
            <Text style={styles.metricValue}>{metrics.sentenceCount}</Text>
          </View>
        </View>

        {/* Secondary Metrics */}
        <View style={styles.secondaryMetrics}>
          <View style={styles.secondaryMetric}>
            <Text style={styles.secondaryLabel}>Avg Words/Sentence:</Text>
            <Text style={styles.secondaryValue}>{metrics.avgWordsPerSentence}</Text>
          </View>

          {typingSpeed > 0 && (
            <View style={styles.secondaryMetric}>
              <View style={styles.secondaryLabelWithIcon}>
                <Ionicons name="flash" size={12} color="#7c3aed" />
                <Text style={styles.secondaryLabel}>Speed (WPM):</Text>
              </View>
              <Text style={styles.secondaryValue}>{typingSpeed}</Text>
            </View>
          )}
        </View>

        {/* Readability Score */}
        <View style={styles.readabilitySection}>
          <View style={styles.readabilityHeader}>
            <View style={styles.readabilityLabelContainer}>
              <MaterialCommunityIcons name="trending-up" size={12} color="#7c3aed" />
              <Text style={styles.readabilityLabel}>Clarity Score</Text>
            </View>
            <Text style={[styles.readabilityScore, { color: getScoreColor(metrics.readabilityScore) }]}>
              {metrics.readabilityScore}%
            </Text>
          </View>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBarBackground}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    backgroundColor: getScoreBgColor(metrics.readabilityScore),
                    width: `${metrics.readabilityScore}%`,
                  }
                ]}
              />
            </View>
          </View>
          <Text style={styles.readabilityFeedback}>
            {metrics.readabilityScore >= 80
              ? '✨ Excellent clarity!'
              : metrics.readabilityScore >= 60
              ? '👍 Good structure'
              : '💡 Try shorter sentences'}
          </Text>
        </View>

        {/* Progress Indicators */}
        {metrics.wordCount > 0 && (
          <View style={styles.progressSection}>
            <Text style={styles.progressLabel}>Progress:</Text>
            <View style={styles.progressIndicators}>
              {metrics.wordCount >= 50 && (
                <Text style={styles.progressIndicator}>✓ Good length</Text>
              )}
              {metrics.sentenceCount >= 3 && (
                <Text style={styles.progressIndicator}>✓ Multi-sentence</Text>
              )}
              {metrics.readabilityScore >= 70 && (
                <Text style={styles.progressIndicator}>✓ Clear writing</Text>
              )}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

export type { TypingMetrics };

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#faf5ff',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#d8b4fe',
    padding: 16,
    ...Shadows.sm,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    backgroundColor: '#e9d5ff',
    borderRadius: BorderRadius.md,
    padding: 4,
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b21a8',
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveDot: {
    width: 8,
    height: 8,
    backgroundColor: '#16a34a',
    borderRadius: 4,
    marginRight: 4,
  },
  liveText: {
    fontSize: 12,
    color: '#7c3aed',
    fontWeight: '500',
  },

  // Content
  content: {
    gap: 12,
  },

  // Primary Metrics
  primaryMetrics: {
    flexDirection: 'row',
    gap: 12,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: BorderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e9d5ff',
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 12,
    color: '#7c3aed',
    fontWeight: '500',
    marginLeft: 4,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#6b21a8',
  },

  // Secondary Metrics
  secondaryMetrics: {
    gap: 8,
  },
  secondaryMetric: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  secondaryLabel: {
    fontSize: 12,
    color: '#7c3aed',
  },
  secondaryLabelWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  secondaryValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b21a8',
  },

  // Readability Section
  readabilitySection: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#d8b4fe',
  },
  readabilityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  readabilityLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  readabilityLabel: {
    fontSize: 12,
    color: '#7c3aed',
    fontWeight: '500',
    marginLeft: 4,
  },
  readabilityScore: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  progressBarContainer: {
    marginBottom: 4,
  },
  progressBarBackground: {
    width: '100%',
    height: 8,
    backgroundColor: '#d8b4fe',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  readabilityFeedback: {
    fontSize: 12,
    color: '#7c3aed',
    fontStyle: 'italic',
    textAlign: 'center',
  },

  // Progress Section
  progressSection: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#d8b4fe',
  },
  progressLabel: {
    fontSize: 12,
    color: '#7c3aed',
    marginBottom: 4,
  },
  progressIndicators: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  progressIndicator: {
    fontSize: 12,
    color: '#16a34a',
    fontWeight: '500',
  },
});