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

interface Level3CompletionChoiceProps {
  onContinue: () => void;
  onPause: () => void;
  isSubmitting: boolean;
  atomTitle: string;
  score: number;
}

export default function Level3CompletionChoice({
  onContinue,
  onPause,
  isSubmitting,
  atomTitle,
  score
}: Level3CompletionChoiceProps) {
  const isSuccess = score >= 70;

  return (
    <div className="max-w-2xl mx-auto p-6">
      {/* Header - Success or Failure */}
      <div className="text-center mb-8">
        <div className="flex justify-center mb-4">
          <div className={`p-4 rounded-full ${isSuccess ? 'bg-green-100' : 'bg-red-100'}`}>
            {isSuccess ? (
              <Trophy className="w-12 h-12 text-green-600" />
            ) : (
              <XCircle className="w-12 h-12 text-red-600" />
            )}
          </div>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          {isSuccess ? 'Level 3 Complete! 🎉' : 'Level 3 Attempted'}
        </h2>
        <p className="text-gray-600 mb-4">
          {isSuccess ? (
            <>You've successfully completed Level 3 for <span className="font-semibold">"{atomTitle}"</span></>
          ) : (
            <>You've completed your attempt for Level 3 on <span className="font-semibold">"{atomTitle}"</span></>
          )}
        </p>
        <div className={`flex items-center justify-center space-x-2 ${isSuccess ? 'text-green-600' : 'text-red-600'}`}>
          {isSuccess ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
          <span className="font-semibold">Score: {score}%</span>
        </div>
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
        <p>Great job mastering this concept! Your learning journey continues...</p>
      </div>
    </div>
  );
}
