"use client";

import { useState } from 'react';
import { Star, Brain, Tag, X } from 'lucide-react';

interface Atom {
  id: string;
  content: string;
  importance: number;
  difficulty: number;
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
    setEditedAtom({ ...editedAtom, importance: value });
  };

  const handleDifficultyChange = (value: number) => {
    setEditedAtom({ ...editedAtom, difficulty: value });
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
          <label className="block text-sm font-medium mb-1">Importance</label>
          <div className="flex space-x-1">
            {[1, 2, 3, 4, 5].map(value => (
              <button
                key={value}
                onClick={() => handleImportanceChange(value)}
                className={`p-1 rounded ${
                  value <= editedAtom.importance 
                    ? 'text-yellow-500' 
                    : 'text-gray-300'
                }`}
              >
                <Star size={20} fill={value <= editedAtom.importance ? 'currentColor' : 'none'} />
              </button>
            ))}
          </div>
        </div>
        
        <div>
          <label className="block text-sm font-medium mb-1">Difficulty</label>
          <div className="flex space-x-1">
            {[1, 2, 3, 4, 5].map(value => (
              <button
                key={value}
                onClick={() => handleDifficultyChange(value)}
                className={`p-1 rounded ${
                  value <= editedAtom.difficulty 
                    ? 'text-purple-500' 
                    : 'text-gray-300'
                }`}
              >
                <Brain size={20} fill={value <= editedAtom.difficulty ? 'currentColor' : 'none'} />
              </button>
            ))}
          </div>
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
