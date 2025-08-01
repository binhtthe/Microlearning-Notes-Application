import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { ReviewQuestion } from '@/src/types/unifiedReviewSession';
import { Level2ContentPreview } from './Level2ContentPreview';
import { Level2TypingAnalytics } from './Level2TypingAnalytics';

// Level 2 Constants
const LEVEL2_CONSTANTS = {
  MIN_WORDS: 0, // No minimum word requirement for Level 2
  MAX_CHARACTERS: 1000,
  RECOMMENDED_WORDS: 50, // Reduced recommended words
  PASSING_SCORE: 70,
  EXCELLENT_SCORE: 90,
  RESPONSE_TIME_WARNING_MS: 300000, // 5 minutes
};

// Enhanced keyword extraction function
function extractKeywords(text: string): Array<{word: string, frequency: number, importance: 'high' | 'medium' | 'low'}> {
  if (!text || text.trim().length === 0) return [];

  // Common stop words to filter out
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
    'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those',
    'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them', 'my', 'your',
    'his', 'her', 'its', 'our', 'their', 'also', 'very', 'much', 'more', 'most', 'some', 'any'
  ]);

  // Extract words and calculate frequency
  const words = text.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 2 && !stopWords.has(word));

  const wordFreq = new Map<string, number>();
  words.forEach(word => {
    wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
  });

  // Convert to array and determine importance
  const keywords = Array.from(wordFreq.entries())
    .map(([word, frequency]) => {
      let importance: 'high' | 'medium' | 'low' = 'low';
      if (frequency >= 3 || word.length > 8) importance = 'high';
      else if (frequency >= 2 || word.length > 5) importance = 'medium';

      return { word, frequency, importance };
    })
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 12); // Limit to top 12 keywords

  return keywords;
}

// Content Preview Configuration
interface ContentPreviewConfig {
  previewDurationSeconds: number;
  waitDurationSeconds: number;
  showProgressBar: boolean;
  allowSkipPreview: boolean;
  allowSkipWait: boolean;
}

const DEFAULT_CONTENT_PREVIEW_CONFIG: ContentPreviewConfig = {
  previewDurationSeconds: 8,
  waitDurationSeconds: 3,
  showProgressBar: true,
  allowSkipPreview: false,
  allowSkipWait: false,
};

// Validation helpers
interface Level2ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  wordCount: number;
  characterCount: number;
}

function validateLevel2Response(answer: string): Level2ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const wordCount = answer.trim().split(/\s+/).filter(word => word.length > 0).length;
  const characterCount = answer.length;

  // Required validations
  if (!answer.trim()) {
    errors.push('Response cannot be empty');
  }

  // Only check minimum words if MIN_WORDS > 0
  if (LEVEL2_CONSTANTS.MIN_WORDS > 0 && wordCount < LEVEL2_CONSTANTS.MIN_WORDS) {
    errors.push(`Response must be at least ${LEVEL2_CONSTANTS.MIN_WORDS} words (currently ${wordCount})`);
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
    characterCount
  };
}

interface Level2QuestionDisplayProps {
  question: ReviewQuestion;
  currentAtom: unknown;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  showContentPreview: boolean;
  contentPreviewTimeLeft: number;
  canStartTyping: boolean;
  previewPhase: 'showing' | 'waiting' | 'ready' | 'completed';
  config?: ContentPreviewConfig;
}

