'use client';

import React, { useState, useEffect } from 'react';
import { TrendingUp, Clock, Target, Zap, Brain, BarChart3 } from 'lucide-react';

interface TypingMetrics {
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  characterCount: number;
  readabilityScore: number;
  typingSpeed?: number; // words per minute
  pauseCount?: number;
}

interface Level2TypingAnalyticsProps {
  text: string;
  startTime?: number;
  isActive: boolean;
  className?: string;
}

export function Level2TypingAnalytics({
  text,
  startTime,
  isActive,
  className = ''
}: Level2TypingAnalyticsProps) {
  const [metrics, setMetrics] = useState<TypingMetrics>({
    wordCount: 0,
    sentenceCount: 0,
    avgWordsPerSentence: 0,
    characterCount: 0,
    readabilityScore: 0
  });
  const [typingSpeed, setTypingSpeed] = useState<number>(0);

  useEffect(() => {
    const calculateMetrics = () => {
      if (!text || text.trim().length === 0) {
        setMetrics({
          wordCount: 0,
          sentenceCount: 0,
          avgWordsPerSentence: 0,
          characterCount: 0,
          readabilityScore: 0
        });
        return;
      }

      const words = text.trim().split(/\s+/).filter(w => w.length > 0);
      const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
      const avgWordsPerSentence = sentences.length > 0 ? words.length / sentences.length : 0;
      
      // Simple readability score (inverse of complexity)
      const readabilityScore = Math.min(100, Math.max(0, 100 - (avgWordsPerSentence * 2)));
      
      // Calculate typing speed if we have start time
      let speed = 0;
      if (startTime && words.length > 0) {
        const elapsedMinutes = (Date.now() - startTime) / (1000 * 60);
        speed = elapsedMinutes > 0 ? Math.round(words.length / elapsedMinutes) : 0;
      }

      setMetrics({
        wordCount: words.length,
        sentenceCount: sentences.length,
        avgWordsPerSentence: Math.round(avgWordsPerSentence * 10) / 10,
        characterCount: text.length,
        readabilityScore: Math.round(readabilityScore)
      });
      
      setTypingSpeed(speed);
    };

    calculateMetrics();
  }, [text, startTime]);

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  if (!isActive && metrics.wordCount === 0) {
    return null;
  }

  return (
    <div className={`bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl border border-purple-200 p-4 shadow-sm ${className}`}>
      <div className="flex items-center space-x-2 mb-3">
        <div className="p-1 bg-purple-100 rounded-lg">
          <BarChart3 className="w-4 h-4 text-purple-600" />
        </div>
        <h4 className="font-semibold text-purple-800 text-sm">Writing Analytics</h4>
        {isActive && (
          <div className="ml-auto flex items-center space-x-1">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-xs text-purple-600">Live</span>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {/* Primary Metrics */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-lg p-3 border border-purple-100">
            <div className="flex items-center space-x-2 mb-1">
              <Target className="w-3 h-3 text-purple-600" />
              <span className="text-xs text-purple-600 font-medium">Words</span>
            </div>
            <div className="text-lg font-bold text-purple-800">{metrics.wordCount}</div>
          </div>
          
          <div className="bg-white rounded-lg p-3 border border-purple-100">
            <div className="flex items-center space-x-2 mb-1">
              <Brain className="w-3 h-3 text-purple-600" />
              <span className="text-xs text-purple-600 font-medium">Sentences</span>
            </div>
            <div className="text-lg font-bold text-purple-800">{metrics.sentenceCount}</div>
          </div>
        </div>

        {/* Secondary Metrics */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs text-purple-600">Avg Words/Sentence:</span>
            <span className="text-xs font-semibold text-purple-800">{metrics.avgWordsPerSentence}</span>
          </div>
          
          {typingSpeed > 0 && (
            <div className="flex justify-between items-center">
              <div className="flex items-center space-x-1">
                <Zap className="w-3 h-3 text-purple-600" />
                <span className="text-xs text-purple-600">Speed (WPM):</span>
              </div>
              <span className="text-xs font-semibold text-purple-800">{typingSpeed}</span>
            </div>
          )}
        </div>

        {/* Readability Score */}
        <div className="mt-3 pt-3 border-t border-purple-200">
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center space-x-1">
              <TrendingUp className="w-3 h-3 text-purple-600" />
              <span className="text-xs text-purple-600 font-medium">Clarity Score</span>
            </div>
            <span className={`text-xs font-bold ${getScoreColor(metrics.readabilityScore)}`}>
              {metrics.readabilityScore}%
            </span>
          </div>
          <div className="w-full bg-purple-200 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all duration-500 ${getScoreBgColor(metrics.readabilityScore)}`}
              style={{ width: `${metrics.readabilityScore}%` }}
            />
          </div>
          <p className="text-xs text-purple-600 mt-1 italic">
            {metrics.readabilityScore >= 80 
              ? '✨ Excellent clarity!' 
              : metrics.readabilityScore >= 60 
              ? '👍 Good structure' 
              : '💡 Try shorter sentences'}
          </p>
        </div>

        {/* Progress Indicators */}
        {metrics.wordCount > 0 && (
          <div className="mt-3 pt-3 border-t border-purple-200">
            <div className="flex items-center justify-between text-xs">
              <span className="text-purple-600">Progress:</span>
              <div className="flex items-center space-x-2">
                {metrics.wordCount >= 50 && <span className="text-green-600">✓ Good length</span>}
                {metrics.sentenceCount >= 3 && <span className="text-green-600">✓ Multi-sentence</span>}
                {metrics.readabilityScore >= 70 && <span className="text-green-600">✓ Clear writing</span>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export type { TypingMetrics };
