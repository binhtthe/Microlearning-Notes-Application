import React from 'react';
import { CheckCircle, Target, MessageSquare, Brain, Star } from 'lucide-react';
import { QuestionType } from '@/types/unifiedReviewSession';
import { questionTypeOptions } from '@/utils/unifiedReviewUtils';

interface QuestionTypeSidebarProps {
  selectedQuestionType: QuestionType | null;
  questionTypesLocked: boolean;
  currentAttempt: number;
  maxAttempts: number;
  sidebarWidth?: number;
  hasAnswered?: boolean;
  feedback?: any;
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
  sidebarWidth = 320,
  hasAnswered = false,
  feedback = null,
  onQuestionTypeSelect
}: QuestionTypeSidebarProps) {
  // Debug logging to understand the issue
  console.log('🔍 QuestionTypeSidebar Debug:', {
    currentAttempt,
    maxAttempts,
    hasAnswered,
    feedback: feedback ? { isCorrect: feedback.isCorrect } : null,
    'currentAttempt > maxAttempts': currentAttempt > maxAttempts,
    'hasAnswered && feedback && !feedback.isCorrect': hasAnswered && feedback && !feedback.isCorrect,
    'currentAttempt <= maxAttempts': currentAttempt <= maxAttempts,
    'final condition': hasAnswered && feedback && !feedback.isCorrect && currentAttempt <= maxAttempts
  });

  return (
    <div
      className="bg-white flex-shrink-0 flex flex-col overflow-hidden rounded-xl shadow-sm"
      style={{ width: `${sidebarWidth}px`, height: 'fit-content', minHeight: '60vh' }}
    >
      {/* Sidebar Header */}
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-xs font-bold text-gray-900 mb-2">Question Types</h2>
        {currentAttempt > maxAttempts ? (
          <p className="text-xs text-red-600 font-medium">Maximum attempts reached. Please choose an option below.</p>
        ) : hasAnswered && feedback && !feedback.isCorrect && currentAttempt <= maxAttempts ? (
          <p className="text-xs text-orange-600 font-medium">Choose a question type to try again</p>
        ) : (
          <p className="text-xs text-gray-600">Choose your preferred learning format</p>
        )}
      </div>

      {/* Question Type Cards */}
      <div className="p-2 space-y-1 overflow-y-auto flex-1 pb-2">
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
              className={`w-full p-3 rounded-lg transition-all duration-200 text-left group ${
                isSelected
                  ? 'bg-blue-50 shadow-sm'
                  : isLocked
                  ? 'bg-gray-50 cursor-not-allowed'
                  : 'hover:bg-gray-50'
              } ${isLocked ? 'opacity-40' : ''}`}
            >
              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 mt-1">
                  <IconComponent className={`w-4 h-4 ${isLocked ? 'text-gray-400' : 'text-primary'}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className={`font-semibold text-xs mb-0.5 ${
                    isLocked ? 'text-gray-400' : 'text-gray-900'
                  }`}>
                    {option.name}
                  </h3>
                  <p className={`text-xs leading-relaxed ${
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
          <div className={`mt-3 p-3 rounded-xl ${
            currentAttempt > maxAttempts
              ? 'bg-gradient-to-r from-red-50 to-pink-50 border border-red-200'
              : 'bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200'
          }`}>
            <div className="flex items-center space-x-2">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                currentAttempt > maxAttempts ? 'bg-red-500' : 'bg-orange-500'
              }`}>
                <span className="text-white text-xs font-bold">{Math.min(currentAttempt, maxAttempts)}</span>
              </div>
              <div>
                <p className={`font-semibold text-xs ${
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
