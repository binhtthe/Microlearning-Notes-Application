'use client'

import { useEffect } from 'react'
import { refreshToken } from '@/app/lib/auth'
import { jwtDecode } from 'jwt-decode'

type JwtPayload = {
  exp?: number
  [key: string]: unknown
}

export default function TokenRefresher() {
  useEffect(() => {
    if (typeof window === 'undefined') return

    const storedRefresh = localStorage.getItem('refreshToken')
    if (!storedRefresh) return

    const tryRefresh = async () => {
      try {
        const token = localStorage.getItem('token')

        // If no token but have refreshToken -> attempt refresh
        if (!token) {
          await refreshToken()
          return
        }

        // If token exists, check expiry; refresh if expired or about to expire (<60s)
        try {
          const decoded = jwtDecode<JwtPayload>(token)
          const exp = decoded.exp ? decoded.exp * 1000 : 0
          const now = Date.now()
          const thresholdMs = 10 * 60 * 1000
          if (!exp || exp - now <= thresholdMs) {
            await refreshToken()
          }
        } catch {
          // If decode fails, attempt refresh once
          await refreshToken()
        }
      } catch (err) {
        console.error("Token refresh failed:", err)
        // On refresh failure, clear and redirect to login
        try { localStorage.clear() } catch {}
        if (window.location.pathname !== '/login') {
          window.location.href = '/login'
        }
      }
    }

    // Fire and forget; no need to block UI
    void tryRefresh()
  }, [])

  return null
}


