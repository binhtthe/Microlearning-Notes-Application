import React from 'react';
import { Brain } from 'lucide-react';

interface ContinueChoiceModalProps {
  isOpen: boolean;
  remainingAttempts: number | null;
  isLoading: boolean;
  onContinueChoice: (choice: 'continue_later' | 'schedule_review', scheduledDate?: Date) => void;
}

export function ContinueChoiceModal({
  isOpen,
  remainingAttempts,
  isLoading,
  onContinueChoice
}: ContinueChoiceModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 p-6">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Brain className="w-8 h-8 text-orange-500" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Wait! You have attempts left</h3>
          <p className="text-gray-600 mb-4">
            You have <span className="font-semibold text-orange-600">{remainingAttempts} attempt(s)</span> left for this atom.
          </p>
          <p className="text-sm text-gray-500">
            What would you like to do with your remaining attempts before leaving?
          </p>
        </div>

        <div className="space-y-3">
          <button
            onClick={() => onContinueChoice('continue_later')}
            disabled={isLoading}
            className="w-full p-4 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 font-medium"
          >
            Save Attempts & Exit
          </button>

          <button
            onClick={() => onContinueChoice('schedule_review')}
            disabled={isLoading}
            className="w-full p-4 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors disabled:opacity-50 font-medium"
          >
            Schedule Review & Exit
          </button>
        </div>

        <p className="text-xs text-gray-500 text-center mt-4">
          <strong>Save Attempts:</strong> Keep your remaining attempts for next time you review this atom.<br/>
          <strong>Schedule Review:</strong> Schedule this atom for review in 12 hours and lose remaining attempts.
        </p>
      </div>
    </div>
  );
}
