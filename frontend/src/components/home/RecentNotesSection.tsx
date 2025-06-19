import { BookOpen } from 'lucide-react'

interface RecentNote {
  id: number
  title: string
  atoms: number
  created: string
}

interface RecentNotesSectionProps {
  recentNotes: RecentNote[]
}

export default function RecentNotesSection({ recentNotes }: RecentNotesSectionProps) {
  return (
    <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
      <div className="p-4 border-b border-[var(--border)]">
        <h3 className="font-semibold">Recent Notes</h3>
      </div>
      <div className="p-4 space-y-3">
        {recentNotes.map((note) => (
          <div key={note.id} className="flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors cursor-pointer">
            <BookOpen className="w-4 h-4 text-[var(--primary)] flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{note.title}</p>
              <p className="text-xs text-[var(--foreground-secondary)]">
                {note.atoms} atoms • {note.created}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
