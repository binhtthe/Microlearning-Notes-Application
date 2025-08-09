import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { QuestionType } from '@/src/types/unifiedReviewSession';
import { questionTypeOptions } from '@/src/utils/unifiedReviewUtils';

interface QuestionTypeSidebarProps {
  selectedQuestionType: QuestionType | null;
  questionTypesLocked: boolean;
  currentAttempt: number;
  maxAttempts: number;
  sidebarWidth?: number;
  hasAnswered?: boolean;
  feedback?: unknown;
  onQuestionTypeSelect: (questionType: QuestionType) => void;
}

export function QuestionTypeSidebar({
  selectedQuestionType,
  questionTypesLocked,
  currentAttempt,
  maxAttempts,
  sidebarWidth,
  hasAnswered = false,
  feedback = null,
  onQuestionTypeSelect
}: QuestionTypeSidebarProps) {
  const screenWidth = Dimensions.get('window').width;
  const calculatedWidth = sidebarWidth || Math.min(screenWidth * 0.35, 320);

  return (
    <View
      style={[
        styles.container,
        {
          width: calculatedWidth,
          backgroundColor: currentColors.card,
        }
      ]}
    >
      {/* Sidebar Header */}
      <View style={[styles.header, { borderBottomColor: currentColors.border }]}>
        <Text style={[styles.headerTitle, { color: currentColors.foreground }]}>
          Question Types
        </Text>
        {currentAttempt > maxAttempts ? (
          <Text style={[styles.headerSubtitle, styles.errorText]}>
            Maximum attempts reached. Please choose an option below.
          </Text>
        ) : hasAnswered && feedback && !(feedback as { isCorrect?: boolean }).isCorrect && currentAttempt <= maxAttempts ? (
          <Text style={[styles.headerSubtitle, styles.warningText]}>
            Choose a question type to try again
          </Text>
        ) : (
          <Text style={[styles.headerSubtitle, { color: currentColors.muted }]}>
            Choose your preferred learning format
          </Text>
        )}
      </View>

      {/* Question Type Cards */}
      <ScrollView
        style={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {questionTypeOptions.map((option) => {
          const isSelected = selectedQuestionType === option.id;
          const isLocked = questionTypesLocked && !isSelected;

          return (
            <TouchableOpacity
              key={option.id}
              onPress={() => {
                console.log('🔘 Mobile: Button clicked for question type:', option.id);
                console.log('🔒 Mobile: isLocked:', isLocked);
                console.log('🔒 Mobile: questionTypesLocked:', questionTypesLocked);
                console.log('🔒 Mobile: isSelected:', isSelected);

                if (!isLocked) {
                  console.log('✅ Mobile: Calling handleQuestionTypeSelect for:', option.id);
                  onQuestionTypeSelect(option.id);
                } else {
                  console.log('❌ Mobile: Button is locked, not calling handleQuestionTypeSelect');
                }
              }}
              disabled={isLocked}
              style={[
                styles.questionTypeButton,
                {
                  backgroundColor: isSelected
                    ? '#eff6ff'
                    : isLocked
                    ? currentColors.mutedLight
                    : currentColors.card,
                  borderColor: isSelected ? '#3b82f6' : currentColors.border,
                  opacity: isLocked ? 0.4 : 1,
                }
              ]}
              activeOpacity={0.8}
            >
              <View style={styles.questionTypeContent}>
                <View style={styles.iconContainer}>
                  <Ionicons
                    name={option.icon as any}
                    size={16}
                    color={isLocked ? currentColors.muted : '#3b82f6'}
                  />
                </View>
                <View style={styles.textContainer}>
                  <Text style={[
                    styles.questionTypeName,
                    {
                      color: isLocked ? currentColors.muted : currentColors.foreground,
                    }
                  ]}>
                    {option.name}
                  </Text>
                  <Text style={[
                    styles.questionTypeDescription,
                    {
                      color: isLocked ? currentColors.muted : currentColors.muted,
                    }
                  ]}>
                    {option.description}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        {/* Attempt indicator - show if user has made attempts and hasn't answered correctly yet, or when resuming with previous attempts */}
        {currentAttempt > 1 && !(hasAnswered && feedback && (feedback as { isCorrect?: boolean }).isCorrect) && (
          <View style={[
            styles.attemptIndicator,
            {
              backgroundColor: currentAttempt > maxAttempts ? '#fef2f2' : '#fff7ed',
              borderColor: currentAttempt > maxAttempts ? '#fecaca' : '#fed7aa',
            }
          ]}>
            <View style={styles.attemptContent}>
              <View style={[
                styles.attemptBadge,
                {
                  backgroundColor: currentAttempt > maxAttempts ? '#ef4444' : '#f97316',
                }
              ]}>
                <Text style={styles.attemptBadgeText}>
                  {Math.min(currentAttempt, maxAttempts)}
                </Text>
              </View>
              <View style={styles.attemptTextContainer}>
                <Text style={[
                  styles.attemptTitle,
                  {
                    color: currentAttempt > maxAttempts ? '#b91c1c' : '#c2410c',
                  }
                ]}>
                  {currentAttempt > maxAttempts ? 'Max Attempts Reached' : 'Retry Attempt'}
                </Text>
                <Text style={[
                  styles.attemptSubtitle,
                  {
                    color: currentAttempt > maxAttempts ? '#dc2626' : '#ea580c',
                  }
                ]}>
                  {currentAttempt > maxAttempts
                    ? `Used all ${maxAttempts} attempts`
                    : `Attempt ${currentAttempt} of ${maxAttempts}`
                  }
                </Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: BorderRadius.lg,
    ...Shadows.sm,
    alignSelf: 'flex-start',
    minHeight: '60%',
    overflow: 'hidden',
  },

  // Header
  header: {
    padding: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  errorText: {
    color: '#dc2626',
    fontWeight: '500',
  },
  warningText: {
    color: '#ea580c',
    fontWeight: '500',
  },

  // Scroll container
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 8,
    paddingBottom: 8,
    gap: 4,
  },

  // Question type buttons
  questionTypeButton: {
    borderWidth: 2,
    borderRadius: BorderRadius.md,
    padding: 12,
    marginBottom: 4,
    ...Shadows.sm,
  },
  questionTypeContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconContainer: {
    marginRight: 12,
    marginTop: 2,
  },
  textContainer: {
    flex: 1,
  },
  questionTypeName: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  questionTypeDescription: {
    fontSize: 12,
    lineHeight: 16,
  },

  // Attempt indicator
  attemptIndicator: {
    marginTop: 12,
    padding: 12,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
  },
  attemptContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  attemptBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  attemptBadgeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  attemptTextContainer: {
    flex: 1,
  },
  attemptTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  attemptSubtitle: {
    fontSize: 12,
  },
});