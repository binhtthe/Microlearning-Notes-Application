import React from 'react';
import { UnifiedEvaluationResult } from '@/hooks/useUnifiedSession';
import { EvaluationMetadata } from '@/types/unifiedReviewSession';
import {
  CheckCircle,
  XCircle,
  Award,
  ArrowRight,
  BookOpen,
  Target,
  TrendingUp,
  Clock,
  Lightbulb,
  MessageSquare,
  Pause,
  Info,
  BarChart3
} from 'lucide-react';

interface Level3FeedbackDisplayProps {
  feedback: UnifiedEvaluationResult;
  onNext: () => void;
  isLoading?: boolean;
  showActionButtons?: boolean;
  onContinueToNextAtom?: () => void;
  onPauseSession?: () => void;
  onResetCurrentAction?: () => void;
  isSubmitting?: boolean;
  isPausing?: boolean;
}

// Application level specific constants
const LEVEL3_CONSTANTS = {
  EXCELLENT_SCORE: 85,
  GOOD_SCORE: 75,
  PASSING_SCORE: 50,
  MASTERY_SCORE: 80
};

export function Level3FeedbackDisplay({
  feedback,
  onNext,
  isLoading = false,
  showActionButtons = false,
  onContinueToNextAtom,
  onPauseSession,
  onResetCurrentAction,
  isSubmitting = false,
  isPausing = false
}: Level3FeedbackDisplayProps) {
  
  const getScoreColor = () => {
    if (feedback.score >= LEVEL3_CONSTANTS.EXCELLENT_SCORE) {
      return 'text-[var(--success)]';
    } else if (feedback.score >= LEVEL3_CONSTANTS.GOOD_SCORE) {
      return 'text-[var(--primary)]';
    } else if (feedback.score >= LEVEL3_CONSTANTS.PASSING_SCORE) {
      return 'text-[var(--warning)]';
    } else {
      return 'text-[var(--error)]';
    }
  };

  const getScoreIcon = (iconClass = "w-8 h-8") => {
    if (feedback.score >= LEVEL3_CONSTANTS.EXCELLENT_SCORE) {
      return <Award className={`${iconClass} text-[var(--success)]`} />;
    } else if (feedback.score >= LEVEL3_CONSTANTS.PASSING_SCORE) {
      return <CheckCircle className={`${iconClass} text-[var(--primary)]`} />;
    } else {
      return <XCircle className={`${iconClass} text-[var(--error)]`} />;
    }
  };

  const getScoreLabel = () => {
    if (feedback.score >= LEVEL3_CONSTANTS.EXCELLENT_SCORE) {
      return 'Excellent Application';
    } else if (feedback.score >= LEVEL3_CONSTANTS.GOOD_SCORE) {
      return 'Good Application';
    } else if (feedback.score >= LEVEL3_CONSTANTS.PASSING_SCORE) {
      return 'Satisfactory';
    } else {
      return 'Needs Improvement';
    }
  };

  const getNextActionText = () => {
    switch (feedback.nextAction) {
      case 'complete_atom':
        return 'Complete Atom';
      case 'move_to_next_atom':
        return 'Continue to Next Atom';
      case 'retry_level3':
        return 'Retry Application';
      case 'fail_atom':
        return 'Review & Try Again';
      default:
        return 'Continue';
    }
  };

  const getNextActionIcon = () => {
    switch (feedback.nextAction) {
      case 'complete_atom':
      case 'move_to_next_atom':
        return <ArrowRight className="w-4 h-4" />;
      case 'retry_level3':
        return <Target className="w-4 h-4" />;
      case 'fail_atom':
        return <BookOpen className="w-4 h-4" />;
      default:
        return <ArrowRight className="w-4 h-4" />;
    }
  };

  return (
    <div className="w-full space-y-3 px-4 pb-4 pt-2 overflow-y-auto max-h-full">
      {/* Compact Header */}
      <div className="bg-gradient-to-r from-purple-100 to-indigo-100 rounded-lg border border-purple-300 p-3 text-center shadow-sm">
        <div className="flex items-center justify-center space-x-2 mb-2">
          <div className="p-1 bg-purple-200 rounded-lg">
            {getScoreIcon('w-4 h-4')}
          </div>
          <h1 className="font-bold text-purple-900 text-base">Application Results</h1>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center space-y-1 sm:space-y-0 sm:space-x-3">
          <span className={`text-2xl font-bold ${getScoreColor()}`}>
            {feedback.score}%
          </span>
          <div className="flex flex-col items-center sm:items-start">
            <span className={`text-sm font-semibold ${getScoreColor()}`}>
              {getScoreLabel()}
            </span>
            <span className="text-xs text-purple-700">Application Score</span>
          </div>
        </div>
        <div className="flex items-center justify-center space-x-3 mt-2 text-xs text-purple-700">
          <div className="flex items-center space-x-1">
            <Target className="w-3 h-3" />
            <span>Real-world application</span>
          </div>
          <div className="flex items-center space-x-1">
            <CheckCircle className="w-3 h-3" />
            <span>Concept mastery</span>
          </div>
          {feedback.responseTimeMs && (
            <div className="flex items-center space-x-1">
              <Clock className="w-3 h-3" />
              <span>{Math.round(feedback.responseTimeMs / 1000)}s response time</span>
            </div>
          )}
        </div>
      </div>

      {/* Review Schedule Information */}
      {feedback.reviewIntervalDescription && (
        <div className="bg-white border border-green-200 rounded-lg shadow-sm p-3">
          <div className="flex items-center space-x-2 mb-2">
            <div className="p-1 bg-green-100 rounded-lg">
              <Clock className="w-4 h-4 text-green-600" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">Next Review Schedule</h3>
          </div>
          <div className="bg-green-50 rounded-lg p-3 border border-green-200">
            <p className="text-green-800 text-sm leading-relaxed">{feedback.reviewIntervalDescription}</p>
          </div>
        </div>
      )}

      {/* Compact Feedback Section - Horizontal Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Overall Feedback */}
        {feedback.feedback && (
          <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-2">
              <div className="p-1 bg-blue-100 rounded-lg">
                <MessageSquare className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Overall Assessment</h3>
            </div>
            <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
              <p className="text-blue-800 text-sm leading-relaxed">{feedback.feedback}</p>
            </div>
          </div>
        )}

        {/* Detailed Feedback */}
        {feedback.detailedFeedback && (
          <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-2">
              <div className="p-1 bg-indigo-100 rounded-lg">
                <Lightbulb className="w-4 h-4 text-indigo-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Detailed Analysis</h3>
            </div>
            <div className="bg-indigo-50 rounded-lg p-3 border border-indigo-200">
              <p className="text-indigo-800 text-sm leading-relaxed whitespace-pre-wrap">{feedback.detailedFeedback}</p>
            </div>
          </div>
        )}
      </div>

      {/* Compact Main Feedback Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
        {/* What You Got Right - Level 3 Specific */}
        {feedback.correctAspects && feedback.correctAspects.length > 0 && (
          <div className="bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-emerald-100 rounded-lg">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">What You Got Right</h3>
            </div>
            <ul className="space-y-2">
              {feedback.correctAspects.map((aspect, index) => (
                <li key={index} className="flex items-start space-x-2 text-emerald-800">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{aspect}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* What Needs Correction - Level 3 Specific */}
        {feedback.incorrectAspects && feedback.incorrectAspects.length > 0 && (
          <div className="bg-gradient-to-br from-red-50 to-rose-50 border border-red-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-red-100 rounded-lg">
                <XCircle className="w-4 h-4 text-red-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">What Needs Correction</h3>
            </div>
            <ul className="space-y-2">
              {feedback.incorrectAspects.map((aspect, index) => (
                <li key={index} className="flex items-start space-x-2 text-red-800">
                  <span className="w-1.5 h-1.5 bg-red-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{aspect}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* What Was Missing - Level 3 Specific */}
        {feedback.missingAspects && feedback.missingAspects.length > 0 && (
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-amber-100 rounded-lg">
                <TrendingUp className="w-4 h-4 text-amber-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">What Was Missing</h3>
            </div>
            <ul className="space-y-2">
              {feedback.missingAspects.map((aspect, index) => (
                <li key={index} className="flex items-start space-x-2 text-amber-800">
                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{aspect}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Knowledge Gaps - Level 3 Specific */}
        {feedback.knowledgeGaps && feedback.knowledgeGaps.length > 0 && (
          <div className="bg-gradient-to-br from-orange-50 to-red-50 border border-orange-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-orange-100 rounded-lg">
                <BookOpen className="w-4 h-4 text-orange-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Knowledge Gaps to Address</h3>
            </div>
            <ul className="space-y-2">
              {feedback.knowledgeGaps.map((gap, index) => (
                <li key={index} className="flex items-start space-x-2 text-orange-800">
                  <span className="w-1.5 h-1.5 bg-orange-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{gap}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Improvement Suggestions - Enhanced Level 3 Specific */}
        {feedback.improvements && feedback.improvements.length > 0 && (
          <div className="bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-purple-100 rounded-lg">
                <TrendingUp className="w-4 h-4 text-purple-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Improvement Suggestions</h3>
            </div>
            <ul className="space-y-2">
              {feedback.improvements.map((improvement, index) => (
                <li key={index} className="flex items-start space-x-2 text-purple-800">
                  <span className="w-1.5 h-1.5 bg-purple-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{improvement}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Teacher's Personal Comment - Level 3 Specific */}
        {feedback.teacherComment && (
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4 shadow-sm lg:col-span-2 xl:col-span-3">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-blue-100 rounded-lg">
                <Lightbulb className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Teacher&apos;s Comment</h3>
            </div>
            <p className="text-blue-800 text-sm leading-relaxed italic">&quot;{feedback.teacherComment}&quot;</p>
          </div>
        )}

        {/* Fallback to generic feedback if Level 3 specific fields are not available */}
        {(!feedback.correctAspects || feedback.correctAspects.length === 0) &&
         feedback.strengths && feedback.strengths.length > 0 && (
          <div className="bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-emerald-100 rounded-lg">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Strengths</h3>
            </div>
            <ul className="space-y-2">
              {feedback.strengths.map((strength, index) => (
                <li key={index} className="flex items-start space-x-2 text-emerald-800">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{strength}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(!feedback.incorrectAspects || feedback.incorrectAspects.length === 0) &&
         (!feedback.missingAspects || feedback.missingAspects.length === 0) &&
         feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-amber-100 rounded-lg">
                <TrendingUp className="w-4 h-4 text-amber-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Areas for Improvement</h3>
            </div>
            <ul className="space-y-2">
              {feedback.areasForImprovement.map((area, index) => (
                <li key={index} className="flex items-start space-x-2 text-amber-800">
                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{area}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {feedback.nextSteps && feedback.nextSteps.length > 0 && (
          <div className="bg-gradient-to-br from-violet-50 to-purple-50 border border-violet-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-violet-100 rounded-lg">
                <Target className="w-4 h-4 text-violet-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Next Steps</h3>
            </div>
            <ul className="space-y-2">
              {feedback.nextSteps.map((step, index) => (
                <li key={index} className="flex items-start space-x-2 text-violet-800">
                  <span className="w-1.5 h-1.5 bg-violet-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{step}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Compact Performance Metrics */}
      {(feedback.conceptualUnderstanding || feedback.appliedThinking || feedback.depthAndQuality || feedback.communication) && (
        <div className="mb-4">
          <div className="flex items-center space-x-2 mb-2">
            <div className="p-1 bg-purple-100 rounded-lg">
              <Target className="w-4 h-4 text-purple-600" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">Performance Analysis</h3>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
            {feedback.conceptualUnderstanding !== undefined && (
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg border border-blue-200 shadow-sm p-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-blue-600 mb-1">
                    {feedback.conceptualUnderstanding}%
                  </div>
                  <div className="text-xs font-semibold text-blue-800 mb-1">Conceptual Understanding</div>
                  <div className="w-full bg-blue-200 rounded-full h-1.5">
                    <div
                      className="bg-blue-600 h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${feedback.conceptualUnderstanding}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            )}

            {feedback.appliedThinking !== undefined && (
              <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-lg border border-emerald-200 shadow-sm p-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-emerald-600 mb-1">
                    {feedback.appliedThinking}%
                  </div>
                  <div className="text-xs font-semibold text-emerald-800 mb-1">Applied Thinking</div>
                  <div className="w-full bg-emerald-200 rounded-full h-1.5">
                    <div
                      className="bg-emerald-600 h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${feedback.appliedThinking}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            )}

            {feedback.depthAndQuality !== undefined && (
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-lg border border-amber-200 shadow-sm p-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-amber-600 mb-1">
                    {feedback.depthAndQuality}%
                  </div>
                  <div className="text-xs font-semibold text-amber-800 mb-1">Depth & Quality</div>
                  <div className="w-full bg-amber-200 rounded-full h-1.5">
                    <div
                      className="bg-amber-600 h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${feedback.depthAndQuality}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            )}

            {feedback.communication !== undefined && (
              <div className="bg-gradient-to-br from-violet-50 to-purple-50 rounded-lg border border-violet-200 shadow-sm p-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-violet-600 mb-1">
                    {feedback.communication}%
                  </div>
                  <div className="text-xs font-semibold text-violet-800 mb-1">Communication</div>
                  <div className="w-full bg-violet-200 rounded-full h-1.5">
                    <div
                      className="bg-violet-600 h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${feedback.communication}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Evaluation Reasoning */}
          {feedback.evaluationReasoning && (
            <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
              <div className="flex items-center space-x-2 mb-2">
                <Lightbulb className="w-3 h-3 text-gray-600" />
                <span className="text-xs font-semibold text-gray-700">Evaluation Reasoning</span>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">{feedback.evaluationReasoning}</p>
            </div>
          )}
        </div>
      )}

      {/* Compact Study Resources Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3 mb-4">
        {/* Study Recommendations - Level 3 Specific */}
        {feedback.studyRecommendations && feedback.studyRecommendations.length > 0 && (
          <div className="bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-indigo-100 rounded-lg">
                <BookOpen className="w-4 h-4 text-indigo-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Study Recommendations</h3>
            </div>
            <ul className="space-y-2">
              {feedback.studyRecommendations.map((recommendation, index) => (
                <li key={index} className="flex items-start space-x-2 text-indigo-800">
                  <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{recommendation}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Concepts to Review - Level 3 Specific */}
        {feedback.conceptsToReview && feedback.conceptsToReview.length > 0 && (
          <div className="bg-gradient-to-br from-purple-50 to-violet-50 border border-purple-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-purple-100 rounded-lg">
                <Target className="w-4 h-4 text-purple-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Concepts to Review</h3>
            </div>
            <ul className="space-y-2">
              {feedback.conceptsToReview.map((concept, index) => (
                <li key={index} className="flex items-start space-x-2 text-purple-800">
                  <span className="w-1.5 h-1.5 bg-purple-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{concept}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Practice Activities - Level 3 Specific */}
        {feedback.practiceActivities && feedback.practiceActivities.length > 0 && (
          <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-lg p-4 shadow-sm">
            <div className="flex items-center space-x-2 mb-3">
              <div className="p-1 bg-green-100 rounded-lg">
                <TrendingUp className="w-4 h-4 text-green-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">Practice Activities</h3>
            </div>
            <ul className="space-y-2">
              {feedback.practiceActivities.map((activity, index) => (
                <li key={index} className="flex items-start space-x-2 text-green-800">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full mt-1.5 flex-shrink-0"></span>
                  <span className="text-sm leading-relaxed">{activity}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Enhanced Action Buttons - Hidden for Level 3 as choices are shown separately */}
      {feedback.level !== 3 && (
        <div className="flex justify-center space-x-6">
          {feedback.shouldRetry && !feedback.isCorrect && (
            <button
              onClick={onNext}
              className="px-8 py-4 bg-gradient-to-r from-amber-600 to-orange-600 text-white rounded-xl hover:from-amber-700 hover:to-orange-700 transition-all duration-300 font-semibold flex items-center space-x-3 text-base shadow-lg hover:shadow-xl transform hover:scale-105"
              disabled={isLoading}
            >
              <Target className="w-5 h-5" />
              <span>Try Again</span>
            </button>
          )}

          {(feedback.isCorrect || !feedback.shouldRetry) && (
            <button
              onClick={onNext}
              className="px-8 py-4 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl hover:from-purple-700 hover:to-indigo-700 transition-all duration-300 font-semibold flex items-center space-x-3 text-base shadow-lg hover:shadow-xl transform hover:scale-105"
              disabled={isLoading}
            >
              {getNextActionIcon()}
              <span>{getNextActionText()}</span>
            </button>
          )}
        </div>
      )}

      {/* Compact Mastery Achievement */}
      {feedback.hasAchievedMastery && (
        <div className="mt-4 bg-gradient-to-r from-emerald-100 to-green-100 border border-emerald-300 rounded-lg p-4 text-center shadow-sm">
          <div className="flex items-center justify-center space-x-3 mb-3">
            <div className="p-2 bg-emerald-200 rounded-lg animate-pulse">
              <Award className="w-5 h-5 text-emerald-700" />
            </div>
            <h3 className="text-base font-bold text-emerald-800">🎉 Mastery Achieved!</h3>
          </div>
          <p className="text-emerald-700 text-sm leading-relaxed mb-3">
            Congratulations! You&apos;ve demonstrated mastery of this concept through practical application.
            This atom will be reviewed less frequently going forward.
          </p>
          <div className="flex items-center justify-center space-x-4 text-xs text-emerald-700">
            <div className="flex items-center space-x-1">
              <CheckCircle className="w-3 h-3" />
              <span>Concept mastered</span>
            </div>
            <div className="flex items-center space-x-1">
              <Target className="w-3 h-3" />
              <span>Application successful</span>
            </div>
          </div>
        </div>
      )}

      {/* Evaluation Metadata - Level 3 Specific */}
      {feedback.evaluationMetadata && (
        <div className="bg-gradient-to-br from-gray-50 to-slate-50 border border-gray-200 rounded-lg p-4 shadow-sm">
          <div className="flex items-center space-x-2 mb-3">
            <div className="p-1 bg-gray-100 rounded-lg">
              <Info className="w-4 h-4 text-gray-600" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">Evaluation Details</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Text Similarity Score */}
            {feedback.evaluationMetadata.textSimilarity !== undefined && (
              <div className="bg-white rounded-lg border border-gray-200 p-3">
                <div className="flex items-center space-x-2 mb-2">
                  <BarChart3 className="w-3 h-3 text-blue-600" />
                  <span className="text-xs font-semibold text-gray-700">Text Similarity</span>
                </div>
                <div className="text-lg font-bold text-blue-600 mb-1">
                  {(feedback.evaluationMetadata.textSimilarity * 100).toFixed(1)}%
                </div>
                <div className="w-full bg-blue-200 rounded-full h-1.5">
                  <div
                    className="bg-blue-600 h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${feedback.evaluationMetadata.textSimilarity * 100}%` }}
                  ></div>
                </div>
                <div className="text-xs text-gray-600 mt-1">
                  Alignment with expected approach
                </div>
              </div>
            )}

            {/* Penalty Applied */}
            {feedback.evaluationMetadata.penaltyApplied !== undefined && (
              <div className="bg-white rounded-lg border border-gray-200 p-3">
                <div className="flex items-center space-x-2 mb-2">
                  <Target className="w-3 h-3 text-amber-600" />
                  <span className="text-xs font-semibold text-gray-700">Score Adjustment</span>
                </div>
                <div className={`text-lg font-bold mb-1 ${feedback.evaluationMetadata.penaltyApplied ? 'text-amber-600' : 'text-green-600'}`}>
                  {feedback.evaluationMetadata.penaltyApplied ? 'Applied' : 'None'}
                </div>
                <div className="text-xs text-gray-600">
                  {feedback.evaluationMetadata.penaltyApplied
                    ? 'Score reduced due to low similarity'
                    : 'No penalty applied'}
                </div>
              </div>
            )}

            {/* Evaluation Method */}
            {feedback.evaluationMetadata.evaluationMethod && (
              <div className="bg-white rounded-lg border border-gray-200 p-3">
                <div className="flex items-center space-x-2 mb-2">
                  <Lightbulb className="w-3 h-3 text-purple-600" />
                  <span className="text-xs font-semibold text-gray-700">Method</span>
                </div>
                <div className="text-sm font-medium text-purple-600 mb-1">
                  {feedback.evaluationMetadata.evaluationMethod}
                </div>
                <div className="text-xs text-gray-600">
                  Evaluation approach used
                </div>
              </div>
            )}

            {/* Evaluation Time */}
            {feedback.evaluationMetadata.evaluationTime && (
              <div className="bg-white rounded-lg border border-gray-200 p-3">
                <div className="flex items-center space-x-2 mb-2">
                  <Clock className="w-3 h-3 text-indigo-600" />
                  <span className="text-xs font-semibold text-gray-700">Evaluated</span>
                </div>
                <div className="text-xs text-indigo-600 font-medium">
                  {new Date(feedback.evaluationMetadata.evaluationTime).toLocaleString()}
                </div>
                <div className="text-xs text-gray-600">
                  Evaluation timestamp
                </div>
              </div>
            )}

            {/* Model Version */}
            {feedback.evaluationMetadata.modelVersion && (
              <div className="bg-white rounded-lg border border-gray-200 p-3">
                <div className="flex items-center space-x-2 mb-2">
                  <Info className="w-3 h-3 text-green-600" />
                  <span className="text-xs font-semibold text-gray-700">AI Model</span>
                </div>
                <div className="text-xs text-green-600 font-medium">
                  {feedback.evaluationMetadata.modelVersion}
                </div>
                <div className="text-xs text-gray-600">
                  AI model version
                </div>
              </div>
            )}

            {/* Question ID */}
            {feedback.evaluationMetadata.questionId && (
              <div className="bg-white rounded-lg border border-gray-200 p-3">
                <div className="flex items-center space-x-2 mb-2">
                  <Target className="w-3 h-3 text-gray-600" />
                  <span className="text-xs font-semibold text-gray-700">Question ID</span>
                </div>
                <div className="text-xs text-gray-600 font-mono">
                  {feedback.evaluationMetadata.questionId.substring(0, 8)}...
                </div>
                <div className="text-xs text-gray-600">
                  Evaluation reference
                </div>
              </div>
            )}
          </div>

          {/* Additional Data */}
          {feedback.evaluationMetadata.additionalData && Object.keys(feedback.evaluationMetadata.additionalData).length > 0 && (
            <div className="mt-3 pt-3 border-t border-gray-200">
              <div className="text-xs font-semibold text-gray-700 mb-2">Additional Evaluation Data:</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {Object.entries(feedback.evaluationMetadata.additionalData).map(([key, value]) => (
                  <div key={key} className="bg-gray-50 rounded p-2">
                    <span className="text-xs font-medium text-gray-700">{key}:</span>
                    <span className="text-xs text-gray-600 ml-1">{String(value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Compact Action Buttons */}
      {showActionButtons && onContinueToNextAtom && onPauseSession && (
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="flex justify-center space-x-3">
            <button
              onClick={() => {
                onResetCurrentAction?.();
                onContinueToNextAtom?.();
              }}
              disabled={isSubmitting}
              className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 text-base font-bold shadow-lg"
            >
              <ArrowRight className="w-4 h-4" />
              <span>Continue Learning</span>
            </button>
            <button
              onClick={() => {
                onResetCurrentAction?.();
                onPauseSession?.();
              }}
              disabled={isPausing}
              className="px-6 py-3 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 text-base font-bold shadow-lg"
            >
              <Pause className="w-4 h-4" />
              <span>Take a Break</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
