/**
 * Memory Panel Component
 * 
 * Displays AI memory context including personalized suggestions, user insights,
 * and learning patterns. Based on the web frontend MemoryPanel but optimized for mobile.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Typography, Shadows } from '@/src/constants/Colors';
import { MemoryContext, PersonalizedSuggestion } from '@/src/types/aiChat';

interface MemoryPanelProps {
  memoryContext: MemoryContext;
  onSuggestionClick: (suggestion: PersonalizedSuggestion) => void;
  isCollapsible?: boolean;
}

export function MemoryPanel({ 
  memoryContext, 
  onSuggestionClick, 
  isCollapsible = true 
}: MemoryPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = useThemeColor({}, 'tint');
  const cardColor = useThemeColor({}, 'card');

  /**
   * Get icon for suggestion type
   */
  const getSuggestionIcon = (type: string): string => {
    switch (type.toLowerCase()) {
      case 'review':
        return 'refresh';
      case 'study':
        return 'book';
      case 'practice':
        return 'fitness';
      case 'explore':
        return 'compass';
      case 'create':
        return 'add-circle';
      case 'analyze':
        return 'analytics';
      default:
        return 'bulb';
    }
  };

  /**
   * Get color for suggestion priority
   */
  const getPriorityColor = (priority: string): string => {
    switch (priority.toLowerCase()) {
      case 'high':
        return '#EF4444'; // Red
      case 'medium':
        return '#F59E0B'; // Orange
      case 'low':
        return '#10B981'; // Green
      default:
        return primaryColor;
    }
  };

  /**
   * Handle suggestion press
   */
  const handleSuggestionPress = (suggestion: PersonalizedSuggestion) => {
    onSuggestionClick(suggestion);
  };

  /**
   * Toggle panel expansion
   */
  const toggleExpansion = () => {
    if (isCollapsible) {
      setIsExpanded(!isExpanded);
    }
  };

  const hasContent = memoryContext.context_notes_count > 0 || 
                    memoryContext.personalized_suggestions.length > 0 ||
                    memoryContext.user_insights.length > 0;

  if (!hasContent) {
    return null;
  }

  return (
    <View style={[styles.container, { backgroundColor: cardColor }]}>
      {/* Header */}
      <TouchableOpacity 
        style={styles.header}
        onPress={toggleExpansion}
        disabled={!isCollapsible}
        activeOpacity={0.7}
      >
        <View style={styles.headerLeft}>
          <View style={[styles.iconContainer, { backgroundColor: primaryColor + '20' }]}>
            <Ionicons name="brain" size={18} color={primaryColor} />
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: textColor }]}>
              AI Memory Context
            </Text>
            <Text style={[styles.subtitle, { color: mutedColor }]}>
              {memoryContext.context_notes_count} notes • {memoryContext.personalized_suggestions.length} suggestions
            </Text>
          </View>
        </View>
        {isCollapsible && (
          <Ionicons 
            name={isExpanded ? 'chevron-up' : 'chevron-down'} 
            size={20} 
            color={mutedColor} 
          />
        )}
      </TouchableOpacity>

      {/* Content */}
      {(!isCollapsible || isExpanded) && (
        <View style={styles.content}>
          {/* Context Summary */}
          {memoryContext.context_notes_count > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="documents" size={14} color={mutedColor} />
                <Text style={[styles.sectionTitle, { color: mutedColor }]}>
                  Context Notes
                </Text>
              </View>
              <Text style={[styles.contextText, { color: textColor }]}>
                Found {memoryContext.context_notes_count} relevant notes from your knowledge base
              </Text>
            </View>
          )}

          {/* Personalized Suggestions */}
          {memoryContext.personalized_suggestions.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="bulb" size={14} color={mutedColor} />
                <Text style={[styles.sectionTitle, { color: mutedColor }]}>
                  Personalized Suggestions
                </Text>
              </View>
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.suggestionsContainer}
              >
                {memoryContext.personalized_suggestions.map((suggestion, index) => {
                  const priorityColor = getPriorityColor(suggestion.priority);
                  
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.suggestionCard,
                        { backgroundColor: backgroundColor, borderLeftColor: priorityColor }
                      ]}
                      onPress={() => handleSuggestionPress(suggestion)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.suggestionHeader}>
                        <Ionicons 
                          name={getSuggestionIcon(suggestion.type)} 
                          size={16} 
                          color={priorityColor} 
                        />
                        <Text style={[styles.suggestionType, { color: priorityColor }]}>
                          {suggestion.type.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={[styles.suggestionMessage, { color: textColor }]}>
                        {suggestion.message}
                      </Text>
                      {suggestion.topic && (
                        <Text style={[styles.suggestionTopic, { color: mutedColor }]}>
                          Topic: {suggestion.topic}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* User Insights */}
          {memoryContext.user_insights.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="analytics" size={14} color={mutedColor} />
                <Text style={[styles.sectionTitle, { color: mutedColor }]}>
                  Insights
                </Text>
              </View>
              <View style={styles.insightsContainer}>
                {memoryContext.user_insights.slice(0, 3).map((insight, index) => (
                  <View key={index} style={styles.insightItem}>
                    <Ionicons name="checkmark-circle" size={12} color="#10B981" />
                    <Text style={[styles.insightText, { color: textColor }]}>
                      {insight}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Learning Patterns */}
          {memoryContext.learning_patterns && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="trending-up" size={14} color={mutedColor} />
                <Text style={[styles.sectionTitle, { color: mutedColor }]}>
                  Learning Patterns
                </Text>
              </View>
              <View style={styles.patternsContainer}>
                {memoryContext.learning_patterns.peak_time && (
                  <View style={styles.patternItem}>
                    <Text style={[styles.patternLabel, { color: mutedColor }]}>
                      Peak Time:
                    </Text>
                    <Text style={[styles.patternValue, { color: textColor }]}>
                      {memoryContext.learning_patterns.peak_time}
                    </Text>
                  </View>
                )}
                {memoryContext.learning_patterns.favorite_topics && (
                  <View style={styles.patternItem}>
                    <Text style={[styles.patternLabel, { color: mutedColor }]}>
                      Top Topics:
                    </Text>
                    <Text style={[styles.patternValue, { color: textColor }]}>
                      {Object.keys(memoryContext.learning_patterns.favorite_topics).slice(0, 2).join(', ')}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
    marginHorizontal: 16,
    borderRadius: 12,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 11,
    opacity: 0.8,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  section: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  contextText: {
    fontSize: 13,
    lineHeight: 18,
  },
  suggestionsContainer: {
    paddingRight: 16,
  },
  suggestionCard: {
    width: 200,
    padding: 12,
    borderRadius: 8,
    marginRight: 12,
    borderLeftWidth: 3,
  },
  suggestionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 4,
  },
  suggestionType: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  suggestionMessage: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 4,
  },
  suggestionTopic: {
    fontSize: 10,
    fontStyle: 'italic',
  },
  insightsContainer: {
    gap: 6,
  },
  insightItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  insightText: {
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
  patternsContainer: {
    gap: 8,
  },
  patternItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  patternLabel: {
    fontSize: 11,
    fontWeight: '500',
    minWidth: 70,
  },
  patternValue: {
    fontSize: 11,
    flex: 1,
  },
});
