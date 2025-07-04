import AllAtomsCard from './AllAtomsCard'

interface AllAtomsGridProps {
  atoms: Array<{
    id: string
    title: string
    content: string
    preview: string
    source: string
    difficulty: number
    importance: number
    lastReview: string
    masteryLevel: number
    category: string
    reviewCount: number
    reviewLevel: number
    reviewedToday: boolean
    details: {
      estimatedStudyTime: string
    }
  }>
}

export default function AllAtomsGrid({ atoms }: AllAtomsGridProps) {
  return (
    <div className="flex-1 overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 h-full">
        {atoms.map((atom) => (
          <AllAtomsCard key={atom.id} atom={atom} />
        ))}
      </div>
    </div>
  )
}
