import { Play } from 'lucide-react'

interface ReviewHeaderProps {
  totalAtoms: number
  learnedToday: number
  estimatedTime: number
  onStartReview: () => void
  startingSession: boolean
}

export default function ReviewHeader({
  totalAtoms,
  learnedToday,
  estimatedTime,
  onStartReview,
  startingSession
}: ReviewHeaderProps) {
  return (
    <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10">
      <div className="px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-6">
            <div>
              <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">Today&apos;s Learning</h1>
              <p className="text-sm text-[var(--foreground-secondary)]">
                Your unified session will contain {Math.min(5, totalAtoms - learnedToday)} priority atoms • ~{Math.ceil(estimatedTime / (totalAtoms || 1) * Math.min(5, totalAtoms - learnedToday))} min session
              </p>
            </div>
          </div>

          <button
            onClick={onStartReview}
            disabled={startingSession || totalAtoms === 0}
            className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-md transition-all duration-200 flex items-center space-x-2 text-sm shadow-sm"
          >
            {startingSession ? (
              <>
                <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-white"></div>
                <span>Starting...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Start Unified Session</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