export function Level2QuestionDisplay({
  question,
  currentAtom,
  userAnswer,
  onAnswerChange,
  onSubmit,
  isSubmitting,
  showContentPreview,
  contentPreviewTimeLeft,
  previewPhase,
  config = DEFAULT_CONTENT_PREVIEW_CONFIG
}: Level2QuestionDisplayProps) {
  const [validation, setValidation] = useState(validateLevel2Response(''));
  const [showValidation, setShowValidation] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);

  // Enhanced keyword extraction using useMemo for performance
  const extractedKeywords = useMemo(() => extractKeywords(userAnswer), [userAnswer]);

  // Update validation when answer changes
  useEffect(() => {
    const newValidation = validateLevel2Response(userAnswer);
    setValidation(newValidation);
    setShowValidation(userAnswer.length > 0);
  }, [userAnswer]);

  // Track typing start time
  useEffect(() => {
    if (userAnswer.length > 0 && !startTime) {
      setStartTime(Date.now());
    }
  }, [userAnswer, startTime]);

  const handleSubmit = () => {
    const currentValidation = validateLevel2Response(userAnswer);
    if (currentValidation.isValid) {
      onSubmit();
    } else {
      setShowValidation(true);
    }
  };

  const getWordCountColor = () => {
    if (LEVEL2_CONSTANTS.MIN_WORDS > 0 && validation.wordCount < LEVEL2_CONSTANTS.MIN_WORDS) return '#dc2626';
    if (validation.wordCount < LEVEL2_CONSTANTS.RECOMMENDED_WORDS) return '#ea580c';
    return '#16a34a';
  };

  // Determine if we should show the horizontal layout (after preview phase)
  const showHorizontalLayout = previewPhase === 'ready' || previewPhase === 'completed';
  const showContentPreviewSection = previewPhase === 'showing' || previewPhase === 'waiting';

  // During preview phases, show ONLY the content preview component
  if (showContentPreviewSection) {
    const contentToShow = (currentAtom as { content?: string })?.content || question.noteParagraph || '';
    const titleToShow = (currentAtom as { title?: string })?.title || 'Atom Content';

    // Show warning if no content is available
    if (!contentToShow || contentToShow.trim().length === 0) {
      return (
        <View style={styles.container}>
          <View style={styles.warningContainer}>
            <Text style={styles.warningIcon}>⚠️</Text>
            <Text style={styles.warningTitle}>Content Loading Issue</Text>
            <Text style={styles.warningMessage}>
              No content available for Level 2 preview. This might be a data loading issue.
            </Text>
            <View style={styles.debugInfo}>
              <Text style={styles.debugText}>
                Current Atom Content: {(currentAtom as { content?: string })?.content ? 'Available' : 'Missing'}
              </Text>
              <Text style={styles.debugText}>
                Question Note Paragraph: {question.noteParagraph ? 'Available' : 'Missing'}
              </Text>
              <Text style={styles.debugText}>Question ID: {question.questionId}</Text>
              <Text style={styles.debugText}>Atom ID: {(currentAtom as { atomId?: string })?.atomId}</Text>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.container}>
        <Level2ContentPreview
          content={contentToShow}
          title={titleToShow}
          showContent={showContentPreview}
          timeLeft={contentPreviewTimeLeft}
          phase={previewPhase}
          config={config}
        />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Enhanced Horizontal Layout for Answer Phase */}
      {showHorizontalLayout ? (
        <View style={styles.horizontalLayout}>
          {/* Enhanced Sidebar with Multiple Sections */}
          <View style={styles.sidebar}>
            {/* Key Concepts Sidebar - Enhanced Design */}
            {question.keyConcepts && question.keyConcepts.length > 0 && (
              <View style={styles.keyConceptsCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardIconContainer}>
                    <MaterialCommunityIcons name="target" size={16} color="#059669" />
                  </View>
                  <Text style={styles.cardTitle}>Key Concepts</Text>
                </View>
                <View style={styles.keyConceptsList}>
                  {question.keyConcepts.map((concept: string, index: number) => (
                    <View key={index} style={styles.keyConceptItem}>
                      <Text style={styles.keyConceptText}>{concept}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Real-time Keywords Display */}
            {extractedKeywords.length > 0 && (
              <View style={styles.keywordsCard}>
                <View style={styles.cardHeader}>
                  <View style={[styles.cardIconContainer, { backgroundColor: '#dbeafe' }]}>
                    <Ionicons name="pricetag" size={16} color="#2563eb" />
                  </View>
                  <Text style={[styles.cardTitle, { color: '#1e40af' }]}>Your Keywords</Text>
                  <MaterialCommunityIcons name="star" size={12} color="#3b82f6" />
                </View>
                <View style={styles.keywordsList}>
                  {extractedKeywords.slice(0, 8).map((keyword, index) => (
                    <View
                      key={index}
                      style={[
                        styles.keywordItem,
                        {
                          backgroundColor: keyword.importance === 'high'
                            ? '#dbeafe'
                            : keyword.importance === 'medium'
                            ? '#eff6ff'
                            : '#f8fafc',
                          borderColor: keyword.importance === 'high'
                            ? '#60a5fa'
                            : keyword.importance === 'medium'
                            ? '#93c5fd'
                            : '#cbd5e1',
                        }
                      ]}
                    >
                      <Text style={[
                        styles.keywordText,
                        {
                          color: keyword.importance === 'high'
                            ? '#1e40af'
                            : keyword.importance === 'medium'
                            ? '#1d4ed8'
                            : '#475569',
                        }
                      ]}>
                        {keyword.word}
                      </Text>
                      <Text style={styles.keywordFrequency}>×{keyword.frequency}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Enhanced Typing Analytics */}
            <Level2TypingAnalytics
              text={userAnswer}
              startTime={startTime || undefined}
              isActive={userAnswer.length > 0}
              style={styles.analyticsCard}
            />

            {/* Enhanced Guidelines Sidebar */}
            <View style={styles.guidelinesCard}>
              <View style={styles.cardHeader}>
                <View style={[styles.cardIconContainer, { backgroundColor: '#fce7f3' }]}>
                  <Ionicons name="bulb" size={16} color="#be185d" />
                </View>
                <Text style={[styles.cardTitle, { color: '#be185d' }]}>Guidelines</Text>
                <MaterialCommunityIcons name="brain" size={12} color="#ec4899" />
              </View>
              <View style={styles.guidelinesList}>
                <View style={styles.guidelineItem}>
                  <Ionicons name="flash" size={12} color="#be185d" />
                  <Text style={styles.guidelineText}>No minimum length required</Text>
                </View>
                <View style={styles.guidelineItem}>
                  <Ionicons name="flash" size={12} color="#be185d" />
                  <Text style={styles.guidelineText}>{LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ words recommended</Text>
                </View>
                <View style={styles.guidelineItem}>
                  <Ionicons name="flash" size={12} color="#be185d" />
                  <Text style={styles.guidelineText}>Express in your own words</Text>
                </View>
                <View style={styles.guidelineItem}>
                  <Ionicons name="flash" size={12} color="#be185d" />
                  <Text style={styles.guidelineText}>Address key concepts</Text>
                </View>
                <View style={styles.guidelineItem}>
                  <Ionicons name="flash" size={12} color="#be185d" />
                  <Text style={styles.guidelineText}>Demonstrate understanding</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Enhanced Main Answer Area */}
          <View style={styles.mainContent}>
            <View style={styles.answerCard}>
              {/* Enhanced Task Instructions */}
              <View style={styles.taskInstructions}>
                <View style={styles.taskHeader}>
                  <View style={styles.taskIconContainer}>
                    <Ionicons name="document-text" size={20} color="#4338ca" />
                  </View>
                  <View style={styles.taskTitleContainer}>
                    <Text style={styles.taskTitle}>Your Task</Text>
                    <View style={styles.levelBadge}>
                      <Text style={styles.levelBadgeText}>Level 2</Text>
                    </View>
                  </View>
                </View>
                <Text style={styles.taskDescription}>
                  {(() => {
                    // Check if question.question contains actual content instead of a question
                    const questionText = question.question || '';
                    const atomContent = (currentAtom as { content?: string })?.content || '';

                    // If question.question appears to be content (long text, similar to atom content)
                    const isContentInsteadOfQuestion = questionText.length > 100 ||
                      (atomContent && questionText.includes(atomContent.substring(0, 50)));

                    if (isContentInsteadOfQuestion) {
                      return "In your own words, explain what you understand about the content you just reviewed. Demonstrate your comprehension by rephrasing the key concepts and ideas from memory.";
                    }

                    // If it's a proper question, use it
                    return questionText ||
                      "In your own words, explain what you understand about the content you just reviewed. Demonstrate your comprehension by rephrasing the key concepts and ideas from memory.";
                  })()}
                </Text>
                <View style={styles.taskHints}>
                  <View style={styles.taskHint}>
                    <Ionicons name="eye" size={12} color="#4338ca" />
                    <Text style={styles.taskHintText}>Content reviewed</Text>
                  </View>
                  <View style={styles.taskHint}>
                    <MaterialCommunityIcons name="brain" size={12} color="#4338ca" />
                    <Text style={styles.taskHintText}>Express from memory</Text>
                  </View>
                  <View style={styles.taskHint}>
                    <MaterialCommunityIcons name="target" size={12} color="#4338ca" />
                    <Text style={styles.taskHintText}>Include key concepts</Text>
                  </View>
                </View>
              </View>

              {/* Enhanced Response Input */}
              <View style={styles.responseSection}>
                <View style={styles.responseHeader}>
                  <View style={styles.responseTitle}>
                    <Text style={styles.responseTitleText}>Your Response</Text>
                    {userAnswer.length > 0 && (
                      <View style={styles.typingIndicator}>
                        <View style={styles.typingDot} />
                        <Text style={styles.typingText}>Typing...</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.responseStats}>
                    <View style={styles.wordCountContainer}>
                      <View style={[
                        styles.wordCountDot,
                        { backgroundColor: getWordCountColor() }
                      ]} />
                      <Text style={[styles.wordCountText, { color: getWordCountColor() }]}>
                        {validation.wordCount} words
                      </Text>
                    </View>
                    {LEVEL2_CONSTANTS.RECOMMENDED_WORDS > 0 && (
                      <Text style={styles.recommendedText}>
                        {LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ recommended
                      </Text>
                    )}
                    <Text style={styles.characterCountText}>
                      {validation.characterCount} characters
                    </Text>
                  </View>
                </View>

                {/* Enhanced Text Input */}
                <View style={styles.textInputContainer}>
                  <TextInput
                    value={userAnswer}
                    onChangeText={onAnswerChange}
                    editable={!isSubmitting}
                    placeholder="Explain what you learned from the content you just reviewed. Use your own words to demonstrate understanding, not just memorization. Focus on the key concepts and their relationships..."
                    multiline
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: isSubmitting
                          ? '#f9fafb'
                          : userAnswer.length > 0
                          ? '#ffffff'
                          : '#f9fafb',
                        borderColor: isSubmitting
                          ? '#d1d5db'
                          : userAnswer.length > 0
                          ? '#60a5fa'
                          : '#d1d5db',
                        color: isSubmitting ? '#9ca3af' : currentColors.foreground,
                      }
                    ]}
                    placeholderTextColor={currentColors.muted}
                  />

                  {/* Character count indicator */}
                  <View style={styles.characterIndicator}>
                    <Text style={styles.characterIndicatorText}>
                      {validation.characterCount} characters
                    </Text>
                  </View>
                </View>

                {/* Enhanced Validation Messages */}
                {showValidation && (
                  <View style={styles.validationContainer}>
                    {validation.errors.length > 0 && (
                      <View style={styles.errorContainer}>
                        <View style={styles.errorIconContainer}>
                          <Ionicons name="alert-circle" size={16} color="#dc2626" />
                        </View>
                        <View style={styles.errorContent}>
                          <Text style={styles.errorTitle}>Please address these issues:</Text>
                          {validation.errors.map((error, index) => (
                            <View key={index} style={styles.errorItem}>
                              <View style={styles.errorBullet} />
                              <Text style={styles.errorText}>{error}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {validation.warnings.length > 0 && validation.errors.length === 0 && (
                      <View style={styles.warningValidationContainer}>
                        <View style={styles.warningValidationIconContainer}>
                          <Ionicons name="bulb" size={16} color="#d97706" />
                        </View>
                        <View style={styles.warningValidationContent}>
                          <Text style={styles.warningValidationTitle}>Suggestions for improvement:</Text>
                          {validation.warnings.map((warning, index) => (
                            <View key={index} style={styles.warningValidationItem}>
                              <View style={styles.warningValidationBullet} />
                              <Text style={styles.warningValidationText}>{warning}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {validation.isValid && userAnswer.length > 0 && (
                      <View style={styles.successContainer}>
                        <View style={styles.successIconContainer}>
                          <Ionicons name="checkmark-circle" size={16} color="#16a34a" />
                        </View>
                        <View style={styles.successContent}>
                          <Text style={styles.successText}>
                            Excellent! Your response looks comprehensive and ready to submit.
                          </Text>
                        </View>
                        <MaterialCommunityIcons name="star" size={16} color="#16a34a" />
                      </View>
                    )}
                  </View>
                )}

                {/* Enhanced Submit Button */}
                <View style={styles.submitContainer}>
                  <TouchableOpacity
                    onPress={handleSubmit}
                    disabled={isSubmitting || !validation.isValid}
                    style={[
                      styles.submitButton,
                      {
                        backgroundColor: isSubmitting
                          ? '#3b82f6'
                          : !validation.isValid
                          ? '#e5e7eb'
                          : '#3b82f6',
                        opacity: isSubmitting || !validation.isValid ? 0.7 : 1,
                      }
                    ]}
                    activeOpacity={0.8}
                  >
                    {isSubmitting ? (
                      <View style={styles.submitButtonContent}>
                        <View style={styles.loadingSpinner} />
                        <Text style={styles.submitButtonText}>Evaluating Response...</Text>
                        <View style={styles.loadingDots}>
                          <View style={[styles.loadingDot, { animationDelay: 0 }]} />
                          <View style={[styles.loadingDot, { animationDelay: 150 }]} />
                          <View style={[styles.loadingDot, { animationDelay: 300 }]} />
                        </View>
                      </View>
                    ) : (
                      <View style={styles.submitButtonContent}>
                        <Ionicons name="send" size={20} color="white" />
                        <Text style={styles.submitButtonText}>Submit Response</Text>
                        <View style={styles.submitButtonDot} />
                      </View>
                    )}
                  </TouchableOpacity>
                </View>

                {/* Enhanced Mobile Guidelines */}
                <View style={styles.mobileGuidelines}>
                  <View style={styles.mobileGuidelinesHeader}>
                    <View style={styles.mobileGuidelinesIconContainer}>
                      <Ionicons name="bulb" size={16} color="#d97706" />
                    </View>
                    <Text style={styles.mobileGuidelinesTitle}>Quick Tips</Text>
                    <MaterialCommunityIcons name="brain" size={12} color="#f59e0b" />
                  </View>
                  <View style={styles.mobileGuidelinesList}>
                    <View style={styles.mobileGuidelineItem}>
                      <Ionicons name="flash" size={12} color="#d97706" />
                      <Text style={styles.mobileGuidelineText}>No minimum length required - quality over quantity</Text>
                    </View>
                    <View style={styles.mobileGuidelineItem}>
                      <Ionicons name="flash" size={12} color="#d97706" />
                      <Text style={styles.mobileGuidelineText}>Express ideas in your own words</Text>
                    </View>
                    <View style={styles.mobileGuidelineItem}>
                      <Ionicons name="flash" size={12} color="#d97706" />
                      <Text style={styles.mobileGuidelineText}>Address the key concepts above</Text>
                    </View>
                    <View style={styles.mobileGuidelineItem}>
                      <Ionicons name="flash" size={12} color="#d97706" />
                      <Text style={styles.mobileGuidelineText}>Demonstrate understanding, not just memorization</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const { width: screenWidth } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },

  // Warning Container
  warningContainer: {
    backgroundColor: '#fef3c7',
    borderColor: '#fbbf24',
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: 24,
    alignItems: 'center',
    margin: 16,
  },
  warningIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  warningTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#92400e',
    marginBottom: 8,
    textAlign: 'center',
  },
  warningMessage: {
    fontSize: 14,
    color: '#a16207',
    textAlign: 'center',
    marginBottom: 16,
  },
  debugInfo: {
    gap: 4,
  },
  debugText: {
    fontSize: 12,
    color: '#ca8a04',
    textAlign: 'center',
  },

  // Horizontal Layout
  horizontalLayout: {
    flexDirection: screenWidth > 768 ? 'row' : 'column',
    gap: 16,
    padding: 16,
  },

  // Sidebar
  sidebar: {
    width: screenWidth > 768 ? screenWidth * 0.3 : '100%',
    gap: 16,
  },

  // Card Components
  keyConceptsCard: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: 16,
    ...Shadows.sm,
  },
  keywordsCard: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: 16,
    ...Shadows.sm,
  },
  guidelinesCard: {
    backgroundColor: '#fdf2f8',
    borderColor: '#fbcfe8',
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: 16,
    ...Shadows.sm,
  },
  analyticsCard: {
    marginBottom: 0,
  },

  // Card Header
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardIconContainer: {
    backgroundColor: '#d1fae5',
    borderRadius: BorderRadius.md,
    padding: 4,
    marginRight: 8,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#065f46',
    flex: 1,
  },

  // Key Concepts
  keyConceptsList: {
    gap: 8,
  },
  keyConceptItem: {
    backgroundColor: '#d1fae5',
    borderColor: '#a7f3d0',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.md,
  },
  keyConceptText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#047857',
  },

  // Keywords
  keywordsList: {
    gap: 8,
  },
  keywordItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  keywordText: {
    fontSize: 12,
    fontWeight: '500',
  },
  keywordFrequency: {
    fontSize: 12,
    opacity: 0.75,
    color: '#64748b',
  },

  // Guidelines
  guidelinesList: {
    gap: 8,
  },
  guidelineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
    borderRadius: BorderRadius.sm,
  },
  guidelineText: {
    fontSize: 12,
    color: '#be185d',
    marginLeft: 8,
    flex: 1,
  },

  // Main Content
  mainContent: {
    flex: 1,
  },
  answerCard: {
    backgroundColor: currentColors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: currentColors.border,
    padding: 16,
    ...Shadows.sm,
  },

  // Task Instructions
  taskInstructions: {
    backgroundColor: '#eef2ff',
    borderColor: '#c7d2fe',
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: 16,
    marginBottom: 24,
    ...Shadows.sm,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  taskIconContainer: {
    backgroundColor: '#c7d2fe',
    borderRadius: BorderRadius.md,
    padding: 8,
    marginRight: 12,
  },
  taskTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flex: 1,
  },
  taskTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#312e81',
  },
  levelBadge: {
    backgroundColor: '#c7d2fe',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 50,
  },
  levelBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#312e81',
  },
  taskDescription: {
    fontSize: 14,
    color: '#3730a3',
    lineHeight: 20,
    marginBottom: 12,
  },
  taskHints: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  taskHint: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  taskHintText: {
    fontSize: 12,
    color: '#4338ca',
    marginLeft: 4,
  },

  // Response Section
  responseSection: {
    marginBottom: 24,
  },
  responseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  responseTitle: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  responseTitleText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: currentColors.foreground,
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 32,
  },
  typingDot: {
    width: 8,
    height: 8,
    backgroundColor: '#16a34a',
    borderRadius: 4,
    marginRight: 4,
  },
  typingText: {
    fontSize: 12,
    color: '#16a34a',
    fontWeight: '500',
  },
  responseStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  wordCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordCountDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  wordCountText: {
    fontSize: 14,
    fontWeight: '500',
  },
  recommendedText: {
    fontSize: 12,
    color: currentColors.muted,
  },
  characterCountText: {
    fontSize: 12,
    color: currentColors.muted,
  },

  // Text Input
  textInputContainer: {
    position: 'relative',
  },
  textInput: {
    height: 200,
    borderWidth: 2,
    borderRadius: BorderRadius.lg,
    padding: 16,
    fontSize: 16,
    lineHeight: 24,
    textAlignVertical: 'top',
    ...Shadows.sm,
  },
  characterIndicator: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    ...Shadows.sm,
  },
  characterIndicatorText: {
    fontSize: 12,
    color: currentColors.muted,
  },

  // Validation
  validationContainer: {
    marginTop: 16,
    gap: 12,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: 16,
    ...Shadows.sm,
  },
  errorIconContainer: {
    backgroundColor: '#fee2e2',
    borderRadius: BorderRadius.md,
    padding: 4,
    marginRight: 12,
  },
  errorContent: {
    flex: 1,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#991b1b',
    marginBottom: 8,
  },
  errorItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  errorBullet: {
    width: 4,
    height: 4,
    backgroundColor: '#dc2626',
    borderRadius: 2,
    marginTop: 8,
    marginRight: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#b91c1c',
    flex: 1,
  },

  // Warning Validation
  warningValidationContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fffbeb',
    borderColor: '#fed7aa',
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: 16,
    ...Shadows.sm,
  },
  warningValidationIconContainer: {
    backgroundColor: '#fef3c7',
    borderRadius: BorderRadius.md,
    padding: 4,
    marginRight: 12,
  },
  warningValidationContent: {
    flex: 1,
  },
  warningValidationTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#92400e',
    marginBottom: 8,
  },
  warningValidationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  warningValidationBullet: {
    width: 4,
    height: 4,
    backgroundColor: '#f59e0b',
    borderRadius: 2,
    marginTop: 8,
    marginRight: 8,
  },
  warningValidationText: {
    fontSize: 14,
    color: '#a16207',
    flex: 1,
  },

  // Success
  successContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: 16,
    ...Shadows.sm,
  },
  successIconContainer: {
    backgroundColor: '#dcfce7',
    borderRadius: BorderRadius.md,
    padding: 4,
    marginRight: 12,
  },
  successContent: {
    flex: 1,
  },
  successText: {
    fontSize: 14,
    color: '#15803d',
    fontWeight: '600',
  },

  // Submit Button
  submitContainer: {
    alignItems: 'flex-end',
    marginTop: 24,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#2563eb',
    ...Shadows.lg,
  },
  submitButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  loadingSpinner: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderTopColor: 'white',
    borderRadius: 10,
  },
  loadingDots: {
    flexDirection: 'row',
    gap: 4,
  },
  loadingDot: {
    width: 4,
    height: 4,
    backgroundColor: 'white',
    borderRadius: 2,
  },
  submitButtonDot: {
    width: 8,
    height: 8,
    backgroundColor: 'white',
    borderRadius: 4,
    opacity: 0.75,
  },

  // Mobile Guidelines
  mobileGuidelines: {
    backgroundColor: '#fffbeb',
    borderColor: '#fed7aa',
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: 16,
    marginTop: 24,
    ...Shadows.sm,
  },
  mobileGuidelinesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  mobileGuidelinesIconContainer: {
    backgroundColor: '#fef3c7',
    borderRadius: BorderRadius.md,
    padding: 4,
    marginRight: 8,
  },
  mobileGuidelinesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#92400e',
    flex: 1,
  },
  mobileGuidelinesList: {
    gap: 8,
  },
  mobileGuidelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  mobileGuidelineText: {
    fontSize: 12,
    color: '#a16207',
    marginLeft: 8,
    flex: 1,
  },
});