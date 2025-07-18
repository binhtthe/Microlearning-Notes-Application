import React, { useState } from 'react';
import { StyleSheet, View, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { UnifiedQuestionData } from '@/src/types/unifiedReviewSession';

interface MatchingQuestionProps {
  question: UnifiedQuestionData;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  disabled?: boolean;
}

interface MatchPair {
  term: string;
  description: string;
}

export function MatchingQuestion({
  question,
  userAnswer,
  onAnswerChange,
  disabled = false
}: MatchingQuestionProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [selectedDescription, setSelectedDescription] = useState<string | null>(null);
  const [matches, setMatches] = useState<Record<string, string>>({});

  // Parse existing matches from userAnswer
  React.useEffect(() => {
    if (userAnswer) {
      try {
        const parsedMatches = JSON.parse(userAnswer);
        setMatches(parsedMatches);
      } catch {
        // Invalid JSON, ignore
      }
    }
  }, [userAnswer]);

  const pairs = question.pairs || [];
  const terms = pairs.map(pair => pair.term);
  const descriptions = pairs.map(pair => pair.description);

  // Shuffle descriptions to make it challenging
  const shuffledDescriptions = React.useMemo(() => {
    const shuffled = [...descriptions];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }, [descriptions]);

  const handleTermPress = (term: string) => {
    if (disabled) return;
    
    if (selectedTerm === term) {
      setSelectedTerm(null);
    } else {
      setSelectedTerm(term);
      if (selectedDescription) {
        createMatch(term, selectedDescription);
      }
    }
  };

  const handleDescriptionPress = (description: string) => {
    if (disabled) return;
    
    if (selectedDescription === description) {
      setSelectedDescription(null);
    } else {
      setSelectedDescription(description);
      if (selectedTerm) {
        createMatch(selectedTerm, description);
      }
    }
  };

  const createMatch = (term: string, description: string) => {
    const newMatches = { ...matches, [term]: description };
    setMatches(newMatches);
    onAnswerChange(JSON.stringify(newMatches));
    setSelectedTerm(null);
    setSelectedDescription(null);
  };

  const removeMatch = (term: string) => {
    if (disabled) return;
    
    const newMatches = { ...matches };
    delete newMatches[term];
    setMatches(newMatches);
    onAnswerChange(JSON.stringify(newMatches));
  };

  const isTermMatched = (term: string) => term in matches;
  const isDescriptionMatched = (description: string) => Object.values(matches).includes(description);
  const getMatchedTerm = (description: string) => {
    return Object.keys(matches).find(term => matches[term] === description);
  };

  const completedMatches = Object.keys(matches).length;
  const totalPairs = pairs.length;
  const isComplete = completedMatches === totalPairs;

  return (
    <View style={styles.container}>
      <ThemedText style={styles.instruction}>
        Match each term with its correct description
      </ThemedText>
      
      {/* Progress Indicator */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View 
            style={[
              styles.progressFill,
              { 
                width: `${(completedMatches / totalPairs) * 100}%`,
                backgroundColor: colors.tint 
              }
            ]}
          />
        </View>
        <ThemedText style={styles.progressText}>
          {completedMatches}/{totalPairs} matched
        </ThemedText>
      </View>

      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Terms Column */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Terms</ThemedText>
          <View style={styles.itemsContainer}>
            {terms.map((term, index) => {
              const isMatched = isTermMatched(term);
              const isSelected = selectedTerm === term;
              
              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.termItem,
                    {
                      borderColor: isSelected ? colors.tint : 
                                  isMatched ? '#10B981' : 'rgba(0, 0, 0, 0.2)',
                      backgroundColor: isSelected ? colors.tint + '20' :
                                      isMatched ? '#10B98110' : 'transparent',
                      opacity: disabled ? 0.6 : 1
                    }
                  ]}
                  onPress={() => handleTermPress(term)}
                  disabled={disabled}
                >
                  <View style={styles.itemContent}>
                    <ThemedText style={[
                      styles.termText,
                      { color: isSelected ? colors.tint : colors.text }
                    ]}>
                      {term}
                    </ThemedText>
                    
                    {isMatched && (
                      <TouchableOpacity
                        style={styles.removeButton}
                        onPress={() => removeMatch(term)}
                        disabled={disabled}
                      >
                        <Ionicons name="close-circle" size={20} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                    
                    {isSelected && (
                      <Ionicons name="radio-button-on" size={20} color={colors.tint} />
                    )}
                  </View>
                  
                  {isMatched && (
                    <View style={styles.matchIndicator}>
                      <Ionicons name="arrow-forward" size={14} color="#10B981" />
                      <ThemedText style={styles.matchedDescription} numberOfLines={2}>
                        {matches[term]}
                      </ThemedText>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Descriptions Column */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Descriptions</ThemedText>
          <View style={styles.itemsContainer}>
            {shuffledDescriptions.map((description, index) => {
              const isMatched = isDescriptionMatched(description);
              const isSelected = selectedDescription === description;
              const matchedTerm = getMatchedTerm(description);
              
              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.descriptionItem,
                    {
                      borderColor: isSelected ? colors.tint : 
                                  isMatched ? '#10B981' : 'rgba(0, 0, 0, 0.2)',
                      backgroundColor: isSelected ? colors.tint + '20' :
                                      isMatched ? '#10B98110' : 'transparent',
                      opacity: disabled ? 0.6 : 1
                    }
                  ]}
                  onPress={() => handleDescriptionPress(description)}
                  disabled={disabled}
                >
                  <View style={styles.itemContent}>
                    <ThemedText style={[
                      styles.descriptionText,
                      { color: isSelected ? colors.tint : colors.text }
                    ]}>
                      {description}
                    </ThemedText>
                    
                    {isSelected && (
                      <Ionicons name="radio-button-on" size={20} color={colors.tint} />
                    )}
                  </View>
                  
                  {isMatched && matchedTerm && (
                    <View style={styles.matchIndicator}>
                      <Ionicons name="arrow-back" size={14} color="#10B981" />
                      <ThemedText style={styles.matchedTerm}>
                        {matchedTerm}
                      </ThemedText>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Instructions */}
      <View style={styles.instructionsContainer}>
        <Ionicons name="information-circle-outline" size={16} color={colors.tint} />
        <ThemedText style={styles.instructionsText}>
          {selectedTerm || selectedDescription ? 
            'Now select the matching item from the other column' :
            'Tap a term, then tap its matching description'
          }
        </ThemedText>
      </View>

      {/* Completion Status */}
      {isComplete && (
        <View style={styles.completionContainer}>
          <Ionicons name="checkmark-circle" size={20} color="#10B981" />
          <ThemedText style={[styles.completionText, { color: '#10B981' }]}>
            All pairs matched! Ready to submit.
          </ThemedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  instruction: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: 3,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '500',
    minWidth: 60,
  },
  scrollContainer: {
    maxHeight: 400,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  itemsContainer: {
    gap: 8,
  },
  termItem: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 12,
  },
  descriptionItem: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 12,
  },
  itemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  termText: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 18,
    flex: 1,
  },
  removeButton: {
    marginLeft: 8,
  },
  matchIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(16, 185, 129, 0.2)',
  },
  matchedDescription: {
    fontSize: 12,
    color: '#10B981',
    flex: 1,
    fontStyle: 'italic',
  },
  matchedTerm: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '600',
  },
  instructionsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 12,
    borderRadius: 8,
  },
  instructionsText: {
    flex: 1,
    fontSize: 12,
    opacity: 0.8,
    lineHeight: 16,
  },
  completionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    padding: 12,
    borderRadius: 8,
  },
  completionText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
