import Link from 'next/link';
import { ArchiveRestore, ArchiveX, Trash2 } from 'lucide-react';

interface Note {
  id: string;
  title: string;
  preview: string;
  isArchived: boolean;
  createdAt: string;
  tags?: string[];
}

interface NoteCardProps {
  note: Note;
  onDelete: (id: string) => void;
  onArchiveToggle: (id: string, archive: boolean) => void;
}

export default function NoteCard({ note, onDelete, onArchiveToggle }: NoteCardProps) {
  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
      <div>
        <h2 className="text-lg font-semibold text-[var(--foreground)] mb-1 truncate">
          {note.title || 'Untitled Note'}
        </h2>
        <p className="text-sm text-[var(--muted)] line-clamp-3 mb-1">
          {note.preview || 'No content available.'}
        </p>
        <p className="text-xs text-[var(--foreground-secondary)] mb-1">
          Created: {new Date(note.createdAt).toLocaleDateString()}
        </p>
        <span className={`inline-block text-xs px-2 py-0.5 rounded-full font-medium ${
          note.isArchived ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'
        }`}>
          {note.isArchived ? 'Archived' : 'Active'}
        </span>
      </div>
      <div className="flex justify-between items-center mt-4">
        <Link href={`/notes/${note.id}/edit`}>
          <button className="text-sm text-[var(--primary)] hover:underline">Edit</button>
        </Link>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => onArchiveToggle(note.id, !note.isArchived)}
            className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
            title={note.isArchived ? 'Restore' : 'Archive'}
          >
            {note.isArchived ? <ArchiveRestore className="w-4 h-4" /> : <ArchiveX className="w-4 h-4" />}
          </button>
          <button
            onClick={() => onDelete(note.id)}
            className="p-2 hover:bg-red-100 rounded-md transition-colors"
            title="Delete"
          >
            <Trash2 className="w-4 h-4 text-red-500" />
          </button>
        </div>
      </div>
    </div>
  );
}
