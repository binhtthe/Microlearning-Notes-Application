import React, { useMemo } from 'react';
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

interface ContentPreviewConfig {
  previewDurationSeconds: number;
  waitDurationSeconds: number;
  showProgressBar: boolean;
  allowSkipPreview: boolean;
  allowSkipWait: boolean;
}

interface Level2ContentPreviewProps {
  content: string;
  title: string;
  showContent: boolean;
  timeLeft: number;
  phase: 'showing' | 'waiting' | 'ready' | 'completed';
  config: ContentPreviewConfig;
  onSkipPreview?: () => void;
  onSkipWait?: () => void;
}

// Enhanced keyword extraction for content preview
function extractContentKeywords(text: string): Array<{word: string, importance: 'high' | 'medium' | 'low'}> {
  if (!text || text.trim().length === 0) return [];

  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
    'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those'
  ]);

  const words = text.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 3 && !stopWords.has(word));

  const wordFreq = new Map<string, number>();
  words.forEach(word => {
    wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
  });

  return Array.from(wordFreq.entries())
    .map(([word, frequency]) => {
      let importance: 'high' | 'medium' | 'low' = 'low';
      if (frequency >= 2 || word.length > 8) importance = 'high';
      else if (word.length > 6) importance = 'medium';

      return { word, importance };
    })
    .sort((a, b) => {
      const importanceOrder = { high: 3, medium: 2, low: 1 };
      return importanceOrder[b.importance] - importanceOrder[a.importance];
    })
    .slice(0, 8);
}

