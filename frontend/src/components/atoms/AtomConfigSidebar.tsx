"use client";

import { useState, useEffect, useRef } from "react";
import { X, Tag, BookOpen, Target, ChevronDown } from "lucide-react";
import { noteService } from "@/services/noteService";

interface Note {
  id: string;
  title: string;
  createdAt: string;
}

interface AtomConfigSidebarProps {
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  difficulty: number;
  onDifficultyChange: (difficulty: number) => void;
  importance: number;
  onImportanceChange: (importance: number) => void;
  sourceNoteId: string | null;
  onSourceNoteChange: (noteId: string | null) => void;
}

export function AtomConfigSidebar({
  tags,
  onTagsChange,
  difficulty,
  onDifficultyChange,
  importance,
  onImportanceChange,
  sourceNoteId,
  onSourceNoteChange,
}: AtomConfigSidebarProps) {
  const [newTag, setNewTag] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState(true);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Debug log to check received props
  useEffect(() => {
    console.log('🔧 AtomConfigSidebar received props:', {
      tags,
      difficulty,
      importance,
      sourceNoteId
    });
  }, [tags, difficulty, importance, sourceNoteId]);

  // Debug render
  console.log('🎨 AtomConfigSidebar rendering with:', {
    tags,
    difficulty,
    importance,
    sourceNoteId,
    notesCount: notes.length,
    isLoadingNotes
  });

  // Fetch user's notes for source selection
  useEffect(() => {
    const fetchNotes = async () => {
      try {
        setIsLoadingNotes(true);
        console.log('AtomConfigSidebar: Fetching notes for dropdown...');

        const userNotes = await noteService.getAllNotes();
        console.log('AtomConfigSidebar: Received notes:', userNotes.length);

        // Transform notes to the format expected by the component
        const transformedNotes: Note[] = userNotes.map(note => ({
          id: note.id,
          title: note.title,
          createdAt: note.createdAt
        }));

        setNotes(transformedNotes);
        console.log('AtomConfigSidebar: Transformed notes:', transformedNotes.length);
      } catch (error) {
        console.error("AtomConfigSidebar: Failed to fetch notes:", error);
        // Don't fail the entire component if notes can't be loaded
        // Just show an empty dropdown
        setNotes([]);
      } finally {
        setIsLoadingNotes(false);
      }
    };

    fetchNotes();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleAddTag = () => {
    if (newTag.trim() && !tags.includes(newTag.trim())) {
      onTagsChange([...tags, newTag.trim()]);
      setNewTag("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onTagsChange(tags.filter(tag => tag !== tagToRemove));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddTag();
    }
  };



  return (
    <aside 
      className="w-1/3 bg-[var(--card)] h-screen overflow-hidden relative flex flex-col"
      style={{ 
        borderLeft: '1px solid #e5e7eb'
      }}
    >
      {/* Custom CSS for sliders */}
      <style jsx>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          height: 16px;
          width: 16px;
          border-radius: 50%;
          background: var(--primary);
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
        .slider::-moz-range-thumb {
          height: 16px;
          width: 16px;
          border-radius: 50%;
          background: var(--primary);
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
      `}</style>
      <div className="p-4 space-y-5 flex-1 overflow-y-auto">
        {/* Tags Section */}
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <Tag className="w-4 h-4 text-[var(--muted)]" />
            <h3 className="font-medium text-[var(--foreground)]">Tags</h3>
          </div>

          {/* Tag Input */}
          <div className="flex space-x-2">
            <input
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Add a tag..."
              className="flex-1 px-3 py-2 text-sm border-[0.5px] border-[var(--border)] rounded-md bg-[var(--background)] text-[var(--foreground)] placeholder-[var(--muted)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)] focus:border-[var(--primary)]"
            />
            <button
              onClick={handleAddTag}
              className="w-6 h-6 bg-[var(--primary)] text-white rounded-md hover:bg-[var(--primary)]/90 transition-all duration-200 flex items-center justify-center shadow-sm hover:shadow-md active:scale-95"
            >
              <svg 
                viewBox="0 0 24 24" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="2.5" 
                strokeLinecap="round" 
                strokeLinejoin="round"
                className="w-3 h-3"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </div>

          {/* Tag Display */}
          <div className="flex flex-wrap gap-2">
            {tags.map((tag, index) => (
              <span
                key={index}
                className="inline-flex items-center px-2 py-1 text-xs bg-[var(--accent)] text-[var(--foreground)] rounded-full"
              >
                {tag}
                <button
                  onClick={() => handleRemoveTag(tag)}
                  className="ml-1 hover:text-red-500 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Self-Assessment Section */}
        <div className="space-y-4">
          <div className="flex items-center space-x-2">
            <Target className="w-4 h-4 text-[var(--muted)]" />
            <h3 className="font-medium text-[var(--foreground)]">Self-Assessment</h3>
          </div>

          {/* Difficulty Level */}
          <div className="space-y-2">
            <label className="text-sm text-[var(--foreground)]">
              Difficulty: {difficulty.toFixed(1)}
            </label>
            <input
              type="range"
              min="1"
              max="5"
              step="0.1"
              value={difficulty}
              onChange={(e) => onDifficultyChange(parseFloat(e.target.value))}
              className="w-full h-2 bg-[var(--accent)] rounded-lg appearance-none cursor-pointer slider"
            />
          </div>

          {/* Importance Level */}
          <div className="space-y-2">
            <label className="text-sm text-[var(--foreground)]">
              Importance: {importance.toFixed(1)}
            </label>
            <input
              type="range"
              min="1"
              max="5"
              step="0.1"
              value={importance}
              onChange={(e) => onImportanceChange(parseFloat(e.target.value))}
              className="w-full h-2 bg-[var(--accent)] rounded-lg appearance-none cursor-pointer slider"
            />
          </div>
        </div>

        {/* Source Note Assignment Section */}
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <BookOpen className="w-4 h-4 text-[var(--muted)]" />
            <h3 className="font-medium text-[var(--foreground)]">Source Note</h3>
          </div>

          {/* Custom Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              disabled={isLoadingNotes}
              className="w-full px-3 py-2 text-sm border-[0.5px] border-[var(--border)] rounded-md bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)] focus:border-[var(--primary)] flex items-center justify-between"
            >
              <span className="truncate">
                {isLoadingNotes
                  ? "Loading notes..."
                  : sourceNoteId
                    ? notes.find(n => n.id === sourceNoteId)?.title || "Unknown note"
                    : "No source note"
                }
              </span>
              <ChevronDown className={`w-4 h-4 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isDropdownOpen && !isLoadingNotes && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-[var(--background)] border border-[var(--border)] rounded-md shadow-lg z-10 max-h-48 overflow-y-auto">
                <button
                  onClick={() => {
                    onSourceNoteChange(null);
                    setIsDropdownOpen(false);
                  }}
                  className="w-full px-3 py-2 text-sm text-left hover:bg-[var(--accent)] transition-colors"
                >
                  No source note
                </button>
                {notes.map((note) => (
                  <button
                    key={note.id}
                    onClick={() => {
                      onSourceNoteChange(note.id);
                      setIsDropdownOpen(false);
                    }}
                    className="w-full px-3 py-2 text-sm text-left hover:bg-[var(--accent)] transition-colors truncate"
                  >
                    {note.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
