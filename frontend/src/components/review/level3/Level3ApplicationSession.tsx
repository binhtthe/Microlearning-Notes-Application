'use client'

import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  Trophy,
  Award,
  Sparkles,
  Crown,
  Home,
  Star
} from 'lucide-react'

import { ExtractedAtom } from '@/types/atom'
import { LevelResult } from '@/types/reviewSession'
import { Level3SessionContent } from './Level3SessionContent'

interface Level3ApplicationSessionProps {
  atom: ExtractedAtom
  onLevelComplete: (result: LevelResult) => void
  onGiveUp: () => void
  onBackToReview: () => void
  atomIndex: number
  totalAtoms: number
}

export default function Level3ApplicationSession({
  atom,
  onLevelComplete,
  onBackToReview,
  atomIndex,
  totalAtoms
}: Level3ApplicationSessionProps) {
  // Check if this is a proper Level 3 session with sessionId and atomId in URL
  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const sessionId = urlParams?.get('sessionId');
  const atomId = urlParams?.get('atomId');

  // State for legacy fallback
  const [countdown, setCountdown] = useState(5);

  // Effect for legacy fallback
  useEffect(() => {
    // If we have proper session parameters, use the new Level 3 session content
    if (sessionId && atomId) {
      return;
    }

    // Legacy countdown timer
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          // Auto-complete Level 3 and mark atom as mastered
          const result: LevelResult = {
            level: 3,
            score: 1.0,
            timeSpent: 5,
            attempts: 1,
            passed: true,
            gaveUp: false
          }
          onLevelComplete(result)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [onLevelComplete, sessionId, atomId])

  const handleCompleteNow = () => {
    const result: LevelResult = {
      level: 3,
      score: 1.0,
      timeSpent: 2,
      attempts: 1,
      passed: true,
      gaveUp: false
    }
    onLevelComplete(result)
  }

  // If we have proper session parameters, use the new Level 3 session content
  if (sessionId && atomId) {
    return <Level3SessionContent />;
  }


  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-4">
          <button
            onClick={onBackToReview}
            className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-semibold text-[var(--foreground)]">
              Level 3: Application - Atom {atomIndex + 1} of {totalAtoms}
            </h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              🏆 Final Level - You&apos;re Almost There!
            </p>
          </div>
        </div>
      </div>

      {/* Mastery Celebration */}
      <div className="text-center space-y-8">
        {/* Success Animation */}
        <div className="relative">
          <div className="mx-auto w-40 h-40 bg-gradient-to-r from-pink-500 via-purple-500 to-yellow-500 rounded-full flex items-center justify-center animate-pulse">
            <Crown className="w-20 h-20 text-white" />
          </div>
          <div className="absolute -top-6 -right-6 animate-bounce">
            <Sparkles className="w-10 h-10 text-yellow-500" />
          </div>
          <div className="absolute -bottom-6 -left-6 animate-bounce delay-300">
            <Award className="w-8 h-8 text-pink-500" />
          </div>
          <div className="absolute top-0 left-0 animate-bounce delay-500">
            <Star className="w-6 h-6 text-purple-500" />
          </div>
        </div>

        {/* Congratulations Message */}
        <div className="space-y-4">
          <h2 className="text-4xl font-bold text-[var(--foreground)] bg-gradient-to-r from-pink-600 via-purple-600 to-yellow-600 bg-clip-text text-transparent">
            Incredible Achievement! 🎉
          </h2>
          <p className="text-xl text-[var(--foreground-secondary)] max-w-2xl mx-auto">
            You&apos;ve reached the final level for &quot;<strong>{atom.title}</strong>&quot;!
            You&apos;re about to master this concept completely.
          </p>
        </div>

        {/* Level 3 Preview */}
        <div className="bg-gradient-to-r from-pink-50 via-purple-50 to-yellow-50 border border-pink-200 rounded-xl p-8 max-w-2xl mx-auto">
          <div className="flex items-center justify-center space-x-3 mb-4">
            <Trophy className="w-8 h-8 text-pink-600" />
            <h3 className="text-xl font-semibold text-pink-800">Level 3: Application</h3>
          </div>
          <p className="text-pink-700 mb-6">
            In Level 3, you&apos;ll apply your knowledge to real-world scenarios, solve complex problems,
            and demonstrate mastery through practical application and creative thinking.
          </p>
          <div className="bg-white/50 rounded-lg p-4 border border-pink-100">
            <p className="text-sm text-pink-600 font-medium">🚀 Coming Soon!</p>
            <p className="text-sm text-pink-700 mt-1">
              Level 3 reviews are currently in development. For now, you&apos;ll automatically achieve mastery!
            </p>
          </div>
        </div>

        {/* Mastery Achievement */}
        <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-xl p-6 max-w-xl mx-auto">
          <div className="flex items-center justify-center space-x-2 mb-3">
            <Crown className="w-6 h-6 text-yellow-600" />
            <span className="font-bold text-yellow-800">Achieving Mastery in {countdown} seconds...</span>
          </div>
          <p className="text-sm text-yellow-700">
            Congratulations! You&apos;ve completed all 3 levels and mastered this concept!
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center space-x-4">
          <button
            onClick={handleCompleteNow}
            className="bg-gradient-to-r from-pink-500 via-purple-500 to-yellow-500 text-white font-bold py-4 px-10 rounded-lg transition-all duration-200 flex items-center space-x-3 shadow-xl hover:shadow-2xl transform hover:scale-105"
          >
            <Crown className="w-6 h-6" />
            <span>Achieve Mastery Now!</span>
          </button>

          <button
            onClick={onBackToReview}
            className="text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors flex items-center space-x-2 py-4 px-6"
          >
            <Home className="w-4 h-4" />
            <span>Back to Review</span>
          </button>
        </div>

        {/* Progress Indicator */}
        <div className="max-w-md mx-auto">
          <div className="flex items-center justify-between text-sm text-[var(--foreground-secondary)] mb-2">
            <span>Level 1</span>
            <span>Level 2</span>
            <span>Level 3</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div className="bg-gradient-to-r from-green-500 via-purple-500 to-pink-500 h-3 rounded-full animate-pulse" style={{ width: '100%' }} />
          </div>
          <p className="text-sm font-bold text-[var(--foreground)] mt-2 text-center">
            🎯 All 3 levels completed - Mastery achieved!
          </p>
        </div>

        {/* Achievement Badge */}
        <div className="inline-flex items-center space-x-2 bg-gradient-to-r from-yellow-100 to-orange-100 border border-yellow-300 rounded-full px-6 py-3">
          <Award className="w-5 h-5 text-yellow-600" />
          <span className="font-semibold text-yellow-800">Concept Master</span>
          <Sparkles className="w-4 h-4 text-yellow-500" />
        </div>
      </div>
    </div>
  )
}
