import { useRouter } from 'next/navigation'
import { Brain, Star, Edit3, Archive, Trash2 } from 'lucide-react'
import { getMasteryColorClass, getCategoryColor, getReviewLevelColor } from '@/utils/unifiedReviewUtils'
import { atomService } from '@/services/atomService'
import { API_URL } from '@/API/URIB'
import { useState } from 'react'
import DeleteConfirmationModal from '@/components/notes/DeleteConfirmationModal'
import Notification from '@/components/common/Notification'

interface AtomCardProps {
  atom: {
    id: string
    title: string
    content: string
    preview: string
    source: string
    difficulty: number
    importance: number // Add importance field
    // Legacy review fields removed - will be calculated by backend when needed:
    // - lastReview, reviewCount
    masteryLevel: number
    category: string
    // nextReview removed - using priority-based algorithm
    reviewLevel: number
    reviewedToday: boolean
    details: {
      estimatedStudyTime: string
    }
    // Today's review status for UI display
    todayReviewStatus?: string // "not_reviewed", "completed", "failed", "reviewed"
    todayReviewCompleted?: boolean
    todayFailedAtLevel?: number // 1, 2, or 3 if failed
  }
}

// Difficulty indicator component with single brain icon divided into 5 parts
function DifficultyIndicator({ level }: { level: number }) {
  // Ensure level is within 1-5 range
  const clampedLevel = Math.max(1, Math.min(5, level));
  const fillPercentage = (clampedLevel / 5) * 100;

  return (
    <div className="flex items-center space-x-1">
      <div className="relative">
        {/* Background brain (unfilled) */}
        <Brain
          size={16}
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
            size={16}
            className="text-purple-600"
            fill="currentColor"
          />
        </div>
      </div>
      <span className="text-xs text-[var(--foreground-secondary)]">
        {clampedLevel}/5
      </span>
    </div>
  )
}

// Importance indicator component with single star icon divided into 5 parts
function ImportanceIndicator({ level }: { level: number }) {
  // Ensure level is within 1-5 range
  const clampedLevel = Math.max(1, Math.min(5, level));
  const fillPercentage = (clampedLevel / 5) * 100;

  return (
    <div className="flex items-center space-x-1">
      <div className="relative">
        {/* Background star (unfilled) */}
        <Star
          size={16}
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
            size={16}
            className="text-yellow-500"
            fill="currentColor"
          />
        </div>
      </div>
      <span className="text-xs text-[var(--foreground-secondary)]">
        {clampedLevel}/5
      </span>
    </div>
  )
}

