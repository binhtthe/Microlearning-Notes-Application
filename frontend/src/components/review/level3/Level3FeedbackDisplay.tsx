import React from 'react';
import { UnifiedEvaluationResult } from '@/hooks/useUnifiedSession';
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
  Brain,
  Search,
  MessageSquare,
  Users,
  BarChart3,
  AlertTriangle
} from 'lucide-react';

interface Level3FeedbackDisplayProps {
  feedback: UnifiedEvaluationResult;
  onNext: () => void;
  isLoading?: boolean;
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
  isLoading = false 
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
    <div className="w-full space-y-6">
      {/* Enhanced Header with Level 2 Style */}
      <div className="bg-gradient-to-r from-purple-100 to-indigo-100 rounded-xl border border-purple-300 p-4 text-center shadow-sm">
        <div className="flex items-center justify-center space-x-2 mb-3">
          <div className="p-2 bg-purple-200 rounded-xl">
            {getScoreIcon('w-5 h-5')}
          </div>
          <h1 className="font-bold text-purple-900 text-lg">Application Results</h1>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center space-y-2 sm:space-y-0 sm:space-x-3">
          <span className={`text-3xl font-bold ${getScoreColor()}`}>
            {feedback.score}%
          </span>
          <div className="flex flex-col items-center sm:items-start">
            <span className={`text-base font-semibold ${getScoreColor()}`}>
              {getScoreLabel()}
            </span>
            <span className="text-xs text-purple-700">Application Score</span>
          </div>
        </div>
        <div className="flex items-center justify-center space-x-3 mt-3 text-xs text-purple-700">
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

