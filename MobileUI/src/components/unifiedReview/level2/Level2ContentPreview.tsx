import React, { useEffect, useRef, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Animated,
  TouchableOpacity,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, BorderRadius, Typography, Shadows } from '@/src/constants';
import { ThemedText, ThemedView } from '@/src/components/shared/common';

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
    'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those',
    // Vietnamese stop words
    'là', 'của', 'và', 'có', 'trong', 'với', 'được', 'cho', 'từ', 'về', 'như', 'khi', 'để', 'một', 'các'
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

// Function to highlight keywords in text
function highlightKeywords(text: string): string {
  // Return plain text without any highlighting for mobile
  return text;
}

export function Level2ContentPreview({
  content,
  title,
  showContent,
  timeLeft,
  phase,
  config,
  onSkipPreview,
  onSkipWait,
}: Level2ContentPreviewProps) {

  // Debug logging
  console.log('🔍 Level2ContentPreview render:', {
    phase,
    timeLeft,
    showContent,
    contentLength: content?.length || 0,
    title
  });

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
        return '';
      case 'waiting':
        return 'Content hidden. Please wait before you can start typing your response.';
      case 'ready':
        return 'You can now start writing your response from memory.';
      case 'completed':
        return 'Response phase completed.';
    }
  };

  const getPhaseColor = () => {
    switch (phase) {
      case 'showing':
        return { border: '#bfdbfe', background: '#eff6ff' };
      case 'waiting':
        return { border: '#fed7aa', background: '#fff7ed' };
      case 'ready':
        return { border: '#bbf7d0', background: '#f0fdf4' };
      case 'completed':
        return { border: '#e5e7eb', background: '#f9fafb' };
    }
  };

  const getProgressBarColor = () => {
    switch (phase) {
      case 'showing':
        return '#3b82f6';
      case 'waiting':
        return '#f97316';
      case 'ready':
        return '#22c55e';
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

  const phaseColors = getPhaseColor();

  return (
    <View style={[styles.container, {
      borderColor: phaseColors.border,
      backgroundColor: phaseColors.background,
    }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons 
            name="eye" 
            size={20} 
            color={phase === 'showing' ? '#2563eb' : '#ea580c'} 
          />
          <ThemedText style={styles.headerTitle}>Content Preview</ThemedText>
        </View>

        {/* Timer - chỉ hiển thị khi không phải waiting phase */}
        {(phase === 'showing') && (
          <View style={styles.timerContainer}>
            <Ionicons name="time" size={16} color="#6b7280" />
            <ThemedText style={styles.timerText}>
              {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
            </ThemedText>
          </View>
        )}
      </View>

      {/* Progress Bar */}
      {config.showProgressBar && (phase === 'showing' || phase === 'waiting') && (
        <View style={styles.progressBarContainer}>
          <View style={styles.progressBarBackground}>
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
        <View style={styles.contentSection}>
          {/* Main Content Card */}
          <View style={styles.contentCard}>
                         <View style={styles.contentHeader}>
               <View style={styles.contentHeaderLeft}>
                 <View style={styles.contentIconBadge}>
                   <MaterialCommunityIcons name="book-open-page-variant" size={20} color="#2563eb" />
                 </View>
                 <ThemedText style={styles.contentTitle}>
                   {title}
                 </ThemedText>
               </View>
             </View>

            <ScrollView
              style={styles.contentScrollView}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              <View style={styles.contentBody}>
                {content && content.trim() ? (
                  content.split('\n').map((paragraph, index) => (
                    paragraph.trim() ? (
                      <ThemedText key={index} style={styles.contentParagraph}>
                        {highlightKeywords(paragraph.trim())}
                      </ThemedText>
                    ) : null
                  ))
                ) : (
                  <View style={styles.noContentContainer}>
                    <ThemedText style={styles.noContentIcon}>⚠️</ThemedText>
                    <ThemedText style={styles.noContentTitle}>No content available</ThemedText>
                    <ThemedText style={styles.noContentMessage}>
                      Content is empty or not loaded properly.
                    </ThemedText>
                    <ThemedText style={styles.noContentDebug}>
                      Debug: content length = {content?.length || 0}
                    </ThemedText>
                  </View>
                )}
              </View>
            </ScrollView>
          </View>


        </View>
      ) : phase === 'waiting' ? (
        (() => {
          console.log('🎯 Rendering waiting phase with timeLeft:', timeLeft);
          return (
            <View style={styles.phaseCard}>
              <View style={styles.phaseIconContainer}>
                <Ionicons name="eye-off" size={48} color="#ea580c" />
              </View>
          <ThemedText style={styles.phaseTitle}>Content Hidden</ThemedText>
          <ThemedText style={styles.phaseMessage}>
            Think about what you just read and prepare your response
          </ThemedText>
          
          {/* Countdown Timer for Waiting Phase */}
          <View style={styles.waitingCountdownContainer}>
            <View style={styles.waitingCountdownTimer}>
              <Ionicons name="time" size={20} color="#ea580c" />
              <ThemedText style={styles.waitingCountdownText}>
                {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
              </ThemedText>
            </View>
            <ThemedText style={styles.waitingCountdownLabel}>
              Starting in...
            </ThemedText>
          </View>
          
          <View style={styles.phaseHint}>
            <Ionicons name="bulb-outline" size={16} color="#ea580c" />
            <ThemedText style={styles.phaseHintText}>
              Processing time helps retention
            </ThemedText>
          </View>
            </View>
          );
        })()
      ) : phase === 'ready' ? (
        <View style={styles.phaseCard}>
          <View style={styles.phaseIconContainer}>
            <MaterialCommunityIcons name="brain" size={48} color="#16a34a" />
          </View>
          <ThemedText style={styles.phaseTitle}>Ready to Write!</ThemedText>
          <ThemedText style={styles.phaseMessage}>
            Express the content in your own words from memory
          </ThemedText>
          <View style={styles.readyHints}>
            <View style={styles.readyHint}>
              <MaterialCommunityIcons name="target" size={16} color="#16a34a" />
              <ThemedText style={styles.readyHintText}>
                Include key concepts
              </ThemedText>
            </View>
            <View style={styles.readyHint}>
              <Ionicons name="sparkles" size={16} color="#16a34a" />
              <ThemedText style={styles.readyHintText}>
                Use your own words
              </ThemedText>
            </View>
          </View>
        </View>
      ) : null}

      {/* Skip Buttons */}
      <View style={styles.skipButtonsContainer}>
        <View style={styles.skipButtonsLeft}>
          <Ionicons name="information-circle" size={16} color="#6b7280" />
          <ThemedText style={styles.skipButtonsText}>
            {phase === 'showing' && 'Study carefully - you won\'t see this again'}
            {phase === 'waiting' && 'This prevents memorization and tests true understanding'}
            {phase === 'ready' && 'Write from memory to demonstrate comprehension'}
          </ThemedText>
        </View>

        <View style={styles.skipButtonsRight}>
          {phase === 'showing' && config.allowSkipPreview && onSkipPreview && (
            <TouchableOpacity
              onPress={onSkipPreview}
              style={styles.skipButtonPreview}
            >
              <ThemedText style={styles.skipButtonTextPreview}>
                Skip Preview
              </ThemedText>
            </TouchableOpacity>
          )}
          
          {phase === 'waiting' && config.allowSkipWait && onSkipWait && (
            <TouchableOpacity
              onPress={onSkipWait}
              style={styles.skipButtonWait}
            >
              <ThemedText style={styles.skipButtonTextWait}>
                Skip Wait
              </ThemedText>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Anti-Rote Learning Explanation */}
      {phase === 'showing' && (
        <View style={styles.explanationCard}>
          <View style={styles.explanationHeader}>
            <Ionicons name="information-circle" size={16} color="#2563eb" />
            <ThemedText style={styles.explanationTitle}>
              Why this approach?
            </ThemedText>
          </View>
                     <ThemedText style={styles.explanationText}>
             This method tests true understanding by requiring you to express ideas in your own words from memory.
           </ThemedText>
        </View>
      )}
    </View>
  );
}

export type { ContentPreviewConfig };

const styles = StyleSheet.create({
  container: {
    borderRadius: 8,
    borderWidth: 2,
    padding: 12, // giảm từ 16 xuống 12
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4, // giảm từ 8 xuống 4
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerText: {
    marginLeft: 8,
    flex: 1,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginLeft: 8,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    lineHeight: 16,
  },

  // Timer
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    marginTop: 2,
  },
  timerText: {
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 3,
    color: '#111827',
  },

  // Progress Bar
  progressBarContainer: {
    marginBottom: 8, // giảm từ 12 xuống 8
  },
  progressBarBackground: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },

  // Content Section
  contentSection: {
    marginBottom: 6, // giảm từ 8 xuống 6
  },

  // Content Card
  contentCard: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#dbeafe',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  contentHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#dbeafe',
    backgroundColor: '#f8fafc',
  },
  contentHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  contentIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#dbeafe',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  contentTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
    lineHeight: 20,
  },
  contentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  contentBadgeText: {
    fontSize: 11,
    color: '#3b82f6',
    fontWeight: '500',
    marginLeft: 4,
  },
  contentScrollView: {
    maxHeight: 300,
  },
  scrollContent: {
    paddingBottom: 10,
  },
  contentBody: {
    padding: 16,
    paddingTop: 12,
  },
  contentParagraph: {
    fontSize: 15,
    lineHeight: 22,
    color: '#1f2937',
    marginBottom: 12,
    textAlign: 'justify',
    flexWrap: 'wrap',
  },

  // No Content State
  noContentContainer: {
    alignItems: 'center',
    padding: 24,
  },
  noContentIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  noContentTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#9ca3af',
    marginBottom: 4,
  },
  noContentMessage: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
  },
  noContentDebug: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 8,
  },



  // Phase Card
  phaseCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fed7aa',
    backgroundColor: '#fff7ed',
    padding: 24,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  phaseIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'rgba(255, 247, 237, 0.8)',
    borderWidth: 1,
    borderColor: '#fed7aa',
  },
  phaseTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center',
  },
  phaseMessage: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
    color: '#6b7280',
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
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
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

  // Skip Buttons
  skipButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skipButtonsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  skipButtonsText: {
    fontSize: 12,
    color: '#6b7280',
    marginLeft: 8,
    flex: 1,
  },
  skipButtonsRight: {
    flexDirection: 'row',
    gap: 8,
  },
  skipButtonPreview: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#dbeafe',
  },
  skipButtonTextPreview: {
    fontSize: 12,
    color: '#1e40af',
    fontWeight: '500',
  },
  skipButtonWait: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#fed7aa',
  },
  skipButtonTextWait: {
    fontSize: 12,
    color: '#c2410c',
    fontWeight: '500',
  },

  // Explanation Card
  explanationCard: {
    backgroundColor: '#dbeafe',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#93c5fd',
    padding: 10,
    marginTop: 12,
  },
  explanationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  explanationTitle: {
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 6,
    color: '#1e40af',
  },
  explanationText: {
    fontSize: 10,
    color: '#1e40af',
    lineHeight: 14,
  },

  // Waiting Countdown Styles
  waitingCountdownContainer: {
    alignItems: 'center',
    marginVertical: 12,
  },
  waitingCountdownTimer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff7ed',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#fed7aa',
    marginBottom: 6,
  },
  waitingCountdownText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ea580c',
    marginLeft: 6,
  },
  waitingCountdownLabel: {
    fontSize: 12,
    color: '#ea580c',
    fontWeight: '500',
  },
});
