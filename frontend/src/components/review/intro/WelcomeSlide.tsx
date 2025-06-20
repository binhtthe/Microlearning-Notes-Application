import { Brain, Target, Zap, Clock, Sparkles } from 'lucide-react'

interface WelcomeSlideProps {
  atomsCount: number
}

export default function WelcomeSlide({ atomsCount }: WelcomeSlideProps) {
  return (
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
}
