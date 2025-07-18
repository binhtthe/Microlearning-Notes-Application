import Link from 'next/link'
import { X, Target } from 'lucide-react'

interface LoadingStateProps {
  message?: string
}

export function LoadingState({ message = "Loading your review atoms..." }: LoadingStateProps) {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
        <p className="text-[var(--foreground-secondary)]">{message}</p>
      </div>
    </div>
  )
}

interface ErrorStateProps {
  error: string
  onRetry?: () => void
}

export function ErrorState({ error, onRetry }: ErrorStateProps) {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-center">
        <div className="text-red-500 mb-4">
          <X className="w-12 h-12 mx-auto" />
        </div>
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Failed to Load Review Atoms</h3>
        <p className="text-[var(--foreground-secondary)] mb-4">{error}</p>
        <div className="flex items-center justify-center space-x-3">
          {error.includes('log in') ? (
            <Link href="/login">
              <button className="bg-[var(--primary)] text-white px-4 py-2 rounded-md hover:bg-[var(--primary)]/90 transition-colors">
                Go to Login
              </button>
            </Link>
          ) : (
            <button
              onClick={onRetry || (() => window.location.reload())}
              className="bg-[var(--primary)] text-white px-4 py-2 rounded-md hover:bg-[var(--primary)]/90 transition-colors"
            >
              Try Again
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

interface EmptyStateProps {
  message?: string
  description?: string
}

export function EmptyState({
  message = "No Review Atoms Due",
  description = "Great job! You're all caught up with your reviews."
}: EmptyStateProps) {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-center">
        <div className="text-[var(--foreground-secondary)] mb-4">
          <Target className="w-12 h-12 mx-auto" />
        </div>
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">{message}</h3>
        <p className="text-[var(--foreground-secondary)]">{description}</p>
      </div>
    </div>
  )
}
