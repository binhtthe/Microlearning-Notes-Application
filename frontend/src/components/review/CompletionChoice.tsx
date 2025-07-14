import React from 'react';
import {
  ArrowRight,
  Pause,
  CheckCircle,
  Trophy,
  Clock,
  Target,
  XCircle
} from 'lucide-react';

interface CompletionChoiceProps {
  onContinue: () => void;
  onPause: () => void;
  isSubmitting: boolean;
  atomTitle: string;
  score?: number;
  level: number;
  isSuccess: boolean;
  failureReason?: string;
}

export default function CompletionChoice({
  onContinue,
  onPause,
  isSubmitting,
  atomTitle,
  score,
  level,
  isSuccess,
  failureReason
}: CompletionChoiceProps) {
  const getLevelName = (level: number) => {
    switch (level) {
      case 1: return 'Recognition';
      case 2: return 'Expression';
      case 3: return 'Application';
      default: return 'Review';
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      {/* Header - Success or Failure */}
      <div className="text-center mb-6">
        <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
          isSuccess ? 'bg-green-100' : 'bg-red-100'
        }`}>
          {isSuccess ? (
            <CheckCircle className="w-8 h-8 text-green-600" />
          ) : (
            <XCircle className="w-8 h-8 text-red-600" />
          )}
        </div>
        <h2 className={`text-xl font-bold mb-2 ${
          isSuccess ? 'text-green-800' : 'text-red-800'
        }`}>
          {isSuccess ? (
            <>
              <Trophy className="w-5 h-5 inline mr-2" />
              Level {level} Complete!
            </>
          ) : (
            `Level ${level}: ${getLevelName(level)} Not Completed`
          )}
        </h2>
        <p className={`text-sm mb-2 ${
          isSuccess ? 'text-green-700' : 'text-red-700'
        }`}>
          {isSuccess ? (
            `Great work on "${atomTitle}"! ${score !== undefined ? `You scored ${score}%` : ''}`
          ) : (
            `You weren't able to complete Level ${level} for "${atomTitle}" this time.`
          )}
        </p>
        {!isSuccess && failureReason && (
          <p className="text-sm text-red-600 bg-red-50 rounded-lg p-3 border border-red-200">
            {failureReason}
          </p>
        )}
        {!isSuccess && (
          <p className="text-xs text-gray-600 mt-2">
            💡 <strong>Remember:</strong> This atom will appear in future review sessions with adjusted priority 
            so you can try again when you're ready.
          </p>
        )}
      </div>

      {/* Choice Section */}
      <div className="bg-gray-50 rounded-xl p-6 mb-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 text-center">
          What would you like to do next?
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Continue Option */}
          <button
            onClick={onContinue}
            disabled={isSubmitting}
            className="group relative bg-white border-2 border-blue-200 rounded-xl p-6 hover:border-blue-400 hover:shadow-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex flex-col items-center text-center">
              <div className="p-3 bg-blue-100 rounded-full mb-4 group-hover:bg-blue-200 transition-colors">
                <ArrowRight className="w-6 h-6 text-blue-600" />
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Continue Learning</h4>
              <p className="text-sm text-gray-600 mb-4">
                Move to the next atom and keep building your knowledge
              </p>
              <div className="flex items-center text-blue-600 text-sm font-medium">
                <Target className="w-4 h-4 mr-1" />
                Next Atom
              </div>
            </div>
          </button>

          {/* Pause Option */}
          <button
            onClick={onPause}
            disabled={isSubmitting}
            className="group relative bg-white border-2 border-amber-200 rounded-xl p-6 hover:border-amber-400 hover:shadow-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex flex-col items-center text-center">
              <div className="p-3 bg-amber-100 rounded-full mb-4 group-hover:bg-amber-200 transition-colors">
                <Pause className="w-6 h-6 text-amber-600" />
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Take a Break</h4>
              <p className="text-sm text-gray-600 mb-4">
                Pause your session and resume anytime you're ready
              </p>
              <div className="flex items-center text-amber-600 text-sm font-medium">
                <Clock className="w-4 h-4 mr-1" />
                Pause Session
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Progress Indicator */}
      <div className="text-center text-sm text-gray-500">
        <p>
          {isSuccess 
            ? "Great job mastering this concept! Your learning journey continues..." 
            : "Learning takes time and practice. Keep going - you've got this!"
          }
        </p>
      </div>
    </div>
  );
}
