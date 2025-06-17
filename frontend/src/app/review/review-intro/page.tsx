'use client'

import { useState, useEffect, useCallback } from 'react'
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
  Zap,
  Clock,
  Eye,
  MessageSquare,
  Code,
  ArrowRight,
  Sparkles,
  User
} from 'lucide-react'

import { reviewService } from '@/services/reviewService'
import { getCurrentUserId } from '@/utils/auth'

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
      router.push('/review/atomDueReview')
    } catch (error) {
      console.error('Error navigating to review:', error)
      router.push('/review/atomDueReview')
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
      content: (
        <div className="text-center space-y-8 animate-fade-in">
          {/* Animated Brain Icon */}
          <div className="relative mx-auto w-40 h-40 mb-8">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-500 to-purple-600 rounded-full animate-spin-slow opacity-20"></div>
            <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center shadow-2xl animate-pulse-gentle">
              <Brain className="w-20 h-20 text-purple-600 animate-bounce-gentle" />
            </div>
            <div className="absolute -top-2 -right-2 w-6 h-6 bg-yellow-400 rounded-full flex items-center justify-center animate-ping">
              <Sparkles className="w-3 h-3 text-white" />
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              Transform Learning Into Mastery
            </h2>
            <p className="text-xl text-[var(--foreground-secondary)] max-w-3xl mx-auto leading-relaxed">
              Experience scientifically-designed spaced repetition that adapts to your learning pace and transforms passive reading into active knowledge mastery
            </p>
            
            {/* Statistics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-2xl mx-auto mt-8">
              <div className="bg-white/50 backdrop-blur-sm border border-purple-200 rounded-xl p-4 hover:scale-105 transition-transform duration-300">
                <div className="flex items-center space-x-3">
                  <Target className="w-8 h-8 text-purple-500" />
                  <div>
                    <div className="text-2xl font-bold text-purple-700">{atomsCount}</div>
                    <div className="text-sm text-purple-600">Atoms Ready</div>
                  </div>
                </div>
              </div>
              <div className="bg-white/50 backdrop-blur-sm border border-pink-200 rounded-xl p-4 hover:scale-105 transition-transform duration-300">
                <div className="flex items-center space-x-3">
                  <Zap className="w-8 h-8 text-pink-500" />
                  <div>
                    <div className="text-2xl font-bold text-pink-700">3</div>
                    <div className="text-sm text-pink-600">Learning Levels</div>
                  </div>
                </div>
              </div>
              <div className="bg-white/50 backdrop-blur-sm border border-purple-200 rounded-xl p-4 hover:scale-105 transition-transform duration-300">
                <div className="flex items-center space-x-3">
                  <Clock className="w-8 h-8 text-purple-500" />
                  <div>
                    <div className="text-2xl font-bold text-purple-700">~15</div>
                    <div className="text-sm text-purple-600">Min Session</div>
                  </div>
                </div>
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
      showProgress: true,
      progress: 33,
      content: (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center animate-slide-up">
          {/* Left: Instructions */}
          <div className="space-y-6">
            <div className="relative">
              <div className="absolute -inset-1 bg-gradient-to-r from-purple-400 to-purple-500 rounded-xl blur opacity-25 animate-pulse"></div>
              <div className="relative bg-gradient-to-r from-purple-400 to-purple-500 text-white p-5 rounded-xl">
                <div className="flex items-center space-x-3 mb-3">
                  <Eye className="w-5 h-5" />
                  <h4 className="font-semibold text-base">Recognition Challenge</h4>
                </div>
                <p className="text-purple-100 text-sm leading-relaxed">
                  &ldquo;Test your understanding with interactive questions: multiple choice, true/false, flashcards, and more!&rdquo;
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-semibold text-lg text-[var(--foreground)] flex items-center space-x-2">
                <Lightbulb className="w-4 h-4 text-yellow-500" />
                <span>5 Question Types:</span>
              </h4>
              <div className="space-y-2">
                {[
                  { icon: CheckCircle, text: "Multiple Choice - Select the best answer", delay: "0ms", color: "bg-blue-100 text-blue-600" },
                  { icon: Target, text: "True/False - Verify statements", delay: "200ms", color: "bg-green-100 text-green-600" },
                  { icon: MessageSquare, text: "Fill in Blanks - Complete sentences", delay: "400ms", color: "bg-orange-100 text-orange-600" },
                  { icon: Brain, text: "Flashcards - Quick recall practice", delay: "600ms", color: "bg-pink-100 text-pink-600" },
                  { icon: Star, text: "Matching - Connect related concepts", delay: "800ms", color: "bg-purple-100 text-purple-600" }
                ].map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center space-x-2 p-2.5 rounded-lg hover:bg-gray-50 transition-all duration-300 animate-slide-in"
                    style={{ animationDelay: item.delay }}
                  >
                    <div className={`w-7 h-7 ${item.color} rounded-full flex items-center justify-center`}>
                      <item.icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[var(--foreground-secondary)] text-sm">{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Interactive Demo */}
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-blue-400 to-purple-500 rounded-xl blur opacity-25 animate-pulse"></div>
            <div className="relative bg-white rounded-xl p-5 border border-gray-100 shadow-2xl overflow-hidden">
              <div className="space-y-4">
                <div className="text-center">
                  <div className="w-14 h-14 bg-gradient-to-r from-purple-100 to-purple-200 rounded-full flex items-center justify-center mx-auto animate-bounce-gentle">
                    <Lightbulb className="w-7 h-7 text-purple-600" />
                  </div>
                  <h5 className="font-bold text-base text-gray-900 mt-2">Interactive Question Demo</h5>
                </div>

                {/* Question Demo */}
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="mb-2">
                    <div className="flex items-center justify-between mb-1">
                      <h6 className="font-semibold text-gray-800 text-xs">What does the useState Hook do in React?</h6>
                      <span className="text-xs text-gray-500">1/5</span>
                    </div>
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">Multiple Choice</span>
                  </div>

                  <div className="space-y-1.5">
                    {[
                      { text: "Adds state to functional components", correct: true },
                      { text: "Handles HTTP requests", correct: false },
                      { text: "Manages CSS styling", correct: false },
                      { text: "Controls page routing", correct: false }
                    ].map((option, index) => (
                      <button
                        key={index}
                        className={`w-full text-left p-2 rounded-lg border transition-all duration-200 ${
                          option.correct
                            ? 'border-green-300 bg-green-50 text-green-800'
                            : 'border-gray-200 bg-white hover:border-purple-300 hover:bg-purple-50'
                        }`}
                      >
                        <div className="flex items-center space-x-2">
                          <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                            option.correct ? 'border-green-500 bg-green-500' : 'border-gray-300'
                          }`}>
                            {option.correct && <CheckCircle className="w-2 h-2 text-white" />}
                          </div>
                          <span className="text-xs">{option.text}</span>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded-lg">
                    <div className="flex items-center space-x-2 text-green-700 text-xs">
                      <CheckCircle className="w-3 h-3" />
                      <span className="font-medium">✨ Correct! useState adds state management.</span>
                    </div>
                  </div>
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="text-center p-1.5 bg-blue-50 rounded-lg">
                    <div className="text-sm font-bold text-blue-600">5</div>
                    <div className="text-xs text-blue-700">Questions</div>
                  </div>
                  <div className="text-center p-1.5 bg-green-50 rounded-lg">
                    <div className="text-sm font-bold text-green-600">2min</div>
                    <div className="text-xs text-green-700">Average</div>
                  </div>
                  <div className="text-center p-1.5 bg-purple-50 rounded-lg">
                    <div className="text-sm font-bold text-purple-600">85%</div>
                    <div className="text-xs text-purple-700">Pass Rate</div>
                  </div>
                </div>

                {/* Tips */}
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-2">
                  <div className="flex items-start space-x-2">
                    <div className="w-3 h-3 bg-yellow-400 rounded-full flex items-center justify-center mt-0.5">
                      <span className="text-white text-xs">💡</span>
                    </div>
                    <div>
                      <h6 className="font-semibold text-yellow-800 text-xs">Pro Tip</h6>
                      <p className="text-yellow-700 text-xs">Read each option carefully for best results.</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <span className="text-xs text-purple-600 font-semibold bg-purple-50 px-2 py-1 rounded-full">
                    Level 1: Recognition
                  </span>
                  <div className="flex items-center space-x-1">
                    <div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-pulse"></div>
                    <div className="w-1.5 h-1.5 bg-purple-300 rounded-full animate-pulse" style={{animationDelay: '0.2s'}}></div>
                    <div className="w-1.5 h-1.5 bg-purple-200 rounded-full animate-pulse" style={{animationDelay: '0.4s'}}></div>
                  </div>
                </div>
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
      showProgress: true,
      progress: 66,
      content: (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center animate-slide-up">
          {/* Left: Instructions */}
          <div className="space-y-8">
            <div className="relative">
              <div className="absolute -inset-1 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl blur opacity-25 animate-pulse"></div>
              <div className="relative bg-gradient-to-r from-purple-500 to-pink-500 text-white p-6 rounded-xl">
                <div className="flex items-center space-x-3 mb-4">
                  <MessageSquare className="w-6 h-6" />
                  <h4 className="font-semibold text-lg">Expression Challenge</h4>
                </div>
                <p className="text-purple-100 leading-relaxed">
                  &ldquo;Explain how useState works and why it&rsquo;s useful in your own words.&rdquo;
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-semibold text-xl text-[var(--foreground)] flex items-center space-x-2">
                <Star className="w-5 h-5 text-yellow-500" />
                <span>Your Turn:</span>
              </h4>
              <div className="space-y-3">
                {[
                  { icon: MessageSquare, text: "Explain in your own words", delay: "0ms" },
                  { icon: Brain, text: "AI evaluates your understanding", delay: "200ms" },
                  { icon: Target, text: "Receive personalized feedback", delay: "400ms" },
                  { icon: Sparkles, text: "Deepen your comprehension", delay: "600ms" }
                ].map((item, index) => (
                  <div 
                    key={index}
                    className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 transition-all duration-300 animate-slide-in"
                    style={{ animationDelay: item.delay }}
                  >
                    <div className="w-8 h-8 bg-gradient-to-r from-pink-100 to-pink-200 rounded-full flex items-center justify-center">
                      <item.icon className="w-4 h-4 text-pink-600" />
                    </div>
                    <span className="text-[var(--foreground-secondary)]">{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Interactive Demo */}
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-pink-400 to-purple-500 rounded-xl blur opacity-25 animate-pulse"></div>
            <div className="relative bg-white rounded-xl p-8 border border-gray-100 shadow-2xl">
              <div className="space-y-6">
                <div className="text-center">
                  <div className="w-20 h-20 bg-gradient-to-r from-pink-100 to-purple-200 rounded-full flex items-center justify-center mx-auto animate-bounce-gentle">
                    <User className="w-10 h-10 text-pink-600" />
                  </div>
                  <h5 className="font-bold text-xl text-gray-900 mt-4">Your Explanation</h5>
                </div>

                <div className="bg-gray-50 rounded-lg p-6">
                  <div className="flex items-center space-x-2 mb-3">
                    <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
                    <span className="text-xs text-gray-500 font-medium">Typing...</span>
                  </div>
                  
                  <div className="min-h-[100px] bg-white rounded border-2 border-dashed border-gray-200 p-4">
                    {!showTypingDemo ? (
                      <button
                        onClick={() => setShowTypingDemo(true)}
                        className="w-full h-full flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
                      >
                        <div className="text-center">
                          <MessageSquare className="w-8 h-8 mx-auto mb-2" />
                          <span className="text-sm">Click to see typing demo</span>
                        </div>
                      </button>
                    ) : (
                      <p className="text-gray-700 leading-relaxed">
                        {typedText}
                        <span className="inline-block w-0.5 h-5 bg-purple-500 ml-1 animate-blink"></span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                  <span className="text-xs text-pink-600 font-semibold bg-pink-50 px-3 py-1 rounded-full">
                    Level 2: Expression
                  </span>
                  <div className="flex items-center space-x-2 text-xs text-gray-500">
                    <Clock className="w-3 h-3" />
                    <span>AI Analysis in progress...</span>
                  </div>
                </div>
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
      showProgress: true,
      progress: 100,
      content: (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center animate-slide-up">
          {/* Left: Instructions */}
          <div className="space-y-8">
            <div className="relative">
              <div className="absolute -inset-1 bg-gradient-to-r from-pink-500 to-red-500 rounded-xl blur opacity-25 animate-pulse"></div>
              <div className="relative bg-gradient-to-r from-pink-500 to-red-500 text-white p-6 rounded-xl">
                <div className="flex items-center space-x-3 mb-4">
                  <Code className="w-6 h-6" />
                  <h4 className="font-semibold text-lg">Application Challenge</h4>
                </div>
                <p className="text-pink-100 leading-relaxed">
                  &ldquo;Build a counter component using useState. Show the increment and decrement functionality.&rdquo;
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-semibold text-xl text-[var(--foreground)] flex items-center space-x-2">
                <Trophy className="w-5 h-5 text-yellow-500" />
                <span>Master Level:</span>
              </h4>
              <div className="space-y-3">
                {[
                  { icon: Code, text: "Solve real-world problems", delay: "0ms" },
                  { icon: Target, text: "Apply knowledge practically", delay: "200ms" },
                  { icon: Brain, text: "Think like a developer", delay: "400ms" },
                  { icon: Trophy, text: "Achieve true mastery", delay: "600ms" }
                ].map((item, index) => (
                  <div 
                    key={index}
                    className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 transition-all duration-300 animate-slide-in"
                    style={{ animationDelay: item.delay }}
                  >
                    <div className="w-8 h-8 bg-gradient-to-r from-red-100 to-pink-200 rounded-full flex items-center justify-center">
                      <item.icon className="w-4 h-4 text-red-600" />
                    </div>
                    <span className="text-[var(--foreground-secondary)]">{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Code Demo */}
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-red-400 to-pink-500 rounded-xl blur opacity-25 animate-pulse"></div>
            <div className="relative bg-white rounded-xl p-8 border border-gray-100 shadow-2xl">
              <div className="space-y-6">
                <div className="text-center">
                  <div className="w-20 h-20 bg-gradient-to-r from-red-100 to-pink-200 rounded-full flex items-center justify-center mx-auto animate-bounce-gentle">
                    <Trophy className="w-10 h-10 text-red-600" />
                  </div>
                  <h5 className="font-bold text-xl text-gray-900 mt-4">Code Challenge</h5>
                </div>

                <div className="bg-gray-900 rounded-lg overflow-hidden">
                  <div className="bg-gray-800 px-4 py-2 flex items-center space-x-2">
                    <div className="w-3 h-3 bg-red-400 rounded-full"></div>
                    <div className="w-3 h-3 bg-yellow-400 rounded-full"></div>
                    <div className="w-3 h-3 bg-green-400 rounded-full"></div>
                    <span className="text-gray-400 text-xs ml-2">Counter.jsx</span>
                  </div>
                  <div className="p-6">
                    <pre className="text-sm">
                      <code className="text-green-400">
                        <span className="text-blue-400">const</span> <span className="text-yellow-300">[count, setCount]</span> = <span className="text-purple-400">useState</span>(<span className="text-orange-400">0</span>)
                      </code>
                    </pre>
                    <pre className="text-sm mt-2">
                      <code className="text-gray-300">
                        <span className="text-gray-500">{/* Your solution here... */}</span>
                      </code>
                    </pre>
                  </div>
                </div>

                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="flex items-center space-x-2 mb-2">
                    <Sparkles className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-semibold text-blue-800">Live Preview</span>
                  </div>
                  <div className="bg-white rounded border p-4 text-center">
                    <div className="text-2xl font-bold text-gray-800 mb-3">Counter: 5</div>
                    <div className="space-x-2">
                      <button className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition-colors">
                        -
                      </button>
                      <button className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 transition-colors">
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                  <span className="text-xs text-red-600 font-semibold bg-red-50 px-3 py-1 rounded-full">
                    Level 3: Application
                  </span>
                  <div className="flex items-center space-x-1">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span className="text-xs text-green-600">Solution Verified</span>
                  </div>
                </div>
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
      showProgress: false,
      content: (
        <div className="text-center space-y-12 animate-fade-in">
          {/* Progress Journey */}
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold mb-8 bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              Your Learning Journey
            </h2>
            
            <div className="relative">
              {/* Progress Line */}
              <div className="absolute top-8 left-0 right-0 h-1 bg-gray-200 rounded-full">
                <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full animate-progress-fill"></div>
              </div>
              
              <div className="grid grid-cols-3 gap-8 relative">
                {[
                  { icon: Lightbulb, title: "Recognition", desc: "Remember key concepts", color: "purple", delay: "0ms" },
                  { icon: Star, title: "Expression", desc: "Explain in your words", color: "pink", delay: "200ms" },
                  { icon: Trophy, title: "Application", desc: "Apply practically", color: "red", delay: "400ms" }
                ].map((level, index) => (
                  <div 
                    key={index} 
                    className="text-center animate-slide-up" 
                    style={{ animationDelay: level.delay }}
                  >
                    <div className={`w-16 h-16 bg-gradient-to-r from-${level.color}-400 to-${level.color}-500 rounded-full flex items-center justify-center mx-auto mb-4 hover:scale-110 transition-transform duration-300 shadow-lg`}>
                      <level.icon className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="font-bold text-lg text-[var(--foreground)] mb-2">{level.title}</h3>
                    <p className="text-sm text-[var(--foreground-secondary)]">{level.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl p-6 border border-purple-200 hover:scale-105 transition-transform duration-300">
              <div className="flex items-center space-x-3 mb-4">
                <Brain className="w-8 h-8 text-purple-600" />
                <h4 className="font-semibold text-[var(--foreground)]">Adaptive Learning</h4>
              </div>
              <p className="text-[var(--foreground-secondary)] text-sm">
                AI-powered system adapts to your learning pace and brings back challenging concepts at optimal intervals.
              </p>
            </div>
            
            <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl p-6 border border-blue-200 hover:scale-105 transition-transform duration-300">
              <div className="flex items-center space-x-3 mb-4">
                <Target className="w-8 h-8 text-blue-600" />
                <h4 className="font-semibold text-[var(--foreground)]">Spaced Repetition</h4>
              </div>
              <p className="text-[var(--foreground-secondary)] text-sm">
                Scientifically proven technique that maximizes retention and minimizes study time.
              </p>
            </div>
          </div>

          {/* Pro Tip */}
          <div className="max-w-3xl mx-auto">
            <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-xl p-8 border border-amber-200 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-200 rounded-full opacity-20 -translate-y-16 translate-x-16"></div>
              <div className="relative">
                <div className="flex items-center justify-center space-x-3 mb-6">
                  <div className="w-12 h-12 bg-gradient-to-r from-amber-400 to-yellow-500 rounded-full flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-white" />
                  </div>
                  <h4 className="font-bold text-xl text-[var(--foreground)]">Pro Learning Tip</h4>
                </div>
                <p className="text-[var(--foreground-secondary)] leading-relaxed text-center">
                  Don&rsquo;t worry if you don&rsquo;t master everything on the first try! Our intelligent system learns from your performance and will re-present challenging concepts at the perfect moment for optimal retention.
                </p>
              </div>
            </div>
          </div>

          {/* Keyboard Shortcuts Hint */}
          <div className="bg-white/50 backdrop-blur-sm border border-gray-200 rounded-lg p-4 max-w-md mx-auto">
            <div className="flex items-center justify-center space-x-4 text-sm text-gray-600">
              <div className="flex items-center space-x-1">
                <kbd className="px-2 py-1 bg-gray-100 rounded text-xs">←</kbd>
                <kbd className="px-2 py-1 bg-gray-100 rounded text-xs">→</kbd>
                <span>Navigate</span>
              </div>
              <div className="w-px h-4 bg-gray-300"></div>
              <div className="flex items-center space-x-1">
                <kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Enter</kbd>
                <span>Continue</span>
              </div>
            </div>
          </div>
        </div>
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
