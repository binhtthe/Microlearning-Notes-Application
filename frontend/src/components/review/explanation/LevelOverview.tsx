import { GraduationCap, Lightbulb, Star, Trophy, Lock, ArrowRight, LucideIcon } from 'lucide-react'

interface Level {
  number: number
  title: string
  subtitle: string
  icon: LucideIcon
  description: string
  color: string
  active: boolean
}

interface LevelOverviewProps {
  onBack: () => void
  onContinue: () => void
}

export default function LevelOverview({ onBack, onContinue }: LevelOverviewProps) {
  const levels: Level[] = [
    {
      number: 1,
      title: "Recognition",
      subtitle: "Basic Understanding",
      icon: Lightbulb,
      description: "Flashcard-style questions to test your memory",
      color: "from-purple-400 to-purple-500",
      active: true
    },
    {
      number: 2,
      title: "Expression",
      subtitle: "Intermediate Mastery",
      icon: Star,
      description: "Demonstrate understanding in your own words",
      color: "from-purple-500 to-pink-500",
      active: false
    },
    {
      number: 3,
      title: "Application",
      subtitle: "Expert Mastery",
      icon: Trophy,
      description: "Apply knowledge to practical scenarios",
      color: "from-pink-500 to-pink-600",
      active: false
    }
  ]

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <div className="inline-flex p-4 bg-gradient-to-r from-purple-500 to-purple-600 rounded-2xl shadow-lg">
          <GraduationCap className="w-12 h-12 text-white" />
        </div>
        <h1 className="text-3xl font-bold text-[var(--foreground)]">
          Three-Level Learning
        </h1>
        <p className="text-lg text-[var(--foreground-secondary)] max-w-lg mx-auto">
          Progressive mastery through recognition, expression, and application
        </p>
      </div>

      {/* Level Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
        {levels.map((level) => {
          const Icon = level.icon
          return (
            <div
              key={level.number}
              className={`relative bg-white/90 backdrop-blur-sm rounded-2xl p-6 border-2 shadow-lg transition-all duration-300 ${
                level.active 
                  ? 'border-blue-300 shadow-blue-100' 
                  : 'border-gray-200 opacity-60'
              }`}
            >
              {/* Level Badge */}
              <div className="absolute -top-3 -right-3">
                {level.active ? (
                  <div className="bg-emerald-500 text-white w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold">
                    <Star className="w-4 h-4" />
                  </div>
                ) : (
                  <div className="bg-gray-300 text-gray-600 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold">
                    <Lock className="w-4 h-4" />
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="text-center space-y-4">
                <div className={`inline-flex p-3 bg-gradient-to-r ${level.color} rounded-xl shadow-md`}>
                  <Icon className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[var(--foreground)] mb-1">
                    Level {level.number}: {level.title}
                  </h3>
                  <p className="text-sm font-medium text-[var(--primary)] mb-2">
                    {level.subtitle}
                  </p>
                  <p className="text-sm text-[var(--foreground-secondary)] leading-relaxed">
                    {level.description}
                  </p>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Current Focus */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-2xl p-6 border border-blue-200 max-w-2xl mx-auto">
        <div className="text-center space-y-4">
          <div className="inline-flex p-3 bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl">
            <Trophy className="w-6 h-6 text-white" />
          </div>
          <h3 className="text-lg font-bold text-[var(--foreground)]">
            Starting with Level 1: Recognition
          </h3>
          <p className="text-[var(--foreground-secondary)]">
            Master the basics first. Levels 2 and 3 will unlock as you progress through your review journey.
          </p>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={onBack}
          className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-3 px-6 rounded-xl transition-all duration-300"
        >
          Back
        </button>
        <button
          onClick={onContinue}
          className="bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white font-semibold py-3 px-6 rounded-xl transition-all duration-300 flex items-center space-x-2"
        >
          <span>Continue</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
