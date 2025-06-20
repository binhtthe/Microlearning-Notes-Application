import { ArrowLeft, Play } from 'lucide-react'

interface SessionHeaderProps {
  atomsCount: number
  onBackToReview: () => void
  onStartReview: () => void
}

export default function SessionHeader({ atomsCount, onBackToReview, onStartReview }: SessionHeaderProps) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center space-x-4">
        <button
          onClick={onBackToReview}
          className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">Review Session</h1>
          <p className="text-[var(--foreground-secondary)]">
            {atomsCount} atoms ready for review
          </p>
        </div>
      </div>
      <button
        onClick={onStartReview}
        className="bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium py-3 px-6 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-lg hover:shadow-xl"
      >
        <Play className="w-5 h-5" />
        <span>Start Review</span>
      </button>
    </div>
  )
}
