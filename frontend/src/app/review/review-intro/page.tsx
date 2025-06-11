'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  Play,
  ArrowLeft,
  Lightbulb,
  Star,
  Trophy,
  CheckCircle,
  ChevronRight,
  Brain,
  Target,
  Zap
} from 'lucide-react'

import { reviewService } from '@/services/reviewService'
import { getCurrentUserId } from '@/utils/auth'

export default function ReviewIntroPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [atomsCount, setAtomsCount] = useState(0)
  const [currentSlide, setCurrentSlide] = useState(0)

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
      // Navigate to the main review page to start the session
      router.push('/review')
    } catch (error) {
      console.error('Error navigating to review:', error)
      router.push('/review')
    } finally {
      setLoading(false)
    }
  }

  // Example atom for demonstration
  const exampleAtom = {
    title: "React useState Hook",
    content: "useState is a React Hook that lets you add state to functional components. It returns an array with the current state value and a function to update it."
  }

  const slides = [
    {
      id: 0,
      title: "Welcome to Recall Studio! 🧠",
      subtitle: "Master your knowledge through our 3-level learning system",
      content: (
        <div className="text-center space-y-8">
          <div className="relative mx-auto w-32 h-32 mb-8">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-400 to-pink-500 rounded-full animate-pulse"></div>
            <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center">
              <Brain className="w-16 h-16 text-purple-600" />
            </div>
          </div>
          <div className="space-y-4">
            <p className="text-xl text-[var(--foreground-secondary)] max-w-2xl mx-auto">
              Transform passive reading into active learning with our scientifically-designed review system
            </p>
            <div className="flex items-center justify-center space-x-8 text-sm text-[var(--foreground-secondary)]">
              <div className="flex items-center space-x-2">
                <Target className="w-4 h-4 text-purple-500" />
                <span>{atomsCount} atoms ready</span>
              </div>
              <div className="flex items-center space-x-2">
                <Zap className="w-4 h-4 text-pink-500" />
                <span>3-level mastery</span>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 1,
      title: "Level 1: Recognition 💡",
      subtitle: "Can you remember the key concepts?",
      content: (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-purple-400 to-purple-500 text-white p-6 rounded-xl">
              <h4 className="font-semibold mb-3">Example Question:</h4>
              <p className="text-sm opacity-90">
                &ldquo;What does the useState Hook do in React?&rdquo;
              </p>
            </div>
            <div className="space-y-3">
              <h4 className="font-semibold text-[var(--foreground)]">What you&apos;ll do:</h4>
              <ul className="space-y-2 text-sm text-[var(--foreground-secondary)]">
                <li className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>Read the atom content</span>
                </li>
                <li className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>Test your recall</span>
                </li>
                <li className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>Get immediate feedback</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-lg">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto">
                <Lightbulb className="w-8 h-8 text-purple-600" />
              </div>
              <h5 className="font-semibold text-gray-900">Sample Atom</h5>
              <p className="text-sm text-gray-600 leading-relaxed">
                {exampleAtom.content}
              </p>
              <div className="pt-4 border-t border-gray-100">
                <span className="text-xs text-gray-500">Level 1: Recognition Test</span>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 2,
      title: "Level 2: Expression ⭐",
      subtitle: "Can you explain it in your own words?",
      content: (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-purple-500 to-pink-500 text-white p-6 rounded-xl">
              <h4 className="font-semibold mb-3">Example Challenge:</h4>
              <p className="text-sm opacity-90">
                &ldquo;Explain how useState works and why it&apos;s useful in your own words.&rdquo;
              </p>
            </div>
            <div className="space-y-3">
              <h4 className="font-semibold text-[var(--foreground)]">What you&apos;ll do:</h4>
              <ul className="space-y-2 text-sm text-[var(--foreground-secondary)]">
                <li className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>Explain concepts yourself</span>
                </li>
                <li className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>AI evaluates your understanding</span>
                </li>
                <li className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>Deepen your comprehension</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-lg">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-gradient-to-r from-purple-100 to-pink-100 rounded-full flex items-center justify-center mx-auto">
                <Star className="w-8 h-8 text-purple-600" />
              </div>
              <h5 className="font-semibold text-gray-900">Your Turn</h5>
              <div className="bg-gray-50 rounded-lg p-4 text-left">
                <p className="text-xs text-gray-500 mb-2">Your explanation:</p>
                <p className="text-sm text-gray-700 italic">
                  &ldquo;useState lets me add state to function components. It gives me a value and a way to change it...&rdquo;
                </p>
              </div>
              <div className="pt-4 border-t border-gray-100">
                <span className="text-xs text-gray-500">Level 2: Expression Test</span>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 3,
      title: "Level 3: Application 🏆",
      subtitle: "Can you use it in real situations?",
      content: (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-pink-500 to-pink-600 text-white p-6 rounded-xl">
              <h4 className="font-semibold mb-3">Example Scenario:</h4>
              <p className="text-sm opacity-90">
                &ldquo;You&apos;re building a counter component. How would you implement it using useState?&rdquo;
              </p>
            </div>
            <div className="space-y-3">
              <h4 className="font-semibold text-[var(--foreground)]">What you&apos;ll do:</h4>
              <ul className="space-y-2 text-sm text-[var(--foreground-secondary)]">
                <li className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>Solve practical problems</span>
                </li>
                <li className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>Apply knowledge to scenarios</span>
                </li>
                <li className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>Master real-world usage</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-lg">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-gradient-to-r from-pink-100 to-red-100 rounded-full flex items-center justify-center mx-auto">
                <Trophy className="w-8 h-8 text-pink-600" />
              </div>
              <h5 className="font-semibold text-gray-900">Code Challenge</h5>
              <div className="bg-gray-900 rounded-lg p-4 text-left">
                <p className="text-xs text-gray-400 mb-2">Your solution:</p>
                <code className="text-sm text-green-400 font-mono">
                  const [count, setCount] = useState(0)
                </code>
              </div>
              <div className="pt-4 border-t border-gray-100">
                <span className="text-xs text-gray-500">Level 3: Application Test</span>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 4,
      title: "Ready to Begin? 🚀",
      subtitle: "Your personalized learning journey awaits",
      content: (
        <div className="text-center space-y-8">
          <div className="grid grid-cols-3 gap-6 max-w-2xl mx-auto">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 bg-gradient-to-r from-purple-400 to-purple-500 rounded-full flex items-center justify-center mx-auto">
                <Lightbulb className="w-8 h-8 text-white" />
              </div>
              <div className="text-sm">
                <div className="font-semibold text-[var(--foreground)]">Recognition</div>
                <div className="text-[var(--foreground-secondary)]">Remember</div>
              </div>
            </div>
            <div className="text-center space-y-3">
              <div className="w-16 h-16 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center mx-auto">
                <Star className="w-8 h-8 text-white" />
              </div>
              <div className="text-sm">
                <div className="font-semibold text-[var(--foreground)]">Expression</div>
                <div className="text-[var(--foreground-secondary)]">Explain</div>
              </div>
            </div>
            <div className="text-center space-y-3">
              <div className="w-16 h-16 bg-gradient-to-r from-pink-500 to-pink-600 rounded-full flex items-center justify-center mx-auto">
                <Trophy className="w-8 h-8 text-white" />
              </div>
              <div className="text-sm">
                <div className="font-semibold text-[var(--foreground)]">Application</div>
                <div className="text-[var(--foreground-secondary)]">Apply</div>
              </div>
            </div>
          </div>
          <div className="bg-gradient-to-r from-yellow-50 to-amber-50 rounded-xl p-6 border border-yellow-200">
            <div className="flex items-center justify-center space-x-3 mb-4">
              <span className="text-2xl">💡</span>
              <h4 className="font-semibold text-[var(--foreground)]">Pro Tip</h4>
            </div>
            <p className="text-[var(--foreground-secondary)] text-sm">
              Don&apos;t worry if you don&apos;t pass all levels on your first try! Our spaced repetition system will bring back challenging atoms at the perfect time for optimal learning.
            </p>
          </div>
        </div>
      )
    }
  ]

  const nextSlide = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(currentSlide + 1)
    }
  }

  const prevSlide = () => {
    if (currentSlide > 0) {
      setCurrentSlide(currentSlide - 1)
    }
  }

  return (
    <main className="h-screen bg-gradient-to-br from-[var(--background)] via-[var(--background-secondary)] to-[var(--primary-light)] text-[var(--foreground)] flex flex-col overflow-hidden">
      {/* Header */}
      <header className="px-6 py-4 border-b border-[var(--border)]/10 flex-shrink-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => router.push('/home')}
              className="p-2 rounded-lg hover:bg-[var(--accent)] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2"
              aria-label="Go back to home"
            >
              <ArrowLeft className="w-5 h-5 text-[var(--foreground-secondary)]" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-[var(--foreground)]">{slides[currentSlide].title}</h1>
              <p className="text-sm text-[var(--foreground-secondary)]">
                {slides[currentSlide].subtitle}
              </p>
            </div>
          </div>

          {/* Slide Navigation */}
          <div className="flex items-center space-x-4">
            {/* Slide Indicators */}
            <div className="flex items-center space-x-2">
              {slides.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentSlide(index)}
                  className={`w-2 h-2 rounded-full transition-all duration-200 ${
                    index === currentSlide
                      ? 'bg-[var(--primary)] w-6'
                      : 'bg-[var(--border)] hover:bg-[var(--primary)]/50'
                  }`}
                />
              ))}
            </div>

            {/* Navigation Buttons */}
            <div className="flex items-center space-x-2">
              <button
                onClick={prevSlide}
                disabled={currentSlide === 0}
                className="p-2 rounded-lg hover:bg-[var(--accent)] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              {currentSlide === slides.length - 1 ? (
                <button
                  onClick={handleStartReview}
                  disabled={loading || atomsCount === 0}
                  className="px-6 py-2.5 bg-gradient-to-r from-[var(--primary)] to-[var(--primary-dark)] text-white font-semibold rounded-lg hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Starting...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Begin Review Session</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  onClick={nextSlide}
                  className="p-2 rounded-lg hover:bg-[var(--accent)] transition-all duration-200"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content - Slide Display */}
      <section className="flex-1 px-6 py-8 flex items-center justify-center">
        <div className="max-w-6xl mx-auto w-full h-full flex items-center justify-center">
          {/* Error Message for No Atoms */}
          {atomsCount === 0 && currentSlide === slides.length - 1 && (
            <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-10">
              <p className="text-[var(--foreground-secondary)] text-sm bg-amber-50 border border-amber-200 rounded-lg p-3" role="status">
                No atoms available for review. Create some notes first to start your learning journey!
              </p>
            </div>
          )}

          {/* Current Slide Content */}
          <div className="w-full h-full flex items-center justify-center">
            {slides[currentSlide].content}
          </div>
        </div>
      </section>
    </main>
  )
}
