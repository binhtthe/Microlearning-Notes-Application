import React, { useState } from 'react';
import { Layers, ArrowRight, CheckSquare, Square, Clock } from 'lucide-react';

interface SolutionFrameworkProps {
  onFrameworkUpdate?: (framework: any) => void;
}

export function SolutionFramework({ onFrameworkUpdate }: SolutionFrameworkProps) {
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set());

  const frameworkSteps = [
    {
      id: 'problem-definition',
      category: 'Problem Definition',
      items: [
        'Identify core problem',
        'Define success criteria',
        'Understand stakeholders'
      ]
    },
    {
      id: 'solution-design',
      category: 'Solution Design',
      items: [
        'Brainstorm approaches',
        'Evaluate alternatives',
        'Select best approach'
      ]
    },
    {
      id: 'implementation',
      category: 'Implementation',
      items: [
        'Plan execution steps',
        'Consider resources needed',
        'Identify potential risks'
      ]
    },
    {
      id: 'validation',
      category: 'Validation',
      items: [
        'Test solution viability',
        'Measure against criteria',
        'Plan for iteration'
      ]
    }
  ];

  const toggleItem = (itemId: string) => {
    const newChecked = new Set(checkedItems);
    if (newChecked.has(itemId)) {
      newChecked.delete(itemId);
    } else {
      newChecked.add(itemId);
    }
    setCheckedItems(newChecked);
    onFrameworkUpdate?.(Array.from(newChecked));
  };

  const getCompletionPercentage = () => {
    const totalItems = frameworkSteps.reduce((sum, step) => sum + step.items.length, 0);
    return Math.round((checkedItems.size / totalItems) * 100);
  };

  return (
    <div className="h-full flex flex-col bg-white border border-gray-200 rounded-lg shadow-sm">
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-200 bg-gradient-to-r from-indigo-100 to-purple-100 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Layers className="w-3 h-3 text-indigo-600" />
            <h3 className="text-xs font-semibold text-indigo-900">Solution Framework</h3>
          </div>
          <div className="flex items-center space-x-1 text-xs text-indigo-700">
            <Clock className="w-3 h-3" />
            <span>{getCompletionPercentage()}%</span>
          </div>
        </div>
        <p className="text-xs text-indigo-700 mt-0.5">
          Structured approach
        </p>
      </div>

      {/* Compact Framework Steps */}
      <div className="flex-1 p-2 flex flex-col min-h-0">
        <div className="flex-1 space-y-2 overflow-hidden">
          {frameworkSteps.map((step, stepIndex) => (
            <div key={step.id} className="relative">
              {/* Step Header */}
              <div className="flex items-center space-x-2 mb-1">
                <div className="w-3 h-3 bg-gray-200 rounded-full flex items-center justify-center text-xs font-medium text-gray-700">
                  {stepIndex + 1}
                </div>
                <h4 className="text-xs font-medium text-gray-900">{step.category}</h4>
                {stepIndex < frameworkSteps.length - 1 && (
                  <ArrowRight className="w-2.5 h-2.5 text-gray-400 ml-auto" />
                )}
              </div>

              {/* Compact Step Items */}
              <div className="ml-4 space-y-0.5">
                {step.items.map((item, itemIndex) => {
                  const itemId = `${step.id}-${itemIndex}`;
                  const isChecked = checkedItems.has(itemId);

                  return (
                    <div
                      key={itemId}
                      className="flex items-center space-x-1.5 p-0.5 rounded hover:bg-gray-50 cursor-pointer transition-colors"
                      onClick={() => toggleItem(itemId)}
                    >
                      {isChecked ? (
                        <CheckSquare className="w-2.5 h-2.5 text-green-600" />
                      ) : (
                        <Square className="w-2.5 h-2.5 text-gray-400" />
                      )}
                      <span className={`text-xs ${
                        isChecked ? 'text-green-700 line-through' : 'text-gray-700'
                      }`}>
                        {item}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Connector Line */}
              {stepIndex < frameworkSteps.length - 1 && (
                <div className="absolute left-1.5 top-5 w-px h-3 bg-gray-300"></div>
              )}
            </div>
          ))}
        </div>

        {/* Progress Summary */}
        <div className="mt-2 pt-2 border-t border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
            <span>Progress</span>
            <span>{checkedItems.size}/{frameworkSteps.reduce((sum, step) => sum + step.items.length, 0)}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-1">
            <div
              className="bg-indigo-500 h-1 rounded-full transition-all duration-300"
              style={{ width: `${getCompletionPercentage()}%` }}
            ></div>
          </div>
        </div>
      </div>
    </div>
  );
}
