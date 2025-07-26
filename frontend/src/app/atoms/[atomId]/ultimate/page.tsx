'use client'

import { useParams } from 'next/navigation'
import { useEffect } from 'react'

// Redirect to the main ultimate atom page
export default function UltimateRouteRedirect() {
  const params = useParams()
  const atomId = params.atomId as string

  useEffect(() => {
    // Redirect to the main ultimate page
    window.location.replace(`/atoms/${atomId}`)
  }, [atomId])

  return (
    <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3"></div>
        <p className="text-sm text-[var(--foreground-secondary)]">Redirecting...</p>
      </div>
    </div>
  )
}
