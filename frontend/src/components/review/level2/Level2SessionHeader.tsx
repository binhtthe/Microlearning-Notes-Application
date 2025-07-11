'use client';

import React from 'react';
import { ArrowLeft, Brain, Clock, Target, TrendingUp, Star, Zap, CheckCircle } from 'lucide-react';

interface Level2SessionHeaderProps {
  atomIndex: number;
  totalAtoms: number;
  atomTitle: string;
  currentPhase: 'preview' | 'waiting' | 'answering' | 'feedback';
  timeElapsed?: number;
  onBackToReview: () => void;
  showProgress?: boolean;
}

export function Level2SessionHeader({
  atomIndex,
  totalAtoms,
  atomTitle,
  currentPhase,
  timeElapsed = 0,
  onBackToReview,
  showProgress = true
}: Level2SessionHeaderProps) {
  
  const getPhaseInfo = () => {
    switch (currentPhase) {
      case 'preview':
        return {
          icon: <Brain className="w-5 h-5 text-blue-600" />,
          title: 'Studying Content',
          description: 'Review the material carefully',
          color: 'blue'
        };
      case 'waiting':
        return {
          icon: <Clock className="w-5 h-5 text-orange-600" />,
          title: 'Processing Time',
          description: 'Think about what you learned',
          color: 'orange'
        };
      case 'answering':
        return {
          icon: <Target className="w-5 h-5 text-green-600" />,
          title: 'Writing Response',
          description: 'Express in your own words',
          color: 'green'
        };
      case 'feedback':
        return {
          icon: <TrendingUp className="w-5 h-5 text-purple-600" />,
          title: 'Evaluation',
          description: 'Reviewing your response',
          color: 'purple'
        };
    }
  };

  const phaseInfo = getPhaseInfo();
  const progressPercentage = ((atomIndex + 1) / totalAtoms) * 100;
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="py-4">
          {/* Top Row - Navigation and Progress */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-4">
              <button
                onClick={onBackToReview}
                className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-indigo-100 rounded-lg">
                  <Brain className="w-6 h-6 text-indigo-600" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">Level 2 Review</h1>
                  <p className="text-sm text-gray-600">Expression Challenge</p>
                </div>
              </div>
            </div>

            {/* Session Stats */}
            <div className="flex items-center space-x-6">
              <div className="text-center">
                <div className="text-2xl font-bold text-indigo-600">{atomIndex + 1}</div>
                <div className="text-xs text-gray-500">of {totalAtoms}</div>
              </div>
              
              {timeElapsed > 0 && (
                <div className="text-center">
                  <div className="text-lg font-semibold text-gray-700">{formatTime(timeElapsed)}</div>
                  <div className="text-xs text-gray-500">elapsed</div>
                </div>
              )}
              
              <div className="flex items-center space-x-2">
                <Star className="w-4 h-4 text-yellow-500" />
                <span className="text-sm font-medium text-gray-700">Level 2</span>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          {showProgress && (
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">Session Progress</span>
                <span className="text-sm text-gray-500">{Math.round(progressPercentage)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-indigo-500 to-purple-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>
          )}

          {/* Current Phase and Atom Info */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className={`p-2 bg-${phaseInfo.color}-100 rounded-lg`}>
                {phaseInfo.icon}
              </div>
              <div>
                <h2 className="font-semibold text-gray-900">{phaseInfo.title}</h2>
                <p className="text-sm text-gray-600">{phaseInfo.description}</p>
              </div>
            </div>

            <div className="text-right">
              <h3 className="font-medium text-gray-900 truncate max-w-xs" title={atomTitle}>
                {atomTitle}
              </h3>
              <div className="flex items-center space-x-2 mt-1">
                <CheckCircle className="w-3 h-3 text-green-500" />
                <span className="text-xs text-gray-500">Atom {atomIndex + 1}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
