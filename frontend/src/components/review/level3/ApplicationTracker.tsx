import React, { useState, useEffect } from 'react';
import { TrendingUp, Target, Brain, Zap, Clock, CheckCircle } from 'lucide-react';

interface ApplicationTrackerProps {
  userAnswer: string;
  onMetricsUpdate?: (metrics: any) => void;
}

export function ApplicationTracker({ userAnswer, onMetricsUpdate }: ApplicationTrackerProps) {
  const [metrics, setMetrics] = useState({
    conceptApplication: 0,
    practicalThinking: 0,
    solutionClarity: 0,
    realWorldRelevance: 0
  });

  const [overallScore, setOverallScore] = useState(0);

  useEffect(() => {
    // Simulate real-time analysis of user's answer
    const analyzeAnswer = () => {
      const wordCount = userAnswer.split(' ').filter(word => word.length > 0).length;
      const hasKeywords = /implement|apply|solution|approach|consider|analyze/i.test(userAnswer);
      const hasExamples = /example|instance|case|scenario/i.test(userAnswer);
      const hasReasoning = /because|therefore|thus|since|due to/i.test(userAnswer);

      const newMetrics = {
        conceptApplication: Math.min(100, (wordCount > 50 ? 60 : 30) + (hasKeywords ? 40 : 0)),
        practicalThinking: Math.min(100, (hasExamples ? 50 : 20) + (hasReasoning ? 50 : 0)),
        solutionClarity: Math.min(100, wordCount > 100 ? 80 : wordCount > 50 ? 60 : 30),
        realWorldRelevance: Math.min(100, (hasExamples ? 60 : 30) + (hasKeywords ? 40 : 0))
      };

      setMetrics(newMetrics);
      
      const overall = Object.values(newMetrics).reduce((sum, val) => sum + val, 0) / 4;
      setOverallScore(Math.round(overall));
      
      onMetricsUpdate?.(newMetrics);
    };

    if (userAnswer.length > 10) {
      const timer = setTimeout(analyzeAnswer, 500);
      return () => clearTimeout(timer);
    }
  }, [userAnswer, onMetricsUpdate]);

  const metricItems = [
    {
      key: 'conceptApplication',
      label: 'Concept Application',
      icon: Brain,
      description: 'How well concepts are applied',
      color: 'blue'
    },
    {
      key: 'practicalThinking',
      label: 'Practical Thinking',
      icon: Target,
      description: 'Real-world problem solving',
      color: 'green'
    },
    {
      key: 'solutionClarity',
      label: 'Solution Clarity',
      icon: Zap,
      description: 'Clear and structured response',
      color: 'purple'
    },
    {
      key: 'realWorldRelevance',
      label: 'Real-world Relevance',
      icon: TrendingUp,
      description: 'Practical applicability',
      color: 'orange'
    }
  ];

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-blue-600';
    if (score >= 40) return 'text-orange-600';
    return 'text-gray-500';
  };

  const getProgressColor = (score: number) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-blue-500';
    if (score >= 40) return 'bg-orange-500';
    return 'bg-gray-400';
  };

  return (
    <div className="h-full flex flex-col bg-white border border-gray-200 rounded-lg shadow-sm">
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-200 bg-gradient-to-r from-emerald-100 to-blue-100 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <TrendingUp className="w-3 h-3 text-emerald-600" />
            <h3 className="text-xs font-semibold text-emerald-900">Application Tracker</h3>
          </div>
          <div className="flex items-center space-x-1">
            <div className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${
              overallScore >= 80 ? 'bg-emerald-200 text-emerald-800' :
              overallScore >= 60 ? 'bg-blue-200 text-blue-800' :
              overallScore >= 40 ? 'bg-orange-200 text-orange-800' :
              'bg-gray-200 text-gray-700'
            }`}>
              {overallScore}%
            </div>
            {overallScore >= 80 && <CheckCircle className="w-2.5 h-2.5 text-emerald-600" />}
          </div>
        </div>
        <p className="text-xs text-emerald-700 mt-0.5">
          Real-time analysis
        </p>
      </div>

      {/* Compact Metrics */}
      <div className="flex-1 p-2 flex flex-col min-h-0">
        <div className="flex-1 space-y-1.5">
          {metricItems.map((item) => {
            const Icon = item.icon;
            const score = metrics[item.key as keyof typeof metrics];

            return (
              <div key={item.key} className="space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1">
                    <Icon className="w-2.5 h-2.5 text-gray-600" />
                    <span className="text-xs font-medium text-gray-800">{item.label}</span>
                  </div>
                  <span className="text-xs font-semibold text-gray-700">
                    {score}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-0.5">
                  <div
                    className={`h-0.5 rounded-full transition-all duration-500 ${
                      score >= 80 ? 'bg-green-500' :
                      score >= 60 ? 'bg-blue-500' :
                      score >= 40 ? 'bg-orange-500' :
                      'bg-gray-400'
                    }`}
                    style={{ width: `${score}%` }}
                  ></div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Assessment */}
        <div className="mt-2 pt-2 border-t border-gray-200 flex-shrink-0">
          <div className="flex items-center space-x-1 mb-1">
            <Clock className="w-2.5 h-2.5 text-gray-600" />
            <span className="text-xs font-medium text-gray-800">Assessment</span>
          </div>
          <p className="text-xs px-2 py-1 rounded-md bg-gray-100 text-gray-700">
            {overallScore >= 80
              ? "Excellent application with clear relevance."
              : overallScore >= 60
              ? "Good application, add more examples."
              : overallScore >= 40
              ? "Basic application, be more specific."
              : "Keep writing to show application."
            }
          </p>
        </div>
      </div>
    </div>
  );
}