      {/* Detailed Scoring Breakdown */}
      {(feedback.conceptualUnderstanding || feedback.appliedThinking || feedback.depthAndQuality || feedback.communication) && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-blue-100 rounded-lg">
              <BarChart3 className="w-5 h-5 text-blue-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Detailed Scoring Breakdown</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {feedback.conceptualUnderstanding !== undefined && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Brain className="w-4 h-4 text-purple-600" />
                    <span className="text-sm font-medium text-gray-700">Conceptual Understanding</span>
                  </div>
                  <span className={`text-sm font-semibold ${feedback.conceptualUnderstanding >= 80 ? 'text-green-600' : feedback.conceptualUnderstanding >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                    {feedback.conceptualUnderstanding}/100
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${feedback.conceptualUnderstanding >= 80 ? 'bg-green-500' : feedback.conceptualUnderstanding >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`}
                    style={{ width: `${feedback.conceptualUnderstanding}%` }}
                  />
                </div>
              </div>
            )}

            {feedback.appliedThinking !== undefined && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Target className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-medium text-gray-700">Applied Thinking</span>
                  </div>
                  <span className={`text-sm font-semibold ${feedback.appliedThinking >= 80 ? 'text-green-600' : feedback.appliedThinking >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                    {feedback.appliedThinking}/100
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${feedback.appliedThinking >= 80 ? 'bg-green-500' : feedback.appliedThinking >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`}
                    style={{ width: `${feedback.appliedThinking}%` }}
                  />
                </div>
              </div>
            )}

            {feedback.depthAndQuality !== undefined && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Search className="w-4 h-4 text-indigo-600" />
                    <span className="text-sm font-medium text-gray-700">Depth & Quality</span>
                  </div>
                  <span className={`text-sm font-semibold ${feedback.depthAndQuality >= 80 ? 'text-green-600' : feedback.depthAndQuality >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                    {feedback.depthAndQuality}/100
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${feedback.depthAndQuality >= 80 ? 'bg-green-500' : feedback.depthAndQuality >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`}
                    style={{ width: `${feedback.depthAndQuality}%` }}
                  />
                </div>
              </div>
            )}

            {feedback.communication !== undefined && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <MessageSquare className="w-4 h-4 text-green-600" />
                    <span className="text-sm font-medium text-gray-700">Communication</span>
                  </div>
                  <span className={`text-sm font-semibold ${feedback.communication >= 80 ? 'text-green-600' : feedback.communication >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                    {feedback.communication}/100
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${feedback.communication >= 80 ? 'bg-green-500' : feedback.communication >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`}
                    style={{ width: `${feedback.communication}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Overall Feedback */}
      {feedback.feedback && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-4">
            <div className="p-2 bg-blue-100 rounded-lg">
              <MessageSquare className="w-5 h-5 text-blue-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Overall Assessment</h3>
          </div>
          <div className="bg-blue-50 rounded-lg p-6 border border-blue-200">
            <p className="text-blue-800 leading-relaxed">{feedback.feedback}</p>
          </div>
        </div>
      )}

      {/* Detailed Feedback */}
      {feedback.detailedFeedback && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center space-x-3 mb-4">
            <div className="p-2 bg-indigo-100 rounded-lg">
              <Lightbulb className="w-5 h-5 text-indigo-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Detailed Analysis</h3>
          </div>
          <div className="bg-indigo-50 rounded-lg p-6 border border-indigo-200">
            <p className="text-indigo-800 leading-relaxed whitespace-pre-wrap">{feedback.detailedFeedback}</p>
          </div>
        </div>
      )}

      {/* Enhanced Main Feedback Card */}
      <div>

        {/* What You Got Right - Level 3 Specific */}
        {feedback.correctAspects && feedback.correctAspects.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-emerald-100 rounded-lg">
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">What You Got Right</h3>
            </div>
            <div className="bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200 rounded-xl p-6 shadow-sm">
              <ul className="space-y-3">
                {feedback.correctAspects.map((aspect, index) => (
                  <li key={index} className="flex items-start space-x-3 text-emerald-800">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span className="leading-relaxed">{aspect}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* What Needs Correction - Level 3 Specific */}
        {feedback.incorrectAspects && feedback.incorrectAspects.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-red-100 rounded-lg">
                <XCircle className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">What Needs Correction</h3>
            </div>
            <div className="bg-gradient-to-br from-red-50 to-rose-50 border border-red-200 rounded-xl p-6 shadow-sm">
              <ul className="space-y-3">
                {feedback.incorrectAspects.map((aspect, index) => (
                  <li key={index} className="flex items-start space-x-3 text-red-800">
                    <span className="w-2 h-2 bg-red-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span className="leading-relaxed">{aspect}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* What Was Missing - Level 3 Specific */}
        {feedback.missingAspects && feedback.missingAspects.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-amber-100 rounded-lg">
                <TrendingUp className="w-5 h-5 text-amber-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">What Was Missing</h3>
            </div>
            <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-6 shadow-sm">
              <ul className="space-y-3">
                {feedback.missingAspects.map((aspect, index) => (
                  <li key={index} className="flex items-start space-x-3 text-amber-800">
                    <span className="w-2 h-2 bg-amber-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span className="leading-relaxed">{aspect}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Knowledge Gaps - Level 3 Specific */}
        {feedback.knowledgeGaps && feedback.knowledgeGaps.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-orange-100 rounded-lg">
                <BookOpen className="w-5 h-5 text-orange-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Knowledge Gaps to Address</h3>
            </div>
            <div className="bg-gradient-to-br from-orange-50 to-red-50 border border-orange-200 rounded-xl p-6 shadow-sm">
              <ul className="space-y-3">
                {feedback.knowledgeGaps.map((gap, index) => (
                  <li key={index} className="flex items-start space-x-3 text-orange-800">
                    <span className="w-2 h-2 bg-orange-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span className="leading-relaxed">{gap}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Improvement Suggestions - Enhanced Level 3 Specific */}
        {feedback.improvements && feedback.improvements.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-purple-100 rounded-lg">
                <TrendingUp className="w-5 h-5 text-purple-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Improvement Suggestions</h3>
            </div>
            <div className="bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200 rounded-xl p-6 shadow-sm">
              <ul className="space-y-3">
                {feedback.improvements.map((improvement, index) => (
                  <li key={index} className="flex items-start space-x-3 text-purple-800">
                    <span className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span className="leading-relaxed">{improvement}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Teacher's Personal Comment - Level 3 Specific */}
        {feedback.teacherComment && (
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Lightbulb className="w-5 h-5 text-blue-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Teacher&apos;s Comment</h3>
            </div>
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6 shadow-sm">
              <p className="text-blue-800 leading-relaxed italic">&quot;{feedback.teacherComment}&quot;</p>
            </div>
          </div>
        )}

        {/* Fallback to generic feedback if Level 3 specific fields are not available */}
        {(!feedback.correctAspects || feedback.correctAspects.length === 0) &&
         feedback.strengths && feedback.strengths.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-emerald-100 rounded-lg">
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Strengths</h3>
            </div>
            <div className="bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200 rounded-xl p-6 shadow-sm">
              <ul className="space-y-3">
                {feedback.strengths.map((strength, index) => (
                  <li key={index} className="flex items-start space-x-3 text-emerald-800">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span className="leading-relaxed">{strength}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {(!feedback.incorrectAspects || feedback.incorrectAspects.length === 0) &&
         (!feedback.missingAspects || feedback.missingAspects.length === 0) &&
         feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-amber-100 rounded-lg">
                <TrendingUp className="w-5 h-5 text-amber-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Areas for Improvement</h3>
            </div>
            <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-6 shadow-sm">
              <ul className="space-y-3">
                {feedback.areasForImprovement.map((area, index) => (
                  <li key={index} className="flex items-start space-x-3 text-amber-800">
                    <span className="w-2 h-2 bg-amber-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span className="leading-relaxed">{area}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {feedback.nextSteps && feedback.nextSteps.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-violet-100 rounded-lg">
                <Target className="w-5 h-5 text-violet-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Next Steps</h3>
            </div>
            <div className="bg-gradient-to-br from-violet-50 to-purple-50 border border-violet-200 rounded-xl p-6 shadow-sm">
              <ul className="space-y-3">
                {feedback.nextSteps.map((step, index) => (
                  <li key={index} className="flex items-start space-x-3 text-violet-800">
                    <span className="w-2 h-2 bg-violet-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Level 3 Detailed Scoring Metrics */}
      {(feedback.conceptualUnderstanding || feedback.appliedThinking || feedback.depthAndQuality || feedback.communication) && (
        <div className="mb-8">
          <div className="flex items-center space-x-2 mb-3">
            <div className="p-1 bg-purple-100 rounded-lg">
              <Target className="w-4 h-4 text-purple-600" />
            </div>
            <h3 className="text-base font-bold text-gray-900">Detailed Performance Analysis</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {feedback.conceptualUnderstanding !== undefined && (
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 shadow-sm p-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600 mb-1">
                    {feedback.conceptualUnderstanding}%
                  </div>
                  <div className="text-xs font-semibold text-blue-800 mb-2">Conceptual Understanding</div>
                  <div className="w-full bg-blue-200 rounded-full h-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${feedback.conceptualUnderstanding}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            )}

            {feedback.appliedThinking !== undefined && (
              <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-xl border border-emerald-200 shadow-sm p-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-emerald-600 mb-1">
                    {feedback.appliedThinking}%
                  </div>
                  <div className="text-xs font-semibold text-emerald-800 mb-2">Applied Thinking</div>
                  <div className="w-full bg-emerald-200 rounded-full h-2">
                    <div
                      className="bg-emerald-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${feedback.appliedThinking}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            )}

            {feedback.depthAndQuality !== undefined && (
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl border border-amber-200 shadow-sm p-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-amber-600 mb-1">
                    {feedback.depthAndQuality}%
                  </div>
                  <div className="text-xs font-semibold text-amber-800 mb-2">Depth & Quality</div>
                  <div className="w-full bg-amber-200 rounded-full h-2">
                    <div
                      className="bg-amber-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${feedback.depthAndQuality}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            )}

            {feedback.communication !== undefined && (
              <div className="bg-gradient-to-br from-violet-50 to-purple-50 rounded-xl border border-violet-200 shadow-sm p-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-violet-600 mb-1">
                    {feedback.communication}%
                  </div>
                  <div className="text-xs font-semibold text-violet-800 mb-2">Communication</div>
                  <div className="w-full bg-violet-200 rounded-full h-2">
                    <div
                      className="bg-violet-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${feedback.communication}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Evaluation Reasoning */}
          {feedback.evaluationReasoning && (
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <div className="flex items-center space-x-2 mb-2">
                <Lightbulb className="w-4 h-4 text-gray-600" />
                <span className="text-sm font-semibold text-gray-700">Evaluation Reasoning</span>
              </div>
              <p className="text-sm text-gray-600 leading-relaxed">{feedback.evaluationReasoning}</p>
            </div>
          )}
        </div>
      )}

      {/* Study Recommendations - Level 3 Specific */}
      {feedback.studyRecommendations && feedback.studyRecommendations.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-indigo-100 rounded-lg">
              <BookOpen className="w-5 h-5 text-indigo-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Study Recommendations</h3>
          </div>
          <div className="bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200 rounded-xl p-6 shadow-sm">
            <ul className="space-y-3">
              {feedback.studyRecommendations.map((recommendation, index) => (
                <li key={index} className="flex items-start space-x-3 text-indigo-800">
                  <span className="w-2 h-2 bg-indigo-500 rounded-full mt-2 flex-shrink-0"></span>
                  <span className="leading-relaxed">{recommendation}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Concepts to Review - Level 3 Specific */}
      {feedback.conceptsToReview && feedback.conceptsToReview.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Target className="w-5 h-5 text-purple-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Concepts to Review</h3>
          </div>
          <div className="bg-gradient-to-br from-purple-50 to-violet-50 border border-purple-200 rounded-xl p-6 shadow-sm">
            <ul className="space-y-3">
              {feedback.conceptsToReview.map((concept, index) => (
                <li key={index} className="flex items-start space-x-3 text-purple-800">
                  <span className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0"></span>
                  <span className="leading-relaxed">{concept}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Practice Activities - Level 3 Specific */}
      {feedback.practiceActivities && feedback.practiceActivities.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8 mb-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-green-100 rounded-lg">
              <TrendingUp className="w-5 h-5 text-green-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Recommended Practice Activities</h3>
          </div>
          <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-xl p-6 shadow-sm">
            <ul className="space-y-3">
              {feedback.practiceActivities.map((activity, index) => (
                <li key={index} className="flex items-start space-x-3 text-green-800">
                  <span className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></span>
                  <span className="leading-relaxed">{activity}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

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

      {/* Enhanced Mastery Achievement */}
      {feedback.hasAchievedMastery && (
        <div className="mt-8 bg-gradient-to-r from-emerald-100 to-green-100 border border-emerald-300 rounded-xl p-8 text-center shadow-lg">
          <div className="flex items-center justify-center space-x-4 mb-6">
            <div className="p-3 bg-emerald-200 rounded-xl animate-pulse">
              <Award className="w-8 h-8 text-emerald-700" />
            </div>
            <h3 className="text-xl font-bold text-emerald-800">🎉 Mastery Achieved!</h3>
          </div>
          <p className="text-emerald-700 leading-relaxed text-lg">
            Congratulations! You&apos;ve demonstrated mastery of this concept through practical application.
            This atom will be reviewed less frequently going forward.
          </p>
          <div className="flex items-center justify-center space-x-6 mt-6 text-sm text-emerald-700">
            <div className="flex items-center space-x-1">
              <CheckCircle className="w-4 h-4" />
              <span>Concept mastered</span>
            </div>
            <div className="flex items-center space-x-1">
              <Target className="w-4 h-4" />
              <span>Application successful</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
