"use client";

import { useState } from 'react';
import { ArrowBigRight, X } from 'lucide-react';

interface Atom {
  id: string;
  content: string;
  importance: number;
  difficulty: number;
}

interface AtomLinkCreatorProps {
  sourceAtom: Atom;
  targetAtoms: Atom[];
  onCreateLink: (sourceId: string, targetId: string, strength: number, type: 'new-old' | 'new-new') => void;
  onCancel: () => void;
}

export default function AtomLinkCreator({
  sourceAtom,
  targetAtoms,
  onCreateLink,
  onCancel
}: AtomLinkCreatorProps) {
  const [selectedTarget, setSelectedTarget] = useState<string>('');
  const [linkStrength, setLinkStrength] = useState(50);
  const [linkType, setLinkType] = useState<'new-old' | 'new-new'>('new-old');

  const handleCreateLink = () => {
    if (selectedTarget) {
      onCreateLink(sourceAtom.id, selectedTarget, linkStrength, linkType);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-lg max-w-md w-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Create Link</h3>
        <button
          onClick={onCancel}
          className="text-gray-400 hover:text-gray-600"
        >
          <X size={20} />
        </button>
      </div>

      {/* Source Atom */}
      <div className="mb-4">
        <label className="block text-sm font-medium mb-2">From:</label>
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
          <p className="text-sm text-blue-800">{sourceAtom.content}</p>
        </div>
      </div>

      {/* Target Atom Selection */}
      <div className="mb-4">
        <label className="block text-sm font-medium mb-2">To:</label>
        <select
          value={selectedTarget}
          onChange={(e) => setSelectedTarget(e.target.value)}
          className="w-full p-3 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Select target atom...</option>
          {targetAtoms.map(atom => (
            <option key={atom.id} value={atom.id}>
              {atom.content.length > 50 ? atom.content.substring(0, 50) + '...' : atom.content}
            </option>
          ))}
        </select>
      </div>

      {/* Link Strength */}
      <div className="mb-4">
        <label className="block text-sm font-medium mb-2">
          Link Strength: {linkStrength}%
        </label>
        <input
          type="range"
          min="1"
          max="100"
          value={linkStrength}
          onChange={(e) => setLinkStrength(parseInt(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>Weak</span>
          <span>Strong</span>
        </div>
      </div>

      {/* Link Type */}
      <div className="mb-6">
        <label className="block text-sm font-medium mb-2">Link Type:</label>
        <div className="space-y-2">
          <label className="flex items-center">
            <input
              type="radio"
              value="new-old"
              checked={linkType === 'new-old'}
              onChange={(e) => setLinkType(e.target.value as 'new-old')}
              className="mr-2"
            />
            <span className="text-sm">New → Old (builds upon existing knowledge)</span>
          </label>
          <label className="flex items-center">
            <input
              type="radio"
              value="new-new"
              checked={linkType === 'new-new'}
              onChange={(e) => setLinkType(e.target.value as 'new-new')}
              className="mr-2"
            />
            <span className="text-sm">New ↔ New (related concepts)</span>
          </label>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-end gap-2">
        <button
          onClick={onCancel}
          className="px-4 py-2 border rounded-md hover:bg-gray-100"
        >
          Cancel
        </button>
        <button
          onClick={handleCreateLink}
          disabled={!selectedTarget}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ArrowBigRight size={16} />
          Create Link
        </button>
      </div>
    </div>
  );
}
