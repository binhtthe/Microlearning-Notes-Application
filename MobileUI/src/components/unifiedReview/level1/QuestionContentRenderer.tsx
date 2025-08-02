import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Dimensions,
  Alert,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { ReviewQuestion } from '@/src/types/unifiedReviewSession';

// Use the unified question data type
type Level1QuestionData = ReviewQuestion;

interface QuestionContentRendererProps {
  currentQuestion: Level1QuestionData;
  selectedAnswer: string;
  setSelectedAnswer: (answer: string) => void;
  showFlashcardBack: boolean;
  setShowFlashcardBack: (show: boolean) => void;
  hasAnswered: boolean;
  currentAttempt: number;
  maxAttempts: number;
  onFlashcardAnswer: (remembered: boolean) => void;
  onSubmitAnswer?: (answer?: string) => void;
}

export function QuestionContentRenderer({
  currentQuestion,
  selectedAnswer,
  setSelectedAnswer,
  showFlashcardBack,
  setShowFlashcardBack,
  hasAnswered,
  currentAttempt,
  maxAttempts,
  onFlashcardAnswer,
  onSubmitAnswer
}: QuestionContentRendererProps) {
  if (!currentQuestion) return null;

  console.log('🎨 Mobile: Rendering question content for type:', currentQuestion.questionType);
  console.log('📝 Mobile: Current question object:', currentQuestion);

  switch (currentQuestion.questionType) {
    case 'multiple_choice':
      return (
        <View style={styles.container}>
          <View style={styles.optionsContainer}>
            {currentQuestion.options?.map((option, index) => {
              // Cycle through colors for variety
              const colorIndex = index % 4;
              const colors = [
                { border: '#8b5cf6', bg: '#f3f4f6', selected: '#ede9fe', text: '#7c3aed' },
                { border: '#3b82f6', bg: '#f3f4f6', selected: '#dbeafe', text: '#2563eb' },
                { border: '#6366f1', bg: '#f3f4f6', selected: '#e0e7ff', text: '#4f46e5' },
                { border: '#8b5cf6', bg: '#f3f4f6', selected: '#f3e8ff', text: '#7c3aed' }
              ];
              const color = colors[colorIndex];
              const isSelected = selectedAnswer === option;
              const isDisabled = hasAnswered || currentAttempt > maxAttempts;

              return (
                <TouchableOpacity
                  key={index}
                  onPress={() => setSelectedAnswer(option)}
                  disabled={isDisabled}
                                                                          style={[
                      styles.optionButton,
                                            {
                         backgroundColor: isSelected
                           ? color.selected
                           : hasAnswered
                             ? '#f8f9fa' // Light gray background for unselected options after submission
                             : '#ffffff',
                         opacity: hasAnswered ? 0.8 : 1, // Slightly less opacity reduction for better readability
                         borderWidth: 1,
                         borderColor: hasAnswered && !isSelected ? '#e9ecef' : '#e5e7eb', // Lighter border for unselected after submission
                       }
                    ]}
                  activeOpacity={0.8}
                >
                  <View style={styles.optionContent}>
                    <View style={[
                      styles.radioButton,
                      {
                        backgroundColor: isSelected ? color.border : 'white',
                        borderColor: isSelected ? color.border : '#d1d5db',
                        borderWidth: isSelected ? 0 : 1,
                      }
                    ]}>
                      {isSelected && (
                        <View style={styles.radioButtonInner} />
                      )}
                    </View>
                    <Text style={[
                      styles.optionText,
                      {
                        color: hasAnswered 
                          ? (isSelected ? color.text : '#6b7280') 
                          : (isSelected ? color.text : currentColors.foreground),
                        fontWeight: isSelected ? '600' : '500',
                      }
                    ]}>
                      {option}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Submit Button for Multiple Choice */}
          {!hasAnswered && selectedAnswer && onSubmitAnswer && (
            <View style={styles.submitContainer}>
              <TouchableOpacity
                onPress={() => onSubmitAnswer()}
                style={[styles.submitButton, { backgroundColor: '#8b5cf6' }]}
                activeOpacity={0.8}
              >
                <Text style={styles.submitButtonText}>Submit Answer</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      );

    case 'true_false':
      return (
        <View style={styles.container}>
          <View style={styles.trueFalseContainer}>
            {['True', 'False'].map((option) => {
              // Different colors for True (green-ish) and False (red-ish) for better UX
              const colors = {
                'True': { border: '#10b981', bg: '#ecfdf5', text: '#059669' },
                'False': { border: '#ef4444', bg: '#fef2f2', text: '#dc2626' }
              };
              const color = colors[option as keyof typeof colors];
              const isSelected = selectedAnswer === option.toLowerCase();
              const isDisabled = hasAnswered || currentAttempt > maxAttempts;

              return (
                <TouchableOpacity
                  key={option}
                  onPress={() => setSelectedAnswer(option.toLowerCase())}
                  disabled={isDisabled}
                                                                          style={[
                      styles.trueFalseButton,
                                            {
                         backgroundColor: isSelected
                           ? color.bg
                           : hasAnswered
                             ? '#f8f9fa' // Light gray background for unselected options after submission
                             : '#ffffff',
                         opacity: hasAnswered ? 0.8 : 1, // Slightly less opacity reduction for better readability
                         borderWidth: 1,
                         borderColor: hasAnswered && !isSelected ? '#e9ecef' : '#e5e7eb', // Lighter border for unselected after submission
                       }
                    ]}
                  activeOpacity={0.8}
                >
                  <Text style={[
                    styles.trueFalseText,
                    {
                      color: hasAnswered 
                        ? (isSelected ? color.text : '#6b7280') 
                        : (isSelected ? color.text : currentColors.foreground),
                      fontWeight: isSelected ? '600' : '500',
                    }
                  ]}>
                    {option}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Submit Button for True/False */}
          {!hasAnswered && selectedAnswer && onSubmitAnswer && (
            <View style={styles.submitContainer}>
              <TouchableOpacity
                onPress={() => onSubmitAnswer()}
                style={[styles.submitButton, { backgroundColor: '#8b5cf6' }]}
                activeOpacity={0.8}
              >
                <Text style={styles.submitButtonText}>Submit Answer</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      );

    case 'fill_in_blank':
      return (
        <View style={styles.container}>
          <TextInput
            value={selectedAnswer}
            onChangeText={setSelectedAnswer}
            editable={!hasAnswered && currentAttempt <= maxAttempts}
            placeholder="Type your answer here..."
            placeholderTextColor={currentColors.muted}
                                                   style={[
                styles.textInput,
                                {
                   backgroundColor: hasAnswered ? '#f8f9fa' : '#ffffff', // Light gray background after submission
                   color: hasAnswered ? '#6b7280' : currentColors.foreground,
                   opacity: hasAnswered ? 0.8 : 1, // Slightly less opacity reduction for better readability
                   borderWidth: 1,
                   borderColor: hasAnswered ? '#e9ecef' : '#e5e7eb', // Lighter border after submission
                 }
              ]}
            multiline={false}
            autoCapitalize="none"
            autoCorrect={false}
          />

          {/* Submit Button for Fill in Blank */}
          {!hasAnswered && selectedAnswer && selectedAnswer.trim() && onSubmitAnswer && (
            <View style={styles.submitContainer}>
              <TouchableOpacity
                onPress={() => onSubmitAnswer()}
                style={[styles.submitButton, { backgroundColor: '#8b5cf6' }]}
                activeOpacity={0.8}
              >
                <Text style={styles.submitButtonText}>Submit Answer</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      );

    case 'flashcard':
      return (
        <View style={styles.container}>
          <View style={[styles.flashcardContainer, { backgroundColor: currentColors.card }]}>
            {!showFlashcardBack ? (
              <View style={styles.flashcardContent}>
                <Text style={[styles.flashcardText, { color: currentColors.foreground }]}>
                  {currentQuestion.front || currentQuestion.question || currentQuestion.text}
                </Text>
                <TouchableOpacity
                  onPress={() => setShowFlashcardBack(true)}
                  style={[styles.showAnswerButton, { backgroundColor: '#f3e8ff' }]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.showAnswerButtonText, { color: '#8b5cf6' }]}>
                    Show Answer
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.flashcardContent}>
                <Text style={[styles.flashcardText, { color: currentColors.foreground }]}>
                  {currentQuestion.back || currentQuestion.correctAnswer}
                </Text>
                <View style={styles.flashcardActions}>
                  <TouchableOpacity
                    onPress={() => onFlashcardAnswer(false)}
                    disabled={hasAnswered || currentAttempt > maxAttempts}
                    style={[
                      styles.flashcardActionButton,
                      styles.didntRememberButton,
                      { opacity: (hasAnswered || currentAttempt > maxAttempts) ? 0.5 : 1 }
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.flashcardActionButtonText}>Didn't Remember</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => onFlashcardAnswer(true)}
                    disabled={hasAnswered || currentAttempt > maxAttempts}
                    style={[
                      styles.flashcardActionButton,
                      styles.rememberedButton,
                      { opacity: (hasAnswered || currentAttempt > maxAttempts) ? 0.5 : 1 }
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.flashcardActionButtonText}>Remembered</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      );

    case 'matching':
      const pairs = currentQuestion.pairs || (currentQuestion.metadata as { originalQuestionData?: { pairs?: { term: string; description: string; }[] } })?.originalQuestionData?.pairs || [];
      return <MatchingQuestion
        currentQuestion={currentQuestion}
        hasAnswered={hasAnswered}
        currentAttempt={currentAttempt}
        maxAttempts={maxAttempts}
        setSelectedAnswer={setSelectedAnswer}
        pairs={pairs}
        onSubmitAnswer={onSubmitAnswer}
      />;

    default:
      return (
        <View style={[styles.container, styles.centerContent]}>
          <Text style={[styles.unsupportedText, { color: currentColors.muted }]}>
            Question type not supported: {currentQuestion.questionType}
          </Text>
        </View>
      );
  }
}

// Matching Question Component for Mobile
interface MatchingQuestionProps {
  currentQuestion: Level1QuestionData;
  hasAnswered: boolean;
  currentAttempt: number;
  maxAttempts: number;
  setSelectedAnswer: (answer: string) => void;
  pairs: Array<{ term: string; description: string }>;
  onSubmitAnswer?: (answer?: string) => void;
}

function MatchingQuestion({
  currentQuestion,
  hasAnswered,
  currentAttempt,
  maxAttempts,
  setSelectedAnswer,
  pairs,
  onSubmitAnswer
}: MatchingQuestionProps) {
  const [selectedTerm, setSelectedTerm] = useState<number | null>(null);
  const [selectedDescription, setSelectedDescription] = useState<number | null>(null);
  const [matches, setMatches] = useState<{ [termIndex: number]: number }>({});
  const [shuffledDescriptions, setShuffledDescriptions] = useState<Array<{description: string, originalIndex: number}>>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // Initialize shuffled descriptions on component mount
  useEffect(() => {
    if (pairs && pairs.length > 0) {
      const descriptions = pairs.map((pair, index) => ({
        description: pair.description,
        originalIndex: index
      }));

      // Shuffle descriptions to make it challenging
      const shuffled = [...descriptions].sort(() => Math.random() - 0.5);
      setShuffledDescriptions(shuffled);
    }
  }, [pairs]);

  // Reset state when question changes
  useEffect(() => {
    setSelectedTerm(null);
    setSelectedDescription(null);
    setMatches({});
    setIsComplete(false);
    setShowResults(false);
  }, [currentQuestion]);

  const handleTermClick = (termIndex: number) => {
    if (hasAnswered || isComplete) return;

    if (selectedTerm === termIndex) {
      setSelectedTerm(null); // Deselect if clicking the same term
    } else {
      setSelectedTerm(termIndex);
      setSelectedDescription(null); // Clear description selection
    }
  };

  const handleDescriptionClick = (shuffledIndex: number) => {
    if (hasAnswered || isComplete) return;

    if (selectedDescription === shuffledIndex) {
      setSelectedDescription(null); // Deselect if clicking the same description
    } else {
      setSelectedDescription(shuffledIndex);

      // If we have a term selected, create a match
      if (selectedTerm !== null) {
        createMatch(selectedTerm, shuffledIndex);
      }
    }
  };

  const createMatch = (termIndex: number, descriptionIndex: number) => {
    const newMatches = { ...matches };
    newMatches[termIndex] = descriptionIndex;
    setMatches(newMatches);

    // Clear selections
    setSelectedTerm(null);
    setSelectedDescription(null);

    // Check if all matches are made
    if (Object.keys(newMatches).length === pairs?.length) {
      setIsComplete(true);
    }
  };

  const removeMatch = (termIndex: number) => {
    if (hasAnswered || isComplete) return;

    const newMatches = { ...matches };
    delete newMatches[termIndex];
    setMatches(newMatches);
    setIsComplete(false);
  };

  const submitAnswer = () => {
    console.log('🎯 Mobile Matching Question: Submit Matches button clicked');
    setShowResults(true);

    // Calculate correctness
    const correctMatches = pairs?.filter((_, termIndex) => {
      const matchedDescIndex = matches[termIndex];
      if (matchedDescIndex === undefined) return false;

      const matchedOriginalIndex = shuffledDescriptions[matchedDescIndex]?.originalIndex;
      return matchedOriginalIndex === termIndex;
    }).length || 0;

    const totalPairs = pairs?.length || 0;
    const isCorrect = correctMatches === totalPairs;

    console.log('🎯 Mobile Matching Question: Calculated results', {
      correctMatches,
      totalPairs,
      isCorrect,
      matches,
      pairs,
      shuffledDescriptions
    });

    // Create a detailed answer string for matching questions
    const matchingResults = pairs?.map((pair, termIndex) => {
      const matchedDescIndex = matches[termIndex];
      const isCorrectMatch = matchedDescIndex !== undefined &&
        shuffledDescriptions[matchedDescIndex]?.originalIndex === termIndex;

      return {
        term: pair.term,
        selectedDescription: matchedDescIndex !== undefined ? shuffledDescriptions[matchedDescIndex]?.description : 'No match',
        correctDescription: pair.description,
        isCorrect: isCorrectMatch
      };
    }) || [];

    // Create a comprehensive answer string that includes the matching results
    const answerValue = JSON.stringify({
      isCorrect,
      correctMatches,
      totalPairs,
      matches: matchingResults,
      summary: isCorrect ? 'All pairs matched correctly' : `${correctMatches}/${totalPairs} pairs matched correctly`
    });

    console.log('🎯 Mobile Matching Question: Generated answer value:', answerValue);

    // Set the selected answer for local state management
    setSelectedAnswer(answerValue);

    // Call the actual API submission if available, passing the calculated answer directly
    if (onSubmitAnswer) {
      console.log('🎯 Mobile Matching Question: Calling onSubmitAnswer with calculated answer');
      onSubmitAnswer(answerValue);
    } else {
      console.warn('🎯 Mobile Matching Question: onSubmitAnswer not available - API call will not be made');
    }
  };

  if (!pairs || pairs.length === 0) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <Text style={[styles.unsupportedText, { color: currentColors.muted }]}>
          No matching pairs available for this question
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.matchingContainer} showsVerticalScrollIndicator={false}>
      <View style={styles.matchingInstructions}>
        <Text style={[styles.instructionText, { color: currentColors.muted }]}>
          Tap a term, then tap its matching description to connect them
        </Text>
      </View>

      <View style={styles.matchingGrid}>
        {/* Terms Column */}
        <View style={styles.matchingColumn}>
          <Text style={[styles.columnTitle, { color: currentColors.foreground }]}>Terms</Text>
          {pairs.map((pair, termIndex) => {
            const isSelected = selectedTerm === termIndex;
            const isMatched = matches[termIndex] !== undefined;
            const isCorrect = showResults && isMatched &&
              shuffledDescriptions[matches[termIndex]]?.originalIndex === termIndex;

            return (
              <TouchableOpacity
                key={`term-${termIndex}`}
                onPress={() => handleTermClick(termIndex)}
                style={[
                  styles.matchingItem,
                  styles.termItem,
                  {
                    backgroundColor: isSelected
                      ? '#dbeafe'
                      : isMatched
                        ? showResults
                          ? isCorrect
                            ? '#dcfce7'
                            : '#fef2f2'
                          : '#f3e8ff'
                        : '#eff6ff',
                    borderColor: isSelected
                      ? '#3b82f6'
                      : isMatched
                        ? showResults
                          ? isCorrect
                            ? '#16a34a'
                            : '#dc2626'
                          : '#8b5cf6'
                        : '#93c5fd',
                  }
                ]}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.matchingItemText,
                  {
                    color: isSelected
                      ? '#1e40af'
                      : isMatched
                        ? showResults
                          ? isCorrect
                            ? '#15803d'
                            : '#b91c1c'
                          : '#7c3aed'
                        : '#1e40af',
                    fontWeight: isSelected || isMatched ? '600' : '500',
                  }
                ]}>
                  {pair.term}
                </Text>
                {isMatched && !showResults && (
                  <TouchableOpacity
                    onPress={() => removeMatch(termIndex)}
                    style={styles.removeMatchButton}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="close" size={12} color="#7c3aed" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Descriptions Column */}
        <View style={styles.matchingColumn}>
          <Text style={[styles.columnTitle, { color: currentColors.foreground }]}>Descriptions</Text>
          {shuffledDescriptions.map((item, shuffledIndex) => {
            const isSelected = selectedDescription === shuffledIndex;
            const isMatched = Object.values(matches).includes(shuffledIndex);
            const matchedTermIndex = Object.keys(matches).find(
              termIndex => matches[parseInt(termIndex)] === shuffledIndex
            );
            const isCorrect = showResults && isMatched &&
              item.originalIndex === parseInt(matchedTermIndex || '-1');

            return (
              <TouchableOpacity
                key={`desc-${shuffledIndex}`}
                onPress={() => handleDescriptionClick(shuffledIndex)}
                style={[
                  styles.matchingItem,
                  styles.descriptionItem,
                  {
                    backgroundColor: isSelected
                      ? '#dcfce7'
                      : isMatched
                        ? showResults
                          ? isCorrect
                            ? '#dcfce7'
                            : '#fef2f2'
                          : '#f3e8ff'
                        : '#f0fdf4',
                    borderColor: isSelected
                      ? '#16a34a'
                      : isMatched
                        ? showResults
                          ? isCorrect
                            ? '#16a34a'
                            : '#dc2626'
                          : '#8b5cf6'
                        : '#86efac',
                  }
                ]}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.matchingItemText,
                  {
                    color: isSelected
                      ? '#15803d'
                      : isMatched
                        ? showResults
                          ? isCorrect
                            ? '#15803d'
                            : '#b91c1c'
                          : '#7c3aed'
                        : '#15803d',
                    fontWeight: isSelected || isMatched ? '600' : '500',
                  }
                ]}>
                  {item.description}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Submit Button */}
      {isComplete && !hasAnswered && (
        <View style={styles.submitContainer}>
          <TouchableOpacity
            onPress={submitAnswer}
            disabled={hasAnswered || currentAttempt > maxAttempts}
            style={[
              styles.submitButton,
              {
                backgroundColor: '#14b8a6',
                opacity: (hasAnswered || currentAttempt > maxAttempts) ? 0.5 : 1
              }
            ]}
            activeOpacity={0.8}
          >
            <Text style={styles.submitButtonText}>Submit Matches</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Instructions */}
      {!isComplete && !hasAnswered && (
        <View style={styles.matchingStatus}>
          <Text style={[styles.statusText, { color: currentColors.muted }]}>
            {selectedTerm !== null
              ? "Tap a description to match"
              : "Tap a term to start matching"
            }
          </Text>
          <Text style={[styles.progressText, { color: currentColors.muted }]}>
            Matched: {Object.keys(matches).length} / {pairs.length}
          </Text>
        </View>
      )}

      {/* Results */}
      {showResults && (
        <View style={[styles.resultsContainer, { backgroundColor: currentColors.mutedLight }]}>
          <Text style={[styles.resultsTitle, { color: currentColors.foreground }]}>
            Results:
          </Text>
          {pairs.map((pair, termIndex) => {
            const matchedDescIndex = matches[termIndex];
            const isCorrect = matchedDescIndex !== undefined &&
              shuffledDescriptions[matchedDescIndex]?.originalIndex === termIndex;

            return (
              <View key={`result-${termIndex}`} style={styles.resultItem}>
                <Text style={[
                  styles.resultText,
                  { color: isCorrect ? '#15803d' : '#b91c1c' }
                ]}>
                  {isCorrect ? '✓' : '✗'} {pair.term} → {pair.description}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

// Default export for better module resolution
export default QuestionContentRenderer;

const { width: screenWidth } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    shadowOpacity: 0,
    elevation: 0,
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  // Multiple Choice & True/False
  optionsContainer: {
    gap: 14, // Increased gap between options for better spacing
  },
  trueFalseContainer: {
    gap: 14, // Increased gap between options for better spacing
  },
  optionButton: {
    borderRadius: 12,
    padding: 12, // Increased padding for better touch target and spacing
    backgroundColor: '#ffffff',
    ...Shadows.sm,
  },
  trueFalseButton: {
    borderRadius: 12,
    padding: 12, // Increased padding for better touch target and spacing
    backgroundColor: '#ffffff',
    ...Shadows.sm,
    alignItems: 'center',
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  radioButtonInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'white',
  },
  optionText: {
    fontSize: 14,
    flex: 1,
  },
  trueFalseText: {
    fontSize: 16,
    fontWeight: '500',
  },

  // Fill in Blank
  textInput: {
    borderRadius: 12,
    padding: 16, // Increased padding to match option buttons
    fontSize: 14,
    ...Shadows.sm,
    minHeight: 52, // Slightly increased height for better proportion
  },

  // Submit Button
  submitContainer: {
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 0,
    borderTopWidth: 0,
    borderTopColor: 'transparent',
  },
  submitButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    ...Shadows.sm,
  },
  submitButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },

  // Flashcard
  flashcardContainer: {
    borderRadius: 16,
    ...Shadows.lg,
    padding: 24,
    minHeight: 160,
    justifyContent: 'center',
    alignItems: 'center',
  },
  flashcardContent: {
    alignItems: 'center',
  },
  flashcardText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  showAnswerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  showAnswerButtonText: {
    fontSize: 13,
    fontWeight: '500',
  },
  flashcardActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  flashcardActionButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    ...Shadows.lg,
  },
  didntRememberButton: {
    backgroundColor: '#e11d48',
  },
  rememberedButton: {
    backgroundColor: '#059669',
  },
  flashcardActionButtonText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '600',
  },

  // Matching
  matchingContainer: {
    flex: 1,
  },
  matchingInstructions: {
    alignItems: 'center',
    marginBottom: 12,
  },
  instructionText: {
    fontSize: 11,
    textAlign: 'center',
  },
  matchingGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  matchingColumn: {
    flex: 1,
    gap: 6,
  },
  columnTitle: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 6,
  },
  matchingItem: {
    borderRadius: 8,
    padding: 10,
    ...Shadows.sm,
    position: 'relative',
  },
  termItem: {
    // Additional styles for terms if needed
  },
  descriptionItem: {
    // Additional styles for descriptions if needed
  },
  matchingItemText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
  removeMatchButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    padding: 4,
  },
  matchingStatus: {
    alignItems: 'center',
    marginTop: 12,
  },
  statusText: {
    fontSize: 11,
    textAlign: 'center',
    marginBottom: 3,
  },
  progressText: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },

  // Results
  resultsContainer: {
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  resultsTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
    textAlign: 'center',
  },
  resultItem: {
    marginBottom: 3,
  },
  resultText: {
    fontSize: 11,
    textAlign: 'center',
  },

  // Unsupported
  unsupportedText: {
    fontSize: 14,
    textAlign: 'center',
  },
});