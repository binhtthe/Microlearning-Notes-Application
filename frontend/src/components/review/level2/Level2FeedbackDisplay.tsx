'use client';

import React from 'react';
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Star,
  TrendingUp,
  Brain,
  Target,
  ArrowRight,
  Award,
  BookOpen,
  Lightbulb,
  Pause
} from 'lucide-react';
import { UnifiedEvaluationResult } from '@/hooks/useUnifiedSession';
import CompletionChoice from '../CompletionChoice';

// Language detection utility
function detectLanguage(text: string): string {
  if (!text || !text.trim()) return 'english';

  const normalizedText = text.toLowerCase().trim();

  // Vietnamese characters
  const vietnameseChars = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/g;
  const vietnameseCharCount = (text.match(vietnameseChars) || []).length;
  const totalAlphaChars = (text.match(/[a-zA-ZàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]/g) || []).length;
  const vietnameseCharRatio = totalAlphaChars > 0 ? vietnameseCharCount / totalAlphaChars : 0;

  // Vietnamese words
  const vietnameseWords = ['là', 'của', 'và', 'với', 'trong', 'cho', 'từ', 'có', 'được', 'này', 'đó', 'một', 'các', 'những', 'khi', 'nếu', 'để', 'về', 'theo', 'như', 'sẽ', 'đã', 'đang', 'không', 'cũng', 'rất', 'nhiều'];
  const words = normalizedText.split(/\s+/);
  const vietnameseWordCount = words.filter(word => vietnameseWords.includes(word)).length;
  const vietnameseWordRatio = words.length > 0 ? vietnameseWordCount / words.length : 0;

  // Vietnamese sentence patterns
  const vietnamesePatterns = ['là một', 'của việc', 'trong việc', 'để có thể', 'có thể', 'cần phải'];
  const patternCount = vietnamesePatterns.filter(pattern => normalizedText.includes(pattern)).length;

  if (vietnameseCharRatio > 0.04 || vietnameseWordRatio > 0.2 || patternCount > 0) {
    return 'vietnamese';
  }

  if (vietnameseCharRatio > 0.015 || vietnameseWordRatio > 0.1) {
    return 'vietnamese';
  }

  return 'english';
}

// Language-aware UI labels
const getUILabels = (language: string) => {
  if (language === 'vietnamese') {
    return {
      wellDone: 'Làm tốt lắm!',
      keepImproving: 'Tiếp tục cải thiện!',
      aiEvaluationComplete: 'Đánh giá AI hoàn tất',
      quickFeedback: 'Phản hồi nhanh',
      performanceMetrics: 'Chỉ số hiệu suất',
      semanticSimilarity: 'Độ tương đồng ngữ nghĩa',
      conceptCoverage: 'Độ bao phủ khái niệm',
      score: 'Điểm',
      time: 'Thời gian',
      mastery: 'Thành thạo',
      qualityAnalysis: 'Phân tích chất lượng',
      clarity: 'Rõ ràng',
      complete: 'Hoàn thành',
      accuracy: 'Chính xác',
      detailedAnalysis: 'Phân tích chi tiết',
      aiEvaluation: 'Đánh giá AI',
      conceptAnalysis: 'Phân tích khái niệm',
      conceptsYouCovered: 'Khái niệm bạn đã đề cập',
      missingConcepts: 'Khái niệm còn thiếu',
      strengths: 'Điểm mạnh',
      areasForImprovement: 'Lĩnh vực cần cải thiện'
    };
  }

  return {
    wellDone: 'Well Done!',
    keepImproving: 'Keep Improving!',
    aiEvaluationComplete: 'AI Evaluation Complete',
    quickFeedback: 'Quick Feedback',
    performanceMetrics: 'Performance Metrics',
    semanticSimilarity: 'Semantic Similarity',
    conceptCoverage: 'Concept Coverage',
    score: 'Score',
    time: 'Time',
    mastery: 'Mastery',
    qualityAnalysis: 'Quality Analysis',
    clarity: 'Clarity',
    complete: 'Complete',
    accuracy: 'Accuracy',
    detailedAnalysis: 'Detailed Analysis',
    aiEvaluation: 'AI Evaluation',
    conceptAnalysis: 'Concept Analysis',
    conceptsYouCovered: 'Concepts You Covered',
    missingConcepts: 'Missing Concepts',
    strengths: 'Strengths',
    areasForImprovement: 'Areas for Improvement'
  };
};

// Level 2 Constants
const LEVEL2_CONSTANTS = {
  PASSING_SCORE: 70,
  EXCELLENT_SCORE: 90,
};

// Level 2 Evaluation Levels
type Level2EvaluationLevel = 
  | 'Excellent' 
  | 'Good' 
  | 'Satisfactory' 
  | 'Needs Improvement' 
  | 'Poor';

// Helper functions
function getEvaluationLevelColor(level: Level2EvaluationLevel): string {
  switch (level) {
    case 'Excellent':
      return 'text-green-600 bg-green-50 border-green-200';
    case 'Good':
      return 'text-blue-600 bg-blue-50 border-blue-200';
    case 'Satisfactory':
      return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    case 'Needs Improvement':
      return 'text-orange-600 bg-orange-50 border-orange-200';
    case 'Poor':
      return 'text-red-600 bg-red-50 border-red-200';
    default:
      return 'text-gray-600 bg-gray-50 border-gray-200';
  }
}

function getScoreColor(score: number): string {
  if (score >= LEVEL2_CONSTANTS.EXCELLENT_SCORE) {
    return 'text-green-600';
  } else if (score >= LEVEL2_CONSTANTS.PASSING_SCORE) {
    return 'text-blue-600';
  } else {
    return 'text-red-600';
  }
}

interface Level2FeedbackDisplayProps {
  feedback: UnifiedEvaluationResult;
  onNext: () => void;
  isLoading: boolean;
  atomTitle?: string;
  onContinueToNextAtom?: () => void;
  onPauseSession?: () => void;
  currentAction?: string; // Main response nextAction
  onCloseCompletionChoice?: () => void;
  level2PopupClosed?: boolean; // Track if popup was closed
  onResetCurrentAction?: () => void; // Function to reset current action
}

