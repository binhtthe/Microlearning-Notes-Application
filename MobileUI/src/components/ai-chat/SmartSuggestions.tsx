import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SmartSuggestion } from '@/src/types/aiChat';

interface SmartSuggestionsProps {
  suggestions: SmartSuggestion[];
  onSuggestionPress: (suggestion: SmartSuggestion) => void;
  isLoading?: boolean;
  loadingAction?: string;
}

const SmartSuggestions: React.FC<SmartSuggestionsProps> = ({
  suggestions,
  onSuggestionPress,
  isLoading = false,
  loadingAction,
}) => {
  // Add error handling and validation
  if (!suggestions || !Array.isArray(suggestions) || suggestions.length === 0) {
    return null;
  }

  // Filter out invalid suggestions
  const validSuggestions = suggestions.filter(suggestion =>
    suggestion &&
    typeof suggestion === 'object' &&
    suggestion.text &&
    typeof suggestion.text === 'string' &&
    suggestion.action &&
    typeof suggestion.action === 'string'
  );

  if (validSuggestions.length === 0) {
    return null;
  }

  // Helper function to clean suggestion text (remove ALL emojis and icons)
  const cleanSuggestionText = (text: string): string => {
    if (!text || typeof text !== 'string') return '';

    return text
      // Remove all Unicode emojis (comprehensive ranges)
      .replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA70}-\u{1FAFF}]/gu, '')
      // Remove specific emojis that might not be caught above
      .replace(/[📝🧩📖⚡🔍💡✨🎯📊🔧🎨🔬📚📋📌📎📊📈📉📋🗂️🗃️🗄️📁📂🗂️]/g, '')
      // Remove any remaining emoji-like characters
      .replace(/[\u{1F000}-\u{1FFFF}]/gu, '')
      // Remove extra whitespace
      .replace(/^\s+|\s+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  return (
    <View style={styles.container}>
      {/* Horizontal ScrollView like QuickReplies */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
      >
        {validSuggestions.map((suggestion, index) => {
          const isCurrentlyLoading = isLoading && loadingAction === suggestion.action;
          const cleanText = cleanSuggestionText(suggestion.text);

          // Skip if text is empty after cleaning
          if (!cleanText) {
            return null;
          }

          return (
            <TouchableOpacity
              key={suggestion.action || index}
              style={[
                styles.suggestionButton,
                isCurrentlyLoading && styles.suggestionButtonLoading
              ]}
              onPress={() => {
                try {
                  onSuggestionPress(suggestion);
                } catch (error) {
                  console.error('Error handling suggestion press:', error);
                }
              }}
              disabled={isLoading}
            >
              {isCurrentlyLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator
                    size="small"
                    color="#888"
                  />
                  <Text style={styles.suggestionTextLoading}>
                    {cleanText}
                  </Text>
                </View>
              ) : (
                <Text style={styles.suggestionText}>
                  {cleanText}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  scrollContainer: {
    paddingRight: 32, // More padding to ensure last item is fully visible
  },
  suggestionButton: {
    backgroundColor: '#fff',
    borderColor: '#bbb',
    borderWidth: 0.25,
    borderRadius: 20,
    minHeight: 28,
    minWidth: 70,
    paddingHorizontal: 10,
    paddingVertical: 2,
    marginRight: 8,
    shadowColor: 'transparent',
    elevation: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  suggestionButtonLoading: {
    opacity: 0.6,
    backgroundColor: '#f9fafb',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  suggestionText: {
    color: '#888',
    fontSize: 11,
    fontWeight: '400',
    textAlign: 'center',
  },
  suggestionTextLoading: {
    color: '#888',
    fontSize: 11,
    fontWeight: '400',
  },
});

export default SmartSuggestions;
