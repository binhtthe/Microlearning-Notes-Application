import React from 'react';
import { SegmentedProgressWithText, calculateProgressStats } from './SegmentedProgressBar';

/**
 * Test component to verify progress counter logic and dynamic atom count flexibility
 * Demonstrates that SegmentedProgressBar works with any number of atoms (1, 3, 8, 15, etc.)
 */
export default function ProgressCounterTest() {
  // Test scenarios demonstrating dynamic atom count flexibility
  const scenarios = [
    {
      name: "Small note (3 atoms) - Start of session",
      totalAtoms: 3,
      currentAtomIndex: 0,
      currentAtom: { isCompleted: false, completionStatus: 'not_started' },
      allAtoms: [],
      expected: "1 / 3"
    },
    {
      name: "Medium note (8 atoms) - After completing 2 atoms",
      totalAtoms: 8,
      currentAtomIndex: 2,
      currentAtom: { isCompleted: false, completionStatus: 'not_started' },
      allAtoms: [
        { atomId: '1', isCompleted: true, completionStatus: 'completed' },
        { atomId: '2', isCompleted: true, completionStatus: 'completed' },
        { atomId: '3', isCompleted: false, completionStatus: 'not_started' }
      ],
      expected: "3 / 8"
    },
    {
      name: "Large note (15 atoms) - Mid-session with skips",
      totalAtoms: 15,
      currentAtomIndex: 7,
      currentAtom: { isCompleted: false, completionStatus: 'not_started' },
      allAtoms: [
        { atomId: '1', isCompleted: true, completionStatus: 'completed' },
        { atomId: '2', isCompleted: true, completionStatus: 'skipped' },
        { atomId: '3', isCompleted: true, completionStatus: 'completed' },
        { atomId: '4', isCompleted: true, completionStatus: 'failed' },
        { atomId: '5', isCompleted: true, completionStatus: 'completed' },
        { atomId: '6', isCompleted: true, completionStatus: 'completed' },
        { atomId: '7', isCompleted: true, completionStatus: 'skipped' },
        { atomId: '8', isCompleted: false, completionStatus: 'not_started' }
      ],
      expected: "8 / 15"
    },
    {
      name: "Single atom note - Completed",
      totalAtoms: 1,
      currentAtomIndex: 0,
      currentAtom: { isCompleted: true, completionStatus: 'completed' },
      allAtoms: [
        { atomId: '1', isCompleted: true, completionStatus: 'completed' }
      ],
      expected: "1 / 1"
    },
    {
      name: "Mixed completion states (5 atoms)",
      totalAtoms: 5,
      currentAtomIndex: 4,
      currentAtom: { isCompleted: false, completionStatus: 'not_started' },
      allAtoms: [
        { atomId: '1', isCompleted: true, completionStatus: 'completed' },
        { atomId: '2', isCompleted: true, completionStatus: 'failed' },
        { atomId: '3', isCompleted: true, completionStatus: 'skipped' },
        { atomId: '4', isCompleted: true, completionStatus: 'completed' },
        { atomId: '5', isCompleted: false, completionStatus: 'not_started' }
      ],
      expected: "5 / 5"
    },
    {
      name: "Large note (25 atoms) - Condensed mode test",
      totalAtoms: 25,
      currentAtomIndex: 12,
      currentAtom: { isCompleted: false, completionStatus: 'not_started' },
      allAtoms: Array.from({ length: 25 }, (_, i) => ({
        atomId: `${i + 1}`,
        isCompleted: i < 12,
        completionStatus: i < 12 ? (i % 3 === 0 ? 'completed' : i % 3 === 1 ? 'skipped' : 'completed') : 'not_started'
      })),
      expected: "13 / 25"
    },
    {
      name: "Very large note (60 atoms) - Summary mode test",
      totalAtoms: 60,
      currentAtomIndex: 30,
      currentAtom: { isCompleted: false, completionStatus: 'not_started' },
      allAtoms: Array.from({ length: 60 }, (_, i) => ({
        atomId: `${i + 1}`,
        isCompleted: i < 30,
        completionStatus: i < 30 ? 'completed' : 'not_started'
      })),
      expected: "31 / 60"
    }
  ];

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        Dynamic Progress Bar Test - Any Number of Atoms
      </h2>

      <div className="mb-6 p-4 bg-blue-50 rounded-lg">
        <p className="text-blue-800 mb-2">
          This test demonstrates that the SegmentedProgressBar component dynamically adapts to any number of atoms
          with intelligent responsive behavior to prevent overflow:
        </p>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>• <strong>1-15 atoms:</strong> Normal segmented view with full visual segments</li>
          <li>• <strong>16-30 atoms:</strong> Condensed mode with thinner segments and no gaps</li>
          <li>• <strong>31-50 atoms:</strong> Ultra-condensed mode with minimal segment width</li>
          <li>• <strong>50+ atoms:</strong> Summary mode with progress bar and text indicators</li>
        </ul>
      </div>
      
      <div className="space-y-6">
        {scenarios.map((scenario, index) => {
          const stats = calculateProgressStats(
            scenario.totalAtoms,
            scenario.currentAtomIndex,
            scenario.currentAtom,
            scenario.allAtoms
          );
          
          const actualDisplay = `${stats.currentPosition} / ${scenario.totalAtoms}`;
          const isCorrect = actualDisplay === scenario.expected;
          
          return (
            <div key={index} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-gray-900">{scenario.name}</h3>
                <div className={`px-2 py-1 rounded text-sm font-medium ${
                  isCorrect ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                }`}>
                  {isCorrect ? '✅ Correct' : '❌ Incorrect'}
                </div>
              </div>
              
              <div className="mb-4">
                <SegmentedProgressWithText
                  totalAtoms={scenario.totalAtoms}
                  currentAtomIndex={scenario.currentAtomIndex}
                  currentAtom={scenario.currentAtom}
                  allAtoms={scenario.allAtoms}
                  size="sm"
                  showText={true}
                  textPosition="left"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-gray-600">Expected: <strong>{scenario.expected}</strong></div>
                  <div className="text-gray-600">Actual: <strong>{actualDisplay}</strong></div>
                </div>
                <div>
                  <div className="text-gray-600">Current Index: {scenario.currentAtomIndex}</div>
                  <div className="text-gray-600">Total Atoms: {scenario.totalAtoms}</div>
                  <div className="text-gray-600">Completed: {stats.completedAtoms}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Responsive Behavior Demonstration */}
      <div className="mt-8 p-6 bg-purple-50 rounded-lg">
        <h3 className="text-lg font-semibold text-purple-900 mb-4">Responsive Display Modes</h3>
        <div className="space-y-4">
          <div>
            <h4 className="font-medium text-purple-800 mb-2">Normal Mode (8 atoms)</h4>
            <SegmentedProgressWithText
              totalAtoms={8}
              currentAtomIndex={3}
              currentAtom={{ isCompleted: false, completionStatus: 'not_started' }}
              allAtoms={Array.from({ length: 8 }, (_, i) => ({
                atomId: `${i + 1}`,
                isCompleted: i < 3,
                completionStatus: i < 3 ? 'completed' : 'not_started'
              }))}
              size="md"
              showText={true}
              textPosition="right"
            />
          </div>

          <div>
            <h4 className="font-medium text-purple-800 mb-2">Condensed Mode (20 atoms)</h4>
            <SegmentedProgressWithText
              totalAtoms={20}
              currentAtomIndex={8}
              currentAtom={{ isCompleted: false, completionStatus: 'not_started' }}
              allAtoms={Array.from({ length: 20 }, (_, i) => ({
                atomId: `${i + 1}`,
                isCompleted: i < 8,
                completionStatus: i < 8 ? 'completed' : 'not_started'
              }))}
              size="md"
              showText={true}
              textPosition="right"
            />
          </div>

          <div>
            <h4 className="font-medium text-purple-800 mb-2">Summary Mode (60 atoms)</h4>
            <SegmentedProgressWithText
              totalAtoms={60}
              currentAtomIndex={25}
              currentAtom={{ isCompleted: false, completionStatus: 'not_started' }}
              allAtoms={Array.from({ length: 60 }, (_, i) => ({
                atomId: `${i + 1}`,
                isCompleted: i < 25,
                completionStatus: i < 25 ? 'completed' : 'not_started'
              }))}
              size="md"
              showText={true}
              textPosition="right"
              displayMode="summary"
            />
          </div>
        </div>
      </div>

      <div className="mt-8 p-4 bg-green-50 rounded-lg">
        <h4 className="font-semibold text-green-900 mb-2">Dynamic Progress Bar Features</h4>
        <ul className="text-sm text-green-800 space-y-1">
          <li>• <strong>Flexible Atom Count:</strong> Works with any number of atoms (1, 3, 8, 15, 50, etc.)</li>
          <li>• <strong>Dynamic Segments:</strong> Creates exactly totalAtoms number of visual segments</li>
          <li>• <strong>Responsive Width:</strong> Each segment width = 100% / totalAtoms</li>
          <li>• <strong>Current Position:</strong> currentAtomIndex + 1 (1-based indexing)</li>
          <li>• <strong>Display Format:</strong> &quot;currentPosition / totalAtoms&quot;</li>
          <li>• <strong>Real-time Updates:</strong> Immediately when moving to next atom (skip/fail/complete)</li>
          <li>• <strong>Level Consistency:</strong> Stays same during level transitions within atom</li>
        </ul>
      </div>
    </div>
  );
}
