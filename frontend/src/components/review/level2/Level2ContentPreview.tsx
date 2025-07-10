'use client';

import React from 'react';
import { Eye, EyeOff, Clock, Brain, AlertCircle, BookOpen } from 'lucide-react';

interface ContentPreviewConfig {
  previewDurationSeconds: number;
  waitDurationSeconds: number;
  showProgressBar: boolean;
  allowSkipPreview: boolean;
  allowSkipWait: boolean;
}

interface Level2ContentPreviewProps {
  content: string;
  title: string;
  showContent: boolean;
  timeLeft: number;
  phase: 'showing' | 'waiting' | 'ready' | 'completed';
  config: ContentPreviewConfig;
  onSkipPreview?: () => void;
  onSkipWait?: () => void;
}

export function Level2ContentPreview({
  content,
  title,
  showContent,
  timeLeft,
  phase,
  config,
  onSkipPreview,
  onSkipWait
}: Level2ContentPreviewProps) {

  const getPhaseIcon = () => {
    switch (phase) {
      case 'showing':
        return <Eye className="w-5 h-5 text-blue-600" />;
      case 'waiting':
        return <EyeOff className="w-5 h-5 text-orange-600" />;
      case 'ready':
        return <Brain className="w-5 h-5 text-green-600" />;
      case 'completed':
        return <Brain className="w-5 h-5 text-gray-600" />;
    }
  };

  const getPhaseMessage = () => {
    switch (phase) {
      case 'showing':
        return 'Study the content carefully. You won\'t see it again during your response.';
      case 'waiting':
        return 'Content hidden. Please wait before you can start typing your response.';
      case 'ready':
        return 'You can now start writing your response from memory.';
      case 'completed':
        return 'Response phase completed.';
    }
  };

  const getPhaseColor = () => {
    switch (phase) {
      case 'showing':
        return 'border-blue-200 bg-blue-50';
      case 'waiting':
        return 'border-orange-200 bg-orange-50';
      case 'ready':
        return 'border-green-200 bg-green-50';
      case 'completed':
        return 'border-gray-200 bg-gray-50';
    }
  };

  const getProgressBarColor = () => {
    switch (phase) {
      case 'showing':
        return 'bg-blue-500';
      case 'waiting':
        return 'bg-orange-500';
      case 'ready':
        return 'bg-green-500';
      case 'completed':
        return 'bg-gray-500';
    }
  };

  const getProgressPercentage = () => {
    if (phase === 'ready' || phase === 'completed') return 100;
    
    const totalTime = phase === 'showing' 
      ? config.previewDurationSeconds 
      : config.waitDurationSeconds;
    
    return ((totalTime - timeLeft) / totalTime) * 100;
  };

  return (
    <div className={`rounded-xl border-2 ${getPhaseColor()} p-6 mb-6`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          {getPhaseIcon()}
          <div>
            <h3 className="font-semibold text-gray-900">
              {phase === 'showing' && 'Content Preview'}
              {phase === 'waiting' && 'Preparation Phase'}
              {phase === 'ready' && 'Ready to Respond'}
              {phase === 'completed' && 'Response Complete'}
            </h3>
            <p className="text-sm text-gray-600">
              {getPhaseMessage()}
            </p>
          </div>
        </div>

        {/* Timer */}
        {(phase === 'showing' || phase === 'waiting') && (
          <div className="flex items-center space-x-2 text-lg font-mono">
            <Clock className="w-4 h-4" />
            <span className="font-bold">
              {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
            </span>
          </div>
        )}
      </div>

      {/* Progress Bar */}
      {config.showProgressBar && (phase === 'showing' || phase === 'waiting') && (
        <div className="mb-4">
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all duration-1000 ${getProgressBarColor()}`}
              style={{ width: `${getProgressPercentage()}%` }}
            />
          </div>
        </div>
      )}

      {/* Content Display */}
      {showContent && phase === 'showing' ? (
        <div className="bg-white rounded-lg border border-blue-200 p-6 mb-4 shadow-sm">
          <div className="flex items-center mb-3 pb-2 border-b border-gray-100">
            <BookOpen className="w-5 h-5 text-blue-600 mr-2" />
            <h4 className="font-semibold text-gray-900 text-lg">
              {title}
            </h4>
          </div>
          <div className="text-gray-700 leading-relaxed text-base">
            {content && content.trim() ? (
              content.split('\n').map((paragraph, index) => (
                paragraph.trim() ? (
                  <p key={index} className="mb-3 last:mb-0">
                    {paragraph.trim()}
                  </p>
                ) : null
              ))
            ) : (
              <div className="text-center py-8">
                <div className="text-gray-400 mb-2">⚠️ No content available</div>
                <p className="text-sm text-gray-500">
                  Content is empty or not loaded properly.
                </p>
                <p className="text-xs text-gray-400 mt-2">
                  Debug: content length = {content?.length || 0}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : phase === 'waiting' ? (
        <div className="bg-white rounded-lg border border-gray-200 p-8 mb-4 text-center">
          <EyeOff className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">Content Hidden</p>
          <p className="text-sm text-gray-400 mt-1">
            Think about what you just read and prepare your response
          </p>
        </div>
      ) : phase === 'ready' ? (
        <div className="bg-white rounded-lg border border-green-200 p-6 mb-4 text-center">
          <Brain className="w-12 h-12 text-green-600 mx-auto mb-3" />
          <p className="text-green-700 font-medium">Ready to Write!</p>
          <p className="text-sm text-green-600 mt-1">
            Express the content in your own words from memory
          </p>
        </div>
      ) : null}

      {/* Skip Buttons */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-2 text-sm text-gray-600">
          <AlertCircle className="w-4 h-4" />
          <span>
            {phase === 'showing' && 'Study carefully - you won\'t see this again'}
            {phase === 'waiting' && 'This prevents memorization and tests true understanding'}
            {phase === 'ready' && 'Write from memory to demonstrate comprehension'}
          </span>
        </div>

        <div className="flex space-x-2">
          {phase === 'showing' && config.allowSkipPreview && onSkipPreview && (
            <button
              onClick={onSkipPreview}
              className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 transition-colors"
            >
              Skip Preview
            </button>
          )}
          
          {phase === 'waiting' && config.allowSkipWait && onSkipWait && (
            <button
              onClick={onSkipWait}
              className="px-3 py-1 text-xs bg-orange-100 text-orange-700 rounded-md hover:bg-orange-200 transition-colors"
            >
              Skip Wait
            </button>
          )}
        </div>
      </div>

      {/* Anti-Rote Learning Explanation */}
      {phase === 'showing' && (
        <div className="mt-4 p-3 bg-blue-100 border border-blue-200 rounded-lg">
          <div className="flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
            <div className="text-xs text-blue-700">
              <p className="font-medium mb-1">Why this approach?</p>
              <p>
                This preview-and-hide method ensures you truly understand the content rather than 
                just copying it. You&apos;ll need to demonstrate genuine comprehension by expressing
                the ideas in your own words from memory.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export type { ContentPreviewConfig };
