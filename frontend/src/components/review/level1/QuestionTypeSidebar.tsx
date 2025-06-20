import React from 'react';
import { CheckCircle, Target, MessageSquare, Brain, Star } from 'lucide-react';
import { QuestionType } from '@/types/level1Session';
import { questionTypeOptions } from '@/utils/level1Utils';

interface QuestionTypeSidebarProps {
  selectedQuestionType: QuestionType | null;
  questionTypesLocked: boolean;
  currentAttempt: number;
  maxAttempts: number;
  sidebarWidth: number;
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
  sidebarWidth,
  onQuestionTypeSelect
}: QuestionTypeSidebarProps) {
  return (
    <div
      className="bg-[var(--card)] flex-shrink-0 h-screen overflow-hidden"
      style={{ width: `${sidebarWidth}px` }}
    >
      {/* Sidebar Header */}
      <div className="p-4 border-b border-[var(--border)]">
        <h2 className="text-lg font-bold text-[var(--foreground)] mb-1">Question Types</h2>
        {currentAttempt > maxAttempts ? (
          <p className="text-xs text-red-600 font-medium">Maximum attempts reached. Please choose an option below.</p>
        ) : currentAttempt > 1 ? (
          <p className="text-xs text-orange-600 font-medium">Choose a question type to try again</p>
        ) : (
          <p className="text-xs text-[var(--muted)]">Choose your preferred learning format</p>
        )}
      </div>

      {/* Question Type Cards */}
      <div className="p-3 space-y-2 overflow-y-auto h-full pb-3">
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
              className={`w-full p-3 rounded-xl border-2 transition-all duration-200 text-left group ${
                isSelected
                  ? 'border-[var(--primary)] bg-[var(--primary-light)] shadow-lg'
                  : isLocked
                  ? 'border-gray-200 bg-gray-50 cursor-not-allowed'
                  : 'border-[var(--border)] hover:border-[var(--primary)] hover:shadow-md hover:bg-[var(--accent)]'
              } ${isLocked ? 'opacity-40' : ''}`}
            >
              <div className="flex items-center space-x-3">
                <div className={`w-10 h-10 rounded-lg ${isLocked ? 'bg-gray-400' : option.color} flex items-center justify-center text-white flex-shrink-0`}>
                  <IconComponent className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className={`font-semibold text-sm mb-1 ${
                    isLocked ? 'text-gray-400' : 'text-[var(--foreground)]'
                  }`}>
                    {option.name}
                  </h3>
                  <p className={`text-xs leading-tight ${
                    isLocked ? 'text-gray-400' : 'text-[var(--muted)]'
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
