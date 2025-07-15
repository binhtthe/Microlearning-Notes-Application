import Link from "next/link";
import {
  ArchiveRestore,
  ArchiveX,
  Trash2,
  Clock,
  BarChart3,
  RotateCcw,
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

export default function NoteCard({
  note,
  onDelete,
  onArchiveToggle,
  onlyRecycleBin = false,
  onlyRecycleBinLargeAction = false,
}: NoteCardProps) {
  const readTime = Math.max(1, Math.floor(note.preview.length / 400)); // mock reading time
  const level = Math.floor(Math.random() * 5) + 1;
  const reviews = Math.floor(Math.random() * 10) + 1;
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

            <p className="text-sm text-[var(--muted)] line-clamp-2">
              {note.preview || "No content available."}
            </p>

            <p className="text-sm text-[var(--foreground-secondary)] mt-1">
              Created: {new Date(note.createdAt).toLocaleDateString()}
            </p>
          </div>
        </Link>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground mb-1">
        <div className="flex gap-1">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" /> {readTime} min
          </span>
          <span className="flex items-center gap-1">🎯 Level {level}</span>
          <span className="flex items-center gap-1">
            <BarChart3 className="w-3 h-3" /> {reviews} reviews
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between mt-auto pt-1 border-t border-dashed border-[var(--border)]">
        {!onlyRecycleBin && (
          <Link href={`/notes/${note.id}/edit`}>
            <button className="text-sm text-[var(--primary)] hover:underline mt-1">
              Edit
            </button>
          </Link>
        )}
        <div className="flex items-center space-x-1 mt-1">
          {!onlyRecycleBin && (
            <button
              onClick={() => setShowMindmapModal(true)}
              className="p-1 hover:bg-[var(--accent)] rounded-md transition-colors"
            >
              🧠
            </button>
          )}
          {onlyRecycleBin ? (
            <div className="absolute top-2 right-2 flex gap-1">
              <button
                onClick={() => onArchiveToggle(note.id)}
                className={`${
                  onlyRecycleBinLargeAction ? "p-1.5" : "p-1"
                } bg-transparent hover:bg-green-100 rounded-md transition-colors`}
                title="Restore"
              >
                <RotateCcw
                  className={`${
                    onlyRecycleBinLargeAction ? "w-4 h-4" : "w-3 h-3"
                  } text-[var(--muted)] hover:text-green-700 transition-colors`}
                />
              </button>
              <button
                onClick={() => onDelete(note.id)}
                className={`${
                  onlyRecycleBinLargeAction ? "p-1.5" : "p-1"
                } bg-transparent hover:bg-red-100 rounded-md transition-colors`}
                title="Delete Permanently"
              >
                <Trash2
                  className={`${
                    onlyRecycleBinLargeAction ? "w-4 h-4" : "w-3 h-3"
                  } text-[var(--muted)] hover:text-red-700 transition-colors`}
                />
              </button>
            </div>
          ) : (
            <button
              onClick={() => onArchiveToggle(note.id, !note.isArchived)}
              className="p-1 hover:bg-[var(--accent)] rounded-md transition-colors"
              title={note.isArchived ? "Restore" : "Archive"}
            >
              {note.isArchived ? (
                <ArchiveRestore className="w-3 h-3" />
              ) : (
                <ArchiveX className="w-3 h-3" />
              )}
            </button>
          )}
          {!onlyRecycleBin && (
            <button
              onClick={() => onDelete(note.id)}
              className="p-1 hover:bg-red-100 rounded-md transition-colors"
              title="Delete"
            >
              <Trash2 className="w-3 h-3 text-red-500" />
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
