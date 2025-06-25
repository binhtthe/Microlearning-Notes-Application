'use client'

import {
  CheckCircle,
  Circle,
  Star,
  Trophy,
  Crown,
  Target,
  Lock,
  Clock,
  Sparkles
} from 'lucide-react'

interface ThreeLevelProgressTrackerProps {
  currentLevel: number
  completedLevels: number[]
  atomTitle: string
  className?: string
  showDetails?: boolean
}

export default function ThreeLevelProgressTracker({
  currentLevel,
  completedLevels,
  atomTitle,
  className = '',
  showDetails = true
}: ThreeLevelProgressTrackerProps) {
  const levels = [
    {
      level: 1,
      name: 'Recognition',
      shortName: 'Level 1',
      description: 'Basic understanding and recall',
      icon: Target,
      color: 'blue',
      bgColor: 'bg-blue-50',
      borderColor: 'border-blue-200',
      textColor: 'text-blue-800',
      iconColor: 'text-blue-600'
    },
    {
      level: 2,
      name: 'Expression',
      shortName: 'Level 2',
      description: 'Explain concepts in your own words',
      icon: Star,
      color: 'purple',
      bgColor: 'bg-purple-50',
      borderColor: 'border-purple-200',
      textColor: 'text-purple-800',
      iconColor: 'text-purple-600'
    },
    {
      level: 3,
      name: 'Application',
      shortName: 'Level 3',
      description: 'Apply knowledge to real scenarios',
      icon: Trophy,
      color: 'pink',
      bgColor: 'bg-pink-50',
      borderColor: 'border-pink-200',
      textColor: 'text-pink-800',
      iconColor: 'text-pink-600'
    }
  ]

  const getStatusIcon = (level: number) => {
    if (completedLevels.includes(level)) {
      return CheckCircle
    } else if (level === currentLevel) {
      return Circle
    } else if (level < currentLevel) {
      return CheckCircle
    } else {
      return Lock
    }
  }

  const getStatusColor = (level: number) => {
    if (completedLevels.includes(level)) {
      return 'text-green-500'
    } else if (level === currentLevel) {
      return levels[level - 1].iconColor
    } else if (level < currentLevel) {
      return 'text-green-500'
    } else {
      return 'text-gray-400'
    }
  }

  const getStatusText = (level: number) => {
    if (completedLevels.includes(level)) {
      return 'Completed'
    } else if (level === currentLevel) {
      return 'Current'
    } else if (level < currentLevel) {
      return 'Completed'
    } else {
      return 'Locked'
    }
  }

  const allLevelsCompleted = completedLevels.length === 3

  return (
    <div className={`${className}`}>
      {/* Header */}
      {showDetails && (
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
            Learning Progress: {atomTitle}
          </h3>
          <p className="text-sm text-[var(--foreground-secondary)]">
            {allLevelsCompleted 
              ? '🎉 Mastery achieved! You\'ve completed all 3 levels.'
              : `Currently on ${levels[currentLevel - 1]?.name || 'Level ' + currentLevel}`
            }
          </p>
        </div>
      )}

      {/* Progress Steps */}
      <div className="space-y-4">
        {levels.map((levelInfo, index) => {
          const StatusIcon = getStatusIcon(levelInfo.level)
          const LevelIcon = levelInfo.icon
          const isCompleted = completedLevels.includes(levelInfo.level)
          const isCurrent = levelInfo.level === currentLevel
          const isLocked = levelInfo.level > currentLevel && !isCompleted

          return (
            <div
              key={levelInfo.level}
              className={`relative flex items-center space-x-4 p-4 rounded-xl border-2 transition-all duration-200 ${
                isCompleted
                  ? 'bg-green-50 border-green-200'
                  : isCurrent
                  ? `${levelInfo.bgColor} ${levelInfo.borderColor}`
                  : isLocked
                  ? 'bg-gray-50 border-gray-200'
                  : 'bg-white border-gray-200'
              }`}
            >
              {/* Connection Line */}
              {index < levels.length - 1 && (
                <div className={`absolute left-8 top-16 w-0.5 h-8 ${
                  completedLevels.includes(levelInfo.level) || currentLevel > levelInfo.level
                    ? 'bg-green-300'
                    : 'bg-gray-300'
                }`} />
              )}

              {/* Status Icon */}
              <div className={`relative z-10 p-2 rounded-full ${
                isCompleted
                  ? 'bg-green-100'
                  : isCurrent
                  ? 'bg-white'
                  : 'bg-gray-100'
              }`}>
                <StatusIcon className={`w-6 h-6 ${getStatusColor(levelInfo.level)}`} />
              </div>

              {/* Level Icon */}
              <div className={`p-3 rounded-lg ${
                isCompleted
                  ? 'bg-green-100'
                  : isCurrent
                  ? 'bg-white'
                  : isLocked
                  ? 'bg-gray-100'
                  : 'bg-white'
              }`}>
                <LevelIcon className={`w-6 h-6 ${
                  isCompleted
                    ? 'text-green-600'
                    : isCurrent
                    ? levelInfo.iconColor
                    : isLocked
                    ? 'text-gray-400'
                    : levelInfo.iconColor
                }`} />
              </div>

              {/* Level Info */}
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-1">
                  <h4 className={`font-semibold ${
                    isCompleted
                      ? 'text-green-800'
                      : isCurrent
                      ? levelInfo.textColor
                      : isLocked
                      ? 'text-gray-500'
                      : levelInfo.textColor
                  }`}>
                    {levelInfo.name}
                  </h4>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                    isCompleted
                      ? 'bg-green-100 text-green-700'
                      : isCurrent
                      ? `bg-${levelInfo.color}-100 text-${levelInfo.color}-700`
                      : 'bg-gray-100 text-gray-500'
                  }`}>
                    {getStatusText(levelInfo.level)}
                  </span>
                </div>
                <p className={`text-sm ${
                  isCompleted
                    ? 'text-green-600'
                    : isCurrent
                    ? levelInfo.textColor.replace('800', '600')
                    : isLocked
                    ? 'text-gray-400'
                    : levelInfo.textColor.replace('800', '600')
                }`}>
                  {levelInfo.description}
                </p>
              </div>

              {/* Current Indicator */}
              {isCurrent && !isCompleted && (
                <div className="flex items-center space-x-1">
                  <Clock className={`w-4 h-4 ${levelInfo.iconColor}`} />
                  <span className={`text-xs font-medium ${levelInfo.textColor}`}>
                    In Progress
                  </span>
                </div>
              )}

              {/* Completed Indicator */}
              {isCompleted && (
                <div className="flex items-center space-x-1">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span className="text-xs font-medium text-green-700">
                    Complete
                  </span>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Mastery Badge */}
      {allLevelsCompleted && (
        <div className="mt-6 p-4 bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-xl text-center">
          <div className="flex items-center justify-center space-x-2 mb-2">
            <Crown className="w-6 h-6 text-yellow-600" />
            <span className="font-bold text-yellow-800">Concept Mastered!</span>
            <Sparkles className="w-5 h-5 text-yellow-500" />
          </div>
          <p className="text-sm text-yellow-700">
            You&apos;ve successfully completed all 3 levels for this concept.
            It will now appear less frequently in your reviews.
          </p>
        </div>
      )}

      {/* Progress Summary */}
      {showDetails && !allLevelsCompleted && (
        <div className="mt-6 p-4 bg-gray-50 rounded-xl">
          <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
            <span>Overall Progress</span>
            <span>{completedLevels.length} of 3 levels completed</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${(completedLevels.length / 3) * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
