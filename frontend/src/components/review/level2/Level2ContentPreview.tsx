'use client';

import React, { useMemo } from 'react';
import { Eye, EyeOff, Clock, Brain, AlertCircle, BookOpen, Hash, Sparkles, Target } from 'lucide-react';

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

// Enhanced keyword extraction for content preview
function extractContentKeywords(text: string): Array<{word: string, importance: 'high' | 'medium' | 'low'}> {
  if (!text || text.trim().length === 0) return [];

  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
    'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those'
  ]);

  const words = text.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 3 && !stopWords.has(word));

  const wordFreq = new Map<string, number>();
  words.forEach(word => {
    wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
  });

  return Array.from(wordFreq.entries())
    .map(([word, frequency]) => {
      let importance: 'high' | 'medium' | 'low' = 'low';
      if (frequency >= 2 || word.length > 8) importance = 'high';
      else if (word.length > 6) importance = 'medium';

      return { word, importance };
    })
    .sort((a, b) => {
      const importanceOrder = { high: 3, medium: 2, low: 1 };
      return importanceOrder[b.importance] - importanceOrder[a.importance];
    })
    .slice(0, 8);
}

// Function to highlight keywords in text
function highlightKeywords(text: string, keywords: Array<{word: string, importance: 'high' | 'medium' | 'low'}>): React.ReactNode {
  if (!keywords.length) return text;

  let highlightedText = text;
  keywords.forEach(({ word, importance }) => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    const className = importance === 'high'
      ? 'bg-yellow-200 text-yellow-900 px-1 rounded font-semibold'
      : importance === 'medium'
      ? 'bg-blue-100 text-blue-800 px-1 rounded font-medium'
      : 'bg-gray-100 text-gray-700 px-1 rounded';

    highlightedText = highlightedText.replace(regex, `<mark class="${className}">$&</mark>`);
  });

  return <span dangerouslySetInnerHTML={{ __html: highlightedText }} />;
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

  // Extract keywords from content for highlighting
  const contentKeywords = useMemo(() => extractContentKeywords(content), [content]);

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

      {/* Enhanced Content Display with Keyword Highlighting */}
      {showContent && phase === 'showing' ? (
        <div className="space-y-4 mb-4">
          {/* Main Content Card */}
          <div className="bg-gradient-to-br from-white to-blue-50 rounded-xl border border-blue-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-blue-100">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <BookOpen className="w-5 h-5 text-blue-600" />
                </div>
                <h4 className="font-bold text-gray-900 text-xl">
                  {title}
                </h4>
              </div>
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-blue-500" />
                <span className="text-xs text-blue-600 font-medium">Study Material</span>
              </div>
            </div>

            <div className="text-gray-800 leading-relaxed text-base space-y-4">
              {content && content.trim() ? (
                content.split('\n').map((paragraph, index) => (
                  paragraph.trim() ? (
                    <p key={index} className="mb-4 last:mb-0 text-justify">
                      {highlightKeywords(paragraph.trim(), contentKeywords)}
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

          {/* Keywords Preview Card */}
          {contentKeywords.length > 0 && (
            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl border border-indigo-200 p-4 shadow-sm">
              <div className="flex items-center space-x-2 mb-3">
                <div className="p-1 bg-indigo-100 rounded-lg">
                  <Hash className="w-4 h-4 text-indigo-600" />
                </div>
                <h5 className="font-semibold text-indigo-800 text-sm">Key Terms to Remember</h5>
                <div className="ml-auto">
                  <Target className="w-3 h-3 text-indigo-500" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {contentKeywords.map((keyword, index) => (
                  <span
                    key={index}
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      keyword.importance === 'high'
                        ? 'bg-yellow-200 text-yellow-800 border border-yellow-300'
                        : keyword.importance === 'medium'
                        ? 'bg-blue-200 text-blue-800 border border-blue-300'
                        : 'bg-gray-200 text-gray-700 border border-gray-300'
                    }`}
                  >
                    {keyword.word}
                  </span>
                ))}
              </div>
              <p className="text-xs text-indigo-600 mt-2 italic">
                💡 Focus on these terms when writing your response
              </p>
            </div>
          )}
        </div>
      ) : phase === 'waiting' ? (
        <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl border border-orange-200 p-8 mb-4 text-center shadow-sm">
          <div className="p-3 bg-orange-100 rounded-full w-fit mx-auto mb-4">
            <EyeOff className="w-12 h-12 text-orange-600" />
          </div>
          <h3 className="text-orange-800 font-bold text-lg mb-2">Content Hidden</h3>
          <p className="text-orange-700 mb-4">
            Think about what you just read and prepare your response
          </p>
          <div className="flex items-center justify-center space-x-2 text-sm text-orange-600">
            <Brain className="w-4 h-4" />
            <span>Processing time helps retention</span>
          </div>
        </div>
      ) : phase === 'ready' ? (
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border border-green-200 p-8 mb-4 text-center shadow-sm">
          <div className="p-3 bg-green-100 rounded-full w-fit mx-auto mb-4">
            <Brain className="w-12 h-12 text-green-600" />
          </div>
          <h3 className="text-green-800 font-bold text-lg mb-2">Ready to Write!</h3>
          <p className="text-green-700 mb-4">
            Express the content in your own words from memory
          </p>
          <div className="flex items-center justify-center space-x-4 text-sm text-green-600">
            <div className="flex items-center space-x-1">
              <Target className="w-4 h-4" />
              <span>Include key concepts</span>
            </div>
            <div className="flex items-center space-x-1">
              <Sparkles className="w-4 h-4" />
              <span>Use your own words</span>
            </div>
          </div>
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
