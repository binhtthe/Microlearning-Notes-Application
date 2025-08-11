import { useRouter } from 'next/navigation'
import { Brain, Star, Edit3, Archive, Trash2 } from 'lucide-react'
import { getReviewLevelColor } from '@/utils/unifiedReviewUtils'
import { atomService } from '@/services/atomService'
import { useState } from 'react'
import { levelStatisticsService } from '@/services/levelStatisticsService'
import { API_URL } from '@/API/URIB'

// Helper to convert HTML to plain text
function htmlToText(html: string) {
  if (typeof window !== "undefined") {
    const div = document.createElement("div");
    div.innerHTML = html;
    return div.textContent || div.innerText || "";
  }
  return html.replace(/<[^>]+>/g, "");
}

// Difficulty indicator component with single brain icon divided into 5 parts
function DifficultyIndicator({ level }: { level: number }) {
  // Ensure level is within 1-5 range
  const clampedLevel = Math.max(1, Math.min(5, level));
  const fillPercentage = (clampedLevel / 5) * 100;

  // Format the display value to show decimals when needed
  const displayValue =
    clampedLevel % 1 === 0 ? clampedLevel.toString() : clampedLevel.toFixed(1);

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
          <Brain size={14} className="text-purple-600" fill="currentColor" />
        </div>
      </div>
      <span className="text-xs text-gray-500">{displayValue}/5</span>
    </div>
  );
}

// Importance indicator component with single star icon divided into 5 parts
function ImportanceIndicator({ level }: { level: number }) {
  // Ensure level is within 1-5 range
  const clampedLevel = Math.max(1, Math.min(5, level));
  const fillPercentage = (clampedLevel / 5) * 100;

  // Format the display value to show decimals when needed
  const displayValue =
    clampedLevel % 1 === 0 ? clampedLevel.toString() : clampedLevel.toFixed(1);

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
          <Star size={14} className="text-yellow-500" fill="currentColor" />
        </div>
      </div>
      <span className="text-xs text-gray-500">{displayValue}/5</span>
    </div>
  );
}

interface AllAtomsCardProps {
  atom: {
    id: string
    title: string
    content: string
    preview: string
    source: string
    difficulty: number
    importance: number
    masteryLevel: number
    category: string
    reviewLevel: number
    reviewedToday: boolean
    details: {
      estimatedStudyTime: string
    }
    // Enhanced with level statistics for consistent display
    levelStatistics?: Record<string, unknown>
  },
  onDelete?: () => void
}

export default function AllAtomsCard({ atom, onDelete }: AllAtomsCardProps) {
  const router = useRouter()
  const [, setDeleting] = useState(false)
  const [isArchiving, setIsArchiving] = useState(false)



  const handleEditClick = (atomId: string) => {
    router.push(`/atoms/edit/${atomId}`)
  }

  const handleArchiveClick = async () => {
    if (isArchiving) return

    try {
      setIsArchiving(true)
      console.log('📚 [ALL ATOMS] Archiving atom:', atom.id)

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
      console.log('✅ [ALL ATOMS] Atom archived successfully:', result)

      // Refresh the page to update the list
      window.location.reload()

    } catch (error) {
      console.error('❌ [ALL ATOMS] Error archiving atom:', error)
      alert('Failed to archive atom. Please try again.')
    } finally {
      setIsArchiving(false)
    }
  }

  const handleDeleteAtom = async () => {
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

  // Helper function to get next review level display
  const getNextReviewLevelDisplay = () => {
    if (atom.levelStatistics) {
      // Use the enhanced level statistics to show next review level
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const nextLevel = (atom.levelStatistics as any).nextReviewLevel || atom.reviewLevel;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const nextLevelText = (atom.levelStatistics as any).nextReviewLevelText || `Level ${nextLevel}`;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const nextLevelColor = levelStatisticsService.getNextReviewLevelColor(atom.levelStatistics as any);

      return {
        level: nextLevel,
        text: nextLevelText,
        colorClass: nextLevelColor
      };
    } else {
      // Fallback to current level display
      return {
        level: atom.reviewLevel,
        text: `Level ${atom.reviewLevel}`,
        colorClass: getReviewLevelColor(atom.reviewLevel)
      };
    }
  };

  const nextReviewDisplay = getNextReviewLevelDisplay();

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow">
      {/* Header with title and next review level */}
      <div className="flex items-start justify-between mb-4">
        <h3 className="text-base font-semibold text-gray-900 leading-tight flex-1 mr-4">
          {atom.title}
        </h3>
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${nextReviewDisplay.colorClass}`}>
          {nextReviewDisplay.text}
        </span>
      </div>

      {/* Content preview */}
      <div className="mb-4">
        <p className="text-gray-600 text-sm leading-relaxed line-clamp-3">
          {htmlToText(atom.content)}
        </p>
        {/* Source note */}
        <p className="text-gray-500 text-xs italic mt-2">
          Source: {atom.source}
        </p>
      </div>

      {/* Action buttons with difficulty and importance indicators */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          {/* Difficulty Indicator */}
          <DifficultyIndicator level={atom.difficulty} />
          {/* Importance Indicator */}
          <ImportanceIndicator level={atom.importance} />
        </div>

        <div className="flex space-x-1">
          <button
            onClick={() => handleEditClick(atom.id)}
            className="p-1.5 text-gray-400 hover:text-purple-600 transition-colors"
            title="Edit atom"
          >
            <Edit3 size={16} />
          </button>
          <button
            onClick={handleArchiveClick}
            disabled={isArchiving}
            className={`p-1.5 transition-colors ${
              isArchiving
                ? 'opacity-50 cursor-not-allowed text-gray-400'
                : 'text-gray-400 hover:text-orange-600'
            }`}
            title={isArchiving ? "Archiving..." : "Archive atom"}
          >
            <Archive size={16} />
          </button>
          <button
            onClick={handleDeleteAtom}
            className="p-1.5 text-gray-400 hover:text-red-600 transition-colors"
            title="Delete atom"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