// Helper function to capitalize first letter
function capitalizeFirstLetter(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// Helper function to get review status display text
function getReviewStatusText(todayReviewStatus?: string, todayFailedAtLevel?: number): string | null {
  if (!todayReviewStatus || todayReviewStatus === 'not_reviewed') {
    return null;
  }

  if (todayReviewStatus === 'completed') {
    return 'Completed';
  }

  if (todayReviewStatus === 'failed' && todayFailedAtLevel) {
    return `Failed at Level ${todayFailedAtLevel}`;
  }

  return null;
}

// Helper function to determine if atom should be dimmed
function shouldDimAtom(todayReviewStatus?: string): boolean {
  return todayReviewStatus === 'completed' || todayReviewStatus === 'failed';
}

export default function AtomCard({ atom }: AtomCardProps) {
  const router = useRouter()
  const [isArchiving, setIsArchiving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [notification, setNotification] = useState<{ title: string; message: string; type: 'success' | 'error' } | null>(null)

  // Get review status display information
  const reviewStatusText = getReviewStatusText(atom.todayReviewStatus, atom.todayFailedAtLevel)
  const isDimmed = shouldDimAtom(atom.todayReviewStatus)

  const handleCardClick = () => {
    // Prevent navigation if delete confirmation is showing or delete is in progress
    if (showDeleteConfirm || isDeleting) return
    router.push(`/atoms/${atom.id}?sessionType=daily`)
  }

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    router.push(`/atoms/edit/${atom.id}`)
  }

  const handleArchiveClick = async (e: React.MouseEvent) => {
    e.stopPropagation()

    if (isArchiving) return

    try {
      setIsArchiving(true)
      console.log('📚 [REVIEW] Archiving atom:', atom.id)

      // Use the single atom archive API endpoint
      const response = await fetch(`${API_URL}/atoms/${atom.id}/archive`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          archive: true
        }),
      })

      if (!response.ok) {
        throw new Error(`Archive failed: ${response.status}`)
      }

      const result = await response.json()
      console.log('✅ [REVIEW] Atom archived successfully:', result)

      // Reload page with success notification parameters
      const url = new URL(window.location.href)
      url.searchParams.set('notification', 'archived')
      url.searchParams.set('atomTitle', atom.title)
      window.location.href = url.toString()

    } catch (error) {
      console.error('❌ [REVIEW] Error archiving atom:', error)

      // Show error notification
      setNotification({
        title: 'Archive Failed',
        message: 'Failed to archive atom. Please try again.',
        type: 'error'
      })

      // Auto-hide error notification after 4 seconds
      setTimeout(() => {
        setNotification(null)
      }, 4000)
    } finally {
      setIsArchiving(false)
    }
  }

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isDeleting) return
    setShowDeleteConfirm(true)
  }

  const handleConfirmDelete = async (atomId: string) => {
    setShowDeleteConfirm(false)

    try {
      setIsDeleting(true)
      console.log('📚 [REVIEW] Deleting atom:', atomId)

      // Use the atomService soft delete function
      const success = await atomService.softDeleteAtom(atomId)

      if (!success) {
        throw new Error('Soft delete failed')
      }

      console.log('✅ [REVIEW] Atom deleted successfully')

      // Reload page with success notification parameters
      const url = new URL(window.location.href)
      url.searchParams.set('notification', 'deleted')
      url.searchParams.set('atomTitle', atom.title)
      window.location.href = url.toString()

    } catch (error) {
      console.error('❌ [REVIEW] Error deleting atom:', error)

      // Show error notification
      setNotification({
        title: 'Delete Failed',
        message: 'Failed to delete atom. Please try again.',
        type: 'error'
      })

      // Auto-hide error notification after 4 seconds
      setTimeout(() => {
        setNotification(null)
      }, 4000)

      setIsDeleting(false)
    }
  }

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false)
  }

  return (
    <div
      key={atom.id}
      onClick={handleCardClick}
      className={`bg-[var(--card)] rounded-xl p-6 hover:shadow-lg transition-all duration-200 group relative ${
        showDeleteConfirm || isDeleting ? 'cursor-default' : 'cursor-pointer'
      } ${isDimmed ? 'opacity-60 blur-[1px]' : ''}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-2">
          <span className={`px-2 py-1 rounded-md text-xs font-medium ${getCategoryColor(atom.category)}`}>
            {capitalizeFirstLetter(atom.category)}
          </span>
          <span className={`px-2 py-1 rounded-md text-xs font-medium border ${getReviewLevelColor(atom.reviewLevel)}`}>
            Level {atom.reviewLevel}
          </span>
          {reviewStatusText && (
            <span className={`px-2 py-1 rounded-md text-xs font-medium border ${
              atom.todayReviewStatus === 'completed'
                ? 'bg-green-100 text-green-700 border-green-200'
                : 'bg-red-100 text-red-700 border-red-200'
            }`}>
              {reviewStatusText}
            </span>
          )}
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
        {/* Source note */}
        <p className="text-xs text-[var(--foreground-secondary)] italic">
          Source: {atom.source}
        </p>
      </div>

      {/* Footer - Difficulty, Importance, Review Count, and Action Buttons */}
      <div className="flex items-center justify-between text-sm text-[var(--foreground-secondary)]">
        <div className="flex items-center space-x-4">
          {/* Difficulty Indicator */}
          <DifficultyIndicator level={atom.difficulty} />

          {/* Importance Indicator */}
          <ImportanceIndicator level={atom.importance} />

          {/* Review Count */}
          {/* <div className="flex items-center space-x-1">
            <BarChart3 className="w-4 h-4" />
            <span>{atom.reviewCount} reviews</span>
          </div> */}

        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-1">
          <button
            onClick={handleEditClick}
            className="p-1.5 rounded-md hover:bg-purple-50 text-[var(--muted)] hover:text-purple-600 transition-colors"
            title="Edit atom"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            onClick={handleArchiveClick}
            disabled={isArchiving || isDeleting}
            className={`p-1.5 rounded-md transition-colors ${
              isArchiving || isDeleting
                ? 'opacity-50 cursor-not-allowed'
                : 'hover:bg-orange-50 text-[var(--muted)] hover:text-orange-600'
            }`}
            title={isArchiving ? "Archiving..." : "Archive atom"}
          >
            <Archive className="w-4 h-4" />
          </button>
          <button
            onClick={handleDeleteClick}
            disabled={isArchiving || isDeleting}
            className={`p-1.5 rounded-md transition-colors ${
              isArchiving || isDeleting
                ? 'opacity-50 cursor-not-allowed'
                : 'hover:bg-red-50 text-[var(--muted)] hover:text-red-600'
            }`}
            title={isDeleting ? "Deleting..." : "Delete atom"}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <DeleteConfirmationModal
          noteId={atom.id}
          onCancel={handleCancelDelete}
          onConfirm={handleConfirmDelete}
          confirmText="Move to Trash"
          confirmColor="red"
          confirmType="atom"
        />
      )}

      {/* Notification */}
      {notification && (
        <Notification
          title={notification.title}
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}
    </div>
  )
}
