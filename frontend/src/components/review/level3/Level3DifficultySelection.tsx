import React from 'react';
import { Brain, Zap, Target, ArrowRight } from 'lucide-react';

interface Level3DifficultySelectionProps {
  onDifficultySelect: (difficulty: 'easy' | 'medium' | 'hard') => void;
  isLoading?: boolean;
  atomTitle?: string;
}

const difficultyOptions = [
  {
    value: 'easy' as const,
    label: 'Easy',
    description: 'Straightforward application with clear guidance',
    icon: Brain,
    color: 'emerald',
    bgGradient: 'from-emerald-50 to-green-50',
    borderColor: 'border-emerald-200',
    textColor: 'text-emerald-800',
    iconColor: 'text-emerald-600',
    buttonColor: 'from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700'
  },
  {
    value: 'medium' as const,
    label: 'Medium',
    description: 'Moderate complexity requiring deeper thinking',
    icon: Target,
    color: 'amber',
    bgGradient: 'from-amber-50 to-orange-50',
    borderColor: 'border-amber-200',
    textColor: 'text-amber-800',
    iconColor: 'text-amber-600',
    buttonColor: 'from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700'
  },
  {
    value: 'hard' as const,
    label: 'Hard',
    description: 'Complex scenarios requiring advanced analysis',
    icon: Zap,
    color: 'red',
    bgGradient: 'from-red-50 to-rose-50',
    borderColor: 'border-red-200',
    textColor: 'text-red-800',
    iconColor: 'text-red-600',
    buttonColor: 'from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700'
  }
];

export function Level3DifficultySelection({ 
  onDifficultySelect, 
  isLoading = false,
  atomTitle = 'Unknown Atom'
}: Level3DifficultySelectionProps) {
  
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center space-x-3 mb-6">
            <div className="p-3 bg-purple-100 rounded-xl">
              <Target className="w-8 h-8 text-purple-600" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Level 3: Application</h1>
          </div>
          <p className="text-lg text-gray-600 mb-2">Choose your challenge level for:</p>
          <p className="text-xl font-semibold text-purple-700">{atomTitle}</p>
          <p className="text-sm text-gray-500 mt-4 max-w-2xl mx-auto">
            Select the difficulty level that matches your confidence and learning goals. 
            Each level provides different complexity and depth of application scenarios.
          </p>
        </div>

        {/* Difficulty Options */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {difficultyOptions.map((option) => {
            const IconComponent = option.icon;
            
            return (
              <div
                key={option.value}
                className={`bg-gradient-to-br ${option.bgGradient} border ${option.borderColor} rounded-2xl p-8 shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105`}
              >
                {/* Icon and Title */}
                <div className="text-center mb-6">
                  <div className={`inline-flex p-4 bg-white rounded-xl shadow-sm mb-4`}>
                    <IconComponent className={`w-8 h-8 ${option.iconColor}`} />
                  </div>
                  <h3 className={`text-2xl font-bold ${option.textColor} mb-2`}>
                    {option.label}
                  </h3>
                  <p className={`text-sm ${option.textColor} leading-relaxed`}>
                    {option.description}
                  </p>
                </div>

                {/* Select Button */}
                <button
                  onClick={() => onDifficultySelect(option.value)}
                  disabled={isLoading}
                  className={`w-full px-6 py-4 bg-gradient-to-r ${option.buttonColor} text-white rounded-xl font-semibold flex items-center justify-center space-x-3 transition-all duration-300 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  <span>Select {option.label}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Additional Info */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-start space-x-4">
            <div className="p-2 bg-blue-100 rounded-lg flex-shrink-0">
              <Brain className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-2">What to Expect</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• <strong>Easy:</strong> Clear scenarios with step-by-step guidance</li>
                <li>• <strong>Medium:</strong> Real-world problems requiring analytical thinking</li>
                <li>• <strong>Hard:</strong> Complex challenges with multiple variables and constraints</li>
              </ul>
              <p className="text-xs text-gray-500 mt-3">
                You can always swap questions up to 3 times if you want to try a different approach.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
