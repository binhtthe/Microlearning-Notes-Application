'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Send, AlertCircle, CheckCircle, FileText, Lightbulb, Target, Hash, Eye, Brain, Sparkles, Zap } from 'lucide-react';
import { Level2ContentPreview } from './Level2ContentPreview';
import { Level2TypingAnalytics } from './Level2TypingAnalytics';
import { UnifiedQuestionData } from '@/hooks/useUnifiedSession';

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

  if (characterCount > LEVEL2_CONSTANTS.MAX_CHARACTERS) {
    errors.push(`Response must be less than ${LEVEL2_CONSTANTS.MAX_CHARACTERS} characters (currently ${characterCount})`);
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
  question: UnifiedQuestionData;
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

  const getCharacterCountColor = () => {
    const ratio = validation.characterCount / LEVEL2_CONSTANTS.MAX_CHARACTERS;
    if (ratio > 0.9) return 'text-red-600';
    if (ratio > 0.8) return 'text-orange-600';
    return 'text-gray-600';
  };

  const getWordCountColor = () => {
    if (LEVEL2_CONSTANTS.MIN_WORDS > 0 && validation.wordCount < LEVEL2_CONSTANTS.MIN_WORDS) return 'text-red-600';
    if (validation.wordCount < LEVEL2_CONSTANTS.RECOMMENDED_WORDS) return 'text-orange-600';
    return 'text-green-600';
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
        <div className="w-full">
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6 text-center">
            <div className="text-yellow-600 mb-2">⚠️ Content Loading Issue</div>
            <p className="text-sm text-yellow-700 mb-4">
              No content available for Level 2 preview. This might be a data loading issue.
            </p>
            <div className="text-xs text-yellow-600 space-y-1">
              <div>Current Atom Content: {(currentAtom as { content?: string })?.content ? 'Available' : 'Missing'}</div>
              <div>Question Note Paragraph: {question.noteParagraph ? 'Available' : 'Missing'}</div>
              <div>Question ID: {question.questionId}</div>
              <div>Atom ID: {(currentAtom as { atomId?: string })?.atomId}</div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full">
        <Level2ContentPreview
          content={contentToShow}
          title={titleToShow}
          showContent={showContentPreview}
          timeLeft={contentPreviewTimeLeft}
          phase={previewPhase}
          config={config}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Enhanced Horizontal Layout for Answer Phase */}
      {showHorizontalLayout ? (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Enhanced Sidebar with Multiple Sections */}
          <div className="lg:col-span-1 lg:order-1 order-2 space-y-4">
            {/* Key Concepts Sidebar - Enhanced Design */}
            {question.keyConcepts && question.keyConcepts.length > 0 && (
              <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-xl border border-emerald-200 p-4 lg:sticky lg:top-4 shadow-sm">
                <div className="flex items-center space-x-2 mb-3">
                  <div className="p-1 bg-emerald-100 rounded-lg">
                    <Target className="w-4 h-4 text-emerald-600" />
                  </div>
                  <h4 className="font-semibold text-emerald-800 text-sm">Key Concepts</h4>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                  {question.keyConcepts.map((concept: string, index: number) => (
                    <div
                      key={index}
                      className="px-3 py-2 bg-emerald-100 border border-emerald-300 text-emerald-700 text-sm rounded-lg font-medium hover:bg-emerald-200 transition-colors"
                    >
                      {concept}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Real-time Keywords Display */}
            {extractedKeywords.length > 0 && (
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-4 lg:sticky lg:top-4 shadow-sm">
                <div className="flex items-center space-x-2 mb-3">
                  <div className="p-1 bg-blue-100 rounded-lg">
                    <Hash className="w-4 h-4 text-blue-600" />
                  </div>
                  <h4 className="font-semibold text-blue-800 text-sm">Your Keywords</h4>
                  <div className="ml-auto">
                    <Sparkles className="w-3 h-3 text-blue-500" />
                  </div>
                </div>
                <div className="space-y-2">
                  {extractedKeywords.slice(0, 8).map((keyword, index) => (
                    <div
                      key={index}
                      className={`flex items-center justify-between px-2 py-1 rounded-md text-xs ${
                        keyword.importance === 'high'
                          ? 'bg-blue-200 text-blue-800 border border-blue-300'
                          : keyword.importance === 'medium'
                          ? 'bg-blue-100 text-blue-700 border border-blue-200'
                          : 'bg-blue-50 text-blue-600 border border-blue-100'
                      }`}
                    >
                      <span className="font-medium">{keyword.word}</span>
                      <span className="text-xs opacity-75">×{keyword.frequency}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Enhanced Typing Analytics */}
            <Level2TypingAnalytics
              text={userAnswer}
              startTime={startTime || undefined}
              isActive={userAnswer.length > 0}
              className="lg:sticky lg:top-4"
            />

            {/* Enhanced Guidelines Sidebar */}
            <div className="hidden lg:block bg-gradient-to-br from-rose-50 to-pink-50 rounded-xl border border-rose-200 p-4 sticky top-4 shadow-sm">
              <div className="flex items-center space-x-2 mb-3">
                <div className="p-1 bg-rose-100 rounded-lg">
                  <Lightbulb className="w-4 h-4 text-rose-600" />
                </div>
                <h4 className="font-semibold text-rose-800 text-sm">Guidelines</h4>
                <div className="ml-auto">
                  <Brain className="w-3 h-3 text-rose-500" />
                </div>
              </div>
              <ul className="text-xs text-rose-700 space-y-2">
                <li className="flex items-start space-x-2 p-1 rounded hover:bg-rose-100 transition-colors">
                  <Zap className="w-3 h-3 text-rose-600 mt-0.5 flex-shrink-0" />
                  <span>No minimum length required</span>
                </li>
                <li className="flex items-start space-x-2 p-1 rounded hover:bg-rose-100 transition-colors">
                  <Zap className="w-3 h-3 text-rose-600 mt-0.5 flex-shrink-0" />
                  <span>{LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ words recommended</span>
                </li>
                <li className="flex items-start space-x-2 p-1 rounded hover:bg-rose-100 transition-colors">
                  <Zap className="w-3 h-3 text-rose-600 mt-0.5 flex-shrink-0" />
                  <span>Express in your own words</span>
                </li>
                <li className="flex items-start space-x-2 p-1 rounded hover:bg-rose-100 transition-colors">
                  <Zap className="w-3 h-3 text-rose-600 mt-0.5 flex-shrink-0" />
                  <span>Address key concepts</span>
                </li>
                <li className="flex items-start space-x-2 p-1 rounded hover:bg-rose-100 transition-colors">
                  <Zap className="w-3 h-3 text-rose-600 mt-0.5 flex-shrink-0" />
                  <span>Demonstrate understanding</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Enhanced Main Answer Area */}
          <div className="lg:col-span-3 lg:order-2 order-1">
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              {/* Enhanced Task Instructions */}
              <div className="bg-gradient-to-r from-indigo-100 to-blue-100 rounded-xl border border-indigo-300 p-4 mb-6 shadow-sm">
                <div className="flex items-start space-x-3">
                  <div className="p-2 bg-indigo-200 rounded-lg">
                    <FileText className="w-5 h-5 text-indigo-700" />
                  </div>
                  <div className="flex-1">
                    <div className="mb-2">
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-indigo-900 text-lg">Your Task</h3>
                        <div className="px-2 py-1 bg-indigo-200 text-indigo-800 text-xs font-medium rounded-full">
                          Level 2
                        </div>
                      </div>
                    </div>
                    <p className="text-indigo-800 text-sm leading-relaxed mb-3">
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
                    </p>
                    <div className="flex items-center space-x-4 text-xs text-indigo-700">
                      <div className="flex items-center space-x-1">
                        <Eye className="w-3 h-3" />
                        <span>Content reviewed</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Brain className="w-3 h-3" />
                        <span>Express from memory</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Target className="w-3 h-3" />
                        <span>Include key concepts</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Enhanced Response Input */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center">
                    <h3 className="font-bold text-gray-900 text-lg">Your Response</h3>
                    {userAnswer.length > 0 && (
                      <div className="flex items-center space-x-2 ml-8">
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                        <span className="text-xs text-green-600 font-medium">Typing...</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center space-x-4 text-sm">
                    <div className="flex items-center space-x-2">
                      <div className={`w-2 h-2 rounded-full ${getWordCountColor().includes('red') ? 'bg-red-500' : getWordCountColor().includes('orange') ? 'bg-orange-500' : 'bg-green-500'}`}></div>
                      <span className={`${getWordCountColor()} font-medium`}>
                        {validation.wordCount} words
                      </span>
                    </div>
                    <div className="text-gray-500 text-xs">
                      {LEVEL2_CONSTANTS.RECOMMENDED_WORDS > 0 ? `${LEVEL2_CONSTANTS.RECOMMENDED_WORDS}+ recommended` : ''}
                    </div>
                    <span className={`${getCharacterCountColor()} text-xs`}>
                      {validation.characterCount} / {LEVEL2_CONSTANTS.MAX_CHARACTERS}
                    </span>
                  </div>
                </div>

                {/* Enhanced Text Area with Better Visual Design */}
                <div className="relative">
                  <textarea
                    value={userAnswer}
                    onChange={(e) => onAnswerChange(e.target.value)}
                    disabled={isSubmitting}
                    placeholder="Explain what you learned from the content you just reviewed. Use your own words to demonstrate understanding, not just memorization. Focus on the key concepts and their relationships..."
                    className={`w-full h-64 p-4 border-2 rounded-xl resize-none transition-all duration-200 text-base leading-relaxed ${
                      isSubmitting
                        ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                        : userAnswer.length > 0
                        ? 'bg-white text-gray-900 border-blue-400 ring-2 ring-blue-100 shadow-sm'
                        : 'bg-gray-50 text-gray-900 border-gray-300 hover:border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:bg-white'
                    }`}
                    maxLength={LEVEL2_CONSTANTS.MAX_CHARACTERS}
                  />

                  {/* Character count indicator */}
                  <div className="absolute bottom-3 right-3 text-xs text-gray-400 bg-white px-2 py-1 rounded shadow-sm">
                    {validation.characterCount}/{LEVEL2_CONSTANTS.MAX_CHARACTERS}
                  </div>
                </div>

                {/* Enhanced Validation Messages */}
                {showValidation && (
                  <div className="mt-4 space-y-3">
                    {validation.errors.length > 0 && (
                      <div className="flex items-start space-x-3 p-4 bg-gradient-to-r from-red-50 to-pink-50 border border-red-200 rounded-xl shadow-sm">
                        <div className="p-1 bg-red-100 rounded-lg">
                          <AlertCircle className="w-4 h-4 text-red-600" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-red-800 mb-2">Please address these issues:</p>
                          <ul className="text-sm text-red-700 space-y-1">
                            {validation.errors.map((error, index) => (
                              <li key={index} className="flex items-start space-x-2">
                                <span className="w-1 h-1 bg-red-500 rounded-full mt-2 flex-shrink-0"></span>
                                <span>{error}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {validation.warnings.length > 0 && validation.errors.length === 0 && (
                      <div className="flex items-start space-x-3 p-4 bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200 rounded-xl shadow-sm">
                        <div className="p-1 bg-amber-100 rounded-lg">
                          <Lightbulb className="w-4 h-4 text-amber-600" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-amber-800 mb-2">Suggestions for improvement:</p>
                          <ul className="text-sm text-amber-700 space-y-1">
                            {validation.warnings.map((warning, index) => (
                              <li key={index} className="flex items-start space-x-2">
                                <span className="w-1 h-1 bg-amber-500 rounded-full mt-2 flex-shrink-0"></span>
                                <span>{warning}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {validation.isValid && userAnswer.length > 0 && (
                      <div className="flex items-center space-x-3 p-4 bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200 rounded-xl shadow-sm">
                        <div className="p-1 bg-emerald-100 rounded-lg">
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm text-emerald-700 font-semibold">
                            Excellent! Your response looks comprehensive and ready to submit.
                          </p>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Sparkles className="w-4 h-4 text-emerald-500" />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Enhanced Submit Button */}
                <div className="flex justify-end mt-6">
                  <button
                    onClick={handleSubmit}
                    disabled={isSubmitting || !validation.isValid}
                    className={`px-8 py-4 rounded-xl font-semibold transition-all duration-300 flex items-center space-x-3 text-base ${
                      isSubmitting
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white cursor-not-allowed shadow-lg border border-blue-500'
                        : !validation.isValid
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed border border-gray-300'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-xl transform hover:scale-105 border border-blue-500'
                    }`}
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Evaluating Response...</span>
                        <div className="flex space-x-1">
                          <div className="w-1 h-1 bg-white rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                          <div className="w-1 h-1 bg-white rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                          <div className="w-1 h-1 bg-white rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                        </div>
                      </>
                    ) : (
                      <>
                        <Send className="w-5 h-5" />
                        <span>Submit Response</span>
                        <div className="w-2 h-2 bg-white rounded-full opacity-75"></div>
                      </>
                    )}
                  </button>
                </div>

                {/* Enhanced Mobile Guidelines */}
                <div className="lg:hidden mt-6 p-4 bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200 rounded-xl shadow-sm">
                  <div className="flex items-center space-x-2 mb-3">
                    <div className="p-1 bg-amber-100 rounded-lg">
                      <Lightbulb className="w-4 h-4 text-amber-600" />
                    </div>
                    <h4 className="font-semibold text-amber-800 text-sm">Quick Tips</h4>
                    <div className="ml-auto">
                      <Brain className="w-3 h-3 text-amber-500" />
                    </div>
                  </div>
                  <ul className="text-xs text-amber-700 space-y-2">
                    <li className="flex items-start space-x-2">
                      <Zap className="w-3 h-3 text-amber-600 mt-0.5 flex-shrink-0" />
                      <span>No minimum length required - quality over quantity</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <Zap className="w-3 h-3 text-amber-600 mt-0.5 flex-shrink-0" />
                      <span>Express ideas in your own words</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <Zap className="w-3 h-3 text-amber-600 mt-0.5 flex-shrink-0" />
                      <span>Address the key concepts above</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <Zap className="w-3 h-3 text-amber-600 mt-0.5 flex-shrink-0" />
                      <span>Demonstrate understanding, not just memorization</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
