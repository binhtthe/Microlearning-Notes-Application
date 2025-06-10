'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { 
  ArrowLeft, 
  Eye, 
  MessageSquare, 
  Target, 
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
import { reviewService } from '@/services/reviewService'
import { SingleAtomLevel1Session } from './explanation/StartSession'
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
  sessionId?: string | null
}

export default function AtomReviewFlow({
  atom,
  onAtomComplete,
  onGiveUp,
  onBackToReview,
  atomIndex,
  totalAtoms,
  sessionId
}: AtomReviewFlowProps) {
  const [currentLevel, setCurrentLevel] = useState<ReviewLevel>(1)
  const [levelResults, setLevelResults] = useState<LevelResult[]>([])
  const [showSelfEvaluation, setShowSelfEvaluation] = useState(false)

  const handleLevelComplete = async (result: LevelResult) => {
    const newResults = [...levelResults, result]
    setLevelResults(newResults)

    // Submit level result to backend if we have a session ID
    if (sessionId) {
      try {
        await reviewService.submitLevelResult(sessionId, atom.atomId, result.level, result)
        console.log('Level result submitted successfully')
      } catch (error) {
        console.error('Error submitting level result:', error)
        // Don't fail the UI if backend submission fails
      }
    }

    if (result.passed) {
      if (result.level < 3) {
        const nextLevel = (result.level + 1) as ReviewLevel
        setCurrentLevel(nextLevel)
      } else {
        setShowSelfEvaluation(true)
      }
    }
  }

  const handleSelfEvaluationComplete = (evaluation: SelfEvaluationData) => {
    const atomResult: AtomReviewResult = {
      atomId: atom.atomId,
      levelResults,
      selfEvaluation: evaluation,
      finalStatus: evaluation.wantsEarlierReview ? 'needs-review' : 'mastered',
      nextReviewDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    }
    onAtomComplete(atomResult)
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

  switch (currentLevel) {
    case 1:
      return (
        <SingleAtomLevel1Session
          atom={atom}
          onLevelComplete={handleLevelComplete}
          onGiveUp={() => onGiveUp(atom.atomId, currentLevel)}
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
          onGiveUp={() => onGiveUp(atom.atomId, currentLevel)}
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
          onGiveUp={() => onGiveUp(atom.atomId, currentLevel)}
          onBackToReview={onBackToReview}
          atomIndex={atomIndex}
          totalAtoms={totalAtoms}
        />
      )
    default:
      return null
  }
}