export function Level2ContentPreview({
  content,
  title,
  showContent,
  timeLeft,
  phase,
  config,
  onSkipPreview,
  onSkipWait
}: Level2ContentPreviewProps) {

  // Extract keywords from content for highlighting
  const contentKeywords = useMemo(() => extractContentKeywords(content), [content]);

  const getPhaseIcon = () => {
    switch (phase) {
      case 'showing':
        return <Ionicons name="eye" size={20} color="#2563eb" />;
      case 'waiting':
        return <Ionicons name="eye-off" size={20} color="#ea580c" />;
      case 'ready':
        return <MaterialCommunityIcons name="brain" size={20} color="#16a34a" />;
      case 'completed':
        return <MaterialCommunityIcons name="brain" size={20} color="#6b7280" />;
    }
  };

  const getPhaseMessage = () => {
    switch (phase) {
      case 'showing':
        return 'Study the content carefully. You won\'t see it again during your response.';
      case 'waiting':
        return 'Content hidden. Please wait before you can start typing your response.';
      case 'ready':
        return 'You can now start writing your response from memory.';
      case 'completed':
        return 'Response phase completed.';
    }
  };

  const getPhaseColors = () => {
    switch (phase) {
      case 'showing':
        return { border: '#bfdbfe', background: '#eff6ff' };
      case 'waiting':
        return { border: '#fed7aa', background: '#fff7ed' };
      case 'ready':
        return { border: '#bbf7d0', background: '#f0fdf4' };
      case 'completed':
        return { border: '#d1d5db', background: '#f9fafb' };
    }
  };

  const getProgressBarColor = () => {
    switch (phase) {
      case 'showing':
        return '#3b82f6';
      case 'waiting':
        return '#f97316';
      case 'ready':
        return '#16a34a';
      case 'completed':
        return '#6b7280';
    }
  };

  const getProgressPercentage = () => {
    if (phase === 'ready' || phase === 'completed') return 100;

    const totalTime = phase === 'showing'
      ? config.previewDurationSeconds
      : config.waitDurationSeconds;

    return ((totalTime - timeLeft) / totalTime) * 100;
  };

  const phaseColors = getPhaseColors();

  return (
    <View style={[
      styles.container,
      {
        borderColor: phaseColors.border,
        backgroundColor: phaseColors.background,
      }
    ]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {getPhaseIcon()}
          <View style={styles.headerText}>
            <Text style={[styles.headerTitle, { color: currentColors.foreground }]}>
              {phase === 'showing' && 'Content Preview'}
              {phase === 'waiting' && 'Preparation Phase'}
              {phase === 'ready' && 'Ready to Respond'}
              {phase === 'completed' && 'Response Complete'}
            </Text>
            <Text style={[styles.headerSubtitle, { color: currentColors.muted }]}>
              {getPhaseMessage()}
            </Text>
          </View>
        </View>

        {/* Timer */}
        {(phase === 'showing' || phase === 'waiting') && (
          <View style={styles.timer}>
            <Ionicons name="time" size={16} color={currentColors.muted} />
            <Text style={[styles.timerText, { color: currentColors.foreground }]}>
              {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
            </Text>
          </View>
        )}
      </View>

      {/* Progress Bar */}
      {config.showProgressBar && (phase === 'showing' || phase === 'waiting') && (
        <View style={styles.progressBarContainer}>
          <View style={[styles.progressBarBackground, { backgroundColor: '#e5e7eb' }]}>
            <View
              style={[
                styles.progressBarFill,
                {
                  backgroundColor: getProgressBarColor(),
                  width: `${getProgressPercentage()}%`,
                }
              ]}
            />
          </View>
        </View>
      )}

      {/* Enhanced Content Display with Keyword Highlighting */}
      {showContent && phase === 'showing' ? (
        <ScrollView style={styles.contentScrollView} showsVerticalScrollIndicator={false}>
          {/* Main Content Card */}
          <View style={[styles.contentCard, { backgroundColor: '#ffffff' }]}>
            <View style={[styles.contentHeader, { borderBottomColor: '#dbeafe' }]}>
              <View style={styles.contentHeaderLeft}>
                <View style={[styles.contentIconContainer, { backgroundColor: '#dbeafe' }]}>
                  <Ionicons name="book" size={20} color="#2563eb" />
                </View>
                <Text style={[styles.contentTitle, { color: currentColors.foreground }]}>
                  {title}
                </Text>
              </View>
              <View style={styles.contentHeaderRight}>
                <MaterialCommunityIcons name="star" size={16} color="#3b82f6" />
                <Text style={[styles.studyMaterialLabel, { color: '#2563eb' }]}>
                  Study Material
                </Text>
              </View>
            </View>

            <View style={styles.contentBody}>
              {content && content.trim() ? (
                content.split('\n').map((paragraph, index) => (
                  paragraph.trim() ? (
                    <Text key={index} style={[styles.contentParagraph, { color: '#1f2937' }]}>
                      {paragraph.trim()}
                    </Text>
                  ) : null
                ))
              ) : (
                <View style={styles.noContentContainer}>
                  <Text style={[styles.noContentIcon, { color: currentColors.muted }]}>⚠️</Text>
                  <Text style={[styles.noContentTitle, { color: currentColors.muted }]}>
                    No content available
                  </Text>
                  <Text style={[styles.noContentMessage, { color: currentColors.muted }]}>
                    Content is empty or not loaded properly.
                  </Text>
                  <Text style={[styles.noContentDebug, { color: currentColors.muted }]}>
                    Debug: content length = {content?.length || 0}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Keywords Preview Card */}
          {contentKeywords.length > 0 && (
            <View style={[styles.keywordsCard, { backgroundColor: '#f8fafc' }]}>
              <View style={styles.keywordsHeader}>
                <View style={[styles.keywordsIconContainer, { backgroundColor: '#e0e7ff' }]}>
                  <Ionicons name="pricetag" size={16} color="#4f46e5" />
                </View>
                <Text style={[styles.keywordsTitle, { color: '#3730a3' }]}>
                  Key Terms to Remember
                </Text>
                <MaterialCommunityIcons name="target" size={12} color="#6366f1" />
              </View>
              <View style={styles.keywordsContainer}>
                {contentKeywords.map((keyword, index) => (
                  <View
                    key={index}
                    style={[
                      styles.keywordTag,
                      {
                        backgroundColor: keyword.importance === 'high'
                          ? '#fefce8'
                          : keyword.importance === 'medium'
                          ? '#dbeafe'
                          : '#f3f4f6',
                        borderColor: keyword.importance === 'high'
                          ? '#facc15'
                          : keyword.importance === 'medium'
                          ? '#60a5fa'
                          : '#d1d5db',
                      }
                    ]}
                  >
                    <Text style={[
                      styles.keywordText,
                      {
                        color: keyword.importance === 'high'
                          ? '#a16207'
                          : keyword.importance === 'medium'
                          ? '#1d4ed8'
                          : '#374151',
                      }
                    ]}>
                      {keyword.word}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={[styles.keywordsTip, { color: '#4f46e5' }]}>
                💡 Focus on these terms when writing your response
              </Text>
            </View>
          )}
        </ScrollView>
      ) : phase === 'waiting' ? (
        <View style={[styles.phaseContainer, { backgroundColor: '#fff7ed' }]}>
          <View style={[styles.phaseIconContainer, { backgroundColor: '#fed7aa' }]}>
            <Ionicons name="eye-off" size={48} color="#ea580c" />
          </View>
          <Text style={[styles.phaseTitle, { color: '#9a3412' }]}>Content Hidden</Text>
          <Text style={[styles.phaseMessage, { color: '#c2410c' }]}>
            Think about what you just read and prepare your response
          </Text>
          <View style={styles.phaseHint}>
            <MaterialCommunityIcons name="brain" size={16} color="#ea580c" />
            <Text style={[styles.phaseHintText, { color: '#ea580c' }]}>
              Processing time helps retention
            </Text>
          </View>
        </View>
      ) : phase === 'ready' ? (
        <View style={[styles.phaseContainer, { backgroundColor: '#f0fdf4' }]}>
          <View style={[styles.phaseIconContainer, { backgroundColor: '#bbf7d0' }]}>
            <MaterialCommunityIcons name="brain" size={48} color="#16a34a" />
          </View>
          <Text style={[styles.phaseTitle, { color: '#14532d' }]}>Ready to Write!</Text>
          <Text style={[styles.phaseMessage, { color: '#15803d' }]}>
            Express the content in your own words from memory
          </Text>
          <View style={styles.readyHints}>
            <View style={styles.readyHint}>
              <MaterialCommunityIcons name="target" size={16} color="#16a34a" />
              <Text style={[styles.readyHintText, { color: '#16a34a' }]}>
                Include key concepts
              </Text>
            </View>
            <View style={styles.readyHint}>
              <MaterialCommunityIcons name="star" size={16} color="#16a34a" />
              <Text style={[styles.readyHintText, { color: '#16a34a' }]}>
                Use your own words
              </Text>
            </View>
          </View>
        </View>
      ) : null}

      {/* Skip Buttons */}
      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <Ionicons name="alert-circle" size={16} color={currentColors.muted} />
          <Text style={[styles.footerText, { color: currentColors.muted }]}>
            {phase === 'showing' && 'Study carefully - you won\'t see this again'}
            {phase === 'waiting' && 'This prevents memorization and tests true understanding'}
            {phase === 'ready' && 'Write from memory to demonstrate comprehension'}
          </Text>
        </View>

        <View style={styles.footerRight}>
          {phase === 'showing' && config.allowSkipPreview && onSkipPreview && (
            <TouchableOpacity
              onPress={onSkipPreview}
              style={[styles.skipButton, { backgroundColor: '#dbeafe', borderColor: '#93c5fd' }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.skipButtonText, { color: '#1d4ed8' }]}>
                Skip Preview
              </Text>
            </TouchableOpacity>
          )}

          {phase === 'waiting' && config.allowSkipWait && onSkipWait && (
            <TouchableOpacity
              onPress={onSkipWait}
              style={[styles.skipButton, { backgroundColor: '#fed7aa', borderColor: '#fdba74' }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.skipButtonText, { color: '#c2410c' }]}>
                Skip Wait
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Anti-Rote Learning Explanation */}
      {phase === 'showing' && (
        <View style={[styles.explanationContainer, { backgroundColor: '#dbeafe', borderColor: '#93c5fd' }]}>
          <View style={styles.explanationContent}>
            <Ionicons name="alert-circle" size={16} color="#1d4ed8" style={styles.explanationIcon} />
            <View style={styles.explanationText}>
              <Text style={[styles.explanationTitle, { color: '#1d4ed8' }]}>
                Why this approach?
              </Text>
              <Text style={[styles.explanationMessage, { color: '#1d4ed8' }]}>
                This preview-and-hide method ensures you truly understand the content rather than
                just copying it. You'll need to demonstrate genuine comprehension by expressing
                the ideas in your own words from memory.
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

export type { ContentPreviewConfig };

const { width: screenWidth } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    ...Shadows.md,
    overflow: 'hidden',
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerText: {
    marginLeft: 12,
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  timerText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },

  // Progress Bar
  progressBarContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  progressBarBackground: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },

  // Content Scroll View
  contentScrollView: {
    maxHeight: screenWidth * 0.8, // Responsive height
    paddingHorizontal: 16,
  },

  // Content Card
  contentCard: {
    borderRadius: BorderRadius.lg,
    ...Shadows.sm,
    marginBottom: 16,
    overflow: 'hidden',
  },
  contentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  contentHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  contentIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  contentTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  contentHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  studyMaterialLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  contentBody: {
    padding: 16,
  },
  contentParagraph: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },

  // No Content
  noContentContainer: {
    alignItems: 'center',
    padding: 32,
  },
  noContentIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  noContentTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  noContentMessage: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 8,
  },
  noContentDebug: {
    fontSize: 12,
    fontStyle: 'italic',
  },

  // Keywords Card
  keywordsCard: {
    borderRadius: BorderRadius.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  keywordsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  keywordsIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  keywordsTitle: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  keywordsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  keywordTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  keywordText: {
    fontSize: 12,
    fontWeight: '500',
  },
  keywordsTip: {
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
  },

  // Phase Container
  phaseContainer: {
    alignItems: 'center',
    padding: 32,
    borderRadius: BorderRadius.lg,
    margin: 16,
  },
  phaseIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  phaseTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  phaseMessage: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  phaseHint: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  phaseHintText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  readyHints: {
    gap: 8,
  },
  readyHint: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  readyHintText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  footerText: {
    fontSize: 12,
    marginLeft: 8,
    flex: 1,
  },
  footerRight: {
    flexDirection: 'row',
  },
  skipButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  skipButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },

  // Explanation
  explanationContainer: {
    margin: 16,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: 16,
  },
  explanationContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  explanationIcon: {
    marginTop: 2,
    marginRight: 8,
  },
  explanationText: {
    flex: 1,
  },
  explanationTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  explanationMessage: {
    fontSize: 12,
    lineHeight: 16,
  },
});