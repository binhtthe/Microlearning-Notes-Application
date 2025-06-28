'use client';

import React from 'react';
import {
  ArrowLeft,
  X,
  Trophy,
  Target,
  BookOpen,
  Crown,
  Sparkles
} from 'lucide-react';
import { AtomForLevel3Review } from '@/services/level3ApiService';

export interface Level3SessionHeaderProps {
  atomIndex: number;
  totalAtoms: number;
  currentAtom: AtomForLevel3Review | null;
  onBackToReview: () => void;
  onEndSession: () => void;
}

export function Level3SessionHeader({
  atomIndex,
  totalAtoms,
  currentAtom,
  onBackToReview,
  onEndSession
}: Level3SessionHeaderProps) {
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
            <div className="w-8 h-8 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center">
              <Trophy className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[var(--foreground)] flex items-center space-x-2">
                <span>Level 3: Application</span>
                <Crown className="w-4 h-4 text-yellow-500" />
              </h1>
              <p className="text-sm text-[var(--foreground-secondary)]">
                {currentAtom?.title || 'Loading...'}
              </p>
            </div>
          </div>
        </div>

        {/* Center Section - Current Atom Info */}
        {currentAtom && (
          <div className="hidden md:flex items-center space-x-4 bg-gradient-to-r from-pink-50 to-purple-50 rounded-lg px-4 py-2 border border-pink-200">
            <BookOpen className="w-4 h-4 text-pink-600" />
            <div className="text-center">
              <p className="text-sm font-medium text-[var(--foreground)] truncate max-w-48">
                {currentAtom.title}
              </p>
              <div className="flex items-center space-x-3 text-xs text-[var(--foreground-secondary)]">
                <span>Level {currentAtom.currentLevel}</span>
                <span>•</span>
                <span>Status: {currentAtom.level3Status}</span>
                {currentAtom.lastLevel3Score !== undefined && (
                  <>
                    <span>•</span>
                    <span>Score: {currentAtom.lastLevel3Score}%</span>
                  </>
                )}
                <span>•</span>
                <span>Attempts: {currentAtom.level3AttemptCount}/{currentAtom.maxLevel3Attempts}</span>
              </div>
            </div>
          </div>
        )}

        {/* Right Section - Progress and Actions */}
        <div className="flex items-center space-x-4">
          {/* Progress Indicator */}
          <div className="hidden sm:flex items-center space-x-2 text-sm text-[var(--foreground-secondary)]">
            <Target className="w-4 h-4" />
            <span>{atomIndex + 1} / {totalAtoms}</span>
          </div>

          {/* Progress Bar */}
          <div className="hidden md:block w-24">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-gradient-to-r from-pink-500 to-purple-500 h-2 rounded-full transition-all duration-300"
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
      {currentAtom && (
        <div className="md:hidden mt-3 p-3 bg-gradient-to-r from-pink-50 to-purple-50 rounded-lg border border-pink-200">
          <div className="flex items-center space-x-2 mb-1">
            <BookOpen className="w-4 h-4 text-pink-600" />
            <p className="text-sm font-medium text-[var(--foreground)] truncate">
              {currentAtom.title}
            </p>
          </div>
          <div className="flex items-center space-x-4 text-xs text-[var(--foreground-secondary)]">
            <span>Level {currentAtom.currentLevel}</span>
            <span>Status: {currentAtom.level3Status}</span>
            {currentAtom.lastLevel3Score !== undefined && (
              <span>Score: {currentAtom.lastLevel3Score}%</span>
            )}
            <span>Attempts: {currentAtom.level3AttemptCount}/{currentAtom.maxLevel3Attempts}</span>
          </div>
        </div>
      )}

      {/* Level 3 Instructions */}
      <div className="mt-4 p-3 bg-gradient-to-r from-pink-50 to-purple-50 border border-pink-200 rounded-lg">
        <div className="flex items-start space-x-2">
          <div className="flex items-center space-x-1">
            <Trophy className="w-4 h-4 text-pink-600 mt-0.5 flex-shrink-0" />
            <Sparkles className="w-3 h-3 text-purple-500 mt-0.5 flex-shrink-0" />
          </div>
          <div className="text-sm">
            <p className="text-pink-800 font-medium mb-1 flex items-center space-x-1">
              <span>Level 3 Instructions:</span>
              <Crown className="w-3 h-3 text-yellow-500" />
            </p>
            <p className="text-pink-700">
              Apply your knowledge to real-world scenarios. You&apos;ll analyze complex situations, 
              solve practical problems, and demonstrate mastery through detailed explanations and creative solutions.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
