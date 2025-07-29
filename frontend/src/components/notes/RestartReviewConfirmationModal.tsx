import { AlertTriangle, RotateCcw, Play } from 'lucide-react';

interface RestartReviewModalProps {
  noteTitle: string;
  hasReviewedAtoms: boolean;
  onCancel: () => void;
  onConfirm: (clearAllData: boolean) => void;
  isLoading?: boolean;
}

export default function RestartReviewConfirmationModal({ 
  noteTitle, 
  hasReviewedAtoms,
  onCancel, 
  onConfirm, 
  isLoading = false 
}: RestartReviewModalProps) {
  return (
    <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
      <div className="bg-white p-8 rounded-2xl shadow-2xl w-[480px] max-w-[90vw] flex flex-col items-center animate-fadeIn">
        {/* Icon and Title */}
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-blue-100 rounded-full">
            <RotateCcw className="w-8 h-8 text-blue-600" />
          </div>
          <h3 className="text-xl font-semibold text-blue-700">
            Restart Review Session
          </h3>
        </div>

        {/* Note Title */}
        <div className="text-center mb-6">
          <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-blue-500">
            <p className="font-semibold text-gray-900 text-lg">&quot;{noteTitle}&quot;</p>
          </div>
        </div>

        {/* Options */}
        <div className="text-center mb-8 space-y-4">
          <p className="text-gray-700 text-base leading-relaxed">
            How would you like to restart your review session?
          </p>
        </div>

        {/* Action Buttons */}
        <div className="w-full flex flex-col items-center gap-3">
          {/* Continue with current progress */}
          <button
            onClick={() => onConfirm(false)}
            disabled={isLoading}
            className="px-6 py-3 text-sm text-white rounded-lg transition-colors shadow-md bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed w-full font-medium"
          >
            {isLoading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Starting...</span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2">
                <Play className="w-4 h-4" />
                <span>Continue with Current Progress</span>
              </div>
            )}
          </button>

          {/* Clear all progress and start fresh - only show if there are reviewed atoms */}
          {hasReviewedAtoms && (
            <button
              onClick={() => onConfirm(true)}
              disabled={isLoading}
              className="px-6 py-3 text-sm text-white rounded-lg transition-colors shadow-md bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed w-full font-medium"
            >
              {isLoading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Clearing Progress...</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Clear All Progress & Start Fresh</span>
                </div>
              )}
            </button>
          )}
          
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="px-6 py-3 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors w-full font-medium disabled:opacity-50"
          >
            Cancel
          </button>
        </div>

        {/* Warning for clear all progress option */}
        {hasReviewedAtoms && (
          <div className="mt-4 text-center">
            <div className="bg-red-50 p-3 rounded-lg border border-red-200">
              <p className="text-red-800 text-xs">
                <strong>⚠️ Warning:</strong> &quot;Clear All Progress&quot; will permanently delete all your review data, scores, and learning progress for this note.
              </p>
            </div>
          </div>
        )}
      </div>

      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: none; }
        }
        @keyframes fadeInOverlay {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out;
        }
        .animate-fadeInOverlay {
          animation: fadeInOverlay 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}
