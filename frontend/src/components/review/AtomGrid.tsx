import AtomCard from './AtomCard'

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
}

export default function AtomGrid({ atoms }: AtomGridProps) {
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
