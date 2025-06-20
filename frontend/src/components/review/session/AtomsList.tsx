import { ExtractedAtom } from '@/types/atom'

interface AtomsListProps {
  atoms: ExtractedAtom[]
}

export default function AtomsList({ atoms }: AtomsListProps) {
  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6">
      <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4">Atoms in This Session</h2>
      <div className="space-y-3">
        {atoms.slice(0, 5).map((atom, index) => (
          <div key={atom.atomId} className="flex items-center space-x-3 p-3 bg-[var(--background)] rounded-md">
            <div className="w-8 h-8 bg-[var(--primary)] text-white rounded-full flex items-center justify-center text-sm font-medium">
              {index + 1}
            </div>
            <div className="flex-1">
              <div className="font-medium text-[var(--foreground)]">{atom.title}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">{atom.source}</div>
            </div>
            <div className="text-xs text-[var(--foreground-secondary)]">
              Difficulty: {atom.difficulty}/5
            </div>
          </div>
        ))}
        {atoms.length > 5 && (
          <div className="text-center text-[var(--foreground-secondary)] text-sm py-2">
            ... and {atoms.length - 5} more atoms
          </div>
        )}
      </div>
    </div>
  )
}
