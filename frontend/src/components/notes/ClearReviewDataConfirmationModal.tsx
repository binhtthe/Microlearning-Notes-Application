import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ClearReviewDataModalProps {
  noteTitle: string;
  onCancel: () => void;
  onConfirm: () => void;
  isLoading?: boolean;
}

export default function ClearReviewDataConfirmationModal({ 
  noteTitle, 
  onCancel, 
  onConfirm, 
  isLoading = false 
}: ClearReviewDataModalProps) {
  return (
    <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
      <div className="bg-white p-8 rounded-2xl shadow-2xl w-[480px] max-w-[90vw] flex flex-col items-center animate-fadeIn">
        {/* Warning Icon and Title */}
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-red-100 rounded-full">
            <AlertTriangle className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-xl font-semibold text-red-700">
            Clear All Review Progress
          </h3>
        </div>

        {/* Warning Message */}
        <div className="text-center mb-8 space-y-4">
          <p className="text-gray-700 text-base leading-relaxed">
            You are about to permanently delete <strong>all review progress</strong> for:
          </p>
          
          <div className="bg-gray-50 p-4 rounded-lg border-l-4 border-red-500">
            <p className="font-semibold text-gray-900 text-lg">"{noteTitle}"</p>
          </div>

          <div className="bg-red-50 p-4 rounded-lg border border-red-200">
            <p className="text-red-800 text-sm font-medium mb-2">⚠️ This action will:</p>
            <ul className="text-red-700 text-sm space-y-1 text-left">
              <li>• Delete all attempt records and scores</li>
              <li>• Remove all generated questions and answers</li>
              <li>• Reset all atoms to "never reviewed" status</li>
              <li>• Clear all learning progress and statistics</li>
            </ul>
          </div>

          <p className="text-gray-600 text-sm">
            <strong>This action cannot be undone.</strong> All your learning progress for this note will be permanently lost.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="w-full flex flex-col items-center gap-3">
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className="px-6 py-3 text-sm text-white rounded-lg transition-colors shadow-md bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed w-3/4 font-medium"
          >
            {isLoading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Clearing Progress...</span>
              </div>
            ) : (
              'Yes, Clear All Progress'
            )}
          </button>
          
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="px-6 py-3 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors w-3/4 font-medium disabled:opacity-50"
          >
            Cancel
          </button>
        </div>

        {/* Additional Info */}
        <div className="mt-6 text-center">
          <p className="text-xs text-gray-500 flex items-center justify-center gap-1">
            <RotateCcw className="w-3 h-3" />
            You can always restart learning this note from the beginning
          </p>
        </div>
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
