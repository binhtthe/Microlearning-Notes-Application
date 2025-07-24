import React from 'react';
import { SegmentedProgressWithText, calculateProgressStats } from './SegmentedProgressBar';

/**
 * Test component to verify progress counter logic
 */
export default function ProgressCounterTest() {
  // Test scenarios
  const scenarios = [
    {
      name: "Start of session",
      totalAtoms: 8,
      currentAtomIndex: 0,
      currentAtom: { isCompleted: false, completionStatus: 'not_started' },
      allAtoms: [],
      expected: "1 / 8"
    },
    {
      name: "After completing 2 atoms",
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
      name: "After skipping an atom",
      totalAtoms: 8,
      currentAtomIndex: 3,
      currentAtom: { isCompleted: false, completionStatus: 'not_started' },
      allAtoms: [
        { atomId: '1', isCompleted: true, completionStatus: 'completed' },
        { atomId: '2', isCompleted: true, completionStatus: 'skipped' },
        { atomId: '3', isCompleted: true, completionStatus: 'completed' },
        { atomId: '4', isCompleted: false, completionStatus: 'not_started' }
      ],
      expected: "4 / 8"
    },
    {
      name: "Mixed completion states",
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
    }
  ];

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        Progress Counter Logic Test
      </h2>
      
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

      <div className="mt-8 p-4 bg-blue-50 rounded-lg">
        <h4 className="font-semibold text-blue-900 mb-2">Progress Counter Logic</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• <strong>Current Position:</strong> currentAtomIndex + 1 (1-based indexing)</li>
          <li>• <strong>Display Format:</strong> "currentPosition / totalAtoms"</li>
          <li>• <strong>Updates:</strong> Immediately when moving to next atom (skip/fail/complete)</li>
          <li>• <strong>Consistency:</strong> Stays same during level transitions within atom</li>
        </ul>
      </div>
    </div>
  );
}
