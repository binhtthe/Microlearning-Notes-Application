"use client";

import { useState } from 'react';
import { Tag, X } from 'lucide-react';
import { normalizeScore, formatScore } from '../../utils/scoreValidation';
import '../../styles/sliders.css';

interface Atom {
  id: string;
  content: string;
  importance: number; // Now supports decimal values 1.0-5.0 with 0.1 precision
  difficulty: number; // Now supports decimal values 1.0-5.0 with 0.1 precision
  tags?: string[];
}

interface AtomEditorProps {
  atom: Atom;
  onSave: (updatedAtom: Atom) => void;
  onCancel: () => void;
}

export default function AtomEditor({ atom, onSave, onCancel }: AtomEditorProps) {
  const [editedAtom, setEditedAtom] = useState<Atom>({ ...atom });
  const [newTag, setNewTag] = useState('');

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setEditedAtom({ ...editedAtom, content: e.target.value });
  };

  const handleImportanceChange = (value: number) => {
    const normalizedValue = normalizeScore(value);
    setEditedAtom({ ...editedAtom, importance: normalizedValue });
  };

  const handleDifficultyChange = (value: number) => {
    const normalizedValue = normalizeScore(value);
    setEditedAtom({ ...editedAtom, difficulty: normalizedValue });
  };

  const handleAddTag = () => {
    if (newTag.trim() && !editedAtom.tags?.includes(newTag.trim())) {
      setEditedAtom({
        ...editedAtom,
        tags: [...(editedAtom.tags || []), newTag.trim()]
      });
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setEditedAtom({
      ...editedAtom,
      tags: editedAtom.tags?.filter(tag => tag !== tagToRemove)
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  return (
    <div className="bg-white p-5 rounded-lg shadow-lg max-w-md w-full">
      <h3 className="text-lg font-semibold mb-4">Edit Atom</h3>
      
      <div className="mb-4">
        <label className="block text-sm font-medium mb-1">Content</label>
        <textarea
          className="w-full p-3 border rounded-md h-32 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={editedAtom.content}
          onChange={handleContentChange}
        />
      </div>
      
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-sm font-medium mb-2">
            Importance: {formatScore(editedAtom.importance)}
          </label>
          <input
            type="range"
            min="1.0"
            max="5.0"
            step="0.1"
            value={editedAtom.importance}
            onChange={(e) => handleImportanceChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider-yellow"
          />
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>1.0 Low</span>
            <span>3.0 Medium</span>
            <span>5.0 High</span>
          </div>
          <input
            type="number"
            min="1.0"
            max="5.0"
            step="0.1"
            value={editedAtom.importance}
            onChange={(e) => handleImportanceChange(parseFloat(e.target.value) || 3.0)}
            className="mt-2 w-full p-2 border rounded-md text-center focus:outline-none focus:ring-2 focus:ring-yellow-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">
            Difficulty: {formatScore(editedAtom.difficulty)}
          </label>
          <input
            type="range"
            min="1.0"
            max="5.0"
            step="0.1"
            value={editedAtom.difficulty}
            onChange={(e) => handleDifficultyChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider-purple"
          />
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>1.0 Easy</span>
            <span>3.0 Medium</span>
            <span>5.0 Hard</span>
          </div>
          <input
            type="number"
            min="1.0"
            max="5.0"
            step="0.1"
            value={editedAtom.difficulty}
            onChange={(e) => handleDifficultyChange(parseFloat(e.target.value) || 3.0)}
            className="mt-2 w-full p-2 border rounded-md text-center focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
      </div>
      
      <div className="mb-4">
        <label className="block text-sm font-medium mb-1">Tags</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {editedAtom.tags?.map(tag => (
            <div key={tag} className="flex items-center bg-blue-100 text-blue-800 px-2 py-1 rounded-md text-sm">
              <Tag size={12} className="mr-1" />
              <span>{tag}</span>
              <button
                onClick={() => handleRemoveTag(tag)}
                className="ml-1 text-blue-600 hover:text-blue-800"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
        <div className="flex">
          <input
            type="text"
            className="flex-1 p-2 border rounded-l-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Add a tag..."
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button
            type="button"
            className="px-3 py-2 bg-blue-600 text-white rounded-r-md hover:bg-blue-700"
            onClick={handleAddTag}
          >
            Add
          </button>
        </div>
      </div>
      
      <div className="flex justify-end gap-2 mt-6">
        <button
          type="button"
          className="px-4 py-2 border rounded-md hover:bg-gray-100"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="button"
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          onClick={() => onSave(editedAtom)}
        >
          Save
        </button>
      </div>
    </div>
  );
}
