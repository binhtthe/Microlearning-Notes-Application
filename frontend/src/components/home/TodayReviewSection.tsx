import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Clock,
  Loader2,
  AlertCircle,
  Brain,
  Zap,
  ChevronRight,
  BarChart3,
  Star
} from 'lucide-react'
import { UIReviewAtom, getTagColor, getReviewLevelColor } from '@/utils/unifiedReviewUtils'
import { GetDueReviewsResponse } from '@/services/unifiedReviewService'

// Difficulty indicator component with single brain icon divided into 5 parts
function DifficultyIndicator({ level }: { level: number }) {
  // Ensure level is within 1-5 range
  const clampedLevel = Math.max(1, Math.min(5, level));
  const fillPercentage = (clampedLevel / 5) * 100;

  // Format the display value to show decimals when needed
  const displayValue = clampedLevel % 1 === 0 ? clampedLevel.toString() : clampedLevel.toFixed(1);

  return (
    <div className="flex items-center space-x-1">
      <div className="relative">
        {/* Background brain (unfilled) */}
        <Brain
          size={14}
          className="text-gray-300"
          fill="none"
          stroke="currentColor"
        />
        {/* Filled portion */}
        <div
          className="absolute top-0 left-0 overflow-hidden"
          style={{ width: `${fillPercentage}%` }}
        >
          <Brain
            size={14}
            className="text-purple-600"
            fill="currentColor"
          />
        </div>
      </div>
      <span className="text-xs text-gray-500">
        {displayValue}/5
      </span>
    </div>
  )
}

// Importance indicator component with single star icon divided into 5 parts
function ImportanceIndicator({ level }: { level: number }) {
  // Ensure level is within 1-5 range
  const clampedLevel = Math.max(1, Math.min(5, level));
  const fillPercentage = (clampedLevel / 5) * 100;

  // Format the display value to show decimals when needed
  const displayValue = clampedLevel % 1 === 0 ? clampedLevel.toString() : clampedLevel.toFixed(1);

  return (
    <div className="flex items-center space-x-1">
      <div className="relative">
        {/* Background star (unfilled) */}
        <Star
          size={14}
          className="text-gray-300"
          fill="none"
          stroke="currentColor"
        />
        {/* Filled portion */}
        <div
          className="absolute top-0 left-0 overflow-hidden"
          style={{ width: `${fillPercentage}%` }}
        >
          <Star
            size={14}
            className="text-yellow-500"
            fill="currentColor"
          />
        </div>
      </div>
      <span className="text-xs text-gray-500">
        {displayValue}/5
      </span>
    </div>
  )
}

interface TodayReviewSectionProps {
  isLoadingReviews: boolean
  reviewError: string | null
  todayReviewAtoms: UIReviewAtom[]
  reviewMetadata: GetDueReviewsResponse | null
}

