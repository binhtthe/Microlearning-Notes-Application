'use client';

import React from 'react';
import {
  ArrowLeft,
  X,
  Brain,
  Target,
  BookOpen
} from 'lucide-react';

interface Level2SessionHeaderProps {
  atomIndex: number;
  totalAtoms: number;
  currentAtom: any;
  onBackToReview: () => void;
  onEndSession: () => void;
}

export function Level2SessionHeader({
  atomIndex,
  totalAtoms,
  currentAtom,
  onBackToReview,
  onEndSession
}: Level2SessionHeaderProps) {
  return (
    <div className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        {/* Left Section - Navigation and Title */}
        <div className="flex items-center space-x-4">
          <button
            onClick={onBackToReview}
            className="p-2 rounded-md border border-gray-200 hover:bg-gray-50 transition-colors"
            title="Back to Review"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
              <Brain className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">
                Level 2: Expression
              </h1>
              <p className="text-sm text-gray-600">
                {currentAtom?.title || 'Loading...'}
              </p>
            </div>
          </div>
        </div>

        {/* Center Section - Current Atom Info */}
        {currentAtom && (
          <div className="hidden md:flex items-center space-x-4 bg-gray-50 rounded-lg px-4 py-2 border border-gray-200">
            <BookOpen className="w-4 h-4 text-blue-600" />
            <div className="text-center">
              <p className="text-sm font-medium text-gray-900 truncate max-w-48">
                {currentAtom.title}
              </p>
              <div className="flex items-center space-x-3 text-xs text-gray-600">
                <span>Level {currentAtom.currentLevel}</span>
                <span>•</span>
                <span>Status: {currentAtom.level2Status || 'ready'}</span>
                {currentAtom.lastLevel2Score !== undefined && (
                  <>
                    <span>•</span>
                    <span>Score: {currentAtom.lastLevel2Score}%</span>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Right Section - Progress and Actions */}
        <div className="flex items-center space-x-4">
          {/* Progress Indicator */}
          <div className="hidden sm:flex items-center space-x-2 text-sm text-gray-600">
            <Target className="w-4 h-4" />
            <span>{atomIndex + 1} / {totalAtoms}</span>
          </div>

          {/* Progress Bar */}
          <div className="hidden md:block w-24">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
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
        <div className="md:hidden mt-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
          <div className="flex items-center space-x-2 mb-1">
            <BookOpen className="w-4 h-4 text-blue-600" />
            <p className="text-sm font-medium text-gray-900 truncate">
              {currentAtom.title}
            </p>
          </div>
          <div className="flex items-center space-x-4 text-xs text-gray-600">
            <span>Level {currentAtom.currentLevel}</span>
            <span>Status: {currentAtom.level2Status || 'ready'}</span>
            {currentAtom.lastLevel2Score !== undefined && (
              <span>Score: {currentAtom.lastLevel2Score}%</span>
            )}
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
