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
  RotateCcw,
  Award,
  BookOpen,
  Lightbulb
} from 'lucide-react';
import {
  Level2FeedbackDisplayProps,
  getEvaluationLevelColor,
  getScoreColor,
  LEVEL2_CONSTANTS,
  Level2EvaluationLevel
} from '@/types/level2Session';

export function Level2FeedbackDisplay({
  feedback,
  onNext,
  onRetry,
  showNextButton,
  isLoading
}: Level2FeedbackDisplayProps) {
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
      case 'retry':
        return <RotateCcw className="w-4 h-4" />;
      case 'review_concepts':
        return <BookOpen className="w-4 h-4" />;
      default:
        return <ArrowRight className="w-4 h-4" />;
    }
  };

  const getNextActionText = () => {
    switch (feedback.nextAction) {
      case 'continue':
        return 'Continue to Next Atom';
      case 'move_to_level3':
        return 'Unlock Level 3';
      case 'retry':
        return 'Try Again';
      case 'review_concepts':
        return 'Review Concepts';
      case 'schedule_review':
        return 'Schedule Review';
      default:
        return 'Continue';
    }
  };

  return (
    <div className="space-y-6">
      {/* Main Feedback Card */}
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
        {/* Header with Score */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            {getScoreIcon()}
            <div>
              <h3 className="text-xl font-bold text-[var(--foreground)]">
                {feedback.isCorrect ? 'Well Done!' : 'Keep Improving!'}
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
            <div className={`inline-flex px-3 py-1 rounded-full text-sm font-medium border ${getEvaluationLevelColor(feedback.evaluationLevel as Level2EvaluationLevel)}`}>
              {feedback.evaluationLevel}
            </div>
          </div>
        </div>

        {/* Quick Feedback */}
        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <p className="text-[var(--foreground)] leading-relaxed">
            {feedback.feedback}
          </p>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {/* Semantic Similarity */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <Brain className="w-4 h-4 text-blue-600" />
              <span className="font-medium text-blue-800">Semantic Similarity</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="flex-1 bg-blue-200 rounded-full h-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${feedback.semanticSimilarity}%` }}
                />
              </div>
              <span className="text-blue-700 font-medium text-sm">
                {feedback.semanticSimilarity.toFixed(1)}%
              </span>
            </div>
          </div>

          {/* Concept Coverage */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <Target className="w-4 h-4 text-green-600" />
              <span className="font-medium text-green-800">Concept Coverage</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="flex-1 bg-green-200 rounded-full h-2">
                <div 
                  className="bg-green-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${feedback.conceptCoverage}%` }}
                />
              </div>
              <span className="text-green-700 font-medium text-sm">
                {feedback.conceptCoverage.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>

        {/* Level 3 Unlock */}
        {feedback.shouldUnlockLevel3 && (
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-4 mb-6">
            <div className="flex items-center space-x-3">
              <Star className="w-6 h-6 text-purple-600" />
              <div>
                <h4 className="font-semibold text-purple-800">Level 3 Unlocked!</h4>
                <p className="text-purple-700 text-sm">
                  Excellent work! You&apos;ve demonstrated mastery and unlocked Level 3 for this atom.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Detailed Analysis */}
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
        <h4 className="font-semibold text-[var(--foreground)] mb-4 flex items-center space-x-2">
          <Lightbulb className="w-5 h-5 text-[var(--primary)]" />
          <span>Detailed Analysis</span>
        </h4>

        {/* Detailed Feedback */}
        <div className="mb-6">
          <h5 className="font-medium text-[var(--foreground)] mb-2">AI Evaluation:</h5>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-[var(--foreground-secondary)] leading-relaxed whitespace-pre-wrap">
              {feedback.detailedFeedback}
            </p>
          </div>
        </div>

        {/* Concepts Analysis */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Identified Concepts */}
          {feedback.identifiedConcepts.length > 0 && (
            <div>
              <h5 className="font-medium text-green-700 mb-3 flex items-center space-x-2">
                <CheckCircle className="w-4 h-4" />
                <span>Concepts You Covered</span>
              </h5>
              <div className="space-y-2">
                {feedback.identifiedConcepts.map((concept, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <CheckCircle className="w-3 h-3 text-green-600 flex-shrink-0" />
                    <span className="text-sm text-green-700">{concept}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Missing Concepts */}
          {feedback.missingConcepts.length > 0 && (
            <div>
              <h5 className="font-medium text-orange-700 mb-3 flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4" />
                <span>Concepts to Improve</span>
              </h5>
              <div className="space-y-2">
                {feedback.missingConcepts.map((concept, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <AlertTriangle className="w-3 h-3 text-orange-600 flex-shrink-0" />
                    <span className="text-sm text-orange-700">{concept}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] p-6">
        <h4 className="font-semibold text-[var(--foreground)] mb-4 flex items-center space-x-2">
          <TrendingUp className="w-5 h-5 text-[var(--primary)]" />
          <span>Performance Metrics</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-[var(--primary)]">
              {feedback.performance?.averageScore?.toFixed(1) || '0.0'}%
            </div>
            <div className="text-sm text-[var(--foreground-secondary)]">Average Score</div>
          </div>

          <div className="text-center">
            <div className="text-2xl font-bold text-[var(--primary)]">
              {feedback.performance?.averageResponseTime ?
                (feedback.performance.averageResponseTime / 1000).toFixed(0) : '0'}s
            </div>
            <div className="text-sm text-[var(--foreground-secondary)]">Avg Response Time</div>
          </div>

          <div className="text-center">
            <div className="text-2xl font-bold text-[var(--primary)]">
              {feedback.performance?.conceptMasteryRate?.toFixed(1) ||
               feedback.conceptCoverage?.toFixed(1) || '0.0'}%
            </div>
            <div className="text-sm text-[var(--foreground-secondary)]">Concept Mastery</div>
          </div>
        </div>

        {feedback.performance?.improvementTrend && (
          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-700">
              <strong>Trend:</strong> {feedback.performance.improvementTrend}
            </p>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        {!feedback.isCorrect && (
          <button
            onClick={onRetry}
            disabled={isLoading}
            className="px-6 py-3 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors flex items-center space-x-2 disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
        )}

        {showNextButton && (
          <button
            onClick={onNext}
            disabled={isLoading}
            className="px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors flex items-center space-x-2 disabled:opacity-50"
          >
            {getNextActionIcon()}
            <span>{getNextActionText()}</span>
          </button>
        )}
      </div>
    </div>
  );
}
