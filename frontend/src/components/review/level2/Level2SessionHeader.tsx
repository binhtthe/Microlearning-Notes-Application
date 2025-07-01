'use client';

import React from 'react';
import {
  ArrowLeft,
  X,
  Brain,
  Target,
  BookOpen
} from 'lucide-react';
import { Level2SessionHeaderProps } from '@/types/level2Session';

export function Level2SessionHeader({
  atomIndex,
  totalAtoms,
  currentAtom,
  onBackToReview,
  onEndSession,
  sessionId,
  atomTitle,
  isUnified = false,
  onBackToUnified
}: Level2SessionHeaderProps) {
  const handleBackClick = () => {
    if (isUnified && onBackToUnified) {
      onBackToUnified();
    } else if (onBackToReview) {
      onBackToReview();
    }
  };

  const displayTitle = isUnified ? atomTitle : (currentAtom?.title || 'Loading...');
  const headerTitle = isUnified ? 'Level 2: Expression (Unified)' : 'Level 2: Expression';

  return (
    <div className="bg-[var(--card)] border-b border-[var(--border)] px-6 py-4">
      <div className="flex items-center justify-between">
        {/* Left Section - Navigation and Title */}
        <div className="flex items-center space-x-4">
          <button
            onClick={handleBackClick}
            className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
            title={isUnified ? "Back to Unified Session" : "Back to Review"}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-[var(--primary-light)] rounded-full flex items-center justify-center">
              <Brain className="w-4 h-4 text-[var(--primary)]" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[var(--foreground)]">
                {headerTitle}
              </h1>
              <p className="text-sm text-[var(--foreground-secondary)]">
                {displayTitle}
              </p>
            </div>
          </div>
        </div>

        {/* Center Section - Current Atom Info */}
        {(currentAtom || isUnified) && (
          <div className="hidden md:flex items-center space-x-4 bg-[var(--accent)] rounded-lg px-4 py-2 border border-[var(--border)]">
            <BookOpen className="w-4 h-4 text-[var(--primary)]" />
            <div className="text-center">
              <p className="text-sm font-medium text-[var(--foreground)] truncate max-w-48">
                {displayTitle}
              </p>
              <div className="flex items-center space-x-3 text-xs text-[var(--foreground-secondary)]">
                {isUnified ? (
                  <>
                    <span>Unified Session</span>
                    <span>•</span>
                    <span>Level 2</span>
                    {sessionId && (
                      <>
                        <span>•</span>
                        <span className="font-mono">{sessionId.slice(-8)}</span>
                      </>
                    )}
                  </>
                ) : currentAtom ? (
                  <>
                    <span>Level {currentAtom.currentLevel}</span>
                    <span>•</span>
                    <span>Status: {currentAtom.level2Status}</span>
                    {currentAtom.lastLevel2Score !== undefined && (
                      <>
                        <span>•</span>
                        <span>Score: {currentAtom.lastLevel2Score}%</span>
                      </>
                    )}
                  </>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {/* Right Section - Progress and Actions */}
        <div className="flex items-center space-x-4">
          {/* Progress Indicator - Only show for non-unified sessions */}
          {!isUnified && atomIndex !== undefined && totalAtoms !== undefined && (
            <>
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
            </>
          )}

          {/* Unified session indicator */}
          {isUnified && (
            <div className="hidden sm:flex items-center space-x-2 text-sm text-[var(--foreground-secondary)]">
              <Brain className="w-4 h-4" />
              <span>Unified Level 2</span>
            </div>
          )}

          {/* End Session Button - Only show for non-unified sessions */}
          {!isUnified && onEndSession && (
            <button
              onClick={onEndSession}
              className="p-2 rounded-md border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
              title="End Session"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Atom Info */}
      {(currentAtom || isUnified) && (
        <div className="md:hidden mt-3 p-3 bg-[var(--accent)] rounded-lg border border-[var(--border)]">
          <div className="flex items-center space-x-2 mb-1">
            <BookOpen className="w-4 h-4 text-[var(--primary)]" />
            <p className="text-sm font-medium text-[var(--foreground)] truncate">
              {displayTitle}
            </p>
          </div>
          <div className="flex items-center space-x-4 text-xs text-[var(--foreground-secondary)]">
            {isUnified ? (
              <>
                <span>Unified Session</span>
                <span>Level 2</span>
                {sessionId && <span className="font-mono">{sessionId.slice(-8)}</span>}
              </>
            ) : currentAtom ? (
              <>
                <span>Level {currentAtom.currentLevel}</span>
                <span>Status: {currentAtom.level2Status}</span>
                {currentAtom.lastLevel2Score !== undefined && (
                  <span>Score: {currentAtom.lastLevel2Score}%</span>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Level 2 Instructions */}
      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start space-x-2">
          <Brain className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
          <div className="text-sm">
            <p className="text-blue-800 font-medium mb-1">Level 2 Instructions:</p>
            <p className="text-blue-700">
              You&apos;ll see the atom content briefly, then express it in your own words from memory.
              This tests genuine understanding rather than memorization.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
