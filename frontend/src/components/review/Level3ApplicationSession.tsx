'use client'

import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  Trophy,
  Clock,
  CheckCircle,
  XCircle,
  RotateCcw,
  Send,
  Lightbulb,
  AlertCircle,
  Award
} from 'lucide-react'

import { ExtractedAtom } from '@/types/atom'
import { LevelResult } from '@/types/reviewSession'

interface Level3ApplicationSessionProps {
  atom: ExtractedAtom
  onLevelComplete: (result: LevelResult) => void
  onGiveUp: () => void
  onBackToReview: () => void
  atomIndex: number
  totalAtoms: number
}

export default function Level3ApplicationSession({
  atom,
  onLevelComplete,
  onGiveUp,
  onBackToReview,
  atomIndex,
  totalAtoms
}: Level3ApplicationSessionProps) {
  const [userResponse, setUserResponse] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showFeedback, setShowFeedback] = useState(false)
  const [evaluation, setEvaluation] = useState<{
    score: number
    feedback: string
    criteriaScores: { criteria: string; score: number; maxScore: number }[]
    passed: boolean
  } | null>(null)
  const [startTime] = useState(Date.now())
  const [attempts, setAttempts] = useState(1)

  const generateScenario = (atom: ExtractedAtom): { scenario: string; question: string } => {
    // Generate a real-world scenario based on the atom content
    return {
      scenario: `You are working on a project where you need to apply the concept of "${atom.title}". Your team is facing a challenge that requires practical application of this knowledge.`,
      question: `How would you apply "${atom.title}" to solve this problem? Provide a specific, actionable solution with examples.`
    }
  }

  const evaluateResponse = async (response: string): Promise<{
    score: number
    feedback: string
    criteriaScores: { criteria: string; score: number; maxScore: number }[]
    passed: boolean
  }> => {
    // Simulate AI evaluation - in production this would call an AI service
    await new Promise(resolve => setTimeout(resolve, 2500))

    const responseLength = response.trim().length
    const hasSpecificExamples = response.toLowerCase().includes('example') || response.toLowerCase().includes('for instance')
    const hasActionableSteps = response.toLowerCase().includes('step') || response.toLowerCase().includes('first') || response.toLowerCase().includes('then')
    
    // Evaluate against criteria
    const criteria = [
      { criteria: 'Understanding of concept', maxScore: 25 },
      { criteria: 'Practical application', maxScore: 25 },
      { criteria: 'Specific examples', maxScore: 25 },
      { criteria: 'Actionable solution', maxScore: 25 }
    ]

    const criteriaScores = criteria.map(criterion => {
      let score = Math.floor(Math.random() * 15) + 10 // Base score 10-25
      
      // Adjust based on response quality
      if (responseLength > 150) score += 5
      if (hasSpecificExamples && criterion.criteria.includes('examples')) score += 10
      if (hasActionableSteps && criterion.criteria.includes('Actionable')) score += 10
      
      return {
        ...criterion,
        score: Math.min(score, criterion.maxScore)
      }
    })

    const totalScore = criteriaScores.reduce((sum, c) => sum + c.score, 0)
    const maxTotalScore = criteriaScores.reduce((sum, c) => sum + c.maxScore, 0)
    const normalizedScore = totalScore / maxTotalScore
    
    const passed = normalizedScore >= 0.8

    return {
      score: normalizedScore,
      passed,
      criteriaScores,
      feedback: passed 
        ? "Excellent application! You've demonstrated a strong understanding of how to use this concept in practice."
        : "Good effort, but your solution could be more specific and actionable. Try to include more concrete examples and step-by-step approaches."
    }
  }

  const handleSubmit = async () => {
    if (!userResponse.trim()) return

    setIsSubmitting(true)
    try {
      const evalResult = await evaluateResponse(userResponse)
      setEvaluation(evalResult)
      setShowFeedback(true)
    } catch (error) {
      console.error('Error evaluating response:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleContinue = () => {
    if (!evaluation) return

    const timeSpent = Math.round((Date.now() - startTime) / 1000)
    const result: LevelResult = {
      level: 3,
      score: evaluation.score,
      timeSpent,
      attempts,
      passed: evaluation.passed,
      gaveUp: false
    }

    onLevelComplete(result)
  }

  const handleRetry = () => {
    setUserResponse('')
    setShowFeedback(false)
    setEvaluation(null)
    setAttempts(prev => prev + 1)
  }

  const handleGiveUp = () => {
    const timeSpent = Math.round((Date.now() - startTime) / 1000)
    const result: LevelResult = {
      level: 3,
      score: 0,
      timeSpent,
      attempts,
      passed: false,
      gaveUp: true
    }

    onLevelComplete(result)
  }

  const scenario = generateScenario(atom)

  if (showFeedback && evaluation) {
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
                Level 3: Application - Atom {atomIndex + 1} of {totalAtoms}
              </h1>
              <p className="text-sm text-[var(--foreground-secondary)]">
                Attempt {attempts} - Evaluation Complete
              </p>
            </div>
          </div>
        </div>

        {/* Evaluation Results */}
        <div className="space-y-6">
          {/* Overall Score */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
            <div className="flex items-center space-x-4 mb-4">
              {evaluation.passed ? (
                <Award className="w-8 h-8 text-pink-500" />
              ) : (
                <Trophy className="w-8 h-8 text-purple-500" />
              )}
              <div>
                <h3 className="text-lg font-semibold text-[var(--foreground)]">
                  {evaluation.passed ? 'Excellent Application!' : 'Good Effort!'}
                </h3>
                <p className="text-[var(--foreground-secondary)]">
                  Overall Score: {Math.round(evaluation.score * 100)}%
                </p>
              </div>
            </div>
            
            <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${
                  evaluation.passed ? 'bg-pink-500' : 'bg-purple-500'
                }`}
                style={{ width: `${evaluation.score * 100}%` }}
              />
            </div>
          </div>

          {/* Detailed Criteria Scores */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
            <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Detailed Evaluation</h3>
            <div className="space-y-4">
              {evaluation.criteriaScores.map((criterion, index) => (
                <div key={index} className="flex items-center justify-between">
                  <span className="text-[var(--foreground-secondary)]">{criterion.criteria}</span>
                  <div className="flex items-center space-x-2">
                    <div className="w-24 bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-pink-500 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${(criterion.score / criterion.maxScore) * 100}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium text-[var(--foreground)] w-12 text-right">
                      {criterion.score}/{criterion.maxScore}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Your Response */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
            <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Your Solution</h3>
            <div className="bg-gray-50 rounded-lg p-4 text-[var(--foreground-secondary)]">
              {userResponse}
            </div>
          </div>

          {/* Feedback */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
            <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Feedback</h3>
            <p className="text-[var(--foreground-secondary)]">{evaluation.feedback}</p>
          </div>

          {/* Actions */}
          <div className="flex justify-center space-x-4">
            {evaluation.passed ? (
              <button
                onClick={handleContinue}
                className="bg-gradient-to-r from-pink-500 to-pink-600 text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-lg hover:shadow-xl"
              >
                <Award className="w-5 h-5" />
                <span>Complete Atom Review</span>
              </button>
            ) : (
              <>
                <button
                  onClick={handleRetry}
                  className="bg-gradient-to-r from-purple-500 to-purple-600 text-white font-medium py-3 px-6 rounded-lg transition-all duration-200 flex items-center space-x-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Try Again</span>
                </button>
                <button
                  onClick={handleGiveUp}
                  className="bg-gradient-to-r from-red-500 to-red-600 text-white font-medium py-3 px-6 rounded-lg transition-all duration-200 flex items-center space-x-2"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Give Up & Reschedule</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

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
              Level 3: Application - Atom {atomIndex + 1} of {totalAtoms}
            </h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              Attempt {attempts} - Apply to real-world scenarios
            </p>
          </div>
        </div>
      </div>

      {/* Level Info */}
      <div className="bg-pink-50 border border-pink-200 rounded-xl p-6 mb-6">
        <div className="flex items-start space-x-3">
          <Trophy className="w-6 h-6 text-pink-600 flex-shrink-0 mt-1" />
          <div>
            <h3 className="font-semibold text-pink-800 mb-2">Level 3: Application</h3>
            <p className="text-pink-700 text-sm">
              Apply your knowledge to solve real-world problems. Provide specific, actionable solutions with examples.
            </p>
          </div>
        </div>
      </div>

      {/* Scenario */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 mb-6">
        <h3 className="font-semibold text-[var(--foreground)] mb-4">Scenario</h3>
        <p className="text-[var(--foreground-secondary)] mb-4">{scenario.scenario}</p>
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
          <h4 className="font-medium text-purple-800 mb-2">Your Challenge:</h4>
          <p className="text-purple-700">{scenario.question}</p>
        </div>
      </div>

      {/* Reference Material */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 mb-6">
        <h3 className="font-semibold text-[var(--foreground)] mb-4">Reference: {atom.title}</h3>
        <div className="prose prose-sm max-w-none text-[var(--foreground-secondary)]">
          <p>{atom.content}</p>
        </div>
      </div>

      {/* Response Area */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 mb-6">
        <h3 className="font-semibold text-[var(--foreground)] mb-4">Your Solution</h3>
        <textarea
          value={userResponse}
          onChange={(e) => setUserResponse(e.target.value)}
          placeholder="Describe your solution with specific steps and examples..."
          className="w-full h-48 p-4 border border-[var(--border)] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent"
          disabled={isSubmitting}
        />
        <div className="flex justify-between items-center mt-2">
          <span className="text-sm text-[var(--foreground-secondary)]">
            {userResponse.length} characters
          </span>
          {userResponse.length < 100 && (
            <span className="text-sm text-amber-600 flex items-center space-x-1">
              <AlertCircle className="w-3 h-3" />
              <span>Try to write at least 100 characters for a complete solution</span>
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={handleSubmit}
          disabled={!userResponse.trim() || isSubmitting}
          className="bg-gradient-to-r from-pink-500 to-pink-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-lg hover:shadow-xl"
        >
          {isSubmitting ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              <span>Evaluating...</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              <span>Submit Solution</span>
            </>
          )}
        </button>
        
        <button
          onClick={onGiveUp}
          className="text-[var(--foreground-secondary)] hover:text-red-500 transition-colors flex items-center space-x-1"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Give up & reschedule</span>
        </button>
      </div>
    </div>
  )
}