export function Level2FeedbackDisplay({
  feedback,
  onNext,
  isLoading,
  atomTitle,
  onContinueToNextAtom,
  onPauseSession,
  currentAction,
  onCloseCompletionChoice,
  level2PopupClosed,
  onResetCurrentAction
}: Level2FeedbackDisplayProps) {
  // Debug logging to track feedback data
  console.log('🔍 Level2FeedbackDisplay - Full Feedback Object:', feedback);
  console.log('🔍 Level2FeedbackDisplay - Score:', feedback.score, 'IsCorrect:', feedback.isCorrect);
  console.log('🔍 Level2FeedbackDisplay - SemanticSimilarity:', feedback.semanticSimilarity);
  console.log('🔍 Level2FeedbackDisplay - ConceptCoverage:', feedback.conceptCoverage);
  console.log('🔍 Level2FeedbackDisplay - IdentifiedConcepts:', feedback.identifiedConcepts);
  console.log('🔍 Level2FeedbackDisplay - MissingConcepts:', feedback.missingConcepts);
  console.log('🔍 Level2FeedbackDisplay - DetailedAnalysis:', feedback.detailedAnalysis);

  // Detect language from feedback content for UI consistency
  const detectedLanguage = detectLanguage(feedback.feedback || feedback.detailedFeedback || '');
  const uiLabels = getUILabels(detectedLanguage);
  console.log('🔍 Level2FeedbackDisplay - Detected Language:', detectedLanguage);

  const getScoreIcon = () => {
    if (feedback.score >= LEVEL2_CONSTANTS.EXCELLENT_SCORE) {
      return <Award className="w-6 h-6 text-green-600" />;
    } else if (feedback.score >= LEVEL2_CONSTANTS.PASSING_SCORE) {
      return <CheckCircle className="w-6 h-6 text-blue-600" />;
    } else {
      return <XCircle className="w-6 h-6 text-red-600" />;
    }
  };

  const getNextActionIcon = () => {
    switch (feedback.nextAction) {
      case 'continue':
      case 'move_to_level3':
        return <ArrowRight className="w-4 h-4" />;
      case 'level_2_failed_user_choice':
        return <ArrowRight className="w-4 h-4" />;
      case 'review_concepts':
        return <BookOpen className="w-4 h-4" />;
      default:
        return <ArrowRight className="w-4 h-4" />;
    }
  };

  const getNextActionText = () => {
    switch (feedback.nextAction) {
      case 'continue':
        return 'Continue to Level 3';
      case 'move_to_level3':
        return 'Continue to Level 3';
      case 'level_2_failed_user_choice':
        return 'Choose Next Action';
      case 'review_concepts':
        return 'Review Concepts';
      case 'schedule_review':
        return 'Schedule Review';
      default:
        return 'Continue to Level 3';
    }
  };

  // Extract actual values from the response with detailed debugging
  const semanticSimilarity = feedback.semanticSimilarity ? Math.round(feedback.semanticSimilarity * 100) : feedback.score;
  const conceptCoverage = feedback.conceptCoverage ? Math.round(feedback.conceptCoverage * 100) : feedback.score;
  
  console.log('🔍 Calculated semanticSimilarity:', semanticSimilarity, 'from raw:', feedback.semanticSimilarity);
  console.log('🔍 Calculated conceptCoverage:', conceptCoverage, 'from raw:', feedback.conceptCoverage);

  return (
    <div className="relative">
      <div className="space-y-4 min-h-fit">
      {/* Main Header Card - Compact */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {getScoreIcon()}
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                {feedback.isCorrect ? uiLabels.wellDone : uiLabels.keepImproving}
              </h3>
              <p className="text-sm text-gray-600">{uiLabels.aiEvaluationComplete}</p>
            </div>
          </div>

          <div className="text-right">
            <div className={`text-2xl font-bold ${getScoreColor(feedback.score)}`}>
              {feedback.score}%
            </div>
            <div className={`inline-flex px-2 py-1 rounded-full text-xs font-medium border ${getEvaluationLevelColor(feedback.evaluationLevel as Level2EvaluationLevel)}`}>
              {feedback.evaluationLevel}
            </div>
          </div>
        </div>

        {/* Level 3 Unlock - Inline */}
        {feedback.shouldProgress && (
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-3 mt-4">
            <div className="flex items-center space-x-3">
              <Star className="w-5 h-5 text-purple-600" />
              <div>
                <h4 className="font-semibold text-purple-800 text-sm">Level 3 Unlocked!</h4>
                <p className="text-purple-700 text-xs">
                  Excellent work! You&apos;ve demonstrated mastery and unlocked Level 3 for this atom.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Content - Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Left Column - Feedback & Metrics */}
        <div className="space-y-3">
          {/* Quick Feedback */}
          <div className="bg-white rounded-xl border border-gray-200 p-3">
            <h4 className="font-semibold text-gray-900 mb-2 text-sm">{uiLabels.quickFeedback}</h4>
            <div className="bg-gray-50 rounded-lg p-2">
              <p className="text-gray-900 leading-relaxed text-sm">
                {feedback.feedback}
              </p>
            </div>
          </div>

          {/* Performance Metrics - Compact */}
          <div className="bg-white rounded-xl border border-gray-200 p-3">
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center space-x-2 text-sm">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <span>{uiLabels.performanceMetrics}</span>
            </h4>

            {/* Core Metrics */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              {/* Semantic Similarity */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <div className="flex items-center space-x-2 mb-2">
                  <Brain className="w-3 h-3 text-blue-600" />
                  <span className="font-medium text-blue-800 text-xs">{uiLabels.semanticSimilarity}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="flex-1 bg-blue-200 rounded-full h-1.5">
                    <div
                      className="bg-blue-600 h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${semanticSimilarity}%` }}
                    />
                  </div>
                  <span className="text-blue-700 font-medium text-xs">
                    {semanticSimilarity.toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Concept Coverage */}
              <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                <div className="flex items-center space-x-2 mb-2">
                  <Target className="w-3 h-3 text-green-600" />
                  <span className="font-medium text-green-800 text-xs">{uiLabels.conceptCoverage}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="flex-1 bg-green-200 rounded-full h-1.5">
                    <div
                      className="bg-green-600 h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${conceptCoverage}%` }}
                    />
                  </div>
                  <span className="text-green-700 font-medium text-xs">
                    {conceptCoverage.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Additional Metrics */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-lg font-bold text-blue-600">
                  {feedback.score.toFixed(1)}%
                </div>
                <div className="text-xs text-gray-600">Score</div>
              </div>
              <div>
                <div className="text-lg font-bold text-blue-600">
                  {feedback.responseTimeMs ? (feedback.responseTimeMs / 1000).toFixed(0) : '0'}s
                </div>
                <div className="text-xs text-gray-600">Time</div>
              </div>
              <div>
                <div className="text-lg font-bold text-blue-600">
                  {conceptCoverage.toFixed(1)}%
                </div>
                <div className="text-xs text-gray-600">Mastery</div>
              </div>
            </div>

            {/* Quality Metrics */}
            {feedback.detailedAnalysis?.qualityMetrics && (
              <div className="mt-4 pt-3 border-t border-gray-200">
                <h5 className="font-medium text-gray-900 mb-2 text-xs">Quality Analysis</h5>
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-blue-50 rounded-lg p-2 text-center">
                    <div className="text-sm font-semibold text-blue-700">
                      {(feedback.detailedAnalysis.qualityMetrics.clarity * 100).toFixed(0)}%
                    </div>
                    <div className="text-xs text-blue-600">Clarity</div>
                  </div>
                  <div className="bg-green-50 rounded-lg p-2 text-center">
                    <div className="text-sm font-semibold text-green-700">
                      {(feedback.detailedAnalysis.qualityMetrics.completeness * 100).toFixed(0)}%
                    </div>
                    <div className="text-xs text-green-600">Complete</div>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-2 text-center">
                    <div className="text-sm font-semibold text-purple-700">
                      {(feedback.detailedAnalysis.qualityMetrics.accuracy * 100).toFixed(0)}%
                    </div>
                    <div className="text-xs text-purple-600">Accuracy</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column - Analysis & Concepts */}
        <div className="space-y-3">
          {/* Detailed Analysis */}
          <div className="bg-white rounded-xl border border-gray-200 p-3">
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center space-x-2 text-sm">
              <Lightbulb className="w-4 h-4 text-blue-600" />
              <span>{uiLabels.detailedAnalysis}</span>
            </h4>

            {/* Detailed Feedback */}
            <div className="mb-4">
              <h5 className="font-medium text-gray-900 mb-2 text-xs">{uiLabels.aiEvaluation}:</h5>
              <div className="bg-gray-50 rounded-lg p-3 max-h-32 overflow-y-auto">
                <p className="text-gray-700 leading-relaxed whitespace-pre-wrap text-sm">
                  {feedback.detailedFeedback || feedback.feedback}
                </p>
              </div>
            </div>

            {/* Recommendations */}
            {feedback.detailedAnalysis?.recommendations && feedback.detailedAnalysis.recommendations.length > 0 && (
              <div>
                <h5 className="font-medium text-gray-900 mb-2 flex items-center space-x-2 text-xs">
                  <Lightbulb className="w-3 h-3 text-yellow-600" />
                  <span>Recommendations</span>
                </h5>
                <div className="space-y-1 max-h-24 overflow-y-auto">
                  {feedback.detailedAnalysis.recommendations.map((recommendation, index) => (
                    <div key={index} className="flex items-start space-x-2">
                      <div className="w-1.5 h-1.5 bg-yellow-400 rounded-full mt-1.5 flex-shrink-0"></div>
                      <span className="text-xs text-gray-700">{recommendation}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Concepts Analysis - Compact Grid */}
          <div className="bg-white rounded-xl border border-gray-200 p-3">
            <h4 className="font-semibold text-gray-900 mb-3 text-sm">{uiLabels.conceptAnalysis}</h4>

            <div className="grid grid-cols-1 gap-3">
              {/* Identified Concepts */}
              {feedback.identifiedConcepts && feedback.identifiedConcepts.length > 0 && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <h5 className="font-medium text-green-700 mb-2 flex items-center space-x-2 text-xs">
                    <CheckCircle className="w-3 h-3" />
                    <span>{uiLabels.conceptsYouCovered} ({feedback.identifiedConcepts.length})</span>
                  </h5>
                  <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                    {feedback.identifiedConcepts.map((concept, index) => (
                      <span key={index} className="inline-flex items-center px-2 py-1 bg-green-100 text-green-700 rounded text-xs">
                        {concept}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Missing Concepts */}
              {feedback.missingConcepts && feedback.missingConcepts.length > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                  <h5 className="font-medium text-orange-700 mb-2 flex items-center space-x-2 text-xs">
                    <AlertTriangle className="w-3 h-3" />
                    <span>{uiLabels.missingConcepts} ({feedback.missingConcepts.length})</span>
                  </h5>
                  <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                    {feedback.missingConcepts.map((concept, index) => (
                      <span key={index} className="inline-flex items-center px-2 py-1 bg-orange-100 text-orange-700 rounded text-xs">
                        {concept}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Strengths */}
              {feedback.strengths && feedback.strengths.length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <h5 className="font-medium text-blue-700 mb-2 flex items-center space-x-2 text-xs">
                    <CheckCircle className="w-3 h-3" />
                    <span>Strengths ({feedback.strengths.length})</span>
                  </h5>
                  <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                    {feedback.strengths.map((strength, index) => (
                      <span key={index} className="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs">
                        {strength}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Areas for Improvement */}
              {feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <h5 className="font-medium text-red-700 mb-2 flex items-center space-x-2 text-xs">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Areas for Improvement ({feedback.areasForImprovement.length})</span>
                  </h5>
                  <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                    {feedback.areasForImprovement.map((area, index) => {
                      // Extract content after "Address missing concepts: "
                      const prefix = "Address missing concepts: ";
                      const displayText = area.startsWith(prefix) ? area.substring(prefix.length) : area;
                      
                      return (
                        <span key={index} className="inline-flex items-center px-2 py-1 bg-red-100 text-red-700 rounded text-xs">
                          {displayText}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>


      {/* Action Buttons - only show if Level 2 passed (not showing completion choice for failures) */}
      {feedback.isCorrect && currentAction !== 'show_level2_failure_feedback' && (
        <div className="flex justify-center pt-4">
          <button
            onClick={onNext}
            disabled={isLoading}
            className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center space-x-2 disabled:opacity-50 font-medium"
          >
            {getNextActionIcon()}
            <span>{getNextActionText()}</span>
          </button>
        </div>
      )}

      {/* Show Continue Learning and Take a Break buttons when Level 2 failed and popup is closed */}
      {!feedback.isCorrect && currentAction === 'show_level2_failure_feedback' && level2PopupClosed && (
        <div className="flex justify-center space-x-3 pt-4">
          <button
            onClick={() => {
              onResetCurrentAction?.();
              onContinueToNextAtom?.();
            }}
            disabled={isLoading}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
          >
            <ArrowRight className="w-4 h-4" />
            <span>Continue Learning</span>
          </button>
          <button
            onClick={() => {
              onResetCurrentAction?.();
              onPauseSession?.();
            }}
            disabled={isLoading}
            className="px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
          >
            <Pause className="w-4 h-4" />
            <span>Take a Break</span>
          </button>
        </div>
      )}
      </div>

      {/* Show completion choice when Level 2 failed */}
      <CompletionChoice
        onContinue={onContinueToNextAtom || onNext}
        onPause={onPauseSession || onNext}
        onClose={onCloseCompletionChoice || (() => {})}
        isSubmitting={isLoading}
        atomTitle={atomTitle || 'Unknown Atom'}
        score={feedback.score}
        level={2}
        isSuccess={false}
        failureReason="You didn't achieve the passing score for Level 2. This atom has been scheduled for review with adjusted priority."
        isOpen={Boolean(currentAction === 'show_level2_failure_feedback' && !level2PopupClosed)}
      />
    </div>
  );
}
