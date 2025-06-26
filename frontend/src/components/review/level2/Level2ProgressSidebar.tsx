'use client';

import React from 'react';
import {
  CheckCircle,
  Circle,
  Target,
  TrendingUp,
  Star,
  Brain,
  Award,
  AlertCircle
} from 'lucide-react';
import { Level2ProgressSidebarProps, AtomForLevel2Review } from '@/types/level2Session';

export function Level2ProgressSidebar({
  progress,
  currentAtom,
  atoms,
  onAtomSelect
}: Level2ProgressSidebarProps) {
  const getAtomStatusIcon = (atom: AtomForLevel2Review, index: number) => {
    if (index < progress.currentAtomIndex) {
      return <CheckCircle className="w-4 h-4 text-green-600" />;
    } else if (index === progress.currentAtomIndex) {
      return <Circle className="w-4 h-4 text-[var(--primary)] fill-current" />;
    } else {
      return <Circle className="w-4 h-4 text-gray-400" />;
    }
  };

  const getAtomStatusColor = (atom: AtomForLevel2Review, index: number) => {
    if (index < progress.currentAtomIndex) {
      return 'text-green-700 bg-green-50 border-green-200';
    } else if (index === progress.currentAtomIndex) {
      return 'text-[var(--primary)] bg-[var(--primary-light)] border-[var(--primary)]';
    } else {
      return 'text-gray-500 bg-gray-50 border-gray-200';
    }
  };

  const completionPercentage = progress.totalAtoms > 0 
    ? (progress.completedAtoms / progress.totalAtoms) * 100 
    : 0;

  const accuracyPercentage = progress.totalAnswers > 0 
    ? (progress.correctAnswers / progress.totalAnswers) * 100 
    : 0;

  return (
    <div className="w-80 bg-[var(--card)] border-r border-[var(--border)] h-full overflow-y-auto">
      <div className="p-6 space-y-6">
        {/* Header */}
        <div>
          <h2 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            Level 2: Expression
          </h2>
          <p className="text-sm text-[var(--foreground-secondary)]">
            Demonstrate understanding by rephrasing content
          </p>
        </div>

        {/* Progress Overview */}
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-[var(--foreground)]">Overall Progress</span>
              <span className="text-sm text-[var(--foreground-secondary)]">
                {progress.completedAtoms} / {progress.totalAtoms}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-[var(--primary)] h-2 rounded-full transition-all duration-500"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
              <CheckCircle className="w-5 h-5 text-green-600 mx-auto mb-1" />
              <div className="text-lg font-bold text-green-700">{progress.correctAnswers}</div>
              <div className="text-xs text-green-600">Correct</div>
            </div>
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
              <Target className="w-5 h-5 text-blue-600 mx-auto mb-1" />
              <div className="text-lg font-bold text-blue-700">{accuracyPercentage.toFixed(0)}%</div>
              <div className="text-xs text-blue-600">Accuracy</div>
            </div>
            
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-center">
              <AlertCircle className="w-5 h-5 text-orange-600 mx-auto mb-1" />
              <div className="text-lg font-bold text-orange-700">{progress.partialAnswers}</div>
              <div className="text-xs text-orange-600">Partial</div>
            </div>
            
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 text-center">
              <Star className="w-5 h-5 text-purple-600 mx-auto mb-1" />
              <div className="text-lg font-bold text-purple-700">{progress.atomsUnlockedForLevel3}</div>
              <div className="text-xs text-purple-600">Level 3</div>
            </div>
          </div>
        </div>

        {/* Current Atom Info */}
        {currentAtom && (
          <div className="bg-[var(--accent)] rounded-lg p-4 border border-[var(--border)]">
            <h3 className="font-medium text-[var(--foreground)] mb-2 flex items-center space-x-2">
              <Brain className="w-4 h-4 text-[var(--primary)]" />
              <span>Current Atom</span>
            </h3>
            <p className="text-sm text-[var(--foreground-secondary)] mb-3">
              {currentAtom.title}
            </p>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--foreground-secondary)]">
                Status: {currentAtom.level2Status}
              </span>
              {currentAtom.lastLevel2Score !== undefined && (
                <span className="text-[var(--foreground-secondary)]">
                  Score: {currentAtom.lastLevel2Score}%
                </span>
              )}
            </div>
            {currentAtom.keyConcepts && currentAtom.keyConcepts.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-medium text-[var(--foreground)] mb-1">Key Concepts:</p>
                <div className="flex flex-wrap gap-1">
                  {currentAtom.keyConcepts.slice(0, 3).map((concept: string, index: number) => (
                    <span
                      key={index}
                      className="px-2 py-1 bg-[var(--primary-light)] text-[var(--primary)] text-xs rounded-md"
                    >
                      {concept}
                    </span>
                  ))}
                  {currentAtom.keyConcepts.length > 3 && (
                    <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-md">
                      +{currentAtom.keyConcepts.length - 3}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Atoms List */}
        <div>
          <h3 className="font-medium text-[var(--foreground)] mb-3">Atoms in Session</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {atoms.map((atom, index) => (
              <div
                key={atom.atomId}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${getAtomStatusColor(atom, index)} ${
                  onAtomSelect ? 'hover:bg-opacity-80' : ''
                }`}
                onClick={() => onAtomSelect && onAtomSelect(atom.atomId)}
              >
                <div className="flex items-center space-x-3">
                  {getAtomStatusIcon(atom, index)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {atom.title}
                    </p>
                    <div className="flex items-center space-x-2 mt-1">
                      <span className="text-xs opacity-75">
                        Level {atom.currentLevel}
                      </span>
                      {atom.level2CorrectCount > 0 && (
                        <Award className="w-3 h-3 opacity-75" />
                      )}
                    </div>
                  </div>
                  <div className="text-xs opacity-75">
                    {index + 1}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Performance Tips */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="font-medium text-blue-800 mb-2 flex items-center space-x-2">
            <TrendingUp className="w-4 h-4" />
            <span>Level 2 Tips</span>
          </h4>
          <ul className="text-xs text-blue-700 space-y-1">
            <li>• Express ideas in your own words</li>
            <li>• Focus on key concepts and relationships</li>
            <li>• Demonstrate understanding, not memorization</li>
            <li>• Aim for 100+ words for best results</li>
            <li>• Score 85%+ to unlock Level 3</li>
          </ul>
        </div>

        {/* Session Stats */}
        <div className="text-xs text-[var(--foreground-secondary)] space-y-1">
          <div className="flex justify-between">
            <span>Total Answers:</span>
            <span>{progress.totalAnswers}</span>
          </div>
          <div className="flex justify-between">
            <span>Correct Rate:</span>
            <span>{accuracyPercentage.toFixed(1)}%</span>
          </div>
          <div className="flex justify-between">
            <span>Level 3 Unlocked:</span>
            <span>{progress.atomsUnlockedForLevel3}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
