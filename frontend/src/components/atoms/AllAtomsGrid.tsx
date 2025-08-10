import AllAtomsCard from './AllAtomsCard'
import { AtomLevelStatistics } from '@/services/levelStatisticsService'

interface AllAtomsGridProps {
  atoms: Array<{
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
  }>,
  onDelete?: (atomId: string) => void
}

export default function AllAtomsGrid({ atoms, onDelete }: AllAtomsGridProps) {
  return (
    <div className="flex-1 overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-8 h-full">
        {atoms.map((atom, idx) => (
          <AllAtomsCard key={atom.id || idx} atom={atom} onDelete={onDelete ? () => onDelete(atom.id) : undefined} />
        ))}
      </div>
    </div>
  )
}
