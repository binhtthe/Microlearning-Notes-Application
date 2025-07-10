'use client'

import { useState } from 'react'

import { ExtractedAtom } from '@/types/atom'
import {
  ReviewLevel,
  LevelResult,
  SelfEvaluationData,
  AtomReviewResult
} from '@/types/unifiedReviewSession'
import { reviewService } from '@/services/unifiedReviewService'
import { SingleAtomLevel1Session } from './explanation/StartSession'
import Level2ExpressionSession from './level2/Level2ExpressionSession'
import Level3ApplicationSession from './level3/Level3ApplicationSession'
import SelfEvaluationForm from './SelfEvaluationForm'
import AtomFailureChoice from './AtomFailureChoice'

interface AtomReviewFlowProps {
  atom: ExtractedAtom
  onAtomComplete: (result: AtomReviewResult) => void
  onGiveUp: (atomId: string, level: ReviewLevel) => void
  onBackToReview: () => void
  onFailureChoice: (choice: 'back_to_home' | 'continue_next_atom') => void
  atomIndex: number
  totalAtoms: number
  hasNextAtom: boolean
  sessionId?: string | null
}

export default function AtomReviewFlow({
  atom,
  onAtomComplete,
  onGiveUp,
  onBackToReview,
  onFailureChoice,
  atomIndex,
  totalAtoms,
  hasNextAtom,
  sessionId
}: AtomReviewFlowProps) {
  const [currentLevel, setCurrentLevel] = useState<ReviewLevel>((atom.reviewLevel as ReviewLevel) || 1)
  const [levelResults, setLevelResults] = useState<LevelResult[]>([])
  const [showSelfEvaluation, setShowSelfEvaluation] = useState(false)
  const [showFailureChoice, setShowFailureChoice] = useState(false)
  const [failedLevel, setFailedLevel] = useState<ReviewLevel>(1)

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
        // Completed all 3 levels - atom is mastered
        setShowSelfEvaluation(true)
      }
    } else {
      // Level failed - show user choice
      setFailedLevel(result.level)
      setShowFailureChoice(true)
    }
  }

  const handleFailureChoice = (choice: 'back_to_home' | 'continue_next_atom') => {
    setShowFailureChoice(false)
    onFailureChoice(choice)
  }

  const handleSelfEvaluationComplete = (evaluation: SelfEvaluationData) => {
    const atomResult: AtomReviewResult = {
      atomId: atom.atomId,
      levelResults,
      selfEvaluation: evaluation,
      finalStatus: evaluation.wantsEarlierReview ? 'needs-review' : 'mastered'
      // nextReviewDate removed - using priority-based system
    }
    onAtomComplete(atomResult)
  }

  if (showFailureChoice) {
    return (
      <AtomFailureChoice
        atom={atom}
        level={failedLevel}
        onChoice={handleFailureChoice}
        onBackToReview={onBackToReview}
        atomIndex={atomIndex}
        totalAtoms={totalAtoms}
        hasNextAtom={hasNextAtom}
      />
    )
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
