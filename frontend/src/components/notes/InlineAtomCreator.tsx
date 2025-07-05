"use client";

import React, { useState } from 'react';
import { X, Plus, Star, Brain } from 'lucide-react';

interface InlineAtomCreatorProps {
  onSave: (atomData: {
    title: string;
    content: string;
    tags: string[];
    importance: number;
    difficulty: number;
  }) => void;
  onCancel: () => void;
}

export function InlineAtomCreator({ onSave, onCancel }: InlineAtomCreatorProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [importance, setImportance] = useState(3.0);
  const [difficulty, setDifficulty] = useState(3.0);

  const handleSave = () => {
    if (!title.trim() || !content.trim()) {
      return;
    }

    onSave({
      title: title.trim(),
      content: content.trim(),
      tags,
      importance,
      difficulty
    });

    // Reset form
    setTitle('');
    setContent('');
    setTags([]);
    setNewTag('');
    setImportance(3.0);
    setDifficulty(3.0);
  };

  const handleAddTag = () => {
    const trimmedTag = newTag.trim();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      setTags([...tags, trimmedTag]);
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const handleTagKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4 shadow transition-all mb-4">

      {/* Title Input */}
      <div className="mb-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter atom title..."
          className="w-full text-sm font-semibold bg-transparent border border-transparent rounded-md px-2 py-1 outline-none text-[var(--foreground)] placeholder-[var(--muted)] focus:border-[var(--border)] focus:bg-[var(--accent)] transition-all"
          style={{ minHeight: '1.5rem' }}
        />
      </div>

      {/* Content Input */}
      <div className="mb-4">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Describe the concept, definition, or key information..."
          className="w-full text-sm bg-transparent border border-transparent rounded-md px-2 py-1 outline-none text-[var(--foreground-secondary)] placeholder-[var(--muted)] resize-none focus:border-[var(--border)] focus:bg-[var(--accent)] transition-all"
          rows={3}
          style={{ minHeight: '4rem' }}
        />
      </div>

      {/* Tags Section */}
      <div className="mb-4">
        <div className="flex flex-wrap gap-1 mb-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2 py-1 bg-[var(--accent)] text-[var(--foreground)] text-xs rounded-md"
            >
              {tag}
              <button
                onClick={() => handleRemoveTag(tag)}
                className="hover:text-red-500 transition-colors"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyPress={handleTagKeyPress}
            placeholder="Add a tag..."
            className="flex-1 px-2 py-1 text-xs border border-[var(--border)] rounded-md bg-[var(--background)] text-[var(--foreground)] placeholder-[var(--muted)] focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            onClick={handleAddTag}
            className="px-2 py-1 bg-[var(--accent)] text-[var(--foreground)] rounded-md hover:bg-[var(--accent-hover)] transition-colors"
          >
            <Plus size={12} />
          </button>
        </div>
      </div>

      {/* Assessment Scores Section - Streamlined Design */}
      <div className="w-full p-3 bg-[var(--accent)] rounded-lg border border-[var(--border)] mb-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-[var(--foreground)]">Assessment Scores</span>
          <span className="text-xs text-[var(--muted)]">AI-generated • Editable</span>
        </div>
        
        {/* Importance Section */}
        <div className="mb-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Star size={14} className="text-yellow-500 fill-current" />
              <span className="text-sm text-[var(--foreground)]">Importance</span>
            </div>
            <span className="text-sm font-semibold text-[var(--foreground)] tabular-nums">
              {importance.toFixed(1)}/5.0
            </span>
          </div>
          <input
            type="range"
            min="1.0"
            max="5.0"
            step="0.1"
            value={importance}
            onChange={(e) => setImportance(parseFloat(e.target.value))}
            className="w-full slider-yellow"
          />
        </div>
        
        {/* Difficulty Section */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Brain size={14} className="text-purple-600 fill-current" />
              <span className="text-sm text-[var(--foreground)]">Difficulty</span>
            </div>
            <span className="text-sm font-semibold text-[var(--foreground)] tabular-nums">
              {difficulty.toFixed(1)}/5.0
            </span>
          </div>
          <input
            type="range"
            min="1.0"
            max="5.0"
            step="0.1"
            value={difficulty}
            onChange={(e) => setDifficulty(parseFloat(e.target.value))}
            className="w-full slider-purple"
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-end gap-2">
        <button
          onClick={onCancel}
          className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors"
          title="Cancel"
        >
          <X size={16} />
        </button>
        <button
          onClick={handleSave}
          disabled={!title.trim() || !content.trim()}
          className="p-2 text-green-700 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          title="Save Atom"
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}
