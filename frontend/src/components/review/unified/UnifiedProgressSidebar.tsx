'use client';

import React from 'react';
import {
  CheckCircle,
  Circle,
  Brain,
  Target,
  Layers,
  TrendingUp
} from 'lucide-react';
import { AtomLevelProgression, ReviewLevel } from '@/types/unifiedSession';

interface UnifiedProgressSidebarProps {
  atoms: AtomLevelProgression[];
  currentAtomIndex: number;
  currentLevel: ReviewLevel;
  completedAtoms: number;
  totalAtoms: number;
}

export function UnifiedProgressSidebar({
  atoms,
  currentAtomIndex,
  currentLevel,
  completedAtoms,
  totalAtoms
}: UnifiedProgressSidebarProps) {
  const getLevelIcon = (level: ReviewLevel) => {
    switch (level) {
      case 1:
        return <Brain className="w-3 h-3" />;
      case 2:
        return <Target className="w-3 h-3" />;
      case 3:
        return <Layers className="w-3 h-3" />;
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

  const getAtomStatusIcon = (atom: AtomLevelProgression, index: number) => {
    if (atom.isCompleted) {
      return <CheckCircle className="w-4 h-4 text-green-600" />;
    } else if (index === currentAtomIndex) {
      return <Circle className="w-4 h-4 text-[var(--primary)] fill-current" />;
    } else {
      return <Circle className="w-4 h-4 text-gray-400" />;
    }
  };

  const getAtomStatusColor = (atom: AtomLevelProgression, index: number) => {
    if (atom.isCompleted) {
      return 'text-green-700 bg-green-50 border-green-200';
    } else if (index === currentAtomIndex) {
      return 'text-[var(--primary)] bg-[var(--primary-light)] border-[var(--primary)]';
    } else {
      return 'text-gray-500 bg-gray-50 border-gray-200';
    }
  };

  const completionPercentage = totalAtoms > 0 ? (completedAtoms / totalAtoms) * 100 : 0;

  // Calculate statistics
  const totalLevelsRequired = atoms.reduce((sum, atom) => {
    return sum + [atom.requiresLevel1, atom.requiresLevel2, atom.requiresLevel3].filter(Boolean).length;
  }, 0);

  const totalLevelsCompleted = atoms.reduce((sum, atom) => {
    return sum + atom.completedLevels.length;
  }, 0);

  const atomsStartingAtLevel1 = atoms.filter(atom => atom.startingLevel === 1).length;
  const atomsStartingAtLevel2 = atoms.filter(atom => atom.startingLevel === 2).length;
  const atomsStartingAtLevel3 = atoms.filter(atom => atom.startingLevel === 3).length;

  return (
    <div className="w-80 bg-[var(--card)] border-r border-[var(--border)] h-full overflow-y-auto">
      <div className="p-6 space-y-6">
        {/* Header */}
        <div>
          <h2 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            Mixed-Level Review
          </h2>
          <p className="text-sm text-[var(--foreground-secondary)]">
            Progress through required levels for each atom
          </p>
        </div>

        {/* Progress Overview */}
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-[var(--foreground)]">Overall Progress</span>
              <span className="text-sm text-[var(--foreground-secondary)]">
                {completedAtoms} / {totalAtoms} atoms
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-[var(--primary)] h-2 rounded-full transition-all duration-500"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-[var(--foreground)]">Level Progress</span>
              <span className="text-sm text-[var(--foreground-secondary)]">
                {totalLevelsCompleted} / {totalLevelsRequired} levels
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-green-500 h-2 rounded-full transition-all duration-500"
                style={{ width: `${totalLevelsRequired > 0 ? (totalLevelsCompleted / totalLevelsRequired) * 100 : 0}%` }}
              />
            </div>
          </div>
        </div>

        {/* Level Distribution */}
        <div className="space-y-3">
          <h3 className="font-medium text-[var(--foreground)]">Session Composition</h3>
          
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 text-center">
              <Brain className="w-4 h-4 text-blue-600 mx-auto mb-1" />
              <div className="text-sm font-bold text-blue-700">{atomsStartingAtLevel1}</div>
              <div className="text-xs text-blue-600">Level 1</div>
            </div>
            
            <div className="bg-green-50 border border-green-200 rounded-lg p-2 text-center">
              <Target className="w-4 h-4 text-green-600 mx-auto mb-1" />
              <div className="text-sm font-bold text-green-700">{atomsStartingAtLevel2}</div>
              <div className="text-xs text-green-600">Level 2</div>
            </div>
            
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-2 text-center">
              <Layers className="w-4 h-4 text-purple-600 mx-auto mb-1" />
              <div className="text-sm font-bold text-purple-700">{atomsStartingAtLevel3}</div>
              <div className="text-xs text-purple-600">Level 3</div>
            </div>
          </div>
        </div>

        {/* Current Atom Info */}
        {atoms[currentAtomIndex] && (
          <div className="bg-[var(--accent)] rounded-lg p-4 border border-[var(--border)]">
            <h3 className="font-medium text-[var(--foreground)] mb-2 flex items-center space-x-2">
              {getLevelIcon(currentLevel)}
              <span>Current: Level {currentLevel}</span>
            </h3>
            <p className="text-sm text-[var(--foreground-secondary)] mb-3">
              {atoms[currentAtomIndex].title}
            </p>
            
            {/* Level progression for current atom */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-[var(--foreground)]">Required Levels:</div>
              <div className="flex space-x-1">
                {[1, 2, 3].map((level) => {
                  const isRequired = level === 1 ? atoms[currentAtomIndex].requiresLevel1 :
                                   level === 2 ? atoms[currentAtomIndex].requiresLevel2 :
                                   atoms[currentAtomIndex].requiresLevel3;
                  const isCompleted = atoms[currentAtomIndex].completedLevels.includes(level as ReviewLevel);
                  const isCurrent = level === currentLevel;
                  
                  if (!isRequired) return null;
                  
                  return (
                    <div
                      key={level}
                      className={`flex-1 p-1 rounded text-center text-xs font-medium border ${
                        isCompleted
                          ? 'bg-green-500 text-white border-green-500'
                          : isCurrent
                          ? `border-current ${getLevelColor(level as ReviewLevel)}`
                          : 'bg-gray-100 text-gray-400 border-gray-200'
                      }`}
                    >
                      L{level}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Atoms List */}
        <div>
          <h3 className="font-medium text-[var(--foreground)] mb-3">Atoms in Session</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {atoms.map((atom, index) => (
              <div
                key={atom.atomId}
                className={`p-3 rounded-lg border transition-colors ${getAtomStatusColor(atom, index)}`}
              >
                <div className="flex items-center space-x-3">
                  {getAtomStatusIcon(atom, index)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {atom.title}
                    </p>
                    <div className="flex items-center space-x-2 mt-1">
                      <span className="text-xs opacity-75">
                        Starts at L{atom.startingLevel}
                      </span>
                      {atom.completedLevels.length > 0 && (
                        <>
                          <span className="text-xs opacity-75">•</span>
                          <span className="text-xs opacity-75">
                            {atom.completedLevels.length}/{[atom.requiresLevel1, atom.requiresLevel2, atom.requiresLevel3].filter(Boolean).length} done
                          </span>
                        </>
                      )}
                    </div>
                    
                    {/* Level indicators for this atom */}
                    <div className="flex space-x-1 mt-1">
                      {[1, 2, 3].map((level) => {
                        const isRequired = level === 1 ? atom.requiresLevel1 :
                                         level === 2 ? atom.requiresLevel2 :
                                         atom.requiresLevel3;
                        const isCompleted = atom.completedLevels.includes(level as ReviewLevel);
                        
                        if (!isRequired) return null;
                        
                        return (
                          <div
                            key={level}
                            className={`w-4 h-4 rounded-full flex items-center justify-center text-xs ${
                              isCompleted
                                ? 'bg-green-500 text-white'
                                : 'bg-gray-200 text-gray-400'
                            }`}
                          >
                            {level}
                          </div>
                        );
                      })}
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
            <span>Mixed-Level Tips</span>
          </h4>
          <ul className="text-xs text-blue-700 space-y-1">
            <li>• Each atom starts at its required level</li>
            <li>• Complete all required levels per atom</li>
            <li>• Level 1: Recognition (multiple choice)</li>
            <li>• Level 2: Expression (own words)</li>
            <li>• Level 3: Application (problem solving)</li>
          </ul>
        </div>

        {/* Session Stats */}
        <div className="text-xs text-[var(--foreground-secondary)] space-y-1">
          <div className="flex justify-between">
            <span>Total Levels:</span>
            <span>{totalLevelsRequired}</span>
          </div>
          <div className="flex justify-between">
            <span>Completed:</span>
            <span>{totalLevelsCompleted}</span>
          </div>
          <div className="flex justify-between">
            <span>Completion Rate:</span>
            <span>{totalLevelsRequired > 0 ? Math.round((totalLevelsCompleted / totalLevelsRequired) * 100) : 0}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
