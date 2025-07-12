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
  AlertTriangle
} from 'lucide-react';

interface Level3FeedbackDisplayProps {
  feedback: UnifiedEvaluationResult;
  onNext: () => void;
  isLoading?: boolean;
}

// Level 3 specific constants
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
      return 'text-green-600';
    } else if (feedback.score >= LEVEL3_CONSTANTS.GOOD_SCORE) {
      return 'text-blue-600';
    } else if (feedback.score >= LEVEL3_CONSTANTS.PASSING_SCORE) {
      return 'text-yellow-600';
    } else {
      return 'text-red-600';
    }
  };

  const getScoreIcon = () => {
    if (feedback.score >= LEVEL3_CONSTANTS.EXCELLENT_SCORE) {
      return <Award className="w-6 h-6 text-green-600" />;
    } else if (feedback.score >= LEVEL3_CONSTANTS.PASSING_SCORE) {
      return <CheckCircle className="w-6 h-6 text-blue-600" />;
    } else {
      return <XCircle className="w-6 h-6 text-red-600" />;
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
        return 'Retry Level 3';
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
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="flex items-center justify-center space-x-3 mb-4">
          {getScoreIcon()}
          <h1 className="text-2xl font-bold text-gray-900">Level 3 Results</h1>
        </div>
        <div className="flex items-center justify-center space-x-4">
          <span className={`text-3xl font-bold ${getScoreColor()}`}>
            {feedback.score}%
          </span>
          <span className={`text-lg font-medium ${getScoreColor()}`}>
            {getScoreLabel()}
          </span>
        </div>
      </div>

      {/* Main Feedback Card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
        {/* Overall Feedback */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">Overall Assessment</h3>
          <p className="text-gray-700 leading-relaxed">{feedback.feedback}</p>
        </div>

        {/* Detailed Feedback */}
        {feedback.detailedFeedback && (
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Detailed Analysis</h3>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-gray-700 leading-relaxed">{feedback.detailedFeedback}</p>
            </div>
          </div>
        )}

        {/* Strengths */}
        {feedback.strengths && feedback.strengths.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center space-x-2 mb-3">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <h3 className="text-lg font-semibold text-gray-900">Strengths</h3>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <ul className="space-y-2">
                {feedback.strengths.map((strength, index) => (
                  <li key={index} className="flex items-start space-x-2 text-green-800">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span>{strength}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Areas for Improvement */}
        {feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center space-x-2 mb-3">
              <TrendingUp className="w-5 h-5 text-orange-600" />
              <h3 className="text-lg font-semibold text-gray-900">Areas for Improvement</h3>
            </div>
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
              <ul className="space-y-2">
                {feedback.areasForImprovement.map((area, index) => (
                  <li key={index} className="flex items-start space-x-2 text-orange-800">
                    <span className="w-1.5 h-1.5 bg-orange-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span>{area}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Next Steps */}
        {feedback.nextSteps && feedback.nextSteps.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center space-x-2 mb-3">
              <Lightbulb className="w-5 h-5 text-blue-600" />
              <h3 className="text-lg font-semibold text-gray-900">Next Steps</h3>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <ul className="space-y-2">
                {feedback.nextSteps.map((step, index) => (
                  <li key={index} className="flex items-start space-x-2 text-blue-800">
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full mt-2 flex-shrink-0"></span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Performance Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Mastery Status */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Award className="w-5 h-5 text-purple-600" />
            <h4 className="font-semibold text-gray-900">Mastery Status</h4>
          </div>
          <div className="text-center">
            <div className={`text-2xl font-bold ${
              feedback.hasAchievedMastery ? 'text-green-600' : 'text-gray-400'
            }`}>
              {feedback.hasAchievedMastery ? '✓' : '○'}
            </div>
            <p className="text-sm text-gray-600 mt-1">
              {feedback.hasAchievedMastery ? 'Mastered' : 'In Progress'}
            </p>
          </div>
        </div>

        {/* Review Interval */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Clock className="w-5 h-5 text-blue-600" />
            <h4 className="font-semibold text-gray-900">Next Review</h4>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {feedback.reviewIntervalDays}
            </div>
            <p className="text-sm text-gray-600 mt-1">
              {feedback.reviewIntervalDays === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>

        {/* Confidence Score */}
        {feedback.confidenceScore && (
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center space-x-2 mb-2">
              <Target className="w-5 h-5 text-green-600" />
              <h4 className="font-semibold text-gray-900">Confidence</h4>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {Math.round(feedback.confidenceScore * 100)}%
              </div>
              <p className="text-sm text-gray-600 mt-1">AI Confidence</p>
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        {feedback.shouldRetry && !feedback.isCorrect && (
          <button
            onClick={onNext}
            className="px-6 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-medium flex items-center space-x-2"
            disabled={isLoading}
          >
            <Target className="w-4 h-4" />
            <span>Try Again</span>
          </button>
        )}
        
        {(feedback.isCorrect || !feedback.shouldRetry) && (
          <button
            onClick={onNext}
            className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium flex items-center space-x-2"
            disabled={isLoading}
          >
            {getNextActionIcon()}
            <span>{getNextActionText()}</span>
          </button>
        )}
      </div>

      {/* Mastery Achievement */}
      {feedback.hasAchievedMastery && (
        <div className="mt-6 bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-6 text-center">
          <div className="flex items-center justify-center space-x-2 mb-3">
            <Award className="w-6 h-6 text-green-600" />
            <h3 className="text-lg font-bold text-green-800">🎉 Mastery Achieved!</h3>
          </div>
          <p className="text-green-700">
            Congratulations! You've demonstrated mastery of this concept through practical application. 
            This atom will be reviewed less frequently going forward.
          </p>
        </div>
      )}
    </div>
  );
}
