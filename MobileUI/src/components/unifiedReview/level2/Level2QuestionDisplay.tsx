import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, BorderRadius, Typography, Shadows } from '@/src/constants';
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { ReviewQuestion } from '@/src/types/unifiedReviewSession';
import { Level2ContentPreview } from './Level2ContentPreview';

// Level 2 Constants
const LEVEL2_CONSTANTS = {
  MIN_WORDS: 0, // No minimum word requirement for Level 2
  MAX_CHARACTERS: 1000,
  RECOMMENDED_WORDS: 50, // Recommended words for better responses
  PASSING_SCORE: 70,
  EXCELLENT_SCORE: 90,
  RESPONSE_TIME_WARNING_MS: 300000, // 5 minutes
};

// Enhanced validation function
function validateLevel2Response(text: string) {
  const errors: string[] = [];
  const warnings: string[] = [];

  const wordCount = text.trim().split(/\s+/).filter(word => word.length > 0).length;
  const characterCount = text.length;

  // Required validations
  if (!text.trim()) {
    errors.push('Response cannot be empty');
  }

  // Only check minimum words if MIN_WORDS > 0
  if (LEVEL2_CONSTANTS.MIN_WORDS > 0 && wordCount < LEVEL2_CONSTANTS.MIN_WORDS) {
    errors.push(`Response must be at least ${LEVEL2_CONSTANTS.MIN_WORDS} words (currently ${wordCount})`);
  }

  // Character limit check
  if (characterCount > LEVEL2_CONSTANTS.MAX_CHARACTERS) {
    errors.push(`Response is too long. Maximum ${LEVEL2_CONSTANTS.MAX_CHARACTERS} characters allowed.`);
  }

  // Warnings - only show if we have some content
  if (wordCount > 0 && wordCount < LEVEL2_CONSTANTS.RECOMMENDED_WORDS) {
    warnings.push(`Consider adding more detail. Recommended: ${LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ words`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    wordCount,
    characterCount,
  };
}

interface Level2QuestionDisplayProps {
  question: ReviewQuestion;
  currentAtom: any;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  onSubmitAnswer: () => void;
  isSubmitting: boolean;
  showContentPreview: boolean;
  contentPreviewTimeLeft: number;
  canStartTyping: boolean;
  previewPhase: 'showing' | 'waiting' | 'ready';
}

export function Level2QuestionDisplay({
  question,
  currentAtom,
  userAnswer,
  onAnswerChange,
  onSubmitAnswer,
  isSubmitting,
  showContentPreview,
  contentPreviewTimeLeft,
  canStartTyping,
  previewPhase,
}: Level2QuestionDisplayProps) {
  const [validation, setValidation] = useState(validateLevel2Response(''));
  const [showValidation, setShowValidation] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);

  // Update validation when answer changes
  useEffect(() => {
    const newValidation = validateLevel2Response(userAnswer);
    setValidation(newValidation);
    setShowValidation(userAnswer.length > 0);
  }, [userAnswer]);

  // Set start time when user begins typing
  useEffect(() => {
    if (userAnswer.length > 0 && !startTime) {
      setStartTime(Date.now());
    }
  }, [userAnswer, startTime]);

  const handleSubmit = () => {
    if (validation.isValid && !isSubmitting) {
      onSubmitAnswer();
    }
  };

  const getWordCountColor = () => {
    return currentColors.primary;
  };

  const showHorizontalLayout = canStartTyping && previewPhase === 'ready';

  // Show content preview during preview/wait phases
  if (showContentPreview) {
    return (
      <Level2ContentPreview
        content={currentAtom?.content || ''}
        title={currentAtom?.title || 'Content'}
        showContent={previewPhase === 'showing'}
        timeLeft={contentPreviewTimeLeft}
        phase={previewPhase}
        config={{
          previewDurationSeconds: 9,
          waitDurationSeconds: 3,
          showProgressBar: true, // Enable progress bar
          allowSkipPreview: false,
          allowSkipWait: false,
        }}
      />
    );
  }

  // Show warning if no content is available
  if (!currentAtom?.content || currentAtom.content.trim().length === 0) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.warningContainer}>
          <ThemedText style={styles.warningIcon}>⚠️</ThemedText>
                     <ThemedText style={styles.warningTitle}>Content Loading Issue</ThemedText>
           <ThemedText style={styles.warningMessage}>
             No content available. This might be a data loading issue.
           </ThemedText>
          <View style={styles.debugInfo}>
            <ThemedText style={styles.debugText}>
              Current Atom Content: {currentAtom?.content ? 'Available' : 'Missing'}
            </ThemedText>
            <ThemedText style={styles.debugText}>
              Question ID: {question.questionId || 'Unknown'}
            </ThemedText>
          </View>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      {showHorizontalLayout ? (
        <ScrollView
          style={styles.scrollContainer}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Task Header Card */}
          <View style={styles.taskCard}>
            <View style={styles.taskHeader}>
              <View style={styles.taskIconContainer}>
                                 <MaterialCommunityIcons name="lightbulb-on" size={14} color="white" />
              </View>
                             <View style={styles.taskTitleContainer}>
                 <ThemedText style={styles.taskTitle}>Level 2 Challenge</ThemedText>
               </View>
            </View>
                         <ThemedText style={styles.taskDescription}>
               Express what you learned in your own words. Focus on key concepts.
             </ThemedText>
          </View>

          {/* Response Input Card */}
          <View style={styles.responseCard}>
            <View style={styles.responseHeader}>
              <View style={styles.responseHeaderLeft}>
                <View style={styles.responseIcon}>
                  <Ionicons name="create-outline" size={16} color={currentColors.primary} />
                </View>
                <ThemedText style={styles.responseTitle}>Your Response</ThemedText>
              </View>
              <View style={styles.responseStats}>
                <View style={[styles.wordCountBadge, { backgroundColor: getWordCountColor() + '20' }]}>
                  <ThemedText style={[styles.wordCountText, { color: getWordCountColor() }]}>
                    {validation.wordCount}w
                  </ThemedText>
                </View>
              </View>
            </View>

            {/* Text Input */}
            <View style={styles.inputContainer}>
                             <TextInput
                 value={userAnswer}
                 onChangeText={onAnswerChange}
                 editable={!isSubmitting}
                                  placeholder="Share what you learned. Explain key concepts in your own words..."
                 placeholderTextColor={currentColors.muted}
                 multiline
                 textAlignVertical="top"
                 style={[
                   styles.textInput,
                   {
                     backgroundColor: isSubmitting ? currentColors.backgroundSecondary : 'white',
                     borderColor: isSubmitting
                       ? currentColors.border
                       : userAnswer.length > 0
                         ? currentColors.primary
                         : currentColors.border,
                     color: isSubmitting ? currentColors.muted : currentColors.text,
                     fontStyle: userAnswer.length > 0 ? 'normal' : 'italic',
                   }
                 ]}
               />

              
            </View>

                                       
            </View>

            {/* Submit Button - Outside Response Card */}
            <TouchableOpacity
              style={[
                styles.submitButton,
                {
                  backgroundColor: validation.isValid && !isSubmitting
                    ? currentColors.primary
                    : currentColors.border,
                }
              ]}
              onPress={handleSubmit}
              disabled={!validation.isValid || isSubmitting}
            >
              {isSubmitting ? (
                <View style={styles.submitButtonContent}>
                  <ActivityIndicator size="small" color="white" />
                  <ThemedText style={[styles.submitButtonText, { color: 'white' }]}>
                    Evaluating Response...
                  </ThemedText>
                </View>
              ) : (
                <View style={styles.submitButtonContent}>
                  <Ionicons name="send" size={14} color="white" />
                  <ThemedText style={[styles.submitButtonText, { color: 'white' }]}>
                    Submit Response
                  </ThemedText>
                </View>
              )}
            </TouchableOpacity>
        </ScrollView>
      ) : previewPhase === 'waiting' ? (
        <Level2ContentPreview
          content={currentAtom?.content || ''}
          title={currentAtom?.title || 'Content'}
          showContent={false}
          timeLeft={contentPreviewTimeLeft}
          phase="waiting"
          config={{
            previewDurationSeconds: 9,
            waitDurationSeconds: 3,
            showProgressBar: true,
            allowSkipPreview: false,
            allowSkipWait: false,
          }}
        />
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },

  // Warning Container (keeping original for error states)
  warningContainer: {
    backgroundColor: currentColors.warningLight,
    borderColor: currentColors.warning,
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: 24,
    alignItems: 'center',
    margin: 16,
    ...Shadows.sm,
  },
  warningIcon: {
    fontSize: Typography.fontSize['2xl'],
    marginBottom: 8,
  },
  warningTitle: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.warning,
    marginBottom: 8,
    textAlign: 'center',
  },
     warningMessage: {
     fontSize: Typography.fontSize.sm,
     color: currentColors.warning,
     textAlign: 'center',
     marginBottom: 16,
     lineHeight: Typography.fontSize.sm * Typography.lineHeight.normal,
   },
  debugInfo: {
    gap: 4,
  },
  debugText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.warning,
    textAlign: 'center',
  },

  // New Mobile-First Layout
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 2,
    gap: 20,
    paddingBottom: 12,
  },

  // Task Card - Clean and Professional
  taskCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: currentColors.primary + '30',
    overflow: 'hidden',
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    backgroundColor: currentColors.warningLight,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.warning + '20',
  },
  taskIconContainer: {
    width: 24,
    height: 24,
    backgroundColor: currentColors.warning,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  taskTitleContainer: {
    flex: 1,
  },
  taskTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.warning,
    marginBottom: 2,
  },
  taskSubtitle: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.primary,
    opacity: 0.8,
  },
  taskDescription: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.warning,
    lineHeight: Typography.fontSize.sm * Typography.lineHeight.relaxed,
    padding: 6,
    backgroundColor: 'white',
  },

  // Response Card - Clean Input Design
  responseCard: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: currentColors.border,
    overflow: 'hidden',
  },
  responseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 6,
    backgroundColor: currentColors.backgroundSecondary,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  responseHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  responseIcon: {
    width: 24,
    height: 24,
    backgroundColor: currentColors.primaryLight,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  responseTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.primary,
  },
  responseStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  wordCountText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.medium,
  },

  // Input Container - Modern Design
  inputContainer: {
    padding: 6,
    position: 'relative',
  },
  textInput: {
    minHeight: 300,
    maxHeight: 500,
    borderWidth: 0,
    borderRadius: BorderRadius.lg,
    padding: 6,
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.normal,
    lineHeight: Typography.fontSize.sm * Typography.lineHeight.normal,
    textAlignVertical: 'top',
  },


  

  // Submit Button - Modern and Accessible
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 24,
    marginTop: 0,
    marginBottom: 8,
    paddingVertical: 8,
    paddingHorizontal: 32,
    borderRadius: BorderRadius.lg,
    alignSelf: 'center',
  },
  submitButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  submitButtonText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
  },
});
