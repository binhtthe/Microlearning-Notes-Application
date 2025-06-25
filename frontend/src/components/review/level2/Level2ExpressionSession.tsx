'use client'

import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  Star,
  CheckCircle,
  Trophy,
  Sparkles,
  ArrowRight,
  Home
} from 'lucide-react'

import { ExtractedAtom } from '@/types/atom'
import { LevelResult } from '@/types/reviewSession'

interface Level2ExpressionSessionProps {
  atom: ExtractedAtom
  onLevelComplete: (result: LevelResult) => void
  onGiveUp: () => void
  onBackToReview: () => void
  atomIndex: number
  totalAtoms: number
}

export default function Level2ExpressionSession({
  atom,
  onLevelComplete,
  onGiveUp,
  onBackToReview,
  atomIndex,
  totalAtoms
}: Level2ExpressionSessionProps) {
  const [showCelebration, setShowCelebration] = useState(true)
  const [countdown, setCountdown] = useState(5)

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          // Auto-pass Level 2 after countdown
          const result: LevelResult = {
            level: 2,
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
  }, [onLevelComplete])

  const handleContinueNow = () => {
    const result: LevelResult = {
      level: 2,
      score: 1.0,
      timeSpent: 2,
      attempts: 1,
      passed: true,
      gaveUp: false
    }
    onLevelComplete(result)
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
              Level 2: Expression - Atom {atomIndex + 1} of {totalAtoms}
            </h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              🎉 Congratulations! You've reached Level 2!
            </p>
          </div>
        </div>
      </div>

      {/* Celebration Content */}
      <div className="text-center space-y-8">
        {/* Success Animation */}
        <div className="relative">
          <div className="mx-auto w-32 h-32 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center animate-pulse">
            <Trophy className="w-16 h-16 text-white" />
          </div>
          <div className="absolute -top-4 -right-4 animate-bounce">
            <Sparkles className="w-8 h-8 text-yellow-500" />
          </div>
          <div className="absolute -bottom-4 -left-4 animate-bounce delay-300">
            <Star className="w-6 h-6 text-purple-500" />
          </div>
        </div>

        {/* Congratulations Message */}
        <div className="space-y-4">
          <h2 className="text-3xl font-bold text-[var(--foreground)] bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
            Amazing Progress! 🚀
          </h2>
          <p className="text-lg text-[var(--foreground-secondary)] max-w-2xl mx-auto">
            You've successfully completed <strong>Level 1</strong> for "{atom.title}" and unlocked <strong>Level 2: Expression</strong>!
          </p>
        </div>

        {/* Level 2 Preview */}
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-8 max-w-2xl mx-auto">
          <div className="flex items-center justify-center space-x-3 mb-4">
            <Star className="w-8 h-8 text-purple-600" />
            <h3 className="text-xl font-semibold text-purple-800">Level 2: Expression</h3>
          </div>
          <p className="text-purple-700 mb-6">
            In Level 2, you'll demonstrate deeper understanding by explaining concepts in your own words,
            connecting ideas, and showing how they apply to different contexts.
          </p>
          <div className="bg-white/50 rounded-lg p-4 border border-purple-100">
            <p className="text-sm text-purple-600 font-medium">🔮 Coming Soon!</p>
            <p className="text-sm text-purple-700 mt-1">
              Level 2 reviews are currently in development. For now, you'll automatically progress to Level 3!
            </p>
          </div>
        </div>

        {/* Auto-progression Notice */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 max-w-xl mx-auto">
          <div className="flex items-center justify-center space-x-2 mb-3">
            <CheckCircle className="w-5 h-5 text-blue-600" />
            <span className="font-medium text-blue-800">Auto-advancing in {countdown} seconds...</span>
          </div>
          <p className="text-sm text-blue-700">
            You'll automatically move to Level 3, or click below to continue now!
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center space-x-4">
          <button
            onClick={handleContinueNow}
            className="bg-gradient-to-r from-purple-500 to-pink-500 text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-lg hover:shadow-xl"
          >
            <ArrowRight className="w-5 h-5" />
            <span>Continue to Level 3 Now</span>
          </button>

          <button
            onClick={onBackToReview}
            className="text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors flex items-center space-x-2 py-3 px-6"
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
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div className="bg-gradient-to-r from-green-500 via-purple-500 to-gray-300 h-2 rounded-full" style={{ width: '66%' }} />
          </div>
          <p className="text-xs text-[var(--foreground-secondary)] mt-2 text-center">
            2 of 3 levels completed
          </p>
        </div>
      </div>
    </div>
  )
}
