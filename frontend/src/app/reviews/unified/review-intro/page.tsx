'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Play, ArrowLeft, Lightbulb, ArrowRight, ChevronRight } from 'lucide-react'

import { reviewService } from '@/services/unifiedReviewService'
import { getCurrentUserId } from '@/utils/auth'

// Import slide components
import WelcomeSlide from '@/components/review/intro/WelcomeSlide'
import Level1Slide from '@/components/review/intro/Level1Slide'
import Level2Slide from '@/components/review/intro/Level2Slide'
import Level3Slide from '@/components/review/intro/Level3Slide'
import ReadySlide from '@/components/review/intro/ReadySlide'

export default function ReviewIntroPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [atomsCount, setAtomsCount] = useState(0)
  const [currentSlide, setCurrentSlide] = useState(0)
  const [showTypingDemo, setShowTypingDemo] = useState(false)
  const [typedText, setTypedText] = useState('')
  const [showInteractionHints, setShowInteractionHints] = useState(true)

  // Typing animation for demonstrations
  const typeText = (text: string, speed = 50) => {
    setTypedText('')
    let i = 0
    const timer = setInterval(() => {
      if (i < text.length) {
        setTypedText(text.substring(0, i + 1))
        i++
      } else {
        clearInterval(timer)
      }
    }, speed)
    return timer
  }

  useEffect(() => {
    const fetchAtomsCount = async () => {
      try {
        const userId = getCurrentUserId()
        if (!userId) {
          console.warn('No user ID available')
          return
        }
        const metadata = await reviewService.getDueReviewsWithMetadata(userId)
        setAtomsCount(metadata?.totalCount || 0)
      } catch (error) {
        console.error('Error fetching atoms count:', error)
      }
    }

    fetchAtomsCount()
  }, [])

  // Auto-advance demo for certain slides
  useEffect(() => {
    if (currentSlide === 2 && showTypingDemo) {
      const timer = setTimeout(() => {
        typeText("useState helps me manage state in functional components. It returns an array with the current value and a setter function, making it easy to track changes in my component's data.")
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [currentSlide, showTypingDemo])

  useEffect(() => {
    // Hide interaction hints after some time
    const timer = setTimeout(() => setShowInteractionHints(false), 3000)
    return () => clearTimeout(timer)
  }, [])

  const handleStartReview = useCallback(async () => {
    setLoading(true)
    try {
      const userId = getCurrentUserId()
      if (!userId) {
        throw new Error('User not authenticated')
      }

      console.log('🚀 Starting unified review session from intro page...')
      
      // Check if we have an existing session to resume
      console.log('🔍 Checking for existing session to resume...')
      const existingSessionCheck = await reviewService.checkForExistingSession(userId)
      
      if (existingSessionCheck.hasSession && existingSessionCheck.sessionData) {
        console.log('✅ Found existing session to resume:', existingSessionCheck.sessionData.sessionId)
        
        // Resume the existing session directly
        const unifiedSessionUrl = `/reviews/unified/sessions?sessionId=${existingSessionCheck.sessionData.sessionId}`
        console.log('🔗 Resuming existing session:', unifiedSessionUrl)
        router.push(unifiedSessionUrl)
        
        console.log('✅ Existing session resumed successfully')
        return
      }

      // No existing session found, create a new one
      console.log('📝 No existing session found, creating new session...')

      // Get or create today's unified session (15 atoms for daily session)
      const sessionResponse = await reviewService.getTodaysSession(userId, 15)

      console.log('✅ Today\'s priority-based session created:', sessionResponse.sessionId)
      console.log('📊 Session contains atoms:', sessionResponse.atoms.length)

      // Validate session has atoms
      if (sessionResponse.atoms.length === 0) {
        throw new Error('No atoms found in the review session')
      }

      // Route to the unified session interface
      const unifiedSessionUrl = `/reviews/unified/sessions?sessionId=${sessionResponse.sessionId}`

      console.log('🔗 Routing to session interface:', unifiedSessionUrl)
      router.push(unifiedSessionUrl)

      console.log('✅ Session navigation initiated')
    } catch (error) {
      console.error('❌ Error starting review session:', error)
      // Fallback to the atom review page
      router.push('/reviews/unified/atomDueReview')
    } finally {
      setLoading(false)
    }
  }, [router])

  const slides = [
    {
      id: 0,
      title: "Welcome to Recall Studio! 🧠",
      subtitle: "Master your knowledge through our 3-level learning system",
      showProgress: false,
      content: <WelcomeSlide atomsCount={atomsCount} />
    },
    {
      id: 1,
      title: "Level 1: Recognition 💡",
      subtitle: "Can you remember the key concepts?",
      showProgress: true,
      progress: 33,
      content: <Level1Slide />
    },
    {
      id: 2,
      title: "Level 2: Expression ⭐",
      subtitle: "Can you explain it in your own words?",
      showProgress: true,
      progress: 66,
      content: (
        <Level2Slide
          showTypingDemo={showTypingDemo}
          typedText={typedText}
          onStartTypingDemo={() => setShowTypingDemo(true)}
        />
      )
    },
    {
      id: 3,
      title: "Level 3: Application 🏆",
      subtitle: "Can you use it in real situations?",
      showProgress: true,
      progress: 100,
      content: <Level3Slide />
    },
    {
      id: 4,
      title: "Ready to Begin? 🚀",
      subtitle: "Your personalized learning journey awaits",
      showProgress: false,
      content: (
        <ReadySlide
          atomsCount={atomsCount}
          estimatedTime={15}
          onStartReview={handleStartReview}
          isStarting={loading}
        />
      )
    }
  ]

  const nextSlide = useCallback(() => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(currentSlide + 1)
      setShowInteractionHints(true)
      setShowTypingDemo(false)
      setTypedText('')
    }
  }, [currentSlide, slides.length])

  const prevSlide = useCallback(() => {
    if (currentSlide > 0) {
      setCurrentSlide(currentSlide - 1)
      setShowInteractionHints(true)
      setShowTypingDemo(false)
      setTypedText('')
    }
  }, [currentSlide])

  // Keyboard navigation
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (currentSlide === slides.length - 1) {
          handleStartReview()
        } else {
          nextSlide()
        }
      } else if (e.key === 'ArrowLeft') {
        prevSlide()
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [currentSlide, handleStartReview, nextSlide, prevSlide, slides.length])

  const currentSlideData = slides[currentSlide]

  return (
    <main className="min-h-screen bg-gradient-to-br from-[var(--background)] via-[var(--background-secondary)] to-[var(--primary-light)] text-[var(--foreground)] flex flex-col">
      {/* Header */}
      <header className="px-6 py-2 border-b border-[var(--border)]/10 flex-shrink-0 backdrop-blur-sm bg-white/50 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => router.push('/home')}
              className="p-1.5 rounded-lg hover:bg-[var(--accent)] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2 group"
              aria-label="Go back to home"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--foreground-secondary)] group-hover:text-[var(--foreground)] transition-colors" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-[var(--foreground)] animate-slide-in">
                {currentSlideData.title}
              </h1>
              <p className="text-xs text-[var(--foreground-secondary)] animate-slide-in" style={{animationDelay: '100ms'}}>
                {currentSlideData.subtitle}
              </p>
            </div>
          </div>

          {/* Progress Bar (for learning slides) */}
          {currentSlideData.showProgress && (
            <div className="hidden md:flex items-center space-x-2">
              <span className="text-xs text-[var(--foreground-secondary)]">Progress</span>
              <div className="w-20 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-1000 ease-out"
                  style={{ width: `${currentSlideData.progress}%` }}
                />
              </div>
              <span className="text-xs font-semibold text-[var(--foreground)]">
                {currentSlideData.progress}%
              </span>
            </div>
          )}

          {/* Slide Navigation */}
          <div className="flex items-center space-x-3">
            {/* Slide Indicators */}
            <div className="flex items-center space-x-1.5">
              {slides.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentSlide(index)}
                  className={`h-1.5 rounded-full transition-all duration-300 hover:scale-110 ${
                    index === currentSlide
                      ? 'bg-gradient-to-r from-[var(--primary)] to-[var(--primary-dark)] w-6'
                      : 'bg-[var(--border)] hover:bg-[var(--primary)]/50 w-1.5'
                  }`}
                />
              ))}
            </div>

            {/* Navigation Buttons */}
            <div className="flex items-center space-x-1">
              <button
                onClick={prevSlide}
                disabled={currentSlide === 0}
                className="p-1.5 rounded-lg hover:bg-[var(--accent)] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed group"
              >
                <ArrowLeft className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
              </button>

              {currentSlide === slides.length - 1 ? (
                <button
                  onClick={handleStartReview}
                  disabled={loading || atomsCount === 0}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-semibold rounded-lg hover:shadow-xl hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center space-x-2 relative overflow-hidden group text-sm"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Starting...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 group-hover:scale-110 transition-transform" />
                      <span>Begin Journey</span>
                      <div className="absolute inset-0 bg-white/20 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left"></div>
                    </>
                  )}
                </button>
              ) : (
                <button
                  onClick={nextSlide}
                  className="p-1.5 rounded-lg hover:bg-[var(--accent)] transition-all duration-200 group"
                >
                  <ChevronRight className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content - Slide Display */}
      <section className="flex-1 h-[calc(100vh-80px)] px-6 py-4 flex items-center justify-center relative overflow-hidden">
        {/* Background Decorations */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-200 rounded-full opacity-10 animate-float"></div>
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-pink-200 rounded-full opacity-10 animate-float-delayed"></div>
        </div>

        <div className="max-w-6xl mx-auto w-full h-full flex items-center justify-center relative z-10">
          {/* Error Message for No Atoms */}
          {atomsCount === 0 && currentSlide === slides.length - 1 && (
            <div className="absolute top-8 left-1/2 transform -translate-x-1/2 z-20">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 shadow-lg animate-slide-down">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center">
                    <Lightbulb className="w-4 h-4 text-amber-600" />
                  </div>
                  <p className="text-amber-800 text-sm font-medium">
                    No atoms available for review. Create some notes first to start your learning journey!
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Current Slide Content */}
          <div
            key={currentSlide}
            className="w-full flex items-center justify-center animate-slide-in"
          >
            {currentSlideData.content}
          </div>
        </div>
      </section>

      {/* Interaction Hint - Fixed position outside slide content */}
      {showInteractionHints && (
        <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 animate-bounce z-50">
          <div className="bg-white/90 backdrop-blur-sm border border-gray-200 rounded-lg px-4 py-2 shadow-lg">
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <span>Click</span>
              <ArrowRight className="w-4 h-4" />
              <span>or use keyboard arrows to navigate</span>
            </div>
          </div>
        </div>
      )}

      {/* Custom Animations Styles */}
      <style jsx>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes slide-in {
          from { opacity: 0; transform: translateX(-20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        
        @keyframes slide-down {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes bounce-gentle {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        
        @keyframes pulse-gentle {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.8; }
        }
        
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          33% { transform: translateY(-10px) rotate(1deg); }
          66% { transform: translateY(-5px) rotate(-1deg); }
        }
        
        @keyframes float-delayed {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          33% { transform: translateY(-5px) rotate(-1deg); }
          66% { transform: translateY(-10px) rotate(1deg); }
        }
        
        @keyframes progress-fill {
          from { width: 0%; }
          to { width: 100%; }
        }
        
        @keyframes blink {
          0%, 50% { opacity: 1; }
          51%, 100% { opacity: 0; }
        }
        
        .animate-fade-in { animation: fade-in 0.6s ease-out; }
        .animate-slide-up { animation: slide-up 0.6s ease-out; }
        .animate-slide-in { animation: slide-in 0.6s ease-out; }
        .animate-slide-down { animation: slide-down 0.4s ease-out; }
        .animate-bounce-gentle { animation: bounce-gentle 2s ease-in-out infinite; }
        .animate-pulse-gentle { animation: pulse-gentle 2s ease-in-out infinite; }
        .animate-spin-slow { animation: spin-slow 8s linear infinite; }
        .animate-float { animation: float 6s ease-in-out infinite; }
        .animate-float-delayed { animation: float-delayed 6s ease-in-out infinite 2s; }
        .animate-progress-fill { animation: progress-fill 2s ease-out; }
        .animate-blink { animation: blink 1s infinite; }
      `}</style>
    </main>
  )
}
