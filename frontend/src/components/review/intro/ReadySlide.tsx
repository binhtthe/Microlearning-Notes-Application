'use client'

import {
  Lightbulb,
  Star,
  Trophy,
  Brain,
  Target,
  Sparkles
} from 'lucide-react'

interface ReadySlideProps {
  atomsCount: number
  estimatedTime: number
  onStartReview: () => void
  isStarting: boolean
}

export default function ReadySlide({ atomsCount }: ReadySlideProps) {



  return (
    <div className="text-center space-y-6 animate-fade-in">
      {/* Progress Journey */}
      <div className="max-w-4xl mx-auto">
        <h2 className="text-2xl font-bold mb-6 bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
          Your Learning Journey
        </h2>

        <div className="relative">
          {/* Progress Line */}
          <div className="absolute top-7 left-0 right-0 h-1 bg-gray-200 rounded-full">
            <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full animate-progress-fill"></div>
          </div>

          <div className="grid grid-cols-3 gap-6 relative">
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
                <div className={`w-14 h-14 bg-gradient-to-r ${
                  level.color === 'purple' ? 'from-purple-400 to-purple-500' :
                  level.color === 'pink' ? 'from-pink-400 to-pink-500' :
                  'from-red-400 to-red-500'
                } rounded-full flex items-center justify-center mx-auto mb-3 hover:scale-110 transition-transform duration-300 shadow-lg`}>
                  <level.icon className="w-7 h-7 text-white" />
                </div>
                <h3 className="font-semibold text-base text-[var(--foreground)] mb-1">{level.title}</h3>
                <p className="text-sm text-[var(--foreground-secondary)]">{level.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
        <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl p-4 border border-purple-200 hover:scale-105 transition-transform duration-300">
          <div className="flex items-center space-x-3 mb-3">
            <Brain className="w-6 h-6 text-purple-600" />
            <h4 className="font-semibold text-base text-[var(--foreground)]">Adaptive Learning</h4>
          </div>
          <p className="text-[var(--foreground-secondary)] text-sm">
            AI-powered system adapts to your learning pace and brings back challenging concepts at optimal intervals.
          </p>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl p-4 border border-blue-200 hover:scale-105 transition-transform duration-300">
          <div className="flex items-center space-x-3 mb-3">
            <Target className="w-6 h-6 text-blue-600" />
            <h4 className="font-semibold text-base text-[var(--foreground)]">Spaced Repetition</h4>
          </div>
          <p className="text-[var(--foreground-secondary)] text-sm">
            Scientifically proven technique that maximizes retention and minimizes study time.
          </p>
        </div>
      </div>

      {/* Pro Tip */}
      <div className="max-w-2xl mx-auto">
        <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-xl p-5 border border-amber-200 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-yellow-200 rounded-full opacity-20 -translate-y-12 translate-x-12"></div>
          <div className="relative">
            <div className="flex items-center justify-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-gradient-to-r from-amber-400 to-yellow-500 rounded-full flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <h4 className="font-bold text-lg text-[var(--foreground)]">Pro Learning Tip</h4>
            </div>
            <p className="text-[var(--foreground-secondary)] text-sm text-center leading-relaxed">
              Don&apos;t worry if you don&apos;t master everything on the first try! Our intelligent system learns from your performance and will re-present challenging concepts at the perfect moment for optimal retention.
            </p>
          </div>
        </div>
      </div>



      {/* Error Message for No Atoms */}
      {atomsCount === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 max-w-sm mx-auto">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 bg-amber-100 rounded-full flex items-center justify-center">
              <Lightbulb className="w-3 h-3 text-amber-600" />
            </div>
            <p className="text-amber-800 text-xs font-medium">
              No atoms available. Create some notes first!
            </p>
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

        @keyframes progress-fill {
          from { width: 0%; }
          to { width: 100%; }
        }

        .animate-fade-in { animation: fade-in 0.6s ease-out; }
        .animate-slide-up { animation: slide-up 0.6s ease-out; }
        .animate-progress-fill { animation: progress-fill 2s ease-out; }
      `}</style>
    </div>
  )
}