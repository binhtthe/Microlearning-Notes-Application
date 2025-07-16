import React from 'react';
import { SkipForward, Loader2, CheckCircle } from 'lucide-react';

interface SkipLoadingOverlayProps {
  isOpen: boolean;
  progress: {
    current: number;
    total: number;
    message: string;
  };
  atomTitle?: string;
  currentLevel?: number;
}

const SkipLoadingOverlay: React.FC<SkipLoadingOverlayProps> = ({
  isOpen,
  progress,
  atomTitle,
  currentLevel
}) => {
  const getLevelName = (level: number) => {
    switch (level) {
      case 1: return 'Recognition';
      case 2: return 'Expression';
      case 3: return 'Application';
      default: return 'Review';
    }
  };

  // Convert technical messages to user-friendly ones
  const getUserFriendlyMessage = (message: string) => {
    if (message.includes('Starting skip process') || message.includes('Preparing to skip')) {
      return 'Preparing your study session...';
    }
    if (message.includes('Processing attempt') || message.includes('Submitting answer')) {
      return 'Processing your request...';
    }
    if (message.includes('Generating question')) {
      return 'Preparing next learning item...';
    }
    if (message.includes('Attempt') && message.includes('completed')) {
      return 'Updating your progress...';
    }
    if (message.includes('Submitting skip request') || message.includes('Skip completed')) {
      return 'Moving to next item...';
    }
    if (message.includes('Skipping atom')) {
      return 'Preparing your study session...';
    }
    // Default fallback for any other technical messages
    return 'Preparing your study session...';
  };

  if (!isOpen) return null;

  const progressPercentage = progress.total > 0 ? (progress.current / progress.total) * 100 : 0;
  const friendlyMessage = getUserFriendlyMessage(progress.message);

  return (
    <div className="fixed inset-0 backdrop-blur-[2px] bg-white/10 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-lg w-full relative shadow-xl border border-gray-200">
        <div className="p-5">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 bg-purple-50 relative">
              {/* Rotating outer ring */}
              <div className="absolute inset-0 rounded-full border-2 border-purple-100"></div>
              <div className="absolute inset-0 rounded-full border-2 border-purple-500 border-t-transparent animate-spin"></div>

              {/* Inner icon */}
              <SkipForward className="w-5 h-5 text-purple-600 z-10" />
            </div>

            <h2 className="text-base font-bold text-gray-900 mb-2">
              Moving to Next Item
            </h2>

            <p className="text-sm text-gray-600 mb-1">
              "{atomTitle}"
            </p>

            <p className="text-xs text-purple-600 font-medium">
              Level {currentLevel}: {getLevelName(currentLevel || 1)}
            </p>
          </div>

          {/* Progress Message */}
          <div className="text-center mb-6">
            <div className="flex items-center justify-center space-x-2 mb-3">
              <Loader2 className="w-4 h-4 text-purple-600 animate-spin" />
              <span className="text-sm font-medium text-gray-700">
                {friendlyMessage}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          {progress.total > 0 && (
            <div className="mb-6">
              <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                <div
                  className="bg-purple-600 h-2 rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
              <div className="text-xs text-center text-gray-500">
                {Math.round(progressPercentage)}% Complete
              </div>
            </div>
          )}

          {/* Status Steps */}
          <div className="space-y-3">
            <div className="flex items-center space-x-3 text-sm">
              <div className="w-4 h-4 rounded-full bg-purple-100 flex items-center justify-center">
                <Loader2 className="w-3 h-3 text-purple-600 animate-spin" />
              </div>
              <span className="text-gray-700">
                Preparing your study session
              </span>
            </div>

            <div className="flex items-center space-x-3 text-sm">
              <div className="w-4 h-4 rounded-full bg-gray-200 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-gray-400"></div>
              </div>
              <span className="text-gray-500">Moving to next learning item</span>
            </div>

            <div className="flex items-center space-x-3 text-sm">
              <div className="w-4 h-4 rounded-full bg-gray-200 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-gray-400"></div>
              </div>
              <span className="text-gray-500">Updating your progress</span>
            </div>
          </div>

          {/* Info */}
          <div className="mt-6 p-3 bg-purple-50 rounded-lg border border-purple-200">
            <p className="text-xs text-purple-700 text-center">
              Taking a moment to prepare your next learning experience...
            </p>
          </div>

          {/* Animated dots */}
          <div className="flex justify-center mt-4 space-x-1">
            <div className="w-2 h-2 bg-purple-600 rounded-full animate-bounce"></div>
            <div className="w-2 h-2 bg-purple-600 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
            <div className="w-2 h-2 bg-purple-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SkipLoadingOverlay;