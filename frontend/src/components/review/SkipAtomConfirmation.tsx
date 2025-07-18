import React, { useEffect } from 'react';
import { SkipForward, X, ArrowRight, Target, BookOpen } from 'lucide-react';

interface NextAtomInfo {
  title: string;
  currentLevel: number;
}

interface SkipAtomConfirmationProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  atomTitle?: string;
  currentLevel?: number;
  nextAtom?: NextAtomInfo;
  isLastAtom?: boolean;
}

const SkipAtomConfirmation: React.FC<SkipAtomConfirmationProps> = ({
  isOpen,
  onConfirm,
  onCancel,
  atomTitle,
  currentLevel,
  nextAtom,
  isLastAtom
}) => {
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
        onCancel();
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
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 backdrop-blur-[2px] bg-white/10 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-lg w-full relative shadow-xl border border-gray-200">
        {/* Close Button */}
        <button
          onClick={onCancel}
          className="absolute top-4 right-4 p-2 hover:bg-gray-100 rounded-full transition-colors z-10"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>

        <div className="p-5">
          {/* Header - Skip Warning */}
          <div className="text-center mb-2">
            <div className="w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 bg-blue-100">
              <SkipForward className="w-5 h-5 text-blue-600" />
            </div>
            <h2 className="text-base font-bold mb-2 text-blue-800">
              <SkipForward className="w-4 h-4 inline mr-1" />
              Skip Current Atom
            </h2>
            <p className="text-xs mb-2 text-blue-700">
              You&apos;re about to skip &quot;{atomTitle}&quot; at Level {currentLevel}: {getLevelName(currentLevel || 1)}
            </p>
            <div className="text-xs text-blue-700 bg-blue-50 rounded-lg p-2 border border-blue-200 mb-2">
              <p className="mb-1">
                <strong>ℹ️ Note:</strong> This atom will be marked as incomplete and you&apos;ll move to the next atom.
              </p>
              <p>You can review skipped atoms in future sessions.</p>
            </div>
          </div>

          {/* Next Atom Information */}
          {!isLastAtom && nextAtom && (
            <div className="bg-yellow-50 rounded-lg p-3 mb-4 border border-yellow-200">
              <h4 
                className="text-xs font-semibold mb-2 flex items-center" 
                style={{ 
                  color: '#a16207 !important',
                  fontWeight: '600 !important'
                }}
              >
                <BookOpen className="w-4 h-4 mr-1" />
                Next Atom
              </h4>
              <p className="text-xs text-yellow-700 mb-1">
                <strong>Title:</strong> {nextAtom.title}
              </p>
              <p className="text-xs text-yellow-700">
                <strong>Level:</strong> {nextAtom.currentLevel} - {getLevelName(nextAtom.currentLevel)}
              </p>
            </div>
          )}

          {isLastAtom && (
            <div className="bg-green-50 rounded-lg p-3 mb-4 border border-green-200">
              <h4 className="text-sm font-semibold text-green-800 mb-2">
                🎉 Last Atom in Session
              </h4>
              <p className="text-sm text-green-700">
                This is the last atom in your current session. Skipping will complete the session.
              </p>
            </div>
          )}

          {/* Choice Section */}
          <h3 className="text-base font-semibold text-gray-900 text-center" style={{ marginBottom: '0.75rem' }}>
            What would you like to do?
          </h3>
          <div className="bg-gray-50 rounded-xl p-4 mb-4">
            <div className="grid grid-cols-2 gap-3">
              {/* Cancel Option */}
              <button
                onClick={onCancel}
                className="group relative bg-white border-2 border-purple-200 rounded-xl p-4 hover:border-purple-400 hover:shadow-md transition-all duration-200"
              >
                <div className="flex flex-col items-center text-center">
                  <div className="p-2 bg-purple-100 rounded-full mb-3 group-hover:bg-purple-200 transition-colors">
                    <X className="w-4 h-4 text-purple-600" />
                  </div>
                  <h4 className="font-semibold text-gray-900 mb-2 text-sm">Keep Learning</h4>
                  <p className="text-xs text-gray-600 mb-3">
                    Continue with this atom and complete the level
                  </p>
                  <div className="flex items-center text-purple-600 text-xs font-medium">
                    <Target className="w-3 h-3 mr-1" />
                    Stay Here
                  </div>
                </div>
              </button>

              {/* Skip Option */}
              <button
                onClick={onConfirm}
                className="group relative bg-white border-2 border-blue-200 rounded-xl p-4 hover:border-blue-400 hover:shadow-md transition-all duration-200"
              >
                <div className="flex flex-col items-center text-center">
                  <div className="p-2 bg-blue-100 rounded-full mb-3 group-hover:bg-blue-200 transition-colors">
                    <SkipForward className="w-4 h-4 text-blue-600" />
                  </div>
                  <h4 className="font-semibold text-gray-900 mb-2 text-sm">Skip Atom</h4>
                  <p className="text-xs text-gray-600 mb-3">
                    {isLastAtom ? 'Complete session' : 'Move to next atom and continue learning'}
                  </p>
                  <div className="flex items-center text-blue-600 text-xs font-medium">
                    <ArrowRight className="w-3 h-3 mr-1" />
                    {isLastAtom ? 'End Session' : 'Next Atom'}
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Progress Indicator */}
          <div className="text-center text-xs text-gray-500">
            <p>
              {isLastAtom
                ? "You're at the end of your session. Great progress!"
                : "Skipped atoms will be prioritized in future review sessions."
              }
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SkipAtomConfirmation;
