import { Play, HelpCircle } from 'lucide-react'

interface ReviewHeaderProps {
  totalAtoms: number
  learnedToday: number
  estimatedTime: number
  onStartReview: () => void
  startingSession: boolean
  hasExistingSession?: boolean
  isExistingSessionPaused?: boolean
  onGuideClick?: () => void
}

export default function ReviewHeader({
  totalAtoms,
  learnedToday,
  estimatedTime,
  onStartReview,
  startingSession,
  hasExistingSession = false,
  onGuideClick
}: ReviewHeaderProps) {
  // Determine button text and icon based on session state
  const getButtonContent = () => {
    if (startingSession) {
      return {
        icon: <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-white"></div>,
        text: hasExistingSession ? 'Resuming...' : 'Starting...'
      };
    }

    if (hasExistingSession) {
      return {
        icon: <Play className="w-3.5 h-3.5" />, // Use Play icon for consistency
        text: 'Continue Review Session'
      };
    }

    return {
      icon: <Play className="w-3.5 h-3.5" />,
      text: 'Start Review Session'
    };
  };

  const buttonContent = getButtonContent();
  return (
    <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10">
      <div className="px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-6">
            <div>
              <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">Today&apos;s Learning</h1>
              <p className="text-sm text-[var(--foreground-secondary)]">

              </p>                Your unified session will contain {Math.min(15, totalAtoms - learnedToday)} priority atoms
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {onGuideClick && (
              <button
                onClick={onGuideClick}
                className="text-yellow-700 bg-yellow-200 hover:text-yellow-800 hover:bg-yellow-300 p-2 rounded-md transition-all duration-200 flex items-center justify-center"
                title="Guide"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}
            
            <button
              onClick={onStartReview}
              disabled={startingSession || totalAtoms === 0}
              className={`${
                hasExistingSession
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600'
              } disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-md transition-all duration-200 flex items-center space-x-2 text-sm shadow-sm`}
            >
              {buttonContent.icon}
              <span>{buttonContent.text}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
