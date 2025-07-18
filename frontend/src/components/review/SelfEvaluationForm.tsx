'use client'

import { useState } from 'react'
import { 
  ArrowLeft, 
  CheckCircle, 
  Star,
  Brain,
  Calendar,
  MessageSquare,
  Send
} from 'lucide-react'

import { ExtractedAtom } from '@/types/atom'
import { LevelResult, SelfEvaluationData } from '@/types/unifiedReviewSession'

interface SelfEvaluationFormProps {
  atom: ExtractedAtom
  levelResults: LevelResult[]
  onComplete: (evaluation: SelfEvaluationData) => void
  onBackToReview: () => void
}

export default function SelfEvaluationForm({
  atom,
  levelResults,
  onComplete,
  onBackToReview
}: SelfEvaluationFormProps) {
  const [overallConfidence, setOverallConfidence] = useState<number>(3)
  const [feelingOfMastery, setFeelingOfMastery] = useState<number>(3)
  const [wantsEarlierReview, setWantsEarlierReview] = useState<boolean>(false)
  const [notes, setNotes] = useState<string>('')

  const handleSubmit = () => {
    const evaluation: SelfEvaluationData = {
      understanding: feelingOfMastery,
      difficulty: 3, // Default difficulty rating
      confidence: overallConfidence,
      feedback: notes.trim() || undefined
    }

    onComplete(evaluation)
  }

  const getOverallScore = () => {
    const totalScore = levelResults.reduce((sum, result) => sum + result.score, 0)
    return Math.round((totalScore / levelResults.length) * 100)
  }

  const getStarRating = (rating: number, onChange: (value: number) => void) => {
    return (
      <div className="flex space-x-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            onClick={() => onChange(star)}
            className={`p-1 transition-colors ${
              star <= rating ? 'text-yellow-400' : 'text-gray-300'
            } hover:text-yellow-400`}
          >
            <Star className="w-6 h-6 fill-current" />
          </button>
        ))}
      </div>
    )
  }

  const getConfidenceLabel = (rating: number) => {
    switch (rating) {
      case 1: return 'Not confident at all'
      case 2: return 'Slightly confident'
      case 3: return 'Moderately confident'
      case 4: return 'Very confident'
      case 5: return 'Extremely confident'
      default: return ''
    }
  }

  const getMasteryLabel = (rating: number) => {
    switch (rating) {
      case 1: return 'Need much more practice'
      case 2: return 'Need some more practice'
      case 3: return 'Adequate understanding'
      case 4: return 'Good understanding'
      case 5: return 'Complete mastery'
      default: return ''
    }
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
              Self-Evaluation
            </h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              How do you feel about your understanding of this atom?
            </p>
          </div>
        </div>
      </div>

      {/* Completion Summary */}
      <div className="bg-green-50 border border-green-200 rounded-xl p-6 mb-8">
        <div className="flex items-start space-x-4">
          <CheckCircle className="w-8 h-8 text-green-500 flex-shrink-0 mt-1" />
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-green-800 mb-2">
              Congratulations! You&apos;ve completed all three levels
            </h2>
            <p className="text-green-700 mb-4">
              You&apos;ve successfully worked through Recognition, Expression, and Application for &ldquo;{atom.title}&rdquo;
            </p>
            
            {/* Performance Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {levelResults.map((result, index) => (
                <div key={index} className="bg-white rounded-lg p-4 border border-green-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-green-800">
                      Level {result.level}
                    </span>
                    <span className="text-sm text-green-600">
                      {Math.round(result.score * 100)}%
                    </span>
                  </div>
                  <div className="w-full bg-green-100 rounded-full h-2">
                    <div
                      className="bg-green-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${result.score * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            
            <div className="mt-4 text-center">
              <span className="text-lg font-semibold text-green-800">
                Overall Score: {getOverallScore()}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Self-Evaluation Form */}
      <div className="space-y-6">
        {/* Confidence Level */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
          <div className="flex items-start space-x-4">
            <Brain className="w-6 h-6 text-blue-500 flex-shrink-0 mt-1" />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
                How confident do you feel about this concept?
              </h3>
              <p className="text-[var(--foreground-secondary)] mb-4">
                Despite your performance, how confident are you in your understanding?
              </p>
              
              <div className="flex items-center space-x-4 mb-2">
                {getStarRating(overallConfidence, setOverallConfidence)}
                <span className="text-sm text-[var(--foreground-secondary)]">
                  {getConfidenceLabel(overallConfidence)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Mastery Feeling */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
          <div className="flex items-start space-x-4">
            <Star className="w-6 h-6 text-purple-500 flex-shrink-0 mt-1" />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
                How well do you feel you&apos;ve mastered this concept?
              </h3>
              <p className="text-[var(--foreground-secondary)] mb-4">
                Your honest assessment of your mastery level
              </p>
              
              <div className="flex items-center space-x-4 mb-2">
                {getStarRating(feelingOfMastery, setFeelingOfMastery)}
                <span className="text-sm text-[var(--foreground-secondary)]">
                  {getMasteryLabel(feelingOfMastery)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Review Preference */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
          <div className="flex items-start space-x-4">
            <Calendar className="w-6 h-6 text-emerald-500 flex-shrink-0 mt-1" />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
                Would you like to review this concept sooner?
              </h3>
              <p className="text-[var(--foreground-secondary)] mb-4">
                Even if you scored well, you can choose to review this concept earlier if you don&apos;t feel completely confident
              </p>
              
              <div className="space-y-3">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="radio"
                    name="reviewPreference"
                    checked={!wantsEarlierReview}
                    onChange={() => setWantsEarlierReview(false)}
                    className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-[var(--foreground)]">
                    I&apos;m confident - schedule normal review
                  </span>
                </label>
                
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="radio"
                    name="reviewPreference"
                    checked={wantsEarlierReview}
                    onChange={() => setWantsEarlierReview(true)}
                    className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-[var(--foreground)]">
                    I&apos;d like to review this sooner to reinforce my understanding
                  </span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Optional Notes */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
          <div className="flex items-start space-x-4">
            <MessageSquare className="w-6 h-6 text-amber-500 flex-shrink-0 mt-1" />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
                Additional Notes (Optional)
              </h3>
              <p className="text-[var(--foreground-secondary)] mb-4">
                Any thoughts, difficulties, or insights about this concept?
              </p>
              
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share your thoughts about this learning experience..."
                className="w-full h-24 p-4 border border-[var(--border)] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="text-center">
          <button
            onClick={handleSubmit}
            className="bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium py-3 px-8 rounded-lg transition-all duration-200 flex items-center space-x-2 mx-auto shadow-lg hover:shadow-xl"
          >
            <Send className="w-5 h-5" />
            <span>Complete Atom Review</span>
          </button>
          
          <p className="text-sm text-[var(--foreground-secondary)] mt-4">
            {wantsEarlierReview 
              ? "This atom will be scheduled for review within 1-2 days"
              : `This atom will be scheduled for review in ${feelingOfMastery >= 4 ? '7-14' : '3-7'} days`
            }
          </p>
        </div>
      </div>
    </div>
  )
}
