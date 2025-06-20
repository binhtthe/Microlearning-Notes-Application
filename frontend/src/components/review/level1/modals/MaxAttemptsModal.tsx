import React from 'react';
import { XCircle } from 'lucide-react';

interface MaxAttemptsModalProps {
  isOpen: boolean;
  isLoading: boolean;
  onMaxAttemptsChoice: (choice: 'continue' | 'back_to_review') => void;
}

export function MaxAttemptsModal({
  isOpen,
  isLoading,
  onMaxAttemptsChoice
}: MaxAttemptsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 p-6">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <XCircle className="w-8 h-8 text-red-500" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Maximum Attempts Reached</h3>
          <p className="text-gray-600 mb-4">
            You&apos;ve used all 3 attempts for this atom without getting a correct answer.
          </p>
          <p className="text-sm text-gray-500 mb-4">
            This atom has been scheduled for review in 12 hours. What would you like to do next?
          </p>
        </div>

        <div className="space-y-3">
          <button
            onClick={() => onMaxAttemptsChoice('continue')}
            disabled={isLoading}
            className="w-full p-4 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 font-medium"
          >
            Continue Reviewing Other Atoms
          </button>

          <button
            onClick={() => onMaxAttemptsChoice('back_to_review')}
            disabled={isLoading}
            className="w-full p-4 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors disabled:opacity-50 font-medium"
          >
            Back to Atom Due Review
          </button>
        </div>

        <p className="text-xs text-gray-500 text-center mt-4">
          <strong>Continue:</strong> Move on to review other atoms in your session.<br/>
          <strong>Back to Review:</strong> Return to the atom due review page to see all pending atoms.
        </p>
      </div>
    </div>
  );
}
