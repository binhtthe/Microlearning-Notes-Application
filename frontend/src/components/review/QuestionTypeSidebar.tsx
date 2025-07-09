import React from 'react';
import { CheckCircle, Target, MessageSquare, Brain, Star } from 'lucide-react';
import { QuestionType } from '@/types/reviewSession';
import { questionTypeOptions } from '@/utils/reviewUtils';

interface QuestionTypeSidebarProps {
  selectedQuestionType: QuestionType | null;
  questionTypesLocked: boolean;
  currentAttempt: number;
  maxAttempts: number;
  onQuestionTypeSelect: (questionType: QuestionType) => void;
}

// Helper function to get icon component
const getIconComponent = (iconName: string) => {
  const icons = {
    CheckCircle,
    Target,
    MessageSquare,
    Brain,
    Star
  };
  return icons[iconName as keyof typeof icons] || CheckCircle;
};

export function QuestionTypeSidebar({
  selectedQuestionType,
  questionTypesLocked,
  currentAttempt,
  maxAttempts,
  onQuestionTypeSelect
}: QuestionTypeSidebarProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 h-fit">
      {/* Sidebar Header */}
      <div className="p-3 border-b border-gray-200">
        <h2 className="text-base font-bold text-gray-900 mb-1">Question Types</h2>
        {currentAttempt > maxAttempts ? (
          <p className="text-xs text-red-600 font-medium">Maximum attempts reached. Please choose an option below.</p>
        ) : currentAttempt > 1 ? (
          <p className="text-xs text-orange-600 font-medium">Choose a question type to try again</p>
        ) : (
          <p className="text-xs text-gray-600">Choose your preferred learning format</p>
        )}
      </div>

      {/* Question Type Cards */}
      <div className="p-2.5 space-y-2.5 h-full overflow-y-auto pb-4">
        {questionTypeOptions.map((option) => {
          const IconComponent = getIconComponent(option.icon);
          const isSelected = selectedQuestionType === option.id;
          const isLocked = questionTypesLocked && !isSelected;
          return (
            <button
              key={option.id}
              onClick={() => {
                console.log('🔘 Frontend: Button clicked for question type:', option.id);
                console.log('🔒 Frontend: isLocked:', isLocked);
                console.log('🔒 Frontend: questionTypesLocked:', questionTypesLocked);
                console.log('🔒 Frontend: isSelected:', isSelected);

                if (!isLocked) {
                  console.log('✅ Frontend: Calling handleQuestionTypeSelect for:', option.id);
                  onQuestionTypeSelect(option.id);
                } else {
                  console.log('❌ Frontend: Button is locked, not calling handleQuestionTypeSelect');
                }
              }}
              disabled={isLocked}
              className={`w-full p-2.5 rounded-lg border transition-all duration-200 text-left group ${
                isSelected
                  ? 'border-blue-500 bg-blue-50 shadow-md'
                  : isLocked
                  ? 'border-gray-200 bg-gray-50 cursor-not-allowed'
                  : 'border-gray-200 hover:border-blue-500 hover:shadow-sm hover:bg-blue-50'
              } ${isLocked ? 'opacity-40' : ''}`}
            >
              <div className="flex items-center space-x-2">
                <div className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${isLocked ? 'text-gray-400' : 'text-blue-600'}`}>
                  <IconComponent className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className={`font-medium text-xs mb-0.5 ${
                    isLocked ? 'text-gray-400' : 'text-gray-900'
                  }`}>
                    {option.name}
                  </h3>
                  <p className={`text-xs leading-tight line-clamp-2 ${
                    isLocked ? 'text-gray-400' : 'text-gray-600'
                  }`}>
                    {option.description}
                  </p>
                </div>
              </div>
            </button>
          );
        })}

        {/* Attempt indicator */}
        {currentAttempt > 1 && (
          <div className={`mt-2 p-2.5 rounded-lg ${
            currentAttempt > maxAttempts
              ? 'bg-gradient-to-r from-red-50 to-pink-50 border border-red-200'
              : 'bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200'
          }`}>
            <div className="flex items-center space-x-2">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                currentAttempt > maxAttempts ? 'bg-red-500' : 'bg-orange-500'
              }`}>
                <span className="text-white text-xs font-bold">{Math.min(currentAttempt, maxAttempts)}</span>
              </div>
              <div>
                <p className={`font-medium text-xs ${
                  currentAttempt > maxAttempts ? 'text-red-700' : 'text-orange-700'
                }`}>
                  {currentAttempt > maxAttempts ? 'Max Attempts Reached' : 'Retry Attempt'}
                </p>
                <p className={`text-xs ${
                  currentAttempt > maxAttempts ? 'text-red-600' : 'text-orange-600'
                }`}>
                  {currentAttempt > maxAttempts
                    ? `Used all ${maxAttempts} attempts`
                    : `Attempt ${currentAttempt} of ${maxAttempts}`
                  }
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
