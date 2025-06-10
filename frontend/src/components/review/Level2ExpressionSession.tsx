'use client'

import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  Star,
  Clock,
  CheckCircle,
  XCircle,
  RotateCcw,
  Send,
  Lightbulb,
  AlertCircle
} from 'lucide-react'

import { ExtractedAtom } from '@/types/atom'
import { LevelResult } from '@/types/reviewSession'

interface Level2ExpressionSessionProps {
  atom: ExtractedAtom
  onLevelComplete: (result: LevelResult) => void
  onGiveUp: () => void
  onBackToReview: () => void
  atomIndex: number
  totalAtoms: number
}

export default function Level2ExpressionSession({
  atom,
  onLevelComplete,
  onGiveUp,
  onBackToReview,
  atomIndex,
  totalAtoms
}: Level2ExpressionSessionProps) {
  const [userResponse, setUserResponse] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showFeedback, setShowFeedback] = useState(false)
  const [evaluation, setEvaluation] = useState<{
    score: number
    feedback: string
    missingConcepts: string[]
    passed: boolean
  } | null>(null)
  const [startTime] = useState(Date.now())
  const [attempts, setAttempts] = useState(1)

  const generatePrompt = (atom: ExtractedAtom): string => {
    // Generate a prompt based on the atom content
    return `Explain the concept of "${atom.title}" in your own words. Include the key points and why it's important.`
  }

  const evaluateResponse = async (response: string): Promise<{
    score: number
    feedback: string
    missingConcepts: string[]
    passed: boolean
  }> => {
    // Simulate AI evaluation - in production this would call an AI service
    await new Promise(resolve => setTimeout(resolve, 2000))

    const responseLength = response.trim().length
    const hasKeywords = atom.content.toLowerCase().includes(response.toLowerCase().substring(0, 50))
    
    let score = 0.5 // Base score
    
    // Simple scoring logic
    if (responseLength > 100) score += 0.2
    if (responseLength > 200) score += 0.1
    if (hasKeywords) score += 0.2
    
    // Random variation to simulate AI evaluation
    score += (Math.random() - 0.5) * 0.3
    score = Math.max(0, Math.min(1, score))

    const passed = score >= 0.7
    
    return {
      score,
      passed,
      feedback: passed 
        ? "Good explanation! You've captured the key concepts well."
        : "Your explanation could be more detailed. Try to include more specific concepts and examples.",
      missingConcepts: passed ? [] : ["More specific examples", "Key terminology", "Practical applications"]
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
      level: 2,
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
      level: 2,
      score: 0,
      timeSpent,
      attempts,
      passed: false,
      gaveUp: true
    }

    onLevelComplete(result)
  }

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
                Level 2: Expression - Atom {atomIndex + 1} of {totalAtoms}
              </h1>
              <p className="text-sm text-[var(--foreground-secondary)]">
                Attempt {attempts} - Evaluation Complete
              </p>
            </div>
          </div>
        </div>

        {/* Evaluation Results */}
        <div className="space-y-6">
          {/* Score */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
            <div className="flex items-center space-x-4 mb-4">
              {evaluation.passed ? (
                <CheckCircle className="w-8 h-8 text-green-500" />
              ) : (
                <XCircle className="w-8 h-8 text-red-500" />
              )}
              <div>
                <h3 className="text-lg font-semibold text-[var(--foreground)]">
                  {evaluation.passed ? 'Well Done!' : 'Needs Improvement'}
                </h3>
                <p className="text-[var(--foreground-secondary)]">
                  Score: {Math.round(evaluation.score * 100)}%
                </p>
              </div>
            </div>
            
            <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${
                  evaluation.passed ? 'bg-green-500' : 'bg-red-500'
                }`}
                style={{ width: `${evaluation.score * 100}%` }}
              />
            </div>
          </div>

          {/* Your Response */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
            <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Your Response</h3>
            <div className="bg-gray-50 rounded-lg p-4 text-[var(--foreground-secondary)]">
              {userResponse}
            </div>
          </div>

          {/* Feedback */}
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
            <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Feedback</h3>
            <p className="text-[var(--foreground-secondary)] mb-4">{evaluation.feedback}</p>
            
            {evaluation.missingConcepts.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-start space-x-2">
                  <Lightbulb className="w-4 h-4 text-amber-600 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-amber-800 mb-2">Areas to improve:</h4>
                    <ul className="space-y-1 text-sm text-amber-700">
                      {evaluation.missingConcepts.map((concept, index) => (
                        <li key={index}>• {concept}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-center space-x-4">
            {evaluation.passed ? (
              <button
                onClick={handleContinue}
                className="bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-lg hover:shadow-xl"
              >
                <CheckCircle className="w-5 h-5" />
                <span>Continue to Level 3</span>
              </button>
            ) : (
              <>
                <button
                  onClick={handleRetry}
                  className="bg-gradient-to-r from-blue-500 to-blue-600 text-white font-medium py-3 px-6 rounded-lg transition-all duration-200 flex items-center space-x-2"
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
              Level 2: Expression - Atom {atomIndex + 1} of {totalAtoms}
            </h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              Attempt {attempts} - Explain in your own words
            </p>
          </div>
        </div>
      </div>

      {/* Level Info */}
      <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-6 mb-6">
        <div className="flex items-start space-x-3">
          <Star className="w-6 h-6 text-purple-600 flex-shrink-0 mt-1" />
          <div>
            <h3 className="font-semibold text-purple-800 mb-2">Level 2: Expression</h3>
            <p className="text-purple-700 text-sm">
              Demonstrate your understanding by explaining the concept in your own words.
              Focus on the key points and why they matter.
            </p>
          </div>
        </div>
      </div>

      {/* Atom Content */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 mb-6">
        <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4">
          {atom.title}
        </h2>
        <div className="prose prose-sm max-w-none text-[var(--foreground-secondary)] mb-4">
          <p>{atom.content}</p>
        </div>
      </div>

      {/* Prompt */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 mb-6">
        <h3 className="font-semibold text-[var(--foreground)] mb-4">Your Task</h3>
        <p className="text-[var(--foreground-secondary)]">
          {generatePrompt(atom)}
        </p>
      </div>

      {/* Response Area */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 mb-6">
        <h3 className="font-semibold text-[var(--foreground)] mb-4">Your Explanation</h3>
        <textarea
          value={userResponse}
          onChange={(e) => setUserResponse(e.target.value)}
          placeholder="Type your explanation here..."
          className="w-full h-40 p-4 border border-[var(--border)] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          disabled={isSubmitting}
        />
        <div className="flex justify-between items-center mt-2">
          <span className="text-sm text-[var(--foreground-secondary)]">
            {userResponse.length} characters
          </span>
          {userResponse.length < 50 && (
            <span className="text-sm text-amber-600 flex items-center space-x-1">
              <AlertCircle className="w-3 h-3" />
              <span>Try to write at least 50 characters</span>
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={handleSubmit}
          disabled={!userResponse.trim() || isSubmitting}
          className="bg-gradient-to-r from-purple-500 to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-lg hover:shadow-xl"
        >
          {isSubmitting ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              <span>Evaluating...</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              <span>Submit Explanation</span>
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
