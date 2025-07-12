import React, { useState } from 'react';
import { Brain, Target, CheckCircle, AlertTriangle, Lightbulb } from 'lucide-react';

interface ScenarioAnalyzerProps {
  scenario: string;
  onAnalysisComplete?: (analysis: any) => void;
}

export function ScenarioAnalyzer({ scenario, onAnalysisComplete }: ScenarioAnalyzerProps) {
  const [activeStep, setActiveStep] = useState(0);
  
  const analysisSteps = [
    {
      id: 'understand',
      title: 'Understand',
      icon: Brain,
      description: 'Break down the scenario',
      status: 'complete'
    },
    {
      id: 'identify',
      title: 'Identify',
      icon: Target,
      description: 'Key requirements',
      status: 'active'
    },
    {
      id: 'analyze',
      title: 'Analyze',
      icon: AlertTriangle,
      description: 'Constraints & challenges',
      status: 'pending'
    },
    {
      id: 'synthesize',
      title: 'Synthesize',
      icon: Lightbulb,
      description: 'Solution approach',
      status: 'pending'
    }
  ];

  return (
    <div className="h-full flex flex-col bg-white border border-gray-200 rounded-lg shadow-sm">
      {/* Vivid Header */}
      <div className="px-3 py-2 border-b border-purple-200 bg-gradient-to-r from-purple-100 to-indigo-100 flex-shrink-0">
        <h3 className="text-xs font-semibold text-purple-900 flex items-center space-x-2">
          <Brain className="w-3 h-3 text-purple-600" />
          <span>Scenario Analysis</span>
        </h3>
        <p className="text-xs text-purple-700 mt-0.5">
          Systematic approach
        </p>
      </div>

      {/* Compact Analysis Steps */}
      <div className="flex-1 p-2 flex flex-col justify-between min-h-0">
        <div className="space-y-1">
          {analysisSteps.map((step, index) => {
            const Icon = step.icon;
            const isActive = index === activeStep;
            const isComplete = step.status === 'complete';

            return (
              <div
                key={step.id}
                className={`flex items-center space-x-2 p-1.5 rounded-md border transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'border-purple-300 bg-white shadow-sm'
                    : isComplete
                    ? 'border-green-300 bg-white shadow-sm'
                    : 'border-gray-200 bg-white hover:bg-gray-50'
                }`}
                onClick={() => setActiveStep(index)}
              >
                <div className={`p-1 rounded-md ${
                  isActive
                    ? 'bg-purple-100'
                    : isComplete
                    ? 'bg-green-100'
                    : 'bg-gray-100'
                }`}>
                  <Icon className={`w-2.5 h-2.5 ${
                    isActive
                      ? 'text-purple-600'
                      : isComplete
                      ? 'text-green-600'
                      : 'text-gray-600'
                  }`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className={`text-xs font-medium ${
                      isActive ? 'text-purple-700' : isComplete ? 'text-green-700' : 'text-gray-700'
                    }`}>
                      {step.title}
                    </h4>
                    {isComplete && (
                      <CheckCircle className="w-2.5 h-2.5 text-green-600" />
                    )}
                  </div>
                  <p className={`text-xs ${
                    isActive ? 'text-purple-600' : isComplete ? 'text-green-600' : 'text-gray-600'
                  }`}>
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Progress */}
        <div className="mt-2 pt-2 border-t border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
            <span>Progress</span>
            <span>25%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-1">
            <div className="bg-purple-500 h-1 rounded-full w-1/4 transition-all duration-300"></div>
          </div>
        </div>
      </div>
    </div>
  );
}