export default function TodayReviewSection({
  isLoadingReviews,
  reviewError,
  todayReviewAtoms,
  reviewMetadata
}: TodayReviewSectionProps) {
  const router = useRouter()

  return (
    <div className="lg:col-span-2">
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-lg">
        {/* Header */}
        <div className="px-8 py-6 bg-gradient-to-br from-indigo-50 via-white to-purple-50 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                <Clock className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Today&apos;s Review</h2>
                <p className="text-sm text-gray-600 mt-1">
                  {isLoadingReviews ? (
                    'Loading atoms...'
                  ) : reviewError ? (
                    'Unable to load atoms'
                  ) : todayReviewAtoms.length === 0 ? (
                    'No atoms to review today'
                  ) : (
                    `Your daily unified session will contain ${Math.min(5, todayReviewAtoms.length)} priority atoms`
                  )}
                  {reviewMetadata && reviewMetadata.estimatedReviewTimeMinutes > 0 && (
                    <span className="text-gray-500"> • ~{reviewMetadata.estimatedReviewTimeMinutes} min</span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Link href="/reviews/unified/atomDueReview">
                <button className="px-4 py-2 text-indigo-600 hover:text-indigo-700 font-medium text-sm bg-white rounded-lg border border-indigo-200 hover:border-indigo-300 hover:bg-indigo-50 transition-all duration-200 shadow-sm">
                  View All
                </button>
              </Link>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-8">
          {/* Loading State */}
          {isLoadingReviews && (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center space-x-3 text-gray-500">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span>Loading your review atoms...</span>
              </div>
            </div>
          )}

          {/* Error State */}
          {reviewError && !isLoadingReviews && (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center space-x-3 text-red-500">
                <AlertCircle className="w-6 h-6" />
                <span>{reviewError}</span>
              </div>
            </div>
          )}

          {/* Empty State */}
          {!isLoadingReviews && !reviewError && todayReviewAtoms.length === 0 && (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Brain className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No atoms to review today</h3>
              <p className="text-gray-500 mb-4">Great job! You&apos;re all caught up with your reviews.</p>
              <Link href="/notes/create">
                <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
                  Create New Notes
                </button>
              </Link>
            </div>
          )}

          {/* Atoms List */}
          {!isLoadingReviews && !reviewError && todayReviewAtoms.length > 0 && (
            <div className="space-y-4">
              {todayReviewAtoms.slice(0, 5).map((atom) => (
                <div
                  key={atom.id}
                  className="group relative bg-gray-50 hover:bg-white rounded-2xl p-6 transition-all duration-300 cursor-pointer border border-gray-100 hover:border-indigo-200 hover:shadow-lg"
                  onClick={() => router.push(`/atoms/${atom.id}`)}
                >
                  <div className="flex items-start space-x-6">
                    {/* Mastery Circle */}
                    <div className="flex-shrink-0">
                      <div className="relative w-16 h-16">
                        <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 36 36">
                          <path
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            fill="none"
                            stroke="#e5e7eb"
                            strokeWidth="2"
                          />
                          <path
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            fill="none"
                            stroke={
                              atom.masteryLevel >= 80 ? '#10b981' :
                              atom.masteryLevel >= 60 ? '#f59e0b' :
                              atom.masteryLevel >= 40 ? '#6366f1' :
                              '#ef4444'
                            }
                            strokeWidth="2"
                            strokeDasharray={`${atom.masteryLevel}, 100`}
                            className="transition-all duration-500"
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-sm font-bold text-gray-700">{atom.masteryLevel}%</span>
                        </div>
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1 pr-4">
                          <div className="flex items-center space-x-2 mb-2">
                            {atom.nextReview === 'Overdue' && (
                              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">
                                <div className="w-1.5 h-1.5 bg-red-500 rounded-full mr-1.5"></div>
                                Overdue
                              </span>
                            )}
                          </div>
                          <div className="flex items-center mb-2">
                            <h3 className="text-base font-semibold text-gray-900 leading-relaxed">
                              {atom.title}
                            </h3>
                            <span className={`ml-4 px-2 py-1 rounded-md text-xs font-medium border ${getReviewLevelColor(atom.reviewLevel)}`}>
                              Level {atom.reviewLevel}
                            </span>
                          </div>
                          <div className="flex items-center flex-wrap gap-2">
                            {/* Tags - Display max 2 tags with "More" if there are more */}
                            {atom.tags && atom.tags.length > 0 ? (
                              <>
                                {/* Display first 2 tags */}
                                {atom.tags.slice(0, 2).map((tag, index) => (
                                  <span
                                    key={`tag-${index}`}
                                    className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium border ${getTagColor(tag, index)}`}
                                  >
                                    #{tag}
                                  </span>
                                ))}

                                {/* "More" indicator if there are more than 2 tags */}
                                {atom.tags.length > 2 && (
                                  <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors cursor-pointer"
                                        title={`All tags: ${atom.tags.join(', ')}`}>
                                    +{atom.tags.length - 2} More
                                  </span>
                                )}
                              </>
                            ) : (
                              /* No tags available */
                              <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-gray-50 text-gray-400">
                                No tags
                              </span>
                            )}
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-indigo-500 transition-colors flex-shrink-0" />
                      </div>

                      <div className="flex items-center space-x-6 text-sm text-gray-500">
                        <div className="flex items-center space-x-1">
                          <Clock className="w-4 h-4" />
                          <span>{atom.lastReview}</span>
                        </div>
                        {/* Difficulty Indicator */}
                        <DifficultyIndicator level={atom.difficulty} />
                        {/* Importance Indicator */}
                        <ImportanceIndicator level={atom.importance} />
                        <div className="flex items-center space-x-1">
                          <BarChart3 className="w-4 h-4" />
                          <span>{atom.reviewCount} reviews</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Action Button - Only show if there are atoms to review */}
          {!isLoadingReviews && !reviewError && todayReviewAtoms.length > 0 && (
            <div className="mt-8 border-t border-gray-100">
              <Link href="/reviews/unified/atomDueReview">
                <button className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl flex items-center justify-center space-x-3 group">
                  <Zap className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  <span>Start Daily Review Session ({Math.min(5, todayReviewAtoms.length)} atoms)</span>
                  <div className="w-2 h-2 bg-white rounded-full opacity-75 group-hover:opacity-100 transition-opacity"></div>
                </button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
