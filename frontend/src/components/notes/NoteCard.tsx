import Link from "next/link";
import {
  ArchiveRestore,
  ArchiveX,
  Trash2,
  RotateCcw,
  Brain,
  Pencil,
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
  onArchiveToggle: (id: string, archive?: boolean) => void;
  onlyRecycleBin?: boolean;
  onlyRecycleBinLargeAction?: boolean;
}

// Utility function to format relative time
const formatRelativeTime = (dateString: string): string => {
  const now = new Date();
  const date = new Date(dateString);
  const diffInMs = now.getTime() - date.getTime();
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  if (diffInDays > 0) {
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  } else if (diffInHours > 0) {
    return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
  } else if (diffInMinutes > 0) {
    return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
  } else {
    return 'Just now';
  }
};

export default function NoteCard({
  note,
  onDelete,
  onArchiveToggle,
  onlyRecycleBin = false,
  onlyRecycleBinLargeAction = false,
}: NoteCardProps) {

  const [showMindmapModal, setShowMindmapModal] = useState(false);

  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between h-full group">
      <div className="mb-2">
        {/* Clickable area with Link */}
        <Link href={`/notes/${note.id}`} className="block">
          <div className="cursor-pointer">
            <div className="flex flex-wrap items-center gap-1 mb-1">
              {note.tags?.[0] && (
                <span className="text-base font-medium bg-[var(--accent)] px-1.5 py-0.5 rounded-full">
                  {note.tags[0]}
                </span>
              )}
              {!onlyRecycleBin && (
                <span
                  className={`text-base font-medium px-1.5 py-0.5 rounded-full ${
                    note.isArchived
                      ? "bg-yellow-100 text-yellow-800"
                      : "bg-green-100 text-green-800"
                  }`}
                >
                  {note.isArchived ? "Archived" : "Active"}
                </span>
              )}
            </div>

            <h2 className="text-lg font-semibold text-[var(--foreground)] mb-1 truncate">
              {note.title || "Untitled Note"}
            </h2>

            <p className="text-sm text-[var(--muted)] line-clamp-4">
              {note.preview || "No content available."}
            </p>

            <p className="text-sm text-[var(--foreground-secondary)] mt-1">
              <strong>Created:</strong> {formatRelativeTime(note.createdAt)}
            </p>
          </div>
        </Link>
      </div>

      <div className="flex items-center justify-end mt-auto pt-1 border-t border-dashed border-[var(--border)]">
        <div className="flex gap-1">
          {!onlyRecycleBin && (
            <Link href={`/notes/${note.id}/edit`}>
              <button 
                className="p-2 rounded-full hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors"
                title="Edit Note"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </Link>
          )}
          {!onlyRecycleBin && (
            <button
              onClick={() => setShowMindmapModal(true)}
              className="p-2 rounded-full hover:bg-[var(--accent)]  hover:text-[var(--primary-hover)] transition-colors"
              title="View Mindmap"
            >
              <Brain className="w-4 h-4" />
            </button>
          )}
          {onlyRecycleBin ? (
            <div className="absolute top-2 right-2 flex gap-1">
              <button
                onClick={() => onArchiveToggle(note.id)}
                className={`${
                  onlyRecycleBinLargeAction ? "p-2" : "p-1.5"
                } rounded-full bg-green-100 hover:bg-green-200 text-green-600 transition-colors`}
                title="Restore"
              >
                <RotateCcw
                  className={`${
                    onlyRecycleBinLargeAction ? "w-4 h-4" : "w-3 h-3"
                  } text-[var(--muted)] hover:text-green-700 transition-colors`}
                  }`}
                />
              </button>
              <button
                onClick={() => onDelete(note.id)}
                className={`${
                  onlyRecycleBinLargeAction ? "p-2" : "p-1.5"
                } rounded-full bg-red-100 hover:bg-red-200 text-red-600 transition-colors`}
                title="Delete Permanently"
              >
                <Trash2
                  className={`${
                    onlyRecycleBinLargeAction ? "w-4 h-4" : "w-3 h-3"
                  } text-[var(--muted)] hover:text-red-700 transition-colors`}
                  }`}
                />
              </button>
            </div>
          ) : (
            <button
              onClick={() => onArchiveToggle(note.id, !note.isArchived)}
              className="p-2 rounded-full hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors"
              title={note.isArchived ? "Restore" : "Archive"}
            >
              {note.isArchived ? (
                <ArchiveRestore className="w-4 h-4" />
              ) : (
                <ArchiveX className="w-4 h-4" />
              )}
            </button>
          )}
          {!onlyRecycleBin && (
            <button
              onClick={() => onDelete(note.id)}
              className="p-2 rounded-full hover:bg-red-100 text-red-600 transition-colors"
              title="Delete"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
      {showMindmapModal && !onlyRecycleBin && (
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
