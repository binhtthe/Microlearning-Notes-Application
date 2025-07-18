import React, { useState } from 'react';
import { StyleSheet, View, TouchableOpacity, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { UnifiedQuestionData } from '@/src/types/unifiedReviewSession';

interface FlashcardQuestionProps {
  question: UnifiedQuestionData;
  showBack: boolean;
  onAnswerChange: (answer: string) => void;
  disabled?: boolean;
}

export function FlashcardQuestion({
  question,
  showBack,
  onAnswerChange,
  disabled = false
}: FlashcardQuestionProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [isFlipped, setIsFlipped] = useState(showBack);
  const [hasRevealed, setHasRevealed] = useState(false);
  const [selfAssessment, setSelfAssessment] = useState<string>('');

  const flipCard = () => {
    if (disabled) return;
    
    setIsFlipped(!isFlipped);
    if (!hasRevealed && !isFlipped) {
      setHasRevealed(true);
    }
  };

  const handleSelfAssessment = (assessment: string) => {
    setSelfAssessment(assessment);
    onAnswerChange(assessment);
  };

  const assessmentOptions = [
    {
      value: 'easy',
      label: 'Easy',
      description: 'I knew this immediately',
      color: '#10B981',
      icon: 'checkmark-circle'
    },
    {
      value: 'good',
      label: 'Good',
      description: 'I remembered after thinking',
      color: '#3B82F6',
      icon: 'thumbs-up'
    },
    {
      value: 'hard',
      label: 'Hard',
      description: 'I struggled to remember',
      color: '#F59E0B',
      icon: 'warning'
    },
    {
      value: 'forgot',
      label: 'Forgot',
      description: 'I didn\'t know this',
      color: '#EF4444',
      icon: 'close-circle'
    }
  ];

  return (
    <View style={styles.container}>
      <ThemedText style={styles.instruction}>
        Study the flashcard and assess your knowledge
      </ThemedText>
      
      {/* Flashcard */}
      <TouchableOpacity
        style={[
          styles.flashcard,
          {
            backgroundColor: isFlipped ? colors.tint + '10' : colors.background,
            borderColor: colors.tint,
            opacity: disabled ? 0.6 : 1
          }
        ]}
        onPress={flipCard}
        disabled={disabled}
        activeOpacity={0.8}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.cardSide, { backgroundColor: isFlipped ? colors.tint : 'rgba(0, 0, 0, 0.1)' }]}>
            <ThemedText style={[styles.cardSideText, { color: isFlipped ? 'white' : colors.text }]}>
              {isFlipped ? 'Back' : 'Front'}
            </ThemedText>
          </View>
          
          <View style={styles.flipIndicator}>
            <Ionicons 
              name="refresh" 
              size={20} 
              color={colors.tint} 
            />
            <ThemedText style={[styles.flipText, { color: colors.tint }]}>
              Tap to flip
            </ThemedText>
          </View>
        </View>
        
        <View style={styles.cardContent}>
          <ThemedText style={[
            styles.cardText,
            { color: isFlipped ? colors.tint : colors.text }
          ]}>
            {isFlipped ? (question.back || 'No back content') : (question.front || question.question || 'No front content')}
          </ThemedText>
        </View>
        
        <View style={styles.cardFooter}>
          <Ionicons 
            name={isFlipped ? "eye" : "eye-off"} 
            size={16} 
            color={colors.tabIconDefault} 
          />
          <ThemedText style={styles.cardFooterText}>
            {isFlipped ? 'Answer revealed' : 'Answer hidden'}
          </ThemedText>
        </View>
      </TouchableOpacity>
      
      {/* Self Assessment */}
      {hasRevealed && (
        <View style={styles.assessmentContainer}>
          <ThemedText style={styles.assessmentTitle}>
            How well did you know this?
          </ThemedText>
          
          <View style={styles.assessmentOptions}>
            {assessmentOptions.map((option) => {
              const isSelected = selfAssessment === option.value;
              
              return (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.assessmentButton,
                    {
                      borderColor: isSelected ? option.color : 'rgba(0, 0, 0, 0.2)',
                      backgroundColor: isSelected ? option.color + '10' : 'transparent',
                      opacity: disabled ? 0.6 : 1
                    }
                  ]}
                  onPress={() => !disabled && handleSelfAssessment(option.value)}
                  disabled={disabled}
                >
                  <View style={[
                    styles.assessmentIcon,
                    { backgroundColor: isSelected ? option.color + '20' : 'rgba(0, 0, 0, 0.05)' }
                  ]}>
                    <Ionicons 
                      name={option.icon as any} 
                      size={20} 
                      color={isSelected ? option.color : colors.tabIconDefault} 
                    />
                  </View>
                  
                  <View style={styles.assessmentText}>
                    <ThemedText style={[
                      styles.assessmentLabel,
                      { color: isSelected ? option.color : colors.text }
                    ]}>
                      {option.label}
                    </ThemedText>
                    <ThemedText style={styles.assessmentDescription}>
                      {option.description}
                    </ThemedText>
                  </View>
                  
                  {isSelected && (
                    <Ionicons 
                      name="checkmark" 
                      size={20} 
                      color={option.color} 
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}
      
      {!hasRevealed && (
        <View style={styles.instructionContainer}>
          <Ionicons name="information-circle-outline" size={16} color={colors.tint} />
          <ThemedText style={styles.instructionText}>
            First, try to recall the answer, then tap the card to reveal it.
          </ThemedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 20,
  },
  instruction: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  flashcard: {
    borderWidth: 2,
    borderRadius: 16,
    padding: 20,
    minHeight: 200,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardSide: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  cardSideText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  flipIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  flipText: {
    fontSize: 12,
    fontWeight: '500',
  },
  cardContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  cardText: {
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'center',
    fontWeight: '500',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
  },
  cardFooterText: {
    fontSize: 12,
    opacity: 0.7,
  },
  assessmentContainer: {
    gap: 16,
  },
  assessmentTitle: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  assessmentOptions: {
    gap: 12,
  },
  assessmentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  assessmentIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assessmentText: {
    flex: 1,
  },
  assessmentLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  assessmentDescription: {
    fontSize: 13,
    opacity: 0.7,
    lineHeight: 16,
  },
  instructionContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 12,
    borderRadius: 8,
  },
  instructionText: {
    flex: 1,
    fontSize: 14,
    opacity: 0.8,
    lineHeight: 18,
  },
});
