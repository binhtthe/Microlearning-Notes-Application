/**
 * Quick Replies Component
 * 
 * Displays smart suggestions and quick action buttons for faster user interaction.
 * Based on the web frontend quick reply functionality but optimized for mobile touch interface.
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Typography, Shadows } from '@/src/constants/Colors';
import { QuickReply, ChatMode } from '@/src/types/aiChat';

interface QuickRepliesProps {
  quickReplies: QuickReply[];
  onQuickReply: (text: string, action: string) => void;
  chatMode: ChatMode;
  isLoading?: boolean;
  // New props for controlling initial suggestions display
  showInitialSuggestions?: boolean;
  hasUserInteracted?: boolean;
}

export function QuickReplies({
  quickReplies,
  onQuickReply,
  chatMode,
  isLoading = false,
  showInitialSuggestions = true,
  hasUserInteracted = false,
}: QuickRepliesProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = useThemeColor({}, 'tint');
  const cardColor = useThemeColor({}, 'card');

  /**
   * Get default quick replies based on chat mode
   */
  const getDefaultQuickReplies = (): QuickReply[] => {
    if (chatMode === 'ask') {
      return [
        {
          id: 'search-notes',
          text: 'Search my notes',
          action: 'search',
          icon: 'search',
          priority: 1,
        },
        {
          id: 'browse-atoms',
          text: 'Browse my atoms',
          action: 'browse',
          icon: 'library',
          priority: 2,
        },
        {
          id: 'learning-stats',
          text: 'Show learning stats',
          action: 'stats',
          icon: 'analytics',
          priority: 3,
        },
        {
          id: 'recent-notes',
          text: 'Recent notes',
          action: 'recent',
          icon: 'time',
          priority: 4,
        },
      ];
    } else {
      return [
        {
          id: 'research-topic',
          text: 'Research new topic',
          action: 'research',
          icon: 'globe',
          priority: 1,
        },
        {
          id: 'external-knowledge',
          text: 'Find external sources',
          action: 'external_knowledge',
          icon: 'link',
          priority: 2,
        },
        {
          id: 'summarize',
          text: 'Summarize content',
          action: 'summarize',
          icon: 'document-text',
          priority: 3,
        },
        {
          id: 'examples',
          text: 'Show examples',
          action: 'examples',
          icon: 'list',
          priority: 4,
        },
        {
          id: 'comprehensive-note',
          text: 'Create comprehensive note',
          action: 'create_comprehensive',
          icon: 'library',
          priority: 5,
        },
        {
          id: 'quality-check',
          text: 'Check note quality',
          action: 'quality',
          icon: 'checkmark-circle',
          priority: 6,
        },
      ];
    }
  };

  /**
   * Get icon name for action
   */
  const getActionIcon = (action: string, fallbackIcon?: string): string => {
    const iconMap: Record<string, string> = {
      search: 'search',
      browse: 'library',
      stats: 'analytics',
      recent: 'time',
      research: 'globe',
      external_knowledge: 'link',
      external_sources: 'link',
      summarize: 'document-text',
      examples: 'list',
      create_comprehensive: 'library',
      quality: 'checkmark-circle',
      help: 'help-circle',
      settings: 'settings',
      history: 'time',
      clear: 'trash',
      new: 'add',
    };

    return iconMap[action] || fallbackIcon || 'arrow-forward';
  };

  /**
   * Handle quick reply press
   */
  const handleQuickReplyPress = (quickReply: QuickReply) => {
    if (isLoading) return;
    onQuickReply(quickReply.text, quickReply.action);
  };

  // Combine provided quick replies with defaults
  // Only show default suggestions if:
  // 1. No specific quick replies are provided
  // 2. Initial suggestions should be shown
  // 3. User hasn't interacted yet
  const shouldShowDefaultSuggestions = quickReplies.length === 0 && showInitialSuggestions && !hasUserInteracted;

  const allQuickReplies = quickReplies.length > 0
    ? quickReplies
    : shouldShowDefaultSuggestions
      ? getDefaultQuickReplies()
      : [];

  // Sort by priority if available
  const sortedQuickReplies = allQuickReplies.sort((a, b) => {
    const priorityA = a.priority || 999;
    const priorityB = b.priority || 999;
    return priorityA - priorityB;
  });

  if (sortedQuickReplies.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Bỏ header Quick Actions và badge mode */}
      {/* Quick Reply Buttons */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
      >
        {sortedQuickReplies.map((quickReply) => (
          <TouchableOpacity
            key={quickReply.id}
            style={[
              styles.quickReplyButton,
              {
                backgroundColor: '#fff',
                borderColor: '#bbb', // Viền xám nhạt hơn
                borderWidth: 0.25, // Siêu mảnh
                minHeight: 28,
                minWidth: 70,
                paddingHorizontal: 10,
                paddingVertical: 2,
                shadowColor: 'transparent', // Bỏ shadow
                elevation: 0, // Bỏ shadow Android
              }
            ]}
            onPress={() => handleQuickReplyPress(quickReply)}
            disabled={isLoading}
            // Bỏ activeOpacity, không hiệu ứng nhấn
          >
            {/* Bỏ icon */}
            {/* <View style={[styles.iconContainer, { backgroundColor: primaryColor + '15' }]}> */}
            {/*   <Ionicons  ...  /> */}
            {/* </View> */}
            <Text style={[
              styles.quickReplyText,
              { color: '#888', fontSize: 11, fontWeight: '400' } // Chữ xám nhạt, nhỏ hơn nữa
            ]}>
              {quickReply.text}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Bỏ 2 dòng chữ mô tả mode */}
      {/* <View style={styles.suggestions}>
        <Text style={[styles.suggestionsText, { color: mutedColor }]}> ... </Text>
      </View> */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 6,
  },
  headerText: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    flex: 1,
  },
  modeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  modeText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  scrollContainer: {
    paddingRight: 16,
  },
  quickReplyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    minWidth: 120,
    ...Shadows.xs,
  },
  iconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  quickReplyText: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  suggestions: {
    marginTop: 8,
    paddingHorizontal: 4,
  },
  suggestionsText: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});

