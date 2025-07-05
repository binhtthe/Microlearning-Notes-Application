"use client";

import { useState } from 'react';
import { Star, Brain, Tag, Edit, Trash, LinkIcon, FolderPlus, Check, X, Plus } from 'lucide-react';
import '../../styles/sliders.css';

interface Atom {
  id: string;
  title: string;
  content: string;
  importance: number; // Now supports decimal values 1.0-5.0 with 0.1 precision
  difficulty: number; // Now supports decimal values 1.0-5.0 with 0.1 precision
  tags?: string[];
}

interface AtomCardProps {
  atom: Atom;
  onEdit: (atomId: string, updatedAtom: { title: string; content: string; tags: string[]; importance?: number; difficulty?: number }) => void;
  onDelete: () => void;
  onCreateLink?: () => void;
  onAddToCollection?: () => void;
  isLinkMode?: boolean;
}

// Difficulty indicator component with single brain icon divided into 5 parts
function DifficultyIndicator({ level }: { level: number }) {
  const fillPercentage = (level / 5) * 100;

  return (
    <div className="relative">
      {/* Background brain (unfilled) */}
      <Brain
        size={16}
        className="text-gray-300"
        fill="none"
        stroke="currentColor"
      />
      {/* Filled portion */}
      <div
        className="absolute top-0 left-0 overflow-hidden"
        style={{ width: `${fillPercentage}%` }}
      >
        <Brain
          size={16}
          className="text-purple-600"
          fill="currentColor"
        />
      </div>
    </div>
  );
}

// Importance indicator component with single star icon divided into 5 parts
function ImportanceIndicator({ level }: { level: number }) {
  const fillPercentage = (level / 5) * 100;

  return (
    <div className="relative">
      {/* Background star (unfilled) */}
      <Star
        size={16}
        className="text-gray-300"
        fill="none"
        stroke="currentColor"
      />
      {/* Filled portion */}
      <div
        className="absolute top-0 left-0 overflow-hidden"
        style={{ width: `${fillPercentage}%` }}
      >
        <Star
          size={16}
          className="text-yellow-500"
          fill="currentColor"
        />
      </div>
    </div>
  );
}



