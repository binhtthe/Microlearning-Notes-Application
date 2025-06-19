import { X } from 'lucide-react'

interface SessionErrorProps {
  error: string
  onRetry?: () => void
}

export default function SessionError({ error, onRetry }: SessionErrorProps) {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <X className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Error Loading Session</h3>
            <p className="text-[var(--foreground-secondary)] mb-4">{error}</p>
            <button
              onClick={onRetry || (() => window.location.reload())}
              className="bg-[var(--primary)] text-white px-4 py-2 rounded-md hover:bg-[var(--primary)]/90 transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
