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
  FileText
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
  PASSING_SCORE: 60,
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

  const getScoreIcon = () => {
    if (feedback.score >= LEVEL3_CONSTANTS.EXCELLENT_SCORE) {
      return <Award className="w-8 h-8 text-[var(--success)]" />;
    } else if (feedback.score >= LEVEL3_CONSTANTS.PASSING_SCORE) {
      return <CheckCircle className="w-8 h-8 text-[var(--primary)]" />;
    } else {
      return <XCircle className="w-8 h-8 text-[var(--error)]" />;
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
      <div className="bg-gradient-to-r from-purple-100 to-indigo-100 rounded-xl border border-purple-300 p-8 text-center shadow-sm">
        <div className="flex items-center justify-center space-x-4 mb-6">
          <div className="p-3 bg-purple-200 rounded-xl">
            {getScoreIcon()}
          </div>
          <h1 className="font-bold text-purple-900 text-2xl">Application Results</h1>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center space-y-3 sm:space-y-0 sm:space-x-6">
          <span className={`text-5xl font-bold ${getScoreColor()}`}>
            {feedback.score}%
          </span>
          <div className="flex flex-col items-center sm:items-start">
            <span className={`text-lg font-semibold ${getScoreColor()}`}>
              {getScoreLabel()}
            </span>
            <span className="text-sm text-purple-700">Application Score</span>
          </div>
        </div>
        <div className="flex items-center justify-center space-x-6 mt-6 text-sm text-purple-700">
          <div className="flex items-center space-x-1">
            <Target className="w-4 h-4" />
            <span>Real-world application</span>
          </div>
          <div className="flex items-center space-x-1">
            <CheckCircle className="w-4 h-4" />
            <span>Concept mastery</span>
          </div>
        </div>
      </div>

      {/* Enhanced Main Feedback Card */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8">
        {/* Overall Feedback */}
        <div className="mb-8">
          <div className="flex items-center space-x-3 mb-4">
            <div className="p-2 bg-blue-100 rounded-lg">
              <FileText className="w-5 h-5 text-blue-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Overall Assessment</h3>
          </div>
          <div className="bg-blue-50 rounded-lg p-6 border border-blue-200">
            <p className="text-blue-800 leading-relaxed">{feedback.feedback}</p>
          </div>
        </div>

        {/* Enhanced Detailed Feedback */}
        {feedback.detailedFeedback && (
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-indigo-100 rounded-lg">
                <Lightbulb className="w-5 h-5 text-indigo-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Detailed Analysis</h3>
            </div>
            <div className="bg-indigo-50 rounded-lg p-6 border border-indigo-200">
              <p className="text-indigo-800 leading-relaxed">{feedback.detailedFeedback}</p>
            </div>
          </div>
        )}

        {/* Enhanced Strengths */}
        {feedback.strengths && feedback.strengths.length > 0 && (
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

        {/* Enhanced Areas for Improvement */}
        {feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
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

        {/* Enhanced Next Steps */}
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
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Target className="w-5 h-5 text-purple-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Detailed Performance Analysis</h3>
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

      {/* Enhanced Performance Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
        {/* Mastery Status */}
        <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-xl border border-purple-200 shadow-sm p-6">
          <div className="flex items-center space-x-3 mb-4">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Award className="w-5 h-5 text-purple-600" />
            </div>
            <h4 className="text-sm font-semibold text-purple-800">Mastery Status</h4>
          </div>
          <div className="text-center">
            <div className={`text-4xl font-bold transition-colors duration-300 ${
              feedback.hasAchievedMastery ? 'text-emerald-600' : 'text-gray-400'
            }`}>
              {feedback.hasAchievedMastery ? '✓' : '○'}
            </div>
            <p className="text-sm text-purple-700 mt-2 font-medium">
              {feedback.hasAchievedMastery ? 'Mastered' : 'In Progress'}
            </p>
          </div>
        </div>

        {/* Review Interval */}
        <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl border border-blue-200 shadow-sm p-6">
          <div className="flex items-center space-x-3 mb-4">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Clock className="w-5 h-5 text-blue-600" />
            </div>
            <h4 className="text-sm font-semibold text-blue-800">Next Review</h4>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold text-blue-600">
              {feedback.reviewIntervalDays}
            </div>
            <p className="text-sm text-blue-700 mt-2 font-medium">
              {feedback.reviewIntervalDays === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>

        {/* Confidence Score */}
        {feedback.confidenceScore && (
          <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-xl border border-emerald-200 shadow-sm p-6">
            <div className="flex items-center space-x-3 mb-4">
              <div className="p-2 bg-emerald-100 rounded-lg">
                <Target className="w-5 h-5 text-emerald-600" />
              </div>
              <h4 className="text-sm font-semibold text-emerald-800">Confidence</h4>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-emerald-600">
                {Math.round(feedback.confidenceScore * 100)}%
              </div>
              <p className="text-sm text-emerald-700 mt-2 font-medium">AI Confidence</p>
            </div>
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
            Congratulations! You've demonstrated mastery of this concept through practical application.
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