// Default quick replies for different scenarios
export const DEFAULT_ASK_MODE_REPLIES: QuickReply[] = [
  {
    id: 'search-notes',
    text: 'Search my notes',
    action: 'search',
    icon: 'search',
    priority: 1,
  },
  {
    id: 'browse-atoms',
    text: 'Browse atoms',
    action: 'browse',
    icon: 'library',
    priority: 2,
  },
  {
    id: 'learning-stats',
    text: 'Learning stats',
    action: 'stats',
    icon: 'analytics',
    priority: 3,
  },
  {
    id: 'conversation-history',
    text: 'Chat history',
    action: 'history',
    icon: 'time',
    priority: 4,
  },
];

export const DEFAULT_RESEARCH_MODE_REPLIES: QuickReply[] = [
  {
    id: 'research-topic',
    text: 'Research new topic',
    action: 'research',
    icon: 'globe',
    priority: 1,
  },
  {
    id: 'summarize-content',
    text: 'Summarize content',
    action: 'summarize',
    icon: 'document-text',
    priority: 2,
  },
  {
    id: 'show-examples',
    text: 'Show examples',
    action: 'examples',
    icon: 'list',
    priority: 3,
  },
  {
    id: 'create-comprehensive',
    text: 'Create comprehensive note',
    action: 'create_comprehensive',
    icon: 'library',
    priority: 4,
  },
  {
    id: 'external-sources',
    text: 'Find external sources',
    action: 'external_sources',
    icon: 'link',
    priority: 5,
  },
  {
    id: 'note-quality',
    text: 'Check note quality',
    action: 'quality',
    icon: 'checkmark-circle',
    priority: 6,
  },
];

// Utility function to get mode-specific quick replies
export const getQuickRepliesForMode = (mode: ChatMode): QuickReply[] => {
  return mode === 'ask' ? DEFAULT_ASK_MODE_REPLIES : DEFAULT_RESEARCH_MODE_REPLIES;
};
