import Link from "next/link";
import {
  ArchiveRestore,
  ArchiveX,
  Trash2,
  Clock,
  BarChart3,
} from "lucide-react";
import MindmapModal from "./MindmapModal";
import { useState } from "react";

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

export default function NoteCard({
  note,
  onDelete,
  onArchiveToggle,
}: NoteCardProps) {
  const readTime = Math.max(1, Math.floor(note.preview.length / 400)); // mock reading time
  const level = Math.floor(Math.random() * 5) + 1;
  const reviews = Math.floor(Math.random() * 10) + 1;
  const [showMindmapModal, setShowMindmapModal] = useState(false);
  return (
    <div className="bg-white dark:bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between h-full">
      <div className="mb-4">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          {note.tags?.[0] && (
            <span className="text-xs font-medium bg-[var(--accent)] px-2 py-0.5 rounded-full">
              {note.tags[0]}
            </span>
          )}
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded-full ${
              note.isArchived
                ? "bg-yellow-100 text-yellow-800"
                : "bg-green-100 text-green-800"
            }`}
          >
            {note.isArchived ? "Archived" : "Active"}
          </span>
        </div>

        <h2 className="text-lg font-semibold text-[var(--foreground)] mb-1 truncate">
          {note.title || "Untitled Note"}
        </h2>

        <p className="text-sm text-[var(--muted)] line-clamp-3">
          {note.preview || "No content available."}
        </p>

        <p className="text-xs text-[var(--foreground-secondary)] mt-2">
          Created: {new Date(note.createdAt).toLocaleDateString()}
        </p>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
        <div className="flex gap-4">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" /> {readTime} min
          </span>
          <span className="flex items-center gap-1">🎯 Level {level}</span>
          <span className="flex items-center gap-1">
            <BarChart3 className="w-3 h-3" /> {reviews} reviews
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between mt-auto pt-2 border-t border-dashed border-[var(--border)]">
        <Link href={`/notes/${note.id}/edit`}>
          <button className="text-sm text-[var(--primary)] hover:underline mt-2">
            Edit
          </button>
        </Link>
        <div className="flex items-center space-x-2 mt-2">
          <button
            onClick={() => setShowMindmapModal(true)}
            className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
          >
            🧠
          </button>
          <button
            onClick={() => onArchiveToggle(note.id, !note.isArchived)}
            className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
            title={note.isArchived ? "Restore" : "Archive"}
          >
            {note.isArchived ? (
              <ArchiveRestore className="w-4 h-4" />
            ) : (
              <ArchiveX className="w-4 h-4" />
            )}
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
      {showMindmapModal && (
        <MindmapModal
          mode="view"
          noteId={note.id}
          title={note.title}
          content={note.preview} // hoặc note.content nếu đầy đủ
          onClose={() => setShowMindmapModal(false)}
        />
      )}
    </div>
  );
}
