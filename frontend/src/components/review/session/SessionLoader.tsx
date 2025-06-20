import { RefreshCw } from 'lucide-react'

interface SessionLoaderProps {
  message?: string
}

export default function SessionLoader({ message = "Loading review session..." }: SessionLoaderProps) {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="p-6 bg-[var(--background-secondary)] min-h-screen">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
            <p className="text-[var(--muted)]">{message}</p>
          </div>
        </div>
      </main>
    </div>
  )
}
