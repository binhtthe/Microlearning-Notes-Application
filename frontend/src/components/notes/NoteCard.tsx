import Link from "next/link";
import {
  ArchiveRestore,
  Archive,
  Trash2,
  RotateCcw,
  BookOpen,
  Edit3,
  Network,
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
  atomCount?: number;
  wordCount?: number;
}

interface NoteCardProps {
  note: Note;
  onDelete: (id: string) => void;
  onArchiveToggle: (id: string, archive?: boolean) => void;
  onlyRecycleBin?: boolean;
  onlyRecycleBinLargeAction?: boolean;
  onlyArchivePage?: boolean;
}

// Utility function to format relative time
const formatRelativeTime = (dateString: string): string => {
  console.log('🔍 NoteCard formatRelativeTime - Input:', dateString, typeof dateString);

  const now = new Date();
  const date = new Date(dateString);

  console.log('🔍 NoteCard formatRelativeTime - Parsed date:', date);
  console.log('🔍 NoteCard formatRelativeTime - Date valid?', !isNaN(date.getTime()));
  console.log('🔍 NoteCard formatRelativeTime - Now:', now);

  const diffInMs = now.getTime() - date.getTime();
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  console.log('🔍 NoteCard formatRelativeTime - Diff (ms):', diffInMs);
  console.log('🔍 NoteCard formatRelativeTime - Diff (days):', diffInDays);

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
  onlyArchivePage = false
}: NoteCardProps) {

  const [showMindmapModal, setShowMindmapModal] = useState(false);

  return (
    <div className={`bg-[var(--card)] rounded-xl hover:shadow-lg transition-all duration-200 flex flex-col h-full group cursor-pointer relative ${onlyRecycleBin ? 'p-5' : 'p-6'}`}>
      {/* Header - Note metadata */}
              <div className={`flex items-start justify-between ${onlyRecycleBin ? 'mb-4' : 'mb-4'}`}>
        <div className="flex items-center space-x-2">
          {/* Removed green atom badge here */}
        </div>
      </div>

      {/* Clickable area with Link */}
      <Link href={`/notes/${note.id}`} className="block">
        <div className="cursor-pointer">
          <h3 className={`font-bold text-[var(--foreground)] mb-2 line-clamp-2 leading-tight group-hover:text-[var(--primary)] transition-colors ${onlyRecycleBin ? 'text-base' : 'text-lg'}`}>
            {note.title || "Untitled document"}
          </h3>

          <p className={`text-[var(--foreground-secondary)] line-clamp-3 mb-3 ${onlyRecycleBin ? 'text-sm' : 'text-sm'}`}>
            {note.preview || "No content available."}
          </p>

          <div className={`flex items-center space-x-1 text-xs text-[var(--muted)] ${onlyRecycleBin ? 'mb-4' : 'mb-4'}`}>
            <span>Created: {formatRelativeTime(note.createdAt)}</span>
          </div>
        </div>
      </Link>

      {/* Action Buttons - Right after content */}
      <div className="flex items-center justify-between text-sm text-[var(--foreground-secondary)] flex-shrink-0">
        <div className="flex items-center space-x-4">
          {/* Atom count and Word count */}
          {!onlyRecycleBin && note.atomCount !== undefined && (
            <span className="flex items-center text-xs text-[var(--foreground-secondary)]">
              <BookOpen className="w-4 h-4 mr-1 text-[var(--muted)]" />
              {note.atomCount} atom{note.atomCount > 1 ? 's' : ''}
            </span>
          )}
          {!onlyRecycleBin && (
            <span className="text-xs text-[var(--foreground-secondary)]">
              {note.wordCount !== undefined ? `${note.wordCount} words` : 'N/A words'}
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-1">
          {!onlyRecycleBin && (
            <Link href={`/notes/${note.id}/edit`}>
              <button 
                className="p-1.5 rounded-md hover:bg-purple-50 text-[var(--muted)] hover:text-purple-600 transition-colors"
                title="Edit Note"
                onClick={(e) => e.stopPropagation()}
              >
                <Edit3 className="w-4 h-4" />
              </button>
            </Link>
          )}
          {!onlyRecycleBin && (
            <button
              onClick={(e) => { e.stopPropagation(); setShowMindmapModal(true); }}
              className="p-1.5 rounded-md hover:bg-blue-50 text-[var(--muted)] hover:text-blue-600 transition-colors"
              title="View Mindmap"
            >
              <Network className="w-4 h-4" />
            </button>
          )}
          {!onlyRecycleBin && (
            <Link
              href={`/notes/${note.id}/statistics`}
              onClick={(e) => e.stopPropagation()}
              className="p-1.5 rounded-md hover:bg-green-50 text-[var(--muted)] hover:text-green-600 transition-colors"
              title="View Statistics"
            >
              <BarChart3 className="w-4 h-4" />
            </Link>
          )}
          {onlyRecycleBin ? (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); onArchiveToggle(note.id); }}
                className="p-1.5 rounded-md hover:bg-green-50 text-[var(--muted)] hover:text-green-600 transition-colors"
                title="Restore"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(note.id); }}
                className="p-1.5 rounded-md hover:bg-red-50 text-[var(--muted)] hover:text-red-600 transition-colors"
                title="Delete Permanently"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              {!onlyArchivePage && (
                <button
                  onClick={(e) => { e.stopPropagation(); onArchiveToggle(note.id, !note.isArchived); }}
                  className="p-1.5 rounded-md hover:bg-orange-50 text-[var(--muted)] hover:text-orange-600 transition-colors"
                  title={note.isArchived ? "Restore" : "Archive"}
                >
                  {note.isArchived ? (
                    <ArchiveRestore className="w-4 h-4" />
                  ) : (
                    <Archive className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(note.id); }}
                className="p-1.5 rounded-md hover:bg-red-50 text-[var(--muted)] hover:text-red-600 transition-colors"
                title="Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Spacer to fill remaining space */}
      <div className="flex-grow"></div>

      {showMindmapModal && !onlyRecycleBin && (
        <MindmapModal
          mode="view"
          noteId={note.id}
          title={note.title}
          content={note.preview} // hoặc note.content nếu đầy đủ
          onClose={() => setShowMindmapModal(false)}
          readOnly={false} // Cho phép thao tác CRUD và lưu vị trí node
        />
      )}

    </div>
  );
}
