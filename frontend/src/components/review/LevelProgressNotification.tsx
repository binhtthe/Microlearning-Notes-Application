'use client'

import { useEffect, useState } from 'react'
import {
  CheckCircle,
  Star,
  Trophy,
  Crown,
  ArrowRight,
  Sparkles,
  Target,
  Award
} from 'lucide-react'

interface LevelProgressNotificationProps {
  currentLevel: number
  atomTitle: string
  isVisible: boolean
  onClose: () => void
  progressType: 'level_unlocked' | 'level_completed' | 'mastery_achieved'
}

export default function LevelProgressNotification({
  currentLevel,
  atomTitle,
  isVisible,
  onClose,
  progressType
}: LevelProgressNotificationProps) {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (isVisible) {
      setShow(true)
      // Auto-close after 4 seconds
      const timer = setTimeout(() => {
        setShow(false)
        setTimeout(onClose, 300) // Wait for animation to complete
      }, 4000)
      return () => clearTimeout(timer)
    }
  }, [isVisible, onClose])

  const getLevelInfo = (level: number) => {
    switch (level) {
      case 1:
        return {
          name: 'Recognition',
          color: 'blue',
          icon: Target,
          description: 'Basic understanding and recall'
        }
      case 2:
        return {
          name: 'Expression',
          color: 'purple',
          icon: Star,
          description: 'Explain concepts in your own words'
        }
      case 3:
        return {
          name: 'Application',
          color: 'pink',
          icon: Trophy,
          description: 'Apply knowledge to real scenarios'
        }
      default:
        return {
          name: 'Mastery',
          color: 'yellow',
          icon: Crown,
          description: 'Complete understanding achieved'
        }
    }
  }

  const getProgressMessage = () => {
    const levelInfo = getLevelInfo(currentLevel)
    
    switch (progressType) {
      case 'level_unlocked':
        return {
          title: `🎯 Level ${currentLevel} Unlocked!`,
          subtitle: `${levelInfo.name} - ${levelInfo.description}`,
          message: `You can now review "${atomTitle}" at Level ${currentLevel}!`
        }
      case 'level_completed':
        return {
          title: `✅ Level ${currentLevel} Completed!`,
          subtitle: `${levelInfo.name} mastered`,
          message: `Great job completing Level ${currentLevel} for "${atomTitle}"!`
        }
      case 'mastery_achieved':
        return {
          title: `👑 Mastery Achieved!`,
          subtitle: `All levels completed`,
          message: `You've mastered "${atomTitle}" across all 3 levels!`
        }
    }
  }

  if (!isVisible) return null

  const levelInfo = getLevelInfo(currentLevel)
  const IconComponent = levelInfo.icon
  const progress = getProgressMessage()

  return (
    <div className={`fixed top-4 right-4 z-50 transition-all duration-300 ${
      show ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
    }`}>
      <div className={`bg-white border-2 border-${levelInfo.color}-200 rounded-xl shadow-xl p-6 max-w-sm`}>
        {/* Header */}
        <div className="flex items-start space-x-3 mb-4">
          <div className={`p-2 rounded-lg bg-${levelInfo.color}-100`}>
            <IconComponent className={`w-6 h-6 text-${levelInfo.color}-600`} />
          </div>
          <div className="flex-1">
            <h3 className="font-bold text-gray-900 text-sm">
              {progress.title}
            </h3>
            <p className={`text-xs text-${levelInfo.color}-600 font-medium`}>
              {progress.subtitle}
            </p>
          </div>
          <button
            onClick={() => setShow(false)}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            ×
          </button>
        </div>

        {/* Message */}
        <p className="text-sm text-gray-700 mb-4">
          {progress.message}
        </p>

        {/* Progress Indicator */}
        {progressType !== 'mastery_achieved' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Progress</span>
              <span>{currentLevel} of 3 levels</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className={`bg-gradient-to-r from-${levelInfo.color}-400 to-${levelInfo.color}-600 h-2 rounded-full transition-all duration-500`}
                style={{ width: `${(currentLevel / 3) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Mastery Badge */}
        {progressType === 'mastery_achieved' && (
          <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-3 text-center">
            <div className="flex items-center justify-center space-x-2 mb-1">
              <Crown className="w-4 h-4 text-yellow-600" />
              <span className="text-sm font-bold text-yellow-800">Concept Master</span>
              <Sparkles className="w-3 h-3 text-yellow-500" />
            </div>
            <p className="text-xs text-yellow-700">
              This concept is now mastered!
            </p>
          </div>
        )}

        {/* Next Steps */}
        {progressType === 'level_completed' && currentLevel < 3 && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
            <div className="flex items-center space-x-2 text-xs text-gray-600">
              <ArrowRight className="w-3 h-3" />
              <span>Next: Level {currentLevel + 1} - {getLevelInfo(currentLevel + 1).name}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Hook for managing level progress notifications
export function useLevelProgressNotifications() {
  const [notifications, setNotifications] = useState<Array<{
    id: string
    currentLevel: number
    atomTitle: string
    progressType: 'level_unlocked' | 'level_completed' | 'mastery_achieved'
  }>>([])

  const showNotification = (
    currentLevel: number,
    atomTitle: string,
    progressType: 'level_unlocked' | 'level_completed' | 'mastery_achieved'
  ) => {
    const id = `${Date.now()}-${Math.random()}`
    setNotifications(prev => [...prev, {
      id,
      currentLevel,
      atomTitle,
      progressType
    }])
  }

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
  }

  const NotificationContainer = () => (
    <div className="fixed top-4 right-4 z-50 space-y-2">
      {notifications.map((notification, index) => (
        <div
          key={notification.id}
          style={{ transform: `translateY(${index * 10}px)` }}
        >
          <LevelProgressNotification
            currentLevel={notification.currentLevel}
            atomTitle={notification.atomTitle}
            isVisible={true}
            onClose={() => removeNotification(notification.id)}
            progressType={notification.progressType}
          />
        </div>
      ))}
    </div>
  )

  return {
    showNotification,
    NotificationContainer
  }
}
