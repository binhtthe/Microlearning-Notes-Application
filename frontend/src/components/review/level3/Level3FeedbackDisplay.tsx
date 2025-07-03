'use client';

import React from 'react';
import {
  CheckCircle,
  XCircle,
  Award,
  Star,
  TrendingUp,
  Brain,
  Target,
  ArrowRight,
  Trophy,
  Crown,
  Sparkles,
  BarChart3,
  Lightbulb,
  Zap
} from 'lucide-react';
import { Level3FeedbackData } from '@/services/level3ApiService';

export interface Level3FeedbackDisplayProps {
  feedback: Level3FeedbackData;
  onNext: () => void;
  isLoading: boolean;
}

export function Level3FeedbackDisplay({
  feedback,
  onNext,
  isLoading
}: Level3FeedbackDisplayProps) {
  const getScoreIcon = () => {
    if (feedback.score >= 90) {
      return <Crown className="w-6 h-6 text-yellow-600" />;
    } else if (feedback.score >= 80) {
      return <Trophy className="w-6 h-6 text-purple-600" />;
    } else if (feedback.score >= 70) {
      return <Award className="w-6 h-6 text-blue-600" />;
    } else if (feedback.score >= 60) {
      return <CheckCircle className="w-6 h-6 text-green-600" />;
    } else {
      return <XCircle className="w-6 h-6 text-red-600" />;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-yellow-600';
    if (score >= 80) return 'text-purple-600';
    if (score >= 70) return 'text-blue-600';
    if (score >= 60) return 'text-green-600';
    return 'text-red-600';
  };

  const getEvaluationLevelColor = (level: string) => {
    switch (level.toLowerCase()) {
      case 'mastery':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'proficient':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'developing':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'emerging':
        return 'bg-green-100 text-green-800 border-green-300';
      default:
        return 'bg-red-100 text-red-800 border-red-300';
    }
  };

  const getNextActionIcon = () => {
    switch (feedback.nextAction) {
      case 'level_3_completed_mastery_achieved':
        return <Crown className="w-4 h-4" />;
      case 'level_3_failed_user_choice':
        return <ArrowRight className="w-4 h-4" />;
      case 'retry_level_3':
        return <Target className="w-4 h-4" />;
      default:
        return <ArrowRight className="w-4 h-4" />;
    }
  };

  const getNextActionText = () => {
    switch (feedback.nextAction) {
      case 'level_3_completed_mastery_achieved':
        return 'Complete Mastery - Continue to Self-Evaluation';
      case 'level_3_failed_user_choice':
        return 'Choose Next Action';
      case 'retry_level_3':
        return 'Retry Level 3';
      default:
        return 'Continue';
    }
  };

  const getMasteryBadge = () => {
    if (feedback.hasAchievedMastery) {
      return (
        <div className="inline-flex items-center space-x-2 bg-gradient-to-r from-yellow-100 to-orange-100 border border-yellow-300 rounded-full px-4 py-2">
          <Crown className="w-4 h-4 text-yellow-600" />
          <span className="font-semibold text-yellow-800">Mastery Achieved!</span>
          <Sparkles className="w-3 h-3 text-yellow-500" />
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Main Feedback Card */}
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6 shadow-lg">
        {/* Header with Score */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            {getScoreIcon()}
            <div>
              <h3 className="text-xl font-bold text-[var(--foreground)] flex items-center space-x-2">
                <span>{feedback.hasAchievedMastery ? 'Outstanding Work!' : 'Level 3 Complete!'}</span>
                {feedback.hasAchievedMastery && <Sparkles className="w-5 h-5 text-yellow-500" />}
              </h3>
              <p className="text-[var(--foreground-secondary)]">
                AI Evaluation Complete
              </p>
            </div>
          </div>
          
          <div className="text-right">
            <div className={`text-3xl font-bold ${getScoreColor(feedback.score)}`}>
              {feedback.score}%
            </div>
            <div className={`inline-flex px-3 py-1 rounded-full text-sm font-medium border ${getEvaluationLevelColor(feedback.evaluationLevel)}`}>
              {feedback.evaluationLevel}
            </div>
          </div>
        </div>

        {/* Mastery Badge */}
        {feedback.hasAchievedMastery && (
          <div className="mb-6 text-center">
            {getMasteryBadge()}
          </div>
        )}

        {/* Quick Feedback */}
        <div className="bg-gradient-to-r from-pink-50 to-purple-50 rounded-lg p-4 mb-6 border border-pink-200">
          <div className="flex items-start space-x-3">
            <Brain className="w-5 h-5 text-pink-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-medium text-pink-800 mb-2">AI Feedback</h4>
              <p className="text-pink-700 text-sm leading-relaxed">
                {feedback.feedback}
              </p>
            </div>
          </div>
        </div>

        {/* Detailed Feedback */}
        {feedback.detailedFeedback && (
          <div className="bg-blue-50 rounded-lg p-4 mb-6 border border-blue-200">
            <div className="flex items-start space-x-3">
              <Lightbulb className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="font-medium text-blue-800 mb-2">Detailed Analysis</h4>
                <p className="text-blue-700 text-sm leading-relaxed whitespace-pre-wrap">
                  {feedback.detailedFeedback}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Criterion Scores */}
      {feedback.criterionScores && feedback.criterionScores.length > 0 && (
        <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
          <div className="flex items-center space-x-2 mb-4">
            <BarChart3 className="w-5 h-5 text-purple-600" />
            <h4 className="text-lg font-semibold text-[var(--foreground)]">Evaluation Breakdown</h4>
          </div>
          
          <div className="space-y-4">
            {feedback.criterionScores.map((criterion, index) => (
              <div key={index} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--foreground)]">{criterion.criterionName}</span>
                  <span className="text-sm font-semibold text-purple-600">
                    {criterion.score}/{criterion.maxScore}
                  </span>
                </div>
                
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-gradient-to-r from-purple-500 to-pink-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${(criterion.score / criterion.maxScore) * 100}%` }}
                  />
                </div>
                
                {criterion.feedback && (
                  <p className="text-sm text-[var(--foreground-secondary)] italic">
                    {criterion.feedback}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mastery Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Brain className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-medium text-[var(--foreground-secondary)]">Conceptual</span>
          </div>
          <div className="text-xl font-bold text-blue-600">
            {Math.round(feedback.conceptualUnderstanding * 100)}%
          </div>
        </div>

        <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Zap className="w-4 h-4 text-purple-600" />
            <span className="text-sm font-medium text-[var(--foreground-secondary)]">Application</span>
          </div>
          <div className="text-xl font-bold text-purple-600">
            {Math.round(feedback.applicationSkill * 100)}%
          </div>
        </div>

        <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Target className="w-4 h-4 text-green-600" />
            <span className="text-sm font-medium text-[var(--foreground-secondary)]">Practical</span>
          </div>
          <div className="text-xl font-bold text-green-600">
            {Math.round(feedback.practicalRelevance * 100)}%
          </div>
        </div>

        <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Star className="w-4 h-4 text-yellow-600" />
            <span className="text-sm font-medium text-[var(--foreground-secondary)]">Confidence</span>
          </div>
          <div className="text-xl font-bold text-yellow-600">
            {Math.round(feedback.confidenceScore * 100)}%
          </div>
        </div>
      </div>

      {/* Performance Summary */}
      {feedback.performance && (
        <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
          <div className="flex items-center space-x-2 mb-4">
            <TrendingUp className="w-5 h-5 text-green-600" />
            <h4 className="text-lg font-semibold text-[var(--foreground)]">Performance Summary</h4>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div>
              <span className="text-[var(--foreground-secondary)]">Overall Accuracy:</span>
              <span className="ml-2 font-semibold text-[var(--foreground)]">
                {Math.round(feedback.performance.overallAccuracy * 100)}%
              </span>
            </div>
            <div>
              <span className="text-[var(--foreground-secondary)]">Time Spent:</span>
              <span className="ml-2 font-semibold text-[var(--foreground)]">
                {Math.round(feedback.performance.totalTimeSpent / 60)} min
              </span>
            </div>
            <div>
              <span className="text-[var(--foreground-secondary)]">Mastery Level:</span>
              <span className="ml-2 font-semibold text-[var(--foreground)]">
                {Math.round(feedback.performance.conceptualMastery * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Next Action Button */}
      <div className="flex justify-center">
        <button
          onClick={onNext}
          disabled={isLoading}
          className="px-8 py-4 bg-gradient-to-r from-pink-500 to-purple-500 text-white font-semibold rounded-lg hover:from-pink-600 hover:to-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center space-x-3 shadow-lg"
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Processing...</span>
            </>
          ) : (
            <>
              {getNextActionIcon()}
              <span>{getNextActionText()}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