export default function AtomCard({ 
  atom, 
  onEdit, 
  onDelete, 
  onCreateLink, 
  onAddToCollection,
  isLinkMode = false
}: AtomCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(atom.title);
  const [editContent, setEditContent] = useState(atom.content);
  const [editTags, setEditTags] = useState(atom.tags || []);
  const [editImportance, setEditImportance] = useState(atom.importance);
  const [editDifficulty, setEditDifficulty] = useState(atom.difficulty);
  const [newTag, setNewTag] = useState('');

  const handleStartEdit = () => {
    setIsEditing(true);
    setEditTitle(atom.title);
    setEditContent(atom.content);
    setEditTags([...atom.tags || []]);
    setEditImportance(atom.importance);
    setEditDifficulty(atom.difficulty);
    setNewTag('');
  };

  const handleSaveEdit = () => {
    onEdit(atom.id, {
      title: editTitle,
      content: editContent,
      tags: editTags,
      importance: editImportance,
      difficulty: editDifficulty
    });

    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditTitle(atom.title);
    setEditContent(atom.content);
    setEditTags([...atom.tags || []]);
    setNewTag('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setEditTags(editTags.filter(tag => tag !== tagToRemove));
  };

  const handleAddTag = () => {
    const trimmedTag = newTag.trim().toLowerCase(); // Convert to lowercase for consistency
    if (trimmedTag && !editTags.map(t => t.toLowerCase()).includes(trimmedTag)) {
      setEditTags([...editTags, newTag.trim()]);
      setNewTag('');
    }
  };

  const handleTagKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };
  return (
    <div className={`
      p-4 rounded-lg shadow transition-all border border-[var(--border)]
      ${isLinkMode ? 'border-2 border-blue-500 bg-blue-50' : 'bg-[var(--card)]'}
    `}>
      
      <div className="mb-3">
        {isEditing ? (
          <>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full font-bold text-[var(--foreground)] mb-2 p-2 border border-[var(--border)] rounded bg-[var(--background)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              placeholder="Atom title..."
            />
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="w-full text-[var(--foreground)] p-2 border border-[var(--border)] rounded bg-[var(--background)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] resize-none"
              rows={3}
              placeholder="Atom content..."
            />
            
            {/* Enhanced Tag Editing - Moved to main tags section */}
          </>
        ) : (
          <>
            <div className="font-bold text-[var(--foreground)] mb-2">
              {atom.title}
            </div>
            <div className="text-[var(--foreground)]">
              {atom.content}
            </div>
          </>
        )}
      </div>
      
      {/* Tags Section - Only show once */}
      <div className="flex flex-wrap gap-2 mb-3">
        {isEditing ? (
          /* Edit Mode: Interactive tags with remove functionality */
          <>
            {editTags.map((tag, index) => (
              <div
                key={index}
                className="group flex items-center bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded-md text-xs transition-all hover:bg-blue-200 dark:hover:bg-blue-800 cursor-pointer"
              >
                <Tag size={12} className="mr-1" />
                <span>{tag}</span>
                <button
                  onClick={() => handleRemoveTag(tag)}
                  className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-blue-600 dark:text-blue-300 hover:text-red-600 dark:hover:text-red-400 p-0.5 rounded-full hover:bg-red-100 dark:hover:bg-red-900"
                  title="Remove tag"
                >
                  <X size={10} />
                </button>
              </div>
            ))}
            
            {/* Add New Tag Interface */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyPress={handleTagKeyPress}
                className="text-xs px-2 py-1 border border-[var(--border)] rounded bg-[var(--background)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)] min-w-0 max-w-[120px]"
                placeholder="Add tag..."
                maxLength={20}
              />
              <button
                onClick={handleAddTag}
                disabled={!newTag.trim() || editTags.map(t => t.toLowerCase()).includes(newTag.trim().toLowerCase())}
                className="flex items-center gap-1 px-2 py-1 text-xs rounded bg-[var(--primary)] text-white disabled:bg-gray-300 disabled:cursor-not-allowed hover:bg-[var(--primary-hover)] transition-colors"
                title={
                  !newTag.trim() 
                    ? "Enter a tag name" 
                    : editTags.map(t => t.toLowerCase()).includes(newTag.trim().toLowerCase()) 
                      ? "Tag already exists" 
                      : "Add tag"
                }
              >
                <Plus size={10} />
                <span>Add</span>
              </button>
            </div>
            
            {editTags.length === 0 && (
              <div className="text-xs text-[var(--muted)] italic">No tags yet. Add some above!</div>
            )}

            {/* Importance and Difficulty Sliders in Edit Mode */}
            <div className="w-full mt-4 p-4 bg-[var(--accent)] rounded-lg border border-[var(--border)] shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-medium text-[var(--foreground)]">Assessment Scores</div>
                <div className="text-xs text-[var(--muted)]">AI-generated • Editable</div>
              </div>

              {/* Importance Slider */}
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Star size={14} className="text-yellow-500 fill-current" />
                    <span className="text-sm text-[var(--foreground-secondary)]">Importance</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-semibold text-[var(--foreground)]">{editImportance.toFixed(1)}</span>
                    <span className="text-xs text-[var(--muted)]">/5.0</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="1.0"
                  max="5.0"
                  step="0.1"
                  value={editImportance}
                  onChange={(e) => setEditImportance(parseFloat(e.target.value))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider-yellow"
                />
                <div className="flex justify-between text-xs text-[var(--muted)] mt-1">
                  <span>Low</span>
                  <span>Critical</span>
                </div>
              </div>

              {/* Difficulty Slider */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Brain size={14} className="text-purple-600 fill-current" />
                    <span className="text-sm text-[var(--foreground-secondary)]">Difficulty</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-semibold text-[var(--foreground)]">{editDifficulty.toFixed(1)}</span>
                    <span className="text-xs text-[var(--muted)]">/5.0</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="1.0"
                  max="5.0"
                  step="0.1"
                  value={editDifficulty}
                  onChange={(e) => setEditDifficulty(parseFloat(e.target.value))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider-purple"
                />
                <div className="flex justify-between text-xs text-[var(--muted)] mt-1">
                  <span>Easy</span>
                  <span>Very Hard</span>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* View Mode: Read-only tags */
          <>
            {atom.tags?.map((tag, index) => (
              <div key={index} className="flex items-center bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 px-2 py-1 rounded-md text-xs transition-colors hover:bg-blue-200 dark:hover:bg-blue-800">
                <Tag size={12} className="mr-1" />
                <span>{tag}</span>
              </div>
            ))}
            {(!atom.tags || atom.tags.length === 0) && (
              <div className="text-xs text-[var(--muted)] italic">No tags</div>
            )}
          </>
        )}
      </div>
      
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div
            className="flex items-center"
            title={`Importance: ${isEditing ? editImportance.toFixed(1) : atom.importance.toFixed(1)}/5.0`}
          >
            <ImportanceIndicator level={isEditing ? editImportance : atom.importance} />
          </div>
          <div
            className="flex items-center"
            title={`Difficulty: ${isEditing ? editDifficulty.toFixed(1) : atom.difficulty.toFixed(1)}/5.0`}
          >
            <DifficultyIndicator level={isEditing ? editDifficulty : atom.difficulty} />
          </div>
        </div>
        
        <div className="flex gap-1">
          {onAddToCollection && (
            <button
              onClick={onAddToCollection}
              className="p-1.5 rounded-full hover:bg-yellow-100 text-yellow-600"
              title="Add to collection"
            >
              <FolderPlus size={16} />
            </button>
          )}
          {onCreateLink && (
            <button
              onClick={onCreateLink}
              className="p-1.5 rounded-full hover:bg-blue-100 text-blue-600"
              title="Create link with this atom"
            >
              <LinkIcon size={16} />
            </button>
          )}
          {isEditing ? (
            <>
              <button
                onClick={handleSaveEdit}
                className="p-1.5 rounded-full hover:bg-green-100 text-green-600"
                title="Save changes"
              >
                <Check size={16} />
              </button>
              <button
                onClick={handleCancelEdit}
                className="p-1.5 rounded-full hover:bg-red-100 text-red-600"
                title="Cancel editing"
              >
                <X size={16} />
              </button>
            </>
          ) : (
            <button
              onClick={handleStartEdit}
              className="p-1.5 rounded-full hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
              title="Edit atom"
            >
              <Edit size={16} />
            </button>
          )}
          {!isEditing && (
            <button
              onClick={onDelete}
              className="p-1.5 rounded-full hover:bg-red-100 text-red-600"
              title="Delete atom"
            >
              <Trash size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
