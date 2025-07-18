import React, { useEffect } from 'react';
import {
  ArrowRight,
  Pause,
  CheckCircle,
  Trophy,
  Clock,
  Target,
  XCircle,
  X
} from 'lucide-react';

interface CompletionChoiceProps {
  onContinue: () => void;
  onPause: () => void;
  onClose: () => void;
  isSubmitting: boolean;
  atomTitle: string;
  score?: number;
  level: number;
  isSuccess: boolean;
  failureReason?: string;
  isOpen: boolean;
}

export default function CompletionChoice({
  onContinue,
  onPause,
  onClose,
  isSubmitting,
  atomTitle,
  score,
  level,
  isSuccess,
  failureReason,
  isOpen
}: CompletionChoiceProps) {
  const getLevelName = (level: number) => {
    switch (level) {
      case 1: return 'Recognition';
      case 2: return 'Expression';
      case 3: return 'Application';
      default: return 'Review';
    }
  };

  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscapeKey);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscapeKey);
      document.body.style.overflow = 'auto';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 backdrop-blur-[2px] bg-white/10 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-lg w-full relative shadow-xl border border-gray-200">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 hover:bg-gray-100 rounded-full transition-colors z-10"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>

        <div className="p-5">
      {/* Header - Success or Failure */}
      <div className="text-center mb-2">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 ${
          isSuccess ? 'bg-green-100' : 'bg-red-100'
        }`}>
          {isSuccess ? (
            <CheckCircle className="w-5 h-5 text-green-600" />
          ) : (
            <XCircle className="w-5 h-5 text-red-600" />
          )}
        </div>
        <h2 className={`text-base font-bold mb-2 ${
          isSuccess ? 'text-green-800' : 'text-red-800'
        }`}>
          {isSuccess ? (
            <>
              <Trophy className="w-4 h-4 inline mr-1" />
              Level {level} Complete!
            </>
          ) : (
            `Level ${level}: ${getLevelName(level)} Not Completed`
          )}
        </h2>
        {isSuccess ? (
          <p className="text-xs mb-2 text-green-700">
            Great work on &quot;{atomTitle}&quot;! {score !== undefined ? `You scored ${score}%` : ''}
          </p>
        ) : (
          <div className="text-xs text-red-700 bg-red-50 rounded-lg p-2 border border-red-200 mb-2">
            <p className="mb-1">
              You weren&apos;t able to complete Level {level} for &quot;{atomTitle}&quot; this time.
            </p>
            {failureReason && (
              <p>{failureReason}</p>
            )}
          </div>
        )}
        {!isSuccess && (
          <p className="text-xs text-gray-600 mt-2">
            💡 <strong>Remember:</strong> This atom will appear in future review sessions with adjusted priority
            so you can try again when you&apos;re ready.
          </p>
        )}
      </div>

      {/* Choice Section */}
      <h3 className="text-base font-semibold text-gray-900 text-center" style={{ marginBottom: '0.75rem' }}>
        What would you like to do next?
      </h3>
      <div className="bg-gray-50 rounded-xl p-4 mb-4">
        
        <div className="grid grid-cols-2 gap-3">
          {/* Continue Option */}
          <button
            onClick={onContinue}
            disabled={isSubmitting}
            className="group relative bg-white border-2 border-blue-200 rounded-xl p-4 hover:border-blue-400 hover:shadow-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex flex-col items-center text-center">
              <div className="p-2 bg-blue-100 rounded-full mb-3 group-hover:bg-blue-200 transition-colors">
                <ArrowRight className="w-4 h-4 text-blue-600" />
              </div>
              <h4 className="font-semibold text-gray-900 mb-2 text-sm">Continue Learning</h4>
              <p className="text-xs text-gray-600 mb-3">
                Move to the next atom and keep building your knowledge
              </p>
              <div className="flex items-center text-blue-600 text-xs font-medium">
                <Target className="w-3 h-3 mr-1" />
                Next Atom
              </div>
            </div>
          </button>

          {/* Pause Option */}
          <button
            onClick={onPause}
            disabled={isSubmitting}
            className="group relative bg-white border-2 border-amber-200 rounded-xl p-4 hover:border-amber-400 hover:shadow-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex flex-col items-center text-center">
              <div className="p-2 bg-amber-100 rounded-full mb-3 group-hover:bg-amber-200 transition-colors">
                <Pause className="w-4 h-4 text-amber-600" />
              </div>
              <h4 className="font-semibold text-gray-900 mb-2 text-sm">Take a Break</h4>
              <p className="text-xs text-gray-600 mb-3">
                Pause your session and resume anytime you&apos;re ready
              </p>
              <div className="flex items-center text-amber-600 text-xs font-medium">
                <Clock className="w-3 h-3 mr-1" />
                Pause Session
              </div>
            </div>
          </button>
        </div>
      </div>

        {/* Progress Indicator */}
        <div className="text-center text-xs text-gray-500">
          <p>
            {isSuccess 
              ? "Great job mastering this concept! Your learning journey continues..." 
              : "Learning takes time and practice. Keep going - you've got this!"
            }
          </p>
        </div>
        </div>
      </div>
    </div>
  );
}
