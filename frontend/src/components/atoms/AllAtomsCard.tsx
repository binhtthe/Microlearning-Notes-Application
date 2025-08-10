import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { atomService } from '@/services/atomService'
import { UniversalAtomCard } from './shared/UniversalAtomCard'
import { AtomLevelStatistics } from '@/services/levelStatisticsService'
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
    levelStatistics?: AtomLevelStatistics
  },
  onDelete?: () => void
}

export default function AllAtomsCard({ atom, onDelete }: AllAtomsCardProps) {
  const router = useRouter()
  const [, setDeleting] = useState(false)

  const handleViewAtom = (atomId: string) => {
    router.push(`/atoms/${atomId}`)
  }

  const handleStartReview = (atomId: string) => {
    router.push(`/reviews/unified/session?atomId=${atomId}&sessionType=daily`)
  }

  const handleEditClick = (atomId: string) => {
    router.push(`/atoms/edit/${atomId}`)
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

  // Convert the legacy atom format to the UniversalAtomCard format
  const universalAtom = {
    atomId: atom.id,
    title: atom.title,
    content: atom.content,
    type: atom.category,
    difficultyScore: atom.difficulty / 5, // Convert from 0-5 to 0-1 scale
    importanceScore: atom.importance / 5, // Convert from 0-5 to 0-1 scale
    tags: [], // Legacy format doesn't have tags
    levelStatistics: atom.levelStatistics || undefined
  };

  return (
    <UniversalAtomCard
      atom={universalAtom}
      variant="detailed"
      showReviewButton={true}
      showViewButton={true}
      showLevelProgress={true}
      showMasteryBar={true}
      showNextReviewInfo={true}
      onStartReview={handleStartReview}
      onViewAtom={handleViewAtom}
      onEdit={handleEditClick}
      onDelete={handleDeleteAtom}
    />
  )
}
