/**
 * Approval Message Component
 * 
 * Displays approval requests from the AI agent for research operations.
 * Includes smart suggestions and user interaction buttons.
 * Based on the web frontend ApprovalMessage component but optimized for mobile.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Typography, Shadows } from '@/src/constants/Colors';
import { ChatMessage, SmartSuggestion } from '@/src/types/aiChat';

interface ApprovalMessageProps {
  message: ChatMessage;
  onQuickReply: (text: string, action: string) => void;
  isLoading: boolean;
}

export function ApprovalMessage({ message, onQuickReply, isLoading }: ApprovalMessageProps) {
  const [selectedSuggestion, setSelectedSuggestion] = useState<string | null>(null);
  const [isContentExpanded, setIsContentExpanded] = useState(false);

  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = useThemeColor({}, 'tint');
  const cardColor = useThemeColor({}, 'card');

  const approvalData = message.approval_data;
  if (!approvalData) {
    return null;
  }

  // Check if this is a Research mode approval with expandable content
  const isResearchMode = approvalData.type?.includes('research') || approvalData.search_intent === 'external';
  const hasExpandableContent = approvalData.full_research_content &&
                              approvalData.full_research_content !== approvalData.research_preview;
  const contentExpanded = approvalData.content_expanded || isContentExpanded;

  /**
   * Handle smart suggestion selection with Research mode support
   */
  const handleSuggestionPress = (suggestion: SmartSuggestion) => {
    if (isLoading) return;

    // Handle content expansion actions locally
    if (suggestion.action === 'show_more_content') {
      setIsContentExpanded(true);
      return;
    }

    if (suggestion.action === 'show_less_content') {
      setIsContentExpanded(false);
      return;
    }

    setSelectedSuggestion(suggestion.action);
    onQuickReply(suggestion.text, suggestion.action);
  };

  /**
   * Handle manual approval response
   */
  const handleApprovalResponse = (response: 'yes' | 'no' | 'modify') => {
    if (isLoading) return;
    
    setSelectedSuggestion(response);
    onQuickReply(response, response);
  };

  /**
   * Get icon for suggestion action with Research mode support
   */
  const getSuggestionIcon = (action: string): string => {
    switch (action.toLowerCase()) {
      case 'approve':
      case 'yes':
      case 'create_note_and_extract':
        return 'checkmark-circle';
      case 'reject':
      case 'no':
        return 'close-circle';
      case 'modify':
      case 'modify_content':
        return 'create';
      case 'preview':
        return 'eye';
      case 'show_more_content':
        return 'expand';
      case 'show_less_content':
        return 'contract';
      case 'research_again':
        return 'refresh';
      case 'make_detailed':
        return 'add';
      case 'make_concise':
        return 'remove';
      case 'add_examples':
        return 'bulb';
      case 'focus_aspect':
        return 'target';
      default:
        return 'arrow-forward';
    }
  };

  /**
   * Get color for suggestion action with Research mode support
   */
  const getSuggestionColor = (action: string): string => {
    switch (action.toLowerCase()) {
      case 'approve':
      case 'yes':
      case 'create_note_and_extract':
        return '#10B981'; // Green
      case 'reject':
      case 'no':
        return '#EF4444'; // Red
      case 'modify':
      case 'modify_content':
        return '#F59E0B'; // Orange
      case 'preview':
        return '#3B82F6'; // Blue
      case 'show_more_content':
      case 'show_less_content':
        return '#8B5CF6'; // Purple
      case 'research_again':
        return '#06B6D4'; // Cyan
      case 'make_detailed':
        return '#059669'; // Emerald
      case 'make_concise':
        return '#DC2626'; // Red
      case 'add_examples':
        return '#D97706'; // Amber
      case 'focus_aspect':
        return '#7C3AED'; // Violet
      default:
        return primaryColor;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: cardColor }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={[styles.iconContainer, { backgroundColor: primaryColor + '20' }]}>
          <Ionicons name="help-circle" size={20} color={primaryColor} />
        </View>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: textColor }]}>
            Approval Required
          </Text>
          <Text style={[styles.subtitle, { color: mutedColor }]}>
            {approvalData.type || 'Research Request'}
          </Text>
        </View>
      </View>

      {/* Message Content */}
      <View style={styles.content}>
        <Text style={[styles.message, { color: textColor }]}>
          {approvalData.message}
        </Text>

        {/* Research Preview with Expansion Support */}
        {approvalData.research_preview && (
          <View style={[styles.previewContainer, { backgroundColor: backgroundColor }]}>
            <View style={styles.previewHeader}>
              <Text style={[styles.previewLabel, { color: mutedColor }]}>
                {isResearchMode ? 'Research Content:' : 'Preview:'}
              </Text>
              {isResearchMode && hasExpandableContent && (
                <TouchableOpacity
                  style={[styles.expandButton, { borderColor: primaryColor }]}
                  onPress={() => setIsContentExpanded(!isContentExpanded)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={contentExpanded ? 'contract' : 'expand'}
                    size={12}
                    color={primaryColor}
                  />
                  <Text style={[styles.expandButtonText, { color: primaryColor }]}>
                    {contentExpanded ? 'Show Less' : 'Show More'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            <ScrollView
              style={[
                styles.previewScroll,
                contentExpanded && styles.previewScrollExpanded
              ]}
              showsVerticalScrollIndicator={true}
            >
              <Text style={[styles.previewText, { color: textColor }]}>
                {contentExpanded && approvalData.full_research_content
                  ? approvalData.full_research_content
                  : approvalData.research_preview}
              </Text>
            </ScrollView>
            {isResearchMode && (
              <View style={styles.researchMeta}>
                <Ionicons name="globe" size={12} color={mutedColor} />
                <Text style={[styles.researchMetaText, { color: mutedColor }]}>
                  External research • {approvalData.search_intent || 'comprehensive'}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Smart Suggestions */}
      {approvalData.smart_suggestions && approvalData.smart_suggestions.length > 0 && (
        <View style={styles.suggestionsContainer}>
          <Text style={[styles.suggestionsLabel, { color: mutedColor }]}>
            Quick Actions:
          </Text>
          <View style={styles.suggestionsGrid}>
            {approvalData.smart_suggestions.map((suggestion, index) => {
              const isSelected = selectedSuggestion === suggestion.action;
              const suggestionColor = getSuggestionColor(suggestion.action);
              
              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.suggestionButton,
                    { 
                      borderColor: suggestionColor,
                      backgroundColor: isSelected ? suggestionColor + '20' : 'transparent',
                    }
                  ]}
                  onPress={() => handleSuggestionPress(suggestion)}
                  disabled={isLoading}
                  activeOpacity={0.7}
                >
                  <Ionicons 
                    name={getSuggestionIcon(suggestion.action)} 
                    size={16} 
                    color={suggestionColor} 
                  />
                  <Text style={[
                    styles.suggestionText, 
                    { color: suggestionColor }
                  ]}>
                    {suggestion.text}
                  </Text>
                  {isSelected && isLoading && (
                    <ActivityIndicator size="small" color={suggestionColor} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* Manual Response Buttons */}
      <View style={styles.responseButtons}>
        <TouchableOpacity
          style={[
            styles.responseButton,
            styles.approveButton,
            selectedSuggestion === 'yes' && styles.selectedButton,
          ]}
          onPress={() => handleApprovalResponse('yes')}
          disabled={isLoading}
          activeOpacity={0.7}
        >
          <Ionicons name="checkmark" size={16} color="#fff" />
          <Text style={styles.responseButtonText}>Approve</Text>
          {selectedSuggestion === 'yes' && isLoading && (
            <ActivityIndicator size="small" color="#fff" />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.responseButton,
            styles.modifyButton,
            selectedSuggestion === 'modify' && styles.selectedButton,
          ]}
          onPress={() => handleApprovalResponse('modify')}
          disabled={isLoading}
          activeOpacity={0.7}
        >
          <Ionicons name="create" size={16} color="#fff" />
          <Text style={styles.responseButtonText}>Modify</Text>
          {selectedSuggestion === 'modify' && isLoading && (
            <ActivityIndicator size="small" color="#fff" />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.responseButton,
            styles.rejectButton,
            selectedSuggestion === 'no' && styles.selectedButton,
          ]}
          onPress={() => handleApprovalResponse('no')}
          disabled={isLoading}
          activeOpacity={0.7}
        >
          <Ionicons name="close" size={16} color="#fff" />
          <Text style={styles.responseButtonText}>Reject</Text>
          {selectedSuggestion === 'no' && isLoading && (
            <ActivityIndicator size="small" color="#fff" />
          )}
        </TouchableOpacity>
      </View>

      {/* Loading Overlay */}
      {isLoading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={primaryColor} />
          <Text style={[styles.loadingText, { color: mutedColor }]}>
            Processing your response...
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    ...Shadows.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  content: {
    marginBottom: 16,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  previewContainer: {
    borderRadius: 8,
    padding: 12,
    maxHeight: 120,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  expandButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  expandButtonText: {
    fontSize: 10,
    fontWeight: '500',
  },
  previewScroll: {
    maxHeight: 80,
  },
  previewScrollExpanded: {
    maxHeight: 200,
  },
  previewText: {
    fontSize: 13,
    lineHeight: 18,
  },
  researchMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 4,
  },
  researchMetaText: {
    fontSize: 10,
    fontStyle: 'italic',
  },
  suggestionsContainer: {
    marginBottom: 16,
  },
  suggestionsLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  suggestionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  suggestionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  suggestionText: {
    fontSize: 12,
    fontWeight: '500',
  },
  responseButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  responseButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  responseButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  approveButton: {
    backgroundColor: '#10B981',
  },
  modifyButton: {
    backgroundColor: '#F59E0B',
  },
  rejectButton: {
    backgroundColor: '#EF4444',
  },
  selectedButton: {
    opacity: 0.8,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
  },
  loadingText: {
    marginTop: 8,
    fontSize: 12,
  },
});
