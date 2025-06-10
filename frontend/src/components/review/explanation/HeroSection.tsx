'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Lightbulb,
  Star,
  Trophy,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  RotateCcw
} from 'lucide-react'

import { ExtractedAtom } from '@/types/atom'
import { 
  ReviewLevel, 
  AtomReviewState, 
  LevelResult, 
  SelfEvaluationData,
  AtomReviewResult 
} from '@/types/reviewSession'
import { SingleAtomLevel1Session } from './Level1FlashcardSession'
import Level2ExpressionSession from './Level2ExpressionSession'
import Level3ApplicationSession from './Level3ApplicationSession'
import SelfEvaluationForm from './SelfEvaluationForm'

interface AtomReviewFlowProps {
  atom: ExtractedAtom
  onAtomComplete: (result: AtomReviewResult) => void
  onGiveUp: (atomId: string, level: ReviewLevel) => void
  onBackToReview: () => void
  atomIndex: number
  totalAtoms: number
}

export default function AtomReviewFlow({
  atom,
  onAtomComplete,
  onGiveUp,
  onBackToReview,
  atomIndex,
  totalAtoms
}: AtomReviewFlowProps) {
  const router = useRouter()
  const [currentLevel, setCurrentLevel] = useState<ReviewLevel>(1)
  const [atomState, setAtomState] = useState<AtomReviewState>({
    atomId: atom.atomId,
    currentLevel: 1,
    level1Status: 'active',
    level2Status: 'locked',
    level3Status: 'locked',
    attempts: { level1: 0, level2: 0, level3: 0 },
    startTime: new Date().toISOString()
  })
  const [levelResults, setLevelResults] = useState<LevelResult[]>([])
  const [showSelfEvaluation, setShowSelfEvaluation] = useState(false)
  const [showAtomPreview, setShowAtomPreview] = useState(true)

  const getLevelIcon = (level: ReviewLevel) => {
    switch (level) {
      case 1: return Lightbulb
      case 2: return Star
      case 3: return Trophy
    }
  }

  const getLevelTitle = (level: ReviewLevel) => {
    switch (level) {
      case 1: return 'Recognition'
      case 2: return 'Expression'
      case 3: return 'Application'
    }
  }

  const getLevelColor = (level: ReviewLevel) => {
    switch (level) {
      case 1: return 'from-purple-400 to-purple-500'
      case 2: return 'from-purple-500 to-pink-500'
      case 3: return 'from-pink-500 to-pink-600'
    }
  }

  const handleStartLevel = () => {
    setShowAtomPreview(false)
  }

  const handleLevelComplete = (result: LevelResult) => {
    const newResults = [...levelResults, result]
    setLevelResults(newResults)

    // Update atom state
    const newAtomState = { ...atomState }
    newAtomState.attempts[`level${result.level}` as keyof typeof newAtomState.attempts]++

    if (result.passed) {
      // Mark current level as completed
      newAtomState[`level${result.level}Status` as keyof AtomReviewState] = 'completed'
      
      // Unlock next level or show self-evaluation
      if (result.level < 3) {
        const nextLevel = (result.level + 1) as ReviewLevel
        newAtomState[`level${nextLevel}Status` as keyof AtomReviewState] = 'active'
        newAtomState.currentLevel = nextLevel
        setCurrentLevel(nextLevel)
      } else {
        // All levels completed, show self-evaluation
        setShowSelfEvaluation(true)
      }
    } else {
      // Mark current level as failed
      newAtomState[`level${result.level}Status` as keyof AtomReviewState] = 'failed'
    }

    setAtomState(newAtomState)
  }

  const handleGiveUp = () => {
    onGiveUp(atom.atomId, currentLevel)
  }

  const handleSelfEvaluationComplete = (evaluation: SelfEvaluationData) => {
    const atomResult: AtomReviewResult = {
      atomId: atom.atomId,
      levelResults,
      selfEvaluation: evaluation,
      finalStatus: evaluation.wantsEarlierReview ? 'needs-review' : 'mastered',
      nextReviewDate: calculateNextReviewDate(levelResults, evaluation)
    }

    onAtomComplete(atomResult)
  }

  const calculateNextReviewDate = (results: LevelResult[], evaluation: SelfEvaluationData): string => {
    // Simple calculation - in production this would use spaced repetition algorithm
    const now = new Date()
    let daysToAdd = 7 // Default 7 days for mastered

    if (evaluation.wantsEarlierReview || evaluation.overallConfidence < 4) {
      daysToAdd = 1 // Review tomorrow
    } else if (evaluation.overallConfidence === 5 && results.every(r => r.score >= 0.9)) {
      daysToAdd = 14 // Review in 2 weeks
    }

    now.setDate(now.getDate() + daysToAdd)
    return now.toISOString()
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'failed': return <XCircle className="w-4 h-4 text-red-500" />
      case 'active': return <Clock className="w-4 h-4 text-blue-500" />
      default: return <div className="w-4 h-4 rounded-full bg-gray-300" />
    }
  }

  if (showSelfEvaluation) {
    return (
      <SelfEvaluationForm
        atom={atom}
        levelResults={levelResults}
        onComplete={handleSelfEvaluationComplete}
        onBackToReview={onBackToReview}
      />
    )
  }

  if (showAtomPreview) {
    const IconComponent = getLevelIcon(1)
    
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
                Atom {atomIndex + 1} of {totalAtoms}
              </h1>
              <p className="text-sm text-[var(--foreground-secondary)]">
                Ready to start Level 1: Recognition
              </p>
            </div>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center space-x-4 mb-8">
          {[1, 2, 3].map((level) => {
            const status = atomState[`level${level}Status` as keyof AtomReviewState] as string
            const IconComp = getLevelIcon(level as ReviewLevel)
            
            return (
              <div key={level} className="flex items-center space-x-2">
                <div className={`p-2 rounded-lg ${level === 1 ? 'bg-blue-100' : 'bg-gray-100'}`}>
                  <IconComp className={`w-4 h-4 ${level === 1 ? 'text-blue-600' : 'text-gray-400'}`} />
                </div>
                <span className={`text-sm ${level === 1 ? 'text-blue-600 font-medium' : 'text-gray-400'}`}>
                  Level {level}
                </span>
                {getStatusIcon(status)}
                {level < 3 && <div className="w-8 h-px bg-gray-300" />}
              </div>
            )
          })}
        </div>

        {/* Atom Preview */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 mb-8">
          <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4">
            {atom.title}
          </h2>
          <div className="prose prose-sm max-w-none text-[var(--foreground-secondary)]">
            <p>{atom.content}</p>
          </div>
          
          {atom.tags && atom.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {atom.tags.map((tag, index) => (
                <span
                  key={index}
                  className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-md"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Start Level Button */}
        <div className="text-center space-y-4">
          <button
            onClick={handleStartLevel}
            className={`bg-gradient-to-r ${getLevelColor(1)} text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center space-x-3 mx-auto text-lg shadow-lg hover:shadow-xl`}
          >
            <IconComponent className="w-5 h-5" />
            <span>Start Level 1: Recognition</span>
          </button>
          
          <button
            onClick={handleGiveUp}
            className="text-sm text-[var(--foreground-secondary)] hover:text-red-500 transition-colors flex items-center space-x-1 mx-auto"
          >
            <RotateCcw className="w-3 h-3" />
            <span>I don't remember this - reschedule for later</span>
          </button>
        </div>
      </div>
    )
  }

  // Render current level
  switch (currentLevel) {
    case 1:
      return (
        <SingleAtomLevel1Session
          atom={atom}
          onLevelComplete={handleLevelComplete}
          onGiveUp={handleGiveUp}
          onBackToReview={onBackToReview}
          atomIndex={atomIndex}
          totalAtoms={totalAtoms}
        />
      )
    case 2:
      return (
        <Level2ExpressionSession
          atom={atom}
          onLevelComplete={handleLevelComplete}
          onGiveUp={handleGiveUp}
          onBackToReview={onBackToReview}
          atomIndex={atomIndex}
          totalAtoms={totalAtoms}
        />
      )
    case 3:
      return (
        <Level3ApplicationSession
          atom={atom}
          onLevelComplete={handleLevelComplete}
          onGiveUp={handleGiveUp}
          onBackToReview={onBackToReview}
          atomIndex={atomIndex}
          totalAtoms={totalAtoms}
        />
      )
    default:
      return null
  }
}
