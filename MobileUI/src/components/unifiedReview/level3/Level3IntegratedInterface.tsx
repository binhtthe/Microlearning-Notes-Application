import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { SimplifiedLevel3Display } from './SimplifiedLevel3Display';
import { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
import { Level3DifficultySelection } from './Level3DifficultySelection';

// UnifiedQuestionData interface (matching web version)
interface UnifiedQuestionData {
  questionId: string;
  atomId: string;
  level: number;
  questionType: string;
  question?: string;
  text?: string;
  options?: string[];
  correctAnswer?: string;
  hints?: string[];
  hint?: string;
  guidance?: string;
  front?: string;
  back?: string;
  pairs?: Array<{ term: string; description: string }>;
  noteParagraph?: string;
  keyConcepts?: string[];
  scenario?: string;
  task?: string;
  constraints?: string[];
  expectedOutput?: string;
  evaluationCriteria?: Array<{
    criterion: string;
    description: string;
    maxPoints: number;
    weight: number;
  }>;
  primaryQuestion?: string;
  aiThinking?: string;
  approachReasoning?: string;
  deepeningQuestions?: string[];
  successIndicators?: string;
  challengeLevel?: string;
  difficultyLevel?: string;
  metadata?: Record<string, any>;
}

// UnifiedEvaluationResult interface (matching web version)
interface UnifiedEvaluationResult {
  isCorrect: boolean;
  score: number;
  level: number;
  evaluationLevel: string;
  feedback: string;
  detailedFeedback?: string;
  explanation?: string;
  correctAnswer?: string;
  nextAction: string;
  reviewIntervalDays: number;
  responseTimeMs?: number;
  shouldRetry?: boolean;
  shouldProgress?: boolean;
  hasAchievedMastery?: boolean;
  strengths?: string[];
  areasForImprovement?: string[];
  nextSteps?: string[];
  // Level 3 specific fields
  correctAspects?: string[];
  incorrectAspects?: string[];
  missingAspects?: string[];
  knowledgeGaps?: string[];
  improvements?: string[];
  teacherComment?: string;
  conceptualUnderstanding?: number;
  appliedThinking?: number;
  depthAndQuality?: number;
  communication?: number;
  evaluationReasoning?: string;
  studyRecommendations?: string[];
  conceptsToReview?: string[];
  practiceActivities?: string[];
}

interface Level3IntegratedInterfaceProps {
  // State
  currentAtom: { title?: string } | null;
  currentQuestion: UnifiedQuestionData | null;
  userAnswer: string;
  hasAnswered: boolean;
  feedback: UnifiedEvaluationResult | null;
  showFeedback: boolean;
  isSubmitting: boolean;
  isSwappingQuestion?: boolean;
  questionSwapCount?: number;
  selectedDifficulty?: 'easy' | 'medium' | 'hard' | null;
  showDifficultySelection: boolean;
  isLoading: boolean;

  // Actions
  onDifficultySelect: (difficulty: 'easy' | 'medium' | 'hard') => void;
  onAnswerChange: (answer: string) => void;
  onSubmitAnswer: () => void;
  onSwapQuestion?: () => void;
  onContinueAfterFeedback: () => void;
}

const difficultyOptions = [
  {
    value: 'easy' as const,
    label: 'Easy',
    title: 'Guided Application',
    description: 'Straightforward scenarios with clear structure and guidance',
    details: 'Step-by-step approach with helpful hints and examples',
    timeEstimate: '10-15 min',
    icon: 'brain' as const,
    iconLibrary: 'MaterialCommunityIcons' as const,
    colors: {
      gradient: ['#10b981', '#059669'],
      background: '#ecfdf5',
      border: '#bbf7d0',
      text: '#065f46',
      icon: '#059669',
      iconBg: '#d1fae5',
    },
    complexity: 'Low',
    features: ['Clear guidance', 'Structured approach', 'Helpful examples']
  },
  {
    value: 'medium' as const,
    label: 'Medium',
    title: 'Analytical Challenge',
    description: 'Balanced complexity requiring critical thinking and analysis',
    details: 'Real-world problems with moderate constraints and variables',
    timeEstimate: '15-20 min',
    icon: 'target' as const,
    iconLibrary: 'MaterialCommunityIcons' as const,
    colors: {
      gradient: ['#8b5cf6', '#6366f1'],
      background: '#f5f3ff',
      border: '#c4b5fd',
      text: '#5b21b6',
      icon: '#7c3aed',
      iconBg: '#e9d5ff',
    },
    complexity: 'Moderate',
    features: ['Critical thinking', 'Multiple factors', 'Practical constraints']
  },
  {
    value: 'hard' as const,
    label: 'Hard',
    title: 'Expert Application',
    description: 'Complex multi-faceted scenarios requiring advanced analysis',
    details: 'Professional-level challenges with multiple variables and trade-offs',
    timeEstimate: '20-30 min',
    icon: 'flash' as const,
    iconLibrary: 'Ionicons' as const,
    colors: {
      gradient: ['#ef4444', '#f43f5e'],
      background: '#fef2f2',
      border: '#fecaca',
      text: '#991b1b',
      icon: '#dc2626',
      iconBg: '#fee2e2',
    },
    complexity: 'High',
    features: ['Advanced analysis', 'Multiple variables', 'Strategic thinking']
  }
];

export function Level3IntegratedInterface({
  currentAtom,
  currentQuestion,
  userAnswer,
  hasAnswered,
  feedback,
  showFeedback,
  isSubmitting,
  isSwappingQuestion,
  questionSwapCount,
  selectedDifficulty,
  showDifficultySelection,
  isLoading,
  onDifficultySelect,
  onAnswerChange,
  onSubmitAnswer,
  onSwapQuestion,
  onContinueAfterFeedback
}: Level3IntegratedInterfaceProps) {

  // Rotation animation for loading icon
  const rotationValue = useRef(new Animated.Value(0)).current;

  // Start rotation animation when loading
  useEffect(() => {
    if (isLoading || isSwappingQuestion) {
      const startRotation = () => {
        rotationValue.setValue(0);
        Animated.loop(
          Animated.timing(rotationValue, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          })
        ).start();
      };
      startRotation();
    } else {
      rotationValue.stopAnimation();
    }
  }, [isLoading, isSwappingQuestion, rotationValue]);

  // Use difficulty from question if selectedDifficulty is not set but we have a question (resume scenario)
  // Priority: selectedDifficulty > question.difficultyLevel > null
  const effectiveDifficulty = selectedDifficulty || (currentQuestion?.difficultyLevel as 'easy' | 'medium' | 'hard' | null) || null;

  // Debug logging for pause/resume issue
  React.useEffect(() => {
    console.log('🎯 Level3IntegratedInterface state:', {
      selectedDifficulty,
      showDifficultySelection,
      hasCurrentQuestion: !!currentQuestion,
      questionId: currentQuestion?.questionId,
      questionDifficultyLevel: currentQuestion?.difficultyLevel,
      effectiveDifficulty,
      shouldShowFullDifficultySelection: (!selectedDifficulty && !currentQuestion),
      shouldShowSplitScreen: (selectedDifficulty || currentQuestion)
    });
  }, [selectedDifficulty, showDifficultySelection, currentQuestion, effectiveDifficulty]);

  // Render icon helper function
  const renderIcon = (option: typeof difficultyOptions[0], size: number = 24) => {
    if (option.iconLibrary === 'MaterialCommunityIcons') {
      return (
        <MaterialCommunityIcons
          name={option.icon as any}
          size={size}
          color={option.colors.icon}
        />
      );
    } else {
      return (
        <Ionicons
          name={option.icon as any}
          size={size}
          color={option.colors.icon}
        />
      );
    }
  };

  // Render compact difficulty selection for mobile
  const renderCompactDifficultySelection = () => {
    return (
      <View style={styles.compactDifficultyContainer}>
        <View style={styles.compactDifficultyHeader}>
          <MaterialCommunityIcons name="target" size={20} color="#7c3aed" />
          <Text style={styles.compactDifficultyTitle}>Challenge Difficulty</Text>
        </View>
        <Text style={styles.compactDifficultySubtitle}>Select complexity level</Text>

        {/* Horizontal Stepped Difficulty Selection */}
        <View style={styles.steppedDifficultyContainer}>
          {/* Progress Line */}
          <View style={styles.progressLineContainer}>
            <View style={[
              styles.progressLine,
              {
                backgroundColor: effectiveDifficulty === 'easy'
                  ? '#e5e7eb'
                  : effectiveDifficulty === 'medium' || effectiveDifficulty === 'hard'
                    ? '#10b981'
                    : '#e5e7eb'
              }
            ]} />
            <View style={[
              styles.progressLine,
              {
                backgroundColor: effectiveDifficulty === 'hard'
                  ? '#7c3aed'
                  : effectiveDifficulty === 'medium'
                    ? '#e5e7eb'
                    : '#e5e7eb'
              }
            ]} />
          </View>

          {/* Difficulty Steps */}
          <View style={styles.difficultySteps}>
            {difficultyOptions.map((option, index) => {
              const isSelected = effectiveDifficulty === option.value;
              const isSwapLimitReached = (questionSwapCount || 0) >= 3;
              const isDisabled = isLoading || isSwappingQuestion || (isSwapLimitReached && !isSelected);

              return (
                <View key={option.value} style={styles.difficultyStep}>
                  <TouchableOpacity
                    onPress={() => {
                      // Allow selection if: no question exists OR swap limit not reached
                      if (!currentQuestion || (questionSwapCount || 0) < 3) {
                        onDifficultySelect(option.value);
                      }
                    }}
                    disabled={isDisabled}
                    style={[
                      styles.stepButton,
                      {
                        backgroundColor: isSelected
                          ? option.colors.gradient[0]
                          : isDisabled
                            ? '#e5e7eb'
                            : '#f3f4f6',
                        borderColor: isSelected
                          ? 'white'
                          : isDisabled
                            ? '#d1d5db'
                            : '#d1d5db',
                      }
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text style={[
                      styles.stepButtonText,
                      {
                        color: isSelected
                          ? 'white'
                          : isDisabled
                            ? '#9ca3af'
                            : '#6b7280',
                      }
                    ]}>
                      {index + 1}
                    </Text>
                  </TouchableOpacity>
                  <Text style={[
                    styles.stepLabel,
                    {
                      color: isSelected
                        ? option.colors.text
                        : isDisabled
                          ? '#9ca3af'
                          : '#6b7280',
                      fontWeight: isSelected ? 'bold' : '500',
                    }
                  ]}>
                    {option.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Selected Difficulty Details */}
        {effectiveDifficulty && (
          <View style={[
            styles.selectedDifficultyCard,
            {
              backgroundColor: difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.colors.background,
              borderColor: difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.colors.border,
            }
          ]}>
            <View style={styles.selectedDifficultyContent}>
              <View style={[
                styles.selectedDifficultyIcon,
                {
                  backgroundColor: difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.colors.iconBg,
                }
              ]}>
                {renderIcon(difficultyOptions.find(opt => opt.value === effectiveDifficulty)!, 16)}
              </View>
              <View style={styles.selectedDifficultyText}>
                <Text style={[
                  styles.selectedDifficultyTitle,
                  {
                    color: difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.colors.text,
                  }
                ]}>
                  {difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.title}
                </Text>
                <Text style={[
                  styles.selectedDifficultyDescription,
                  {
                    color: difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.colors.text,
                  }
                ]}>
                  {difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.description}
                </Text>
                <View style={styles.selectedDifficultyTime}>
                  <Ionicons
                    name="time"
                    size={12}
                    color={difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.colors.icon}
                  />
                  <Text style={[
                    styles.selectedDifficultyTimeText,
                    {
                      color: difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.colors.text,
                    }
                  ]}>
                    {difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.timeEstimate}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Question Swap Info */}
        {currentQuestion && (
          <View style={[
            styles.questionSwapCard,
            {
              backgroundColor: (questionSwapCount || 0) >= 3 ? '#fef2f2' : 'white',
              borderColor: (questionSwapCount || 0) >= 3 ? '#fecaca' : '#e5e7eb',
            }
          ]}>
            <View style={styles.questionSwapHeader}>
              <Text style={[
                styles.questionSwapLabel,
                {
                  color: (questionSwapCount || 0) >= 3 ? '#dc2626' : '#6b7280',
                }
              ]}>
                Question swaps:
              </Text>
              <Text style={[
                styles.questionSwapCount,
                {
                  color: (questionSwapCount || 0) >= 3 ? '#b91c1c' : '#7c3aed',
                }
              ]}>
                {(questionSwapCount || 0) < 3 ? 3 - (questionSwapCount || 0) : 0} remaining
              </Text>
            </View>
            <Text style={[
              styles.questionSwapDescription,
              {
                color: (questionSwapCount || 0) >= 3 ? '#dc2626' : '#6b7280',
              }
            ]}>
              {(questionSwapCount || 0) >= 3
                ? 'You have reached the maximum number of swaps for this question.'
                : 'Not satisfied with this question? You can swap it for a new one.'
              }
            </Text>
          </View>
        )}
      </View>
    );
  };

  // Render feedback interface
  const renderFeedbackInterface = () => (
    <View style={styles.feedbackContainer}>
      <Level3FeedbackDisplay
        feedback={feedback!}
        onNext={onContinueAfterFeedback}
        isLoading={isSubmitting}
        showActionButtons={false}
      />
    </View>
  );

  // Render loading state
  const renderLoadingState = () => (
    <View style={styles.loadingContainer}>
      <View style={styles.loadingContent}>
        <View style={styles.loadingIcon}>
          <Animated.View style={{
            transform: [{
              rotate: rotationValue.interpolate({
                inputRange: [0, 1],
                outputRange: ['0deg', '360deg']
              })
            }]
          }}>
            <MaterialCommunityIcons
              name="refresh"
              size={32}
              color="#7c3aed"
            />
          </Animated.View>
        </View>
        <Text style={styles.loadingTitle}>
          {isSwappingQuestion ? 'Generating new question...' : 'Generating challenge question...'}
        </Text>
        <Text style={styles.loadingSubtitle}>
          {isSwappingQuestion
            ? 'Creating a different challenge scenario'
            : 'Creating a practical scenario for you'
          }
        </Text>
      </View>
    </View>
  );

  // Render question placeholder
  const renderQuestionPlaceholder = () => (
    <View style={styles.placeholderContainer}>
      <View style={styles.placeholderContent}>
        <View style={styles.placeholderIcon}>
          <MaterialCommunityIcons name="target" size={24} color="#9ca3af" />
        </View>
        <Text style={styles.placeholderTitle}>Question Generation</Text>
        <Text style={styles.placeholderSubtitle}>
          Your {effectiveDifficulty || 'medium'} difficulty question will appear here once generated.
        </Text>
      </View>
    </View>
  );

  // Main render logic
  return (
    <View style={styles.container}>
      {/* Show feedback in full screen when available */}
      {showFeedback && feedback ? (
        renderFeedbackInterface()
      ) : (
        <View style={styles.mainContent}>
          {/* Show initial full difficulty selection if no difficulty selected AND no current question */}
          {(!selectedDifficulty && !currentQuestion) ? (
            <ScrollView
              style={styles.fullDifficultyContainer}
              contentContainerStyle={styles.fullDifficultyContent}
              showsVerticalScrollIndicator={false}
            >
              <Level3DifficultySelection
                onDifficultySelect={onDifficultySelect}
                isLoading={isLoading}
                atomTitle={currentAtom?.title || 'Unknown Atom'}
              />
            </ScrollView>
          ) : (
            /* Mobile layout: Stacked layout for difficulty selection + question content */
            <ScrollView
              style={styles.stackedContainer}
              contentContainerStyle={styles.stackedContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Compact Difficulty Selection - Hide when loading */}
              {(!isLoading || isSubmitting) && (!isSwappingQuestion || isSubmitting) && (
                <View style={styles.compactDifficultyWrapper}>
                  {renderCompactDifficultySelection()}
                </View>
              )}

              {/* Question Content */}
              <View style={styles.questionContentWrapper}>
                {(isLoading && !isSubmitting) || (isSwappingQuestion && !isSubmitting) ? (
                  renderLoadingState()
                ) : currentQuestion ? (
                  <View style={styles.questionDisplayWrapper}>
                    <SimplifiedLevel3Display
                      question={currentQuestion}
                      userAnswer={userAnswer}
                      onAnswerChange={onAnswerChange}
                      onSubmit={onSubmitAnswer}
                      onSwapQuestion={onSwapQuestion}
                      isSubmitting={isSubmitting}
                      hasAnswered={hasAnswered}
                      isSwappingQuestion={isSwappingQuestion}
                      questionSwapCount={questionSwapCount}
                    />
                  </View>
                ) : (
                  renderQuestionPlaceholder()
                )}
              </View>
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
}

const { height: screenHeight } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  mainContent: {
    flex: 1,
  },

  // Full Difficulty Selection
  fullDifficultyContainer: {
    flex: 1,
  },
  fullDifficultyContent: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    paddingBottom: 24,
  },

  // Stacked Layout (Mobile)
  stackedContainer: {
    flex: 1,
  },
  stackedContent: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 12,
    paddingBottom: 24,
  },
  compactDifficultyWrapper: {
    // Wrapper for compact difficulty selection
  },
  questionContentWrapper: {
    flex: 1,
    minHeight: screenHeight * 0.6, // Ensure minimum height for question content
  },
  questionDisplayWrapper: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
  },

  // Compact Difficulty Selection
  compactDifficultyContainer: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    padding: 16,
  },
  compactDifficultyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  compactDifficultyTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#374151',
    marginLeft: 8,
  },
  compactDifficultySubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 16,
  },

  // Stepped Difficulty
  steppedDifficultyContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  progressLineContainer: {
    position: 'absolute',
    top: 16,
    left: 0,
    right: 0,
    height: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 32,
    zIndex: 0,
  },
  progressLine: {
    flex: 1,
    height: 2,
    marginHorizontal: 16,
  },
  difficultySteps: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    position: 'relative',
    zIndex: 10,
  },
  difficultyStep: {
    alignItems: 'center',
  },
  stepButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepButtonText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  stepLabel: {
    fontSize: 12,
  },

  // Selected Difficulty Details
  selectedDifficultyCard: {
    borderRadius: BorderRadius.lg,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
    ...Shadows.sm,
  },
  selectedDifficultyContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  selectedDifficultyIcon: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    ...Shadows.sm,
  },
  selectedDifficultyText: {
    flex: 1,
  },
  selectedDifficultyTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  selectedDifficultyDescription: {
    fontSize: 12,
    opacity: 0.8,
    marginBottom: 8,
  },
  selectedDifficultyTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  selectedDifficultyTimeText: {
    fontSize: 12,
  },

  // Question Swap Info
  questionSwapCard: {
    borderRadius: BorderRadius.lg,
    padding: 12,
    borderWidth: 1,
  },
  questionSwapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  questionSwapLabel: {
    fontSize: 12,
  },
  questionSwapCount: {
    fontSize: 12,
    fontWeight: '500',
  },
  questionSwapDescription: {
    fontSize: 12,
    lineHeight: 16,
  },

  // Feedback Container
  feedbackContainer: {
    flex: 1,
    backgroundColor: 'white',
  },

  // Loading State
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    borderRadius: BorderRadius.lg,
    padding: 32,
  },
  loadingContent: {
    alignItems: 'center',
  },
  loadingIcon: {
    width: 64,
    height: 64,
    backgroundColor: '#f3e8ff', // purple-50 - lighter purple background
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  loadingTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
    textAlign: 'center',
  },
  loadingSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },

  // Placeholder State
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    padding: 32,
  },
  placeholderContent: {
    alignItems: 'center',
  },
  placeholderIcon: {
    width: 48,
    height: 48,
    backgroundColor: '#f3f4f6',
    borderRadius: BorderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  placeholderTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  placeholderSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
});