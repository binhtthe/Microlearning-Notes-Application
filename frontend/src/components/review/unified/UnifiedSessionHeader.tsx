'use client';

import React from 'react';
import {
  ArrowLeft,
  X,
  Brain,
  Target,
  BookOpen,
  Layers
} from 'lucide-react';
import { AtomLevelProgression, ReviewLevel } from '@/types/unifiedSession';

interface UnifiedSessionHeaderProps {
  currentAtom: AtomLevelProgression;
  currentLevel: ReviewLevel;
  atomIndex: number;
  totalAtoms: number;
  onBackToReview: () => void;
  onEndSession: () => void;
}

export function UnifiedSessionHeader({
  currentAtom,
  currentLevel,
  atomIndex,
  totalAtoms,
  onBackToReview,
  onEndSession
}: UnifiedSessionHeaderProps) {
  const getLevelIcon = (level: ReviewLevel) => {
    switch (level) {
      case 1:
        return <Brain className="w-4 h-4" />;
      case 2:
        return <Target className="w-4 h-4" />;
      case 3:
        return <Layers className="w-4 h-4" />;
    }
  };

  const getLevelColor = (level: ReviewLevel) => {
    switch (level) {
      case 1:
        return 'text-blue-600 bg-blue-50 border-blue-200';
      case 2:
        return 'text-green-600 bg-green-50 border-green-200';
      case 3:
        return 'text-purple-600 bg-purple-50 border-purple-200';
    }
  };

  const getLevelName = (level: ReviewLevel) => {
    switch (level) {
      case 1:
        return 'Recognition';
      case 2:
        return 'Expression';
      case 3:
        return 'Application';
    }
  };

  const getProgressText = () => {
    const completedLevels = currentAtom.completedLevels.length;
    const totalRequiredLevels = [
      currentAtom.requiresLevel1,
      currentAtom.requiresLevel2,
      currentAtom.requiresLevel3
    ].filter(Boolean).length;
    
    return `${completedLevels}/${totalRequiredLevels} levels completed`;
  };

  return (
    <div className="bg-[var(--card)] border-b border-[var(--border)] px-6 py-4">
      <div className="flex items-center justify-between">
        {/* Left Section - Navigation and Title */}
        <div className="flex items-center space-x-4">
          <button
            onClick={onBackToReview}
            className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
            title="Back to Review"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          
          <div className="flex items-center space-x-3">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center border ${getLevelColor(currentLevel)}`}>
              {getLevelIcon(currentLevel)}
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[var(--foreground)]">
                Level {currentLevel}: {getLevelName(currentLevel)}
              </h1>
              <p className="text-sm text-[var(--foreground-secondary)]">
                Atom {atomIndex + 1} of {totalAtoms}
              </p>
            </div>
          </div>
        </div>

        {/* Center Section - Current Atom Info */}
        <div className="hidden md:flex items-center space-x-4 bg-[var(--accent)] rounded-lg px-4 py-2 border border-[var(--border)]">
          <BookOpen className="w-4 h-4 text-[var(--primary)]" />
          <div className="text-center">
            <p className="text-sm font-medium text-[var(--foreground)] truncate max-w-48">
              {currentAtom.title}
            </p>
            <div className="flex items-center space-x-3 text-xs text-[var(--foreground-secondary)]">
              <span>{getProgressText()}</span>
              <span>•</span>
              <span>Starting at Level {currentAtom.startingLevel}</span>
              <span>•</span>
              <span>Target: Level {currentAtom.targetLevel}</span>
            </div>
          </div>
        </div>

        {/* Right Section - Progress and Actions */}
        <div className="flex items-center space-x-4">
          {/* Level Progression Indicator */}
          <div className="hidden sm:flex items-center space-x-2">
            {[1, 2, 3].map((level) => {
              const isRequired = level === 1 ? currentAtom.requiresLevel1 :
                               level === 2 ? currentAtom.requiresLevel2 :
                               currentAtom.requiresLevel3;
              const isCompleted = currentAtom.completedLevels.includes(level as ReviewLevel);
              const isCurrent = level === currentLevel;
              
              if (!isRequired) return null;
              
              return (
                <div
                  key={level}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium border-2 ${
                    isCompleted
                      ? 'bg-green-500 text-white border-green-500'
                      : isCurrent
                      ? `border-current ${getLevelColor(level as ReviewLevel)}`
                      : 'bg-gray-100 text-gray-400 border-gray-200'
                  }`}
                >
                  {level}
                </div>
              );
            })}
          </div>

          {/* Overall Progress */}
          <div className="hidden sm:flex items-center space-x-2 text-sm text-[var(--foreground-secondary)]">
            <Target className="w-4 h-4" />
            <span>{atomIndex + 1} / {totalAtoms}</span>
          </div>

          {/* Progress Bar */}
          <div className="hidden md:block w-24">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-[var(--primary)] h-2 rounded-full transition-all duration-300"
                style={{ width: `${((atomIndex + 1) / totalAtoms) * 100}%` }}
              />
            </div>
          </div>

          {/* End Session Button */}
          <button
            onClick={onEndSession}
            className="p-2 rounded-md border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
            title="End Session"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Atom Info */}
      <div className="md:hidden mt-3 p-3 bg-[var(--accent)] rounded-lg border border-[var(--border)]">
        <div className="flex items-center space-x-2 mb-1">
          <BookOpen className="w-4 h-4 text-[var(--primary)]" />
          <p className="text-sm font-medium text-[var(--foreground)] truncate">
            {currentAtom.title}
          </p>
        </div>
        <div className="flex items-center justify-between">
          <div className="text-xs text-[var(--foreground-secondary)]">
            {getProgressText()}
          </div>
          <div className="flex items-center space-x-1">
            {[1, 2, 3].map((level) => {
              const isRequired = level === 1 ? currentAtom.requiresLevel1 :
                               level === 2 ? currentAtom.requiresLevel2 :
                               currentAtom.requiresLevel3;
              const isCompleted = currentAtom.completedLevels.includes(level as ReviewLevel);
              const isCurrent = level === currentLevel;
              
              if (!isRequired) return null;
              
              return (
                <div
                  key={level}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium border ${
                    isCompleted
                      ? 'bg-green-500 text-white border-green-500'
                      : isCurrent
                      ? 'border-current text-current'
                      : 'bg-gray-100 text-gray-400 border-gray-200'
                  }`}
                >
                  {level}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Level Instructions */}
      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-2">
          {getLevelIcon(currentLevel)}
          <div className="text-sm">
            <p className="text-blue-800 font-medium mb-1">Level {currentLevel} - {getLevelName(currentLevel)}:</p>
            <p className="text-blue-700">
              {currentLevel === 1 && 'Choose the correct answer from multiple options to demonstrate recognition.'}
              {currentLevel === 2 && 'Express the content in your own words from memory to show understanding.'}
              {currentLevel === 3 && 'Apply the concepts to solve problems and demonstrate mastery.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
