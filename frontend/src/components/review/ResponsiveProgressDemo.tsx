import React, { useState } from 'react';
import SegmentedProgressBar, { SegmentedProgressWithText } from './SegmentedProgressBar';

/**
 * Demo component to showcase responsive behavior with different atom counts
 * This demonstrates the overflow fix and responsive design improvements
 */
export default function ResponsiveProgressDemo() {
  const [selectedAtomCount, setSelectedAtomCount] = useState(25);
  const [currentAtomIndex, setCurrentAtomIndex] = useState(10);

  // Generate mock atom data
  const generateMockAtoms = (count: number, currentIndex: number) => {
    return Array.from({ length: count }, (_, i) => ({
      atomId: `atom-${i + 1}`,
      isCompleted: i < currentIndex,
      completionStatus: i < currentIndex ? 
        (i % 4 === 0 ? 'completed' : i % 4 === 1 ? 'skipped' : i % 4 === 2 ? 'failed' : 'completed') : 
        'not_started'
    }));
  };

  const mockAtoms = generateMockAtoms(selectedAtomCount, currentAtomIndex);
  const currentAtom = {
    atomId: `atom-${currentAtomIndex + 1}`,
    isCompleted: false,
    completionStatus: 'not_started'
  };

  const atomCountOptions = [3, 8, 15, 25, 35, 50, 75, 100];

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        Responsive Progress Bar Demo - Overflow Fix
      </h2>
      
      <div className="mb-6 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
        <h3 className="font-semibold text-yellow-800 mb-2">🔧 Problem Solved:</h3>
        <p className="text-yellow-700 text-sm">
          Fixed visual overflow issue where progress bars with many atoms (25+) would overflow their containers.
          The component now intelligently adapts its display mode based on atom count.
        </p>
      </div>

      {/* Controls */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <div className="flex flex-wrap gap-4 items-center">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Number of Atoms:
            </label>
            <select 
              value={selectedAtomCount} 
              onChange={(e) => {
                const newCount = parseInt(e.target.value);
                setSelectedAtomCount(newCount);
                setCurrentAtomIndex(Math.min(currentAtomIndex, newCount - 1));
              }}
              className="border border-gray-300 rounded px-3 py-1 text-sm"
            >
              {atomCountOptions.map(count => (
                <option key={count} value={count}>{count} atoms</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Current Position:
            </label>
            <input 
              type="range" 
              min="0" 
              max={selectedAtomCount - 1} 
              value={currentAtomIndex}
              onChange={(e) => setCurrentAtomIndex(parseInt(e.target.value))}
              className="w-32"
            />
            <span className="ml-2 text-sm text-gray-600">
              {currentAtomIndex + 1} / {selectedAtomCount}
            </span>
          </div>
        </div>
      </div>

      {/* Display Mode Information */}
      <div className="mb-6 p-4 bg-blue-50 rounded-lg">
        <h3 className="font-semibold text-blue-800 mb-2">
          Current Display Mode: {
            selectedAtomCount <= 15 ? 'Normal' :
            selectedAtomCount <= 30 ? 'Condensed' :
            selectedAtomCount <= 50 ? 'Ultra-Condensed' :
            'Summary'
          }
        </h3>
        <p className="text-blue-700 text-sm">
          {selectedAtomCount <= 15 && "Full segments with normal spacing and sizing"}
          {selectedAtomCount > 15 && selectedAtomCount <= 30 && "Thinner segments with reduced spacing to fit more atoms"}
          {selectedAtomCount > 30 && selectedAtomCount <= 50 && "Minimal segment width with no gaps for maximum density"}
          {selectedAtomCount > 50 && "Progress bar with summary text for very large atom counts"}
        </p>
      </div>

      {/* Progress Bar Demonstrations */}
      <div className="space-y-6">
        {/* Small Container (simulates the original w-32 constraint) */}
        <div>
          <h3 className="font-medium text-gray-800 mb-2">Small Container (128px width - original constraint)</h3>
          <div className="w-32 border border-gray-300 rounded p-2 bg-gray-50">
            <SegmentedProgressBar
              totalAtoms={selectedAtomCount}
              currentAtomIndex={currentAtomIndex}
              currentAtom={currentAtom}
              allAtoms={mockAtoms}
              size="sm"
              className="w-full"
            />
          </div>
        </div>

        {/* Medium Container */}
        <div>
          <h3 className="font-medium text-gray-800 mb-2">Medium Container (256px width)</h3>
          <div className="w-64 border border-gray-300 rounded p-2 bg-gray-50">
            <SegmentedProgressWithText
              totalAtoms={selectedAtomCount}
              currentAtomIndex={currentAtomIndex}
              currentAtom={currentAtom}
              allAtoms={mockAtoms}
              size="md"
              showText={true}
              textPosition="right"
              className="w-full"
            />
          </div>
        </div>

        {/* Large Container */}
        <div>
          <h3 className="font-medium text-gray-800 mb-2">Large Container (full width)</h3>
          <div className="w-full border border-gray-300 rounded p-2 bg-gray-50">
            <SegmentedProgressWithText
              totalAtoms={selectedAtomCount}
              currentAtomIndex={currentAtomIndex}
              currentAtom={currentAtom}
              allAtoms={mockAtoms}
              size="lg"
              showText={true}
              textPosition="both"
              showPercentage={selectedAtomCount > 50}
              className="w-full"
            />
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="mt-6 p-4 bg-green-50 rounded-lg">
        <h3 className="font-semibold text-green-800 mb-2">Session Statistics</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <div className="text-green-600">Completed</div>
            <div className="font-medium">
              {mockAtoms.filter(a => a.completionStatus === 'completed').length}
            </div>
          </div>
          <div>
            <div className="text-yellow-600">Skipped</div>
            <div className="font-medium">
              {mockAtoms.filter(a => a.completionStatus === 'skipped').length}
            </div>
          </div>
          <div>
            <div className="text-red-600">Failed</div>
            <div className="font-medium">
              {mockAtoms.filter(a => a.completionStatus === 'failed').length}
            </div>
          </div>
          <div>
            <div className="text-gray-600">Remaining</div>
            <div className="font-medium">
              {mockAtoms.filter(a => a.completionStatus === 'not_started').length}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
