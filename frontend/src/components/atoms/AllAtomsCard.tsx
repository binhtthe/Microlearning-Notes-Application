import { useRouter } from 'next/navigation'
import { BookOpen, Brain, Star, Edit3, Archive, Trash2 } from 'lucide-react'
import { getMasteryColorClass, getCategoryColor, getReviewLevelColor } from '@/utils/unifiedReviewUtils'
import { atomService } from '@/services/atomService'
import { API_URL } from '@/API/URIB'
import { useState } from 'react'
// Helper to convert HTML to plain text
function htmlToText(html: string) {
  if (typeof window !== "undefined") {
    const div = document.createElement("div");
    div.innerHTML = html;
    return div.textContent || div.innerText || "";
  }
  return html.replace(/<[^>]+>/g, "");
}

interface AllAtomsCardProps {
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
    reviewLevel: number
    reviewedToday: boolean
    details: {
      estimatedStudyTime: string
    }
  },
  onDelete?: () => void
}

// Difficulty indicator component with single brain icon divided into 5 parts
function DifficultyIndicator({ level }: { level: number }) {
  const fillPercentage = (level / 5) * 100;
  const displayLevel = Number(level.toFixed(1));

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
        {displayLevel}/5
      </span>
    </div>
  )
}

// Importance indicator component with single star icon divided into 5 parts
function ImportanceIndicator({ level }: { level: number }) {
  const fillPercentage = (level / 5) * 100;
  const displayLevel = Number(level.toFixed(1));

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
        {displayLevel}/5
      </span>
    </div>
  )
}

// Helper function to capitalize first letter
function capitalizeFirstLetter(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export default function AllAtomsCard({ atom, onDelete }: AllAtomsCardProps) {
  const router = useRouter()
  const [deleting, setDeleting] = useState(false)
  const [archiving, setArchiving] = useState(false);

  const handleCardClick = () => {
    router.push(`/atoms/${atom.id}`)
  }

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    router.push(`/atoms/edit/${atom.id}`)
  }

  const handleArchiveClick = async (e: React.MouseEvent) => {
    e.stopPropagation()

    if (archiving) return

    try {
      setArchiving(true)
      console.log('📚 [ALL ATOMS] Archiving atom:', atom.id)

      // Use the batch archive API endpoint
      const response = await fetch(`${API_URL}/atoms/batch-archive`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          atomIds: [atom.id],
          archive: true
        }),
      })

      if (!response.ok) {
        throw new Error(`Archive failed: ${response.status}`)
      }

      const result = await response.json()
      console.log('✅ [ALL ATOMS] Atom archived successfully:', result)

      // Call the onArchive callback if provided
      if (onArchive) {
        onArchive(atom.id)
      }

    } catch (error) {
      console.error('❌ [ALL ATOMS] Error archiving atom:', error)
      alert('Failed to archive atom. Please try again.')
    } finally {
      setArchiving(false)
    }
  }

  const handleDeleteClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete();
      return;
    }
    setDeleting(true);
    try {
      const success = await atomService.softDeleteAtom(atom.id);
      if (success) {
        window.location.reload();
      } else {
        alert('Failed to move atom to recycle bin.');
      }
    } catch {
      alert('Error moving atom to recycle bin.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      key={atom.id}
      onClick={handleCardClick}
      className="bg-[var(--card)] rounded-xl p-6 hover:shadow-lg transition-all duration-200 cursor-pointer group relative"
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
          {atom.reviewedToday && (
            <span className="px-2 py-1 rounded-md text-xs font-medium bg-green-100 text-green-700 border border-green-200">
              ✓ Reviewed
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
          {atom.preview ? atom.preview : htmlToText(atom.content)}
        </p>
        <div className="flex items-center space-x-1 text-xs text-[var(--muted)]">
          <BookOpen className="w-3 h-3" />
          <span>{atom.source}</span>
        </div>
      </div>

      {/* Footer - Difficulty, Importance, Review Count, and Action Buttons */}
      <div className="flex items-center justify-between text-sm text-[var(--foreground-secondary)]">
        <div className="flex items-center space-x-4">
          {/* Difficulty Indicator */}
          <DifficultyIndicator level={atom.difficulty} />

          {/* Importance Indicator */}
          <ImportanceIndicator level={atom.importance} />

          {/* Review Count - Legacy field removed, will be calculated by backend when needed */}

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
            disabled={archiving || deleting}
            className={`p-1.5 rounded-md transition-colors ${
              archiving || deleting
                ? 'opacity-50 cursor-not-allowed'
                : 'hover:bg-orange-50 text-[var(--muted)] hover:text-orange-600'
            }`}
            title={archiving ? "Archiving..." : "Archive atom"}
          >
            <Archive className="w-4 h-4" />
          </button>
          <button
            onClick={handleDeleteClick}
            disabled={deleting || archiving}
            className={`p-1.5 rounded-md transition-colors ${
              deleting || archiving
                ? 'opacity-50 cursor-not-allowed'
                : 'hover:bg-red-50 text-[var(--muted)] hover:text-red-600'
            }`}
            title={deleting ? "Deleting..." : "Delete atom"}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
