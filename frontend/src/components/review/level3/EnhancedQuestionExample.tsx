import React, { useState } from 'react';
import { EnhancedQuestionPreview } from './EnhancedQuestionPreview';

/**
 * Example component showing how to use EnhancedQuestionPreview flexibly
 * This demonstrates how to pass different atomIds dynamically
 */
export function EnhancedQuestionExample() {
  const [selectedAtomId, setSelectedAtomId] = useState<string>('');
  const [questionType, setQuestionType] = useState<string>('application');
  const [difficultyLevel, setDifficultyLevel] = useState<string>('intermediate');

  // Example atom IDs (these would come from your actual data)
  const exampleAtoms = [
    { id: 'af18a807-fe68-484f-ad51-7d74175f3e12', title: 'Echolocation' },
    { id: 'example-atom-2', title: 'Photosynthesis' },
    { id: 'example-atom-3', title: 'DNA Replication' },
    { id: 'example-atom-4', title: 'Neural Networks' }
  ];

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">
          Enhanced Question Generator - Flexible Configuration
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {/* Atom Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Atom
            </label>
            <select
              value={selectedAtomId}
              onChange={(e) => setSelectedAtomId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Choose an atom...</option>
              {exampleAtoms.map((atom) => (
                <option key={atom.id} value={atom.id}>
                  {atom.title}
                </option>
              ))}
            </select>
          </div>

          {/* Question Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Question Type
            </label>
            <select
              value={questionType}
              onChange={(e) => setQuestionType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="application">Application</option>
              <option value="analysis">Analysis</option>
              <option value="synthesis">Synthesis</option>
              <option value="evaluation">Evaluation</option>
            </select>
          </div>

          {/* Difficulty Level */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Difficulty Level
            </label>
            <select
              value={difficultyLevel}
              onChange={(e) => setDifficultyLevel(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="expert">Expert</option>
            </select>
          </div>
        </div>

        {!selectedAtomId && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-yellow-800 text-sm">
              Please select an atom to generate an enhanced question.
            </p>
          </div>
        )}
      </div>

      {/* Enhanced Question Preview */}
      {selectedAtomId && (
        <EnhancedQuestionPreview
          atomId={selectedAtomId}
          questionType={questionType}
          difficultyLevel={difficultyLevel}
        />
      )}
    </div>
  );
}

/**
 * Alternative usage: Direct integration with existing session data
 */
interface DirectUsageProps {
  currentAtomId: string;
  onQuestionGenerated?: (question: any) => void;
}

export function DirectEnhancedQuestionUsage({ 
  currentAtomId, 
  onQuestionGenerated 
}: DirectUsageProps) {
  return (
    <div className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="font-semibold text-blue-800 mb-2">
          Enhanced Question for Current Atom
        </h3>
        <p className="text-blue-700 text-sm">
          Generating enhanced Level 3 question for atom: {currentAtomId}
        </p>
      </div>

      <EnhancedQuestionPreview
        atomId={currentAtomId}
        questionType="application"
        difficultyLevel="intermediate"
      />
    </div>
  );
}

/**
 * Usage in existing review session
 */
export function useEnhancedQuestionInSession(atomId: string) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [enhancedQuestion, setEnhancedQuestion] = useState(null);

  const generateEnhancedQuestion = async () => {
    if (!atomId) return;
    
    setIsGenerating(true);
    try {
      // This would integrate with your existing session management
      // The EnhancedQuestionPreview component handles the API call
      console.log('Generating enhanced question for atom:', atomId);
    } catch (error) {
      console.error('Failed to generate enhanced question:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return {
    generateEnhancedQuestion,
    isGenerating,
    enhancedQuestion
  };
}
