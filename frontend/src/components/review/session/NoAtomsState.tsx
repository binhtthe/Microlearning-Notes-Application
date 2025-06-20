import { Target, ArrowLeft } from 'lucide-react'

interface NoAtomsStateProps {
  onBackToReview: () => void
}

export default function NoAtomsState({ onBackToReview }: NoAtomsStateProps) {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <Target className="w-12 h-12 text-[var(--foreground-secondary)] mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No Atoms to Review</h3>
            <p className="text-[var(--foreground-secondary)] mb-4">Great job! You&apos;re all caught up.</p>
            <button
              onClick={onBackToReview}
              className="bg-[var(--primary)] text-white px-4 py-2 rounded-md hover:bg-[var(--primary)]/90 transition-colors flex items-center space-x-2 mx-auto"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Review</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
