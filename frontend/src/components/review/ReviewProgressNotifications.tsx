'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  CheckCircle,
  Star,
  Trophy,
  Crown,
  Sparkles,
  Target,
  Brain,
  Zap,
  TrendingUp
} from 'lucide-react'

interface ProgressNotification {
  id: string
  type: 'level_progress' | 'atom_completed' | 'session_milestone' | 'mastery_achieved'
  title: string
  message: string
  level?: number
  atomTitle?: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  bgColor: string
  borderColor: string
  autoClose?: boolean
  duration?: number
}

interface ReviewProgressNotificationsProps {
  notifications: ProgressNotification[]
  onRemove: (id: string) => void
}

export default function ReviewProgressNotifications({
  notifications,
  onRemove
}: ReviewProgressNotificationsProps) {
  return (
    <div className="fixed top-4 right-4 z-50 space-y-3 max-w-sm">
      {notifications.map((notification, index) => (
        <NotificationCard
          key={notification.id}
          notification={notification}
          index={index}
          onRemove={onRemove}
        />
      ))}
    </div>
  )
}

function NotificationCard({
  notification,
  index,
  onRemove
}: {
  notification: ProgressNotification
  index: number
  onRemove: (id: string) => void
}) {
  const [isVisible, setIsVisible] = useState(false)
  const [isRemoving, setIsRemoving] = useState(false)

  const handleRemove = useCallback(() => {
    setIsRemoving(true)
    setTimeout(() => {
      onRemove(notification.id)
    }, 300)
  }, [onRemove, notification.id])

  useEffect(() => {
    // Stagger the appearance of notifications
    const showTimer = setTimeout(() => {
      setIsVisible(true)
    }, index * 200)

    // Auto-remove if specified
    if (notification.autoClose !== false) {
      const removeTimer = setTimeout(() => {
        handleRemove()
      }, notification.duration || 5000)

      return () => {
        clearTimeout(showTimer)
        clearTimeout(removeTimer)
      }
    }

    return () => clearTimeout(showTimer)
  }, [index, notification.autoClose, notification.duration, handleRemove])

  const IconComponent = notification.icon

  return (
    <div
      className={`transform transition-all duration-300 ${
        isVisible && !isRemoving
          ? 'translate-x-0 opacity-100 scale-100'
          : isRemoving
          ? 'translate-x-full opacity-0 scale-95'
          : 'translate-x-full opacity-0 scale-95'
      }`}
      style={{ transitionDelay: isRemoving ? '0ms' : `${index * 100}ms` }}
    >
      <div className={`bg-white ${notification.borderColor} border-2 rounded-xl shadow-xl p-4 max-w-sm cursor-pointer hover:shadow-2xl transition-shadow`}>
        {/* Header */}
        <div className="flex items-start space-x-3 mb-3">
          <div className={`p-2 rounded-lg ${notification.bgColor} flex-shrink-0`}>
            <IconComponent className={`w-5 h-5 ${notification.color}`} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-gray-900 text-sm leading-tight">
              {notification.title}
            </h3>
            {notification.level && (
              <p className={`text-xs font-medium ${notification.color} mt-0.5`}>
                Level {notification.level} • {getLevelName(notification.level)}
              </p>
            )}
          </div>
          <button
            onClick={handleRemove}
            className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
          >
            ×
          </button>
        </div>

        {/* Message */}
        <p className="text-sm text-gray-700 mb-3 leading-relaxed">
          {notification.message}
        </p>

        {/* Progress Indicator for Level Progress */}
        {notification.type === 'level_progress' && notification.level && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Learning Progress</span>
              <span>{notification.level} of 3 levels</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5">
              <div 
                className={`bg-gradient-to-r ${getProgressGradient(notification.level)} h-1.5 rounded-full transition-all duration-500`}
                style={{ width: `${(notification.level / 3) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Mastery Badge */}
        {notification.type === 'mastery_achieved' && (
          <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-2 text-center">
            <div className="flex items-center justify-center space-x-1 mb-1">
              <Crown className="w-3 h-3 text-yellow-600" />
              <span className="text-xs font-bold text-yellow-800">Mastered!</span>
              <Sparkles className="w-3 h-3 text-yellow-500" />
            </div>
          </div>
        )}

        {/* Session Milestone */}
        {notification.type === 'session_milestone' && (
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-2 text-center">
            <div className="flex items-center justify-center space-x-1">
              <TrendingUp className="w-3 h-3 text-blue-600" />
              <span className="text-xs font-medium text-blue-800">Great Progress!</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Helper functions
function getLevelName(level: number): string {
  switch (level) {
    case 1: return 'Recognition'
    case 2: return 'Expression'
    case 3: return 'Application'
    default: return 'Review'
  }
}

function getProgressGradient(level: number): string {
  switch (level) {
    case 1: return 'from-blue-400 to-blue-600'
    case 2: return 'from-blue-400 via-purple-500 to-purple-600'
    case 3: return 'from-blue-400 via-purple-500 to-pink-600'
    default: return 'from-gray-400 to-gray-600'
  }
}

// Hook for managing review progress notifications
export function useReviewProgressNotifications() {
  const [notifications, setNotifications] = useState<ProgressNotification[]>([])

  const addNotification = (notification: Omit<ProgressNotification, 'id'>) => {
    const id = `${Date.now()}-${Math.random()}`
    setNotifications(prev => [...prev, { ...notification, id }])
  }

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
  }

  const clearAll = () => {
    setNotifications([])
  }

  // Predefined notification creators
  const showLevelUnlocked = (level: number, atomTitle: string) => {
    addNotification({
      type: 'level_progress',
      title: `🎯 Level ${level} Unlocked!`,
      message: `You can now review "${atomTitle}" at Level ${level}: ${getLevelName(level)}`,
      level,
      atomTitle,
      icon: level === 1 ? Target : level === 2 ? Star : Trophy,
      color: level === 1 ? 'text-blue-600' : level === 2 ? 'text-purple-600' : 'text-pink-600',
      bgColor: level === 1 ? 'bg-blue-100' : level === 2 ? 'bg-purple-100' : 'bg-pink-100',
      borderColor: level === 1 ? 'border-blue-200' : level === 2 ? 'border-purple-200' : 'border-pink-200'
    })
  }

  const showLevelCompleted = (level: number, atomTitle: string) => {
    addNotification({
      type: 'level_progress',
      title: `✅ Level ${level} Completed!`,
      message: `Excellent work! You've mastered Level ${level} for "${atomTitle}". ${level < 3 ? `Ready for Level ${level + 1}?` : 'You\'re ready for mastery!'}`,
      level,
      atomTitle,
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-100',
      borderColor: 'border-green-200'
    })
  }

  const showAtomMastered = (atomTitle: string) => {
    addNotification({
      type: 'mastery_achieved',
      title: `👑 Concept Mastered!`,
      message: `Congratulations! You've mastered "${atomTitle}" across all 3 levels. This concept will appear less frequently in reviews.`,
      atomTitle,
      icon: Crown,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-100',
      borderColor: 'border-yellow-200',
      duration: 7000
    })
  }

  const showSessionMilestone = (message: string, milestone: string) => {
    addNotification({
      type: 'session_milestone',
      title: `🚀 ${milestone}`,
      message,
      icon: Zap,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
      borderColor: 'border-blue-200'
    })
  }

  const showAtomFailed = (level: number, atomTitle: string) => {
    addNotification({
      type: 'level_progress',
      title: `⚡ Level ${level} Challenge`,
      message: `"${atomTitle}" needs more practice at Level ${level}. Don't worry - it will return in future sessions!`,
      level,
      atomTitle,
      icon: Brain,
      color: 'text-orange-600',
      bgColor: 'bg-orange-100',
      borderColor: 'border-orange-200'
    })
  }

  return {
    notifications,
    addNotification,
    removeNotification,
    clearAll,
    showLevelUnlocked,
    showLevelCompleted,
    showAtomMastered,
    showSessionMilestone,
    showAtomFailed,
    NotificationContainer: () => (
      <ReviewProgressNotifications
        notifications={notifications}
        onRemove={removeNotification}
      />
    )
  }
}
