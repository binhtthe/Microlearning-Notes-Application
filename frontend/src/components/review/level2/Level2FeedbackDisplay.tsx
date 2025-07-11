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
  Lightbulb
} from 'lucide-react';
import { UnifiedEvaluationResult } from '@/hooks/useUnifiedSession';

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
}

export function Level2FeedbackDisplay({
  feedback,
  onNext,
  isLoading
}: Level2FeedbackDisplayProps) {
  // Debug logging to track feedback data
  console.log('🔍 Level2FeedbackDisplay - Full Feedback Object:', feedback);
  console.log('🔍 Level2FeedbackDisplay - Score:', feedback.score, 'IsCorrect:', feedback.isCorrect);
  console.log('🔍 Level2FeedbackDisplay - SemanticSimilarity:', feedback.semanticSimilarity);
  console.log('🔍 Level2FeedbackDisplay - ConceptCoverage:', feedback.conceptCoverage);
  console.log('🔍 Level2FeedbackDisplay - IdentifiedConcepts:', feedback.identifiedConcepts);
  console.log('🔍 Level2FeedbackDisplay - MissingConcepts:', feedback.missingConcepts);
  console.log('🔍 Level2FeedbackDisplay - DetailedAnalysis:', feedback.detailedAnalysis);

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
        return 'Continue to Next Atom';
      case 'move_to_level3':
        return 'Unlock Level 3';
      case 'level_2_failed_user_choice':
        return 'Choose Next Action';
      case 'review_concepts':
        return 'Review Concepts';
      case 'schedule_review':
        return 'Schedule Review';
      default:
        return 'Continue';
    }
  };

  // Extract actual values from the response with detailed debugging
  const semanticSimilarity = feedback.semanticSimilarity ? Math.round(feedback.semanticSimilarity * 100) : feedback.score;
  const conceptCoverage = feedback.conceptCoverage ? Math.round(feedback.conceptCoverage * 100) : feedback.score;
  
  console.log('🔍 Calculated semanticSimilarity:', semanticSimilarity, 'from raw:', feedback.semanticSimilarity);
  console.log('🔍 Calculated conceptCoverage:', conceptCoverage, 'from raw:', feedback.conceptCoverage);

  return (
    <div className="space-y-6">
      {/* Main Feedback Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        {/* Header with Score */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            {getScoreIcon()}
            <div>
              <h3 className="text-xl font-bold text-gray-900">
                {feedback.isCorrect ? 'Well Done!' : 'Keep Improving!'}
              </h3>
              <p className="text-gray-600">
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
          <p className="text-gray-900 leading-relaxed">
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
                  style={{ width: `${semanticSimilarity}%` }}
                />
              </div>
              <span className="text-blue-700 font-medium text-sm">
                {semanticSimilarity.toFixed(1)}%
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
                  style={{ width: `${conceptCoverage}%` }}
                />
              </div>
              <span className="text-green-700 font-medium text-sm">
                {conceptCoverage.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>

        {/* Level 3 Unlock */}
        {feedback.shouldProgress && (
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
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h4 className="font-semibold text-gray-900 mb-4 flex items-center space-x-2">
          <Lightbulb className="w-5 h-5 text-blue-600" />
          <span>Detailed Analysis</span>
        </h4>

        {/* Detailed Feedback */}
        <div className="mb-6">
          <h5 className="font-medium text-gray-900 mb-2">AI Evaluation:</h5>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
              {feedback.detailedFeedback || feedback.feedback}
            </p>
          </div>
        </div>

        {/* Concepts Analysis */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Identified Concepts */}
          {feedback.identifiedConcepts && feedback.identifiedConcepts.length > 0 && (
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
          {feedback.missingConcepts && feedback.missingConcepts.length > 0 && (
            <div>
              <h5 className="font-medium text-orange-700 mb-3 flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4" />
                <span>Missing Concepts</span>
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

          {/* Strengths (if different from identified concepts) */}
          {feedback.strengths && feedback.strengths.length > 0 && (
            <div>
              <h5 className="font-medium text-blue-700 mb-3 flex items-center space-x-2">
                <CheckCircle className="w-4 h-4" />
                <span>Strengths</span>
              </h5>
              <div className="space-y-2">
                {feedback.strengths.map((strength, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <CheckCircle className="w-3 h-3 text-blue-600 flex-shrink-0" />
                    <span className="text-sm text-blue-700">{strength}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Areas for Improvement */}
          {feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
            <div>
              <h5 className="font-medium text-red-700 mb-3 flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4" />
                <span>Areas for Improvement</span>
              </h5>
              <div className="space-y-2">
                {feedback.areasForImprovement.map((area, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <AlertTriangle className="w-3 h-3 text-red-600 flex-shrink-0" />
                    <span className="text-sm text-red-700">{area}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quality Metrics */}
      {feedback.detailedAnalysis?.qualityMetrics && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h4 className="font-semibold text-gray-900 mb-4 flex items-center space-x-2">
            <Star className="w-5 h-5 text-blue-600" />
            <span>Quality Analysis</span>
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {Math.round(feedback.detailedAnalysis.qualityMetrics.clarity * 100)}%
              </div>
              <div className="text-sm text-gray-600">Clarity</div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {Math.round(feedback.detailedAnalysis.qualityMetrics.completeness * 100)}%
              </div>
              <div className="text-sm text-gray-600">Completeness</div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {Math.round(feedback.detailedAnalysis.qualityMetrics.accuracy * 100)}%
              </div>
              <div className="text-sm text-gray-600">Accuracy</div>
            </div>
          </div>

          {/* Recommendations */}
          {feedback.detailedAnalysis?.recommendations && feedback.detailedAnalysis.recommendations.length > 0 && (
            <div>
              <h5 className="font-medium text-gray-900 mb-3 flex items-center space-x-2">
                <Lightbulb className="w-4 h-4 text-yellow-600" />
                <span>Recommendations</span>
              </h5>
              <div className="space-y-2">
                {feedback.detailedAnalysis.recommendations.map((recommendation, index) => (
                  <div key={index} className="flex items-start space-x-2">
                    <div className="w-2 h-2 bg-yellow-400 rounded-full mt-2 flex-shrink-0"></div>
                    <span className="text-sm text-gray-700">{recommendation}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Performance Metrics */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h4 className="font-semibold text-gray-900 mb-4 flex items-center space-x-2">
          <TrendingUp className="w-5 h-5 text-blue-600" />
          <span>Performance Metrics</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {feedback.score.toFixed(1)}%
            </div>
            <div className="text-sm text-gray-600">Current Score</div>
          </div>

          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {feedback.responseTimeMs ? (feedback.responseTimeMs / 1000).toFixed(0) : '0'}s
            </div>
            <div className="text-sm text-gray-600">Response Time</div>
          </div>

          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {conceptCoverage.toFixed(1)}%
            </div>
            <div className="text-sm text-gray-600">Concept Mastery</div>
          </div>
        </div>

        {/* Quality Metrics from detailedAnalysis */}
        {feedback.detailedAnalysis?.qualityMetrics && (
          <div className="mt-6 pt-4 border-t border-gray-200">
            <h5 className="font-medium text-gray-900 mb-3">Quality Analysis</h5>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-blue-50 rounded-lg p-3 text-center">
                <div className="text-lg font-semibold text-blue-700">
                  {(feedback.detailedAnalysis.qualityMetrics.clarity * 100).toFixed(1)}%
                </div>
                <div className="text-sm text-blue-600">Clarity</div>
              </div>
              <div className="bg-green-50 rounded-lg p-3 text-center">
                <div className="text-lg font-semibold text-green-700">
                  {(feedback.detailedAnalysis.qualityMetrics.completeness * 100).toFixed(1)}%
                </div>
                <div className="text-sm text-green-600">Completeness</div>
              </div>
              <div className="bg-purple-50 rounded-lg p-3 text-center">
                <div className="text-lg font-semibold text-purple-700">
                  {(feedback.detailedAnalysis.qualityMetrics.accuracy * 100).toFixed(1)}%
                </div>
                <div className="text-sm text-purple-600">Accuracy</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={onNext}
          disabled={isLoading}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2 disabled:opacity-50"
        >
          {getNextActionIcon()}
          <span>{getNextActionText()}</span>
        </button>
      </div>
    </div>
  );
}
