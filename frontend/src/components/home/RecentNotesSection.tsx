import { BookOpen } from 'lucide-react'
import { useRouter } from 'next/navigation'

interface RecentNote {
  id: string
  title: string
  atoms: number
  created: string
}

interface RecentNotesSectionProps {
  recentNotes: RecentNote[]
}

export default function RecentNotesSection({ recentNotes }: RecentNotesSectionProps) {
  const router = useRouter()
  const handleClick = (id: string) => {
    router.push(`/notes/${id}/edit`)
  }
  return (
    <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
      <div className="p-4 border-b border-[var(--border)]">
        <h3 className="font-semibold">Recent Notes</h3>
      </div>
      <div className="p-4 space-y-3">
        {recentNotes.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-sm text-[var(--foreground-secondary)]">No recent notes</p>
          </div>
        ) : (
          recentNotes.map((note) => (
            <div
              key={note.id}
              className="flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors cursor-pointer"
              onClick={() => handleClick(note.id)}
            >
              <BookOpen className="w-4 h-4 text-[var(--primary)] flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{note.title || 'Untitled'}</p>
                <p className="text-xs text-[var(--foreground-secondary)]">
                  {note.atoms || 0} atoms • {note.created || 'Unknown'}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
