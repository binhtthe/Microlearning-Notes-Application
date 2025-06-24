'use client'

import { useState } from 'react'
import {
  ArrowLeft,
  Home,
  ArrowRight,
  XCircle,
  AlertTriangle,
  Clock,
  Target
} from 'lucide-react'

import { ExtractedAtom } from '@/types/atom'

interface AtomFailureChoiceProps {
  atom: ExtractedAtom
  level: number // Which level failed (1, 2, or 3)
  onChoice: (choice: 'back_to_home' | 'continue_next_atom') => void
  onBackToReview: () => void
  atomIndex: number
  totalAtoms: number
  hasNextAtom: boolean
}

export default function AtomFailureChoice({
  atom,
  level,
  onChoice,
  onBackToReview,
  atomIndex,
  totalAtoms,
  hasNextAtom
}: AtomFailureChoiceProps) {
  const [selectedChoice, setSelectedChoice] = useState<'back_to_home' | 'continue_next_atom' | null>(null)

  const getLevelName = (level: number) => {
    switch (level) {
      case 1: return 'Recognition'
      case 2: return 'Expression'
      case 3: return 'Application'
      default: return 'Review'
    }
  }

  const getLevelColor = (level: number) => {
    switch (level) {
      case 1: return 'blue'
      case 2: return 'purple'
      case 3: return 'pink'
      default: return 'gray'
    }
  }

  const handleChoiceSelect = (choice: 'back_to_home' | 'continue_next_atom') => {
    setSelectedChoice(choice)
  }

  const handleConfirm = () => {
    if (selectedChoice) {
      onChoice(selectedChoice)
    }
  }

  const color = getLevelColor(level)

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-4">
          <button
            onClick={onBackToReview}
            className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-semibold text-[var(--foreground)]">
              Level {level}: {getLevelName(level)} - Atom {atomIndex + 1} of {totalAtoms}
            </h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              Review session paused - Your choice needed
            </p>
          </div>
        </div>
      </div>

      {/* Failure Notice */}
      <div className={`bg-red-50 border border-red-200 rounded-xl p-6 mb-8`}>
        <div className="flex items-start space-x-3">
          <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-1" />
          <div>
            <h3 className="font-semibold text-red-800 mb-2">
              Level {level} Review Not Completed
            </h3>
            <p className="text-red-700 text-sm mb-3">
              You weren't able to complete Level {level} for "{atom.title}" this time. 
              That's okay - learning takes time and practice!
            </p>
            <div className="bg-red-100 rounded-lg p-3 border border-red-200">
              <p className="text-xs text-red-600">
                💡 <strong>Remember:</strong> This atom will appear in future review sessions with adjusted priority 
                so you can try again when you're ready.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Choice Options */}
      <div className="space-y-6 mb-8">
        <h3 className="text-lg font-semibold text-[var(--foreground)] text-center">
          What would you like to do next?
        </h3>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Option 1: Back to Home */}
          <div
            onClick={() => handleChoiceSelect('back_to_home')}
            className={`cursor-pointer border-2 rounded-xl p-6 transition-all duration-200 ${
              selectedChoice === 'back_to_home'
                ? 'border-blue-500 bg-blue-50'
                : 'border-[var(--border)] hover:border-blue-300 hover:bg-blue-50/50'
            }`}
          >
            <div className="flex items-start space-x-4">
              <div className={`p-3 rounded-lg ${
                selectedChoice === 'back_to_home' ? 'bg-blue-500' : 'bg-gray-100'
              }`}>
                <Home className={`w-6 h-6 ${
                  selectedChoice === 'back_to_home' ? 'text-white' : 'text-gray-600'
                }`} />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-[var(--foreground)] mb-2">
                  Back to Home
                </h4>
                <p className="text-sm text-[var(--foreground-secondary)] mb-3">
                  End this review session and return to your dashboard. You can start a new session anytime.
                </p>
                <div className="flex items-center space-x-2 text-xs text-blue-600">
                  <Clock className="w-3 h-3" />
                  <span>Take a break and come back later</span>
                </div>
              </div>
            </div>
          </div>

          {/* Option 2: Continue Next Atom */}
          <div
            onClick={() => handleChoiceSelect('continue_next_atom')}
            className={`cursor-pointer border-2 rounded-xl p-6 transition-all duration-200 ${
              selectedChoice === 'continue_next_atom'
                ? 'border-green-500 bg-green-50'
                : hasNextAtom 
                  ? 'border-[var(--border)] hover:border-green-300 hover:bg-green-50/50'
                  : 'border-gray-200 bg-gray-50 cursor-not-allowed opacity-60'
            }`}
          >
            <div className="flex items-start space-x-4">
              <div className={`p-3 rounded-lg ${
                selectedChoice === 'continue_next_atom' ? 'bg-green-500' : 
                hasNextAtom ? 'bg-gray-100' : 'bg-gray-200'
              }`}>
                <ArrowRight className={`w-6 h-6 ${
                  selectedChoice === 'continue_next_atom' ? 'text-white' : 
                  hasNextAtom ? 'text-gray-600' : 'text-gray-400'
                }`} />
              </div>
              <div className="flex-1">
                <h4 className={`font-semibold mb-2 ${
                  hasNextAtom ? 'text-[var(--foreground)]' : 'text-gray-400'
                }`}>
                  Continue Next Atom
                </h4>
                <p className={`text-sm mb-3 ${
                  hasNextAtom ? 'text-[var(--foreground-secondary)]' : 'text-gray-400'
                }`}>
                  {hasNextAtom 
                    ? 'Move on to the next atom in your review session and keep the momentum going.'
                    : 'No more atoms available in this session.'
                  }
                </p>
                <div className={`flex items-center space-x-2 text-xs ${
                  hasNextAtom ? 'text-green-600' : 'text-gray-400'
                }`}>
                  <Target className="w-3 h-3" />
                  <span>
                    {hasNextAtom 
                      ? `${totalAtoms - atomIndex - 1} atoms remaining`
                      : 'Session complete'
                    }
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirm Button */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={handleConfirm}
          disabled={!selectedChoice}
          className="bg-gradient-to-r from-blue-500 to-green-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-lg hover:shadow-xl"
        >
          {selectedChoice === 'back_to_home' ? (
            <>
              <Home className="w-5 h-5" />
              <span>Go to Home</span>
            </>
          ) : selectedChoice === 'continue_next_atom' ? (
            <>
              <ArrowRight className="w-5 h-5" />
              <span>Continue Session</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-5 h-5" />
              <span>Select an Option</span>
            </>
          )}
        </button>
      </div>

      {/* Progress Indicator */}
      <div className="mt-8 max-w-md mx-auto">
        <div className="flex items-center justify-between text-sm text-[var(--foreground-secondary)] mb-2">
          <span>Session Progress</span>
          <span>{atomIndex + 1} of {totalAtoms}</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300" 
            style={{ width: `${((atomIndex + 1) / totalAtoms) * 100}%` }} 
          />
        </div>
      </div>
    </div>
  )
}
