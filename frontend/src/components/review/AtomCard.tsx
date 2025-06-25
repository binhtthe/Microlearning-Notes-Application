import { useRouter } from 'next/navigation'
import { Clock, Target, BarChart3, ChevronRight, BookOpen } from 'lucide-react'
import { getMasteryColorClass, getCategoryColor, getReviewLevelColor } from '@/utils/reviewUtils'

interface AtomCardProps {
  atom: {
    id: string
    title: string
    content: string
    preview: string
    source: string
    difficulty: number
    lastReview: string
    masteryLevel: number
    category: string
    reviewCount: number
    // nextReview removed - using priority-based algorithm
    reviewLevel: number
    reviewedToday: boolean
    details: {
      estimatedStudyTime: string
    }
  }
}

export default function AtomCard({ atom }: AtomCardProps) {
  const router = useRouter()

  return (
    <div
      key={atom.id}
      onClick={() => router.push(`/atoms/${atom.id}`)}
      className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 hover:shadow-lg transition-all duration-200 cursor-pointer group"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-2">
          <span className={`px-2 py-1 rounded-md text-xs font-medium ${getCategoryColor(atom.category)}`}>
            {atom.category}
          </span>
          <span className={`px-2 py-1 rounded-md text-xs font-medium border ${getReviewLevelColor(atom.reviewLevel)}`}>
            Level {atom.reviewLevel}
          </span>
          {atom.reviewedToday && (
            <span className="px-2 py-1 rounded-md text-xs font-medium bg-green-100 text-green-700 border border-green-200">
              ✓ Reviewed
            </span>
          )}
          {/* Overdue indicator removed - using priority-based algorithm */}
        </div>
        <div className={`text-sm font-semibold px-2 py-1 rounded-md ${getMasteryColorClass(atom.masteryLevel)}`}>
          {atom.masteryLevel}%
        </div>
      </div>

      {/* Content */}
      <div className="mb-4">
        <h3 className="text-lg font-bold text-[var(--foreground)] mb-2 line-clamp-2 leading-tight group-hover:text-[var(--primary)] transition-colors">
          {atom.title}
        </h3>
        <p className="text-sm text-[var(--foreground-secondary)] line-clamp-2 mb-3">
          {atom.preview}
        </p>
        <div className="flex items-center space-x-1 text-xs text-[var(--muted)]">
          <BookOpen className="w-3 h-3" />
          <span>{atom.source}</span>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-sm text-[var(--foreground-secondary)]">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-1">
            <Clock className="w-4 h-4" />
            <span>{atom.details.estimatedStudyTime}</span>
          </div>
          <div className="flex items-center space-x-1">
            <Target className="w-4 h-4" />
            <span>Level {atom.difficulty}</span>
          </div>
          <div className="flex items-center space-x-1">
            <BarChart3 className="w-4 h-4" />
            <span>{atom.reviewCount} reviews</span>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[var(--muted)] group-hover:text-[var(--primary)] transition-colors" />
      </div>
    </div>
  )
}
