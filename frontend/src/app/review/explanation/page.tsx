'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  Play,
  ArrowLeft,
  Lightbulb,
  Star,
  Trophy,
  Clock,
  CheckCircle
} from 'lucide-react'

import { reviewService } from '@/services/reviewService'
import { getCurrentUserId } from '@/utils/auth'

export default function ReviewExplanationPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [atomsCount, setAtomsCount] = useState(0)

  useEffect(() => {
    const fetchAtomsCount = async () => {
      try {
        const userId = getCurrentUserId()
        const metadata = await reviewService.getDueReviewsWithMetadata(userId)
        setAtomsCount(metadata?.TotalCount || 0)
      } catch (error) {
        console.error('Error fetching atoms count:', error)
      }
    }

    fetchAtomsCount()
  }, [])

  const handleStartReview = async () => {
    setLoading(true)
    try {
      // Check if we have a session ID from URL parameters (coming from main review page)
      const urlParams = new URLSearchParams(window.location.search)
      const existingSessionId = urlParams.get('sessionId')

      if (existingSessionId) {
        console.log('Using existing session ID from URL:', existingSessionId)
        // Navigate directly to session with existing ID
        router.push(`/review/session?sessionId=${existingSessionId}`)
      } else {
        // Start a new review session (fallback for direct access to explanation page)
        const userId = getCurrentUserId()
        console.log('Starting new review session from explanation page...')

        const sessionData = await reviewService.startReviewSession(userId, 20)
        console.log('Session started successfully:', sessionData.sessionId)

        // Navigate to the review session with the new session ID
        router.push(`/review/session?sessionId=${sessionData.sessionId}`)
      }
    } catch (error) {
      console.error('Error starting review:', error)
      // Still navigate even if session creation fails (fallback behavior)
      router.push('/review/session')
    } finally {
      setLoading(false)
    }
  }

  const levels = [
    {
      number: 1,
      title: "Recognition",
      subtitle: "Basic Understanding",
      icon: Lightbulb,
      description: "Test your ability to recognize and recall key concepts. You'll see the content and need to remember the main points.",
      color: "from-purple-400 to-purple-500",
      bgColor: "bg-purple-50",
      textColor: "text-purple-700",
      features: [
        "Quick flashcard-style questions",
        "Immediate feedback",
        "Focus on key concept recognition"
      ]
    },
    {
      number: 2,
      title: "Expression",
      subtitle: "Intermediate Mastery",
      icon: Star,
      description: "Demonstrate your understanding by explaining concepts in your own words. This tests deeper comprehension.",
      color: "from-purple-500 to-pink-500",
      bgColor: "bg-purple-50",
      textColor: "text-purple-700",
      features: [
        "Open-ended explanations",
        "AI-powered evaluation",
        "Focus on understanding depth"
      ]
    },
    {
      number: 3,
      title: "Application",
      subtitle: "Expert Mastery",
      icon: Trophy,
      description: "Apply your knowledge to practical situations. This ensures you can use what you've learned in real contexts.",
      color: "from-pink-500 to-pink-600",
      bgColor: "bg-pink-50",
      textColor: "text-pink-700",
      features: [
        "Scenario-based questions",
        "Practical application",
        "Real-world problem solving"
      ]
    }
  ]

  return (
    <main className="h-screen bg-gradient-to-br from-[var(--background)] via-[var(--background-secondary)] to-[var(--primary-light)] text-[var(--foreground)] flex flex-col">
      {/* Header */}
      <header className="px-6 py-3 border-b border-[var(--border)]/10 flex-shrink-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => router.push('/review')}
              className="p-2 rounded-lg hover:bg-[var(--accent)] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2"
              aria-label="Go back to review dashboard"
            >
              <ArrowLeft className="w-5 h-5 text-[var(--foreground-secondary)]" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-[var(--foreground)]">Review Session</h1>
              <p className="text-sm text-[var(--foreground-secondary)]">
                {atomsCount} atoms ready for review
              </p>
            </div>
          </div>

          {/* Begin Review Button - Moved to upper right */}
          <button
            onClick={handleStartReview}
            disabled={loading || atomsCount === 0}
            className="bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] hover:from-[var(--primary-hover)] hover:to-[var(--secondary-hover)] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-5 rounded-lg transition-all duration-300 flex items-center space-x-2 text-sm shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-[var(--primary)]/20"
            aria-describedby={atomsCount === 0 ? "no-atoms-message" : undefined}
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Preparing...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                <span>Start Level 1</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <section className="flex-1 px-6 py-4 flex flex-col">
        <div className="max-w-6xl mx-auto flex flex-col h-full justify-between">
          {/* Top Section - Error Message */}
          {atomsCount === 0 && (
            <div className="text-center mb-6">
              <p id="no-atoms-message" className="text-[var(--foreground-secondary)] text-sm bg-amber-50 border border-amber-200 rounded-lg p-3 max-w-md mx-auto" role="status">
                No atoms available for review. Create some notes first to start your learning journey!
              </p>
            </div>
          )}

          {/* Middle Section - All Three Levels Guide */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-grow">
            {levels.map((level) => {
              const IconComponent = level.icon
              return (
                <div key={level.number} className="bg-white/95 backdrop-blur-sm rounded-lg p-5 border border-[var(--border)] shadow-md hover:shadow-lg transition-all duration-300 flex flex-col justify-between h-full">
                  {/* Level Header */}
                  <div className="text-center mb-3">
                    <div className={`inline-flex p-2.5 bg-gradient-to-r ${level.color} rounded-lg mb-2.5 shadow-sm`}>
                      <IconComponent className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-xl font-bold text-[var(--foreground)]" style={{ marginBottom: '15px' }}>
                      {level.title}
                    </h3>
                    <div className="flex items-center justify-center space-x-2">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-sm font-bold ${level.bgColor} ${level.textColor}`}>
                        Level {level.number}
                      </span>
                      <span className="text-sm text-[var(--primary)] font-medium">
                        {level.subtitle}
                      </span>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-sm text-[var(--foreground-secondary)] mb-4 leading-relaxed text-center">
                    {level.description}
                  </p>

                  {/* Features */}
                  <div className="space-y-3 mb-3 flex-grow flex flex-col justify-center">
                    {level.features.map((feature, featureIndex) => (
                      <div key={featureIndex} className="flex items-center space-x-2.5 bg-purple-50 rounded-md p-1.5 hover:bg-purple-100 transition-colors duration-200">
                        <CheckCircle className="w-3.5 h-3.5 text-purple-500 flex-shrink-0" />
                        <span className="text-xs font-medium text-[var(--foreground)]">{feature}</span>
                      </div>
                    ))}
                  </div>

                  {/* Level Status */}
                  <div className="text-center">
                    {level.number === 1 ? (
                      <span className="inline-block px-3.5 py-1.5 rounded-full text-sm font-bold bg-purple-100 text-purple-700 border border-purple-200">
                        Available Now
                      </span>
                    ) : (
                      <span className="inline-block px-3.5 py-1.5 rounded-full text-sm font-bold bg-pink-100 text-pink-600 border border-pink-200">
                        Unlocks after Level {level.number - 1}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Bottom Section - Tips */}
          <div className="bg-gradient-to-r from-yellow-50 to-amber-50 rounded-lg p-4 shadow-sm border border-yellow-200/50 mt-6">
            <div className="flex items-start space-x-3">
              <div className="text-xl flex-shrink-0">
                💡
              </div>
              <div className="flex-1">
                <h4 className="text-base font-semibold text-[var(--foreground)] mb-3">Study Tips for Better Learning</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-sm text-[var(--foreground-secondary)]">
                  <div className="flex items-center space-x-2">
                    <div className="w-1.5 h-1.5 bg-amber-500 rounded-full flex-shrink-0"></div>
                    <span>Read content aloud for better retention</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-1.5 h-1.5 bg-amber-500 rounded-full flex-shrink-0"></div>
                    <span>Take 5-minute breaks between levels</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-1.5 h-1.5 bg-amber-500 rounded-full flex-shrink-0"></div>
                    <span>Review failed atoms within 24 hours</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-1.5 h-1.5 bg-amber-500 rounded-full flex-shrink-0"></div>
                    <span>Connect new concepts to existing knowledge</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-1.5 h-1.5 bg-amber-500 rounded-full flex-shrink-0"></div>
                    <span>Explain concepts in your own words</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-1.5 h-1.5 bg-amber-500 rounded-full flex-shrink-0"></div>
                    <span>Practice active recall without looking</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
