import AtomCard from './AtomCard'
import EnhancedAtomCard from './EnhancedAtomCard'
import { ReviewAtom } from '@/services/unifiedReviewService'

interface AtomGridProps {
  atoms: Array<{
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
  }>
  reviewAtoms?: ReviewAtom[] // Optional review atoms with level statistics
  onStartReview?: (atomId: string) => void
  showReviewButton?: boolean
  useEnhancedCards?: boolean // Flag to use enhanced cards with level statistics
}

export default function AtomGrid({
  atoms,
  reviewAtoms,
  onStartReview,
  showReviewButton = true,
  useEnhancedCards = false
}: AtomGridProps) {
  // If we have review atoms with level statistics, use enhanced cards
  if (useEnhancedCards && reviewAtoms) {
    return (
      <div className="flex-1 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 h-full">
          {reviewAtoms.map((atom) => (
            <EnhancedAtomCard
              key={atom.atomId}
              atom={atom}
              onStartReview={onStartReview}
              showReviewButton={showReviewButton}
            />
          ))}
        </div>
      </div>
    )
  }

  // Default behavior for regular atoms
  return (
    <div className="flex-1 overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 h-full">
        {atoms.map((atom) => (
          <AtomCard key={atom.id} atom={atom} />
        ))}
      </div>
    </div>
  )
}
