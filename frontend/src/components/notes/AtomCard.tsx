"use client";

import { Star, Brain, Tag, Edit, Trash, LinkIcon, FolderPlus } from 'lucide-react';

interface Atom {
  id: string;
  title: string;
  content: string;
  importance: number;
  difficulty: number;
  tags?: string[];
}

interface AtomCardProps {
  atom: Atom;
  onEdit: () => void;
  onDelete: () => void;
  onCreateLink?: () => void;
  onAddToCollection?: () => void;
  isLinkMode?: boolean;
}

// Helper function to get star color based on importance (1-5 scale)
const getStarColor = (importance: number): string => {
  const intensity = importance / 5; // Convert to 0-1 scale
  // Use HSL for better color control: hue=45 (yellow/gold), saturation=90%, lightness varies
  const lightness = 30 + (intensity * 40); // Range from 30% to 70% lightness
  const saturation = 60 + (intensity * 30); // Range from 60% to 90% saturation
  return `hsl(45, ${saturation}%, ${lightness}%)`;
};

// Helper function to get brain color based on difficulty (1-5 scale)
const getBrainColor = (difficulty: number): string => {
  const intensity = difficulty / 5; // Convert to 0-1 scale
  // Use HSL for better color control: hue=270 (purple), saturation=80%, lightness varies
  const lightness = 40 + (intensity * 30); // Range from 40% to 70% lightness
  const saturation = 50 + (intensity * 40); // Range from 50% to 90% saturation
  return `hsl(270, ${saturation}%, ${lightness}%)`;
};



export default function AtomCard({ 
  atom, 
  onEdit, 
  onDelete, 
  onCreateLink, 
  onAddToCollection,
  isLinkMode = false 
}: AtomCardProps) {
  return (
    <div className={`
      p-4 rounded-lg shadow transition-all border border-[var(--border)]
      ${isLinkMode ? 'border-2 border-blue-500 bg-blue-50' : 'bg-[var(--card)]'}
    `}>
      <div className="mb-3">
        <div className="font-bold text-[var(--foreground)] mb-2">
          {atom.title}
        </div>
        <div className="text-[var(--foreground)]">
          {atom.content}
        </div>
      </div>
      
      <div className="flex flex-wrap gap-2 mb-3">
        {atom.tags?.map(tag => (
          <div key={tag} className="flex items-center bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 px-2 py-1 rounded-md text-xs">
            <Tag size={12} className="mr-1" />
            <span>{tag}</span>
          </div>
        ))}
      </div>
      
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="flex items-center">
            <Star
              size={16}
              className="mr-1"
              style={{ color: getStarColor(atom.importance) }}
              fill={getStarColor(atom.importance)}
            />
            <span className="text-sm text-[var(--foreground-secondary)]">{atom.importance}/5</span>
          </div>
          <div className="flex items-center">
            <Brain
              size={16}
              className="mr-1"
              style={{ color: getBrainColor(atom.difficulty) }}
              fill={getBrainColor(atom.difficulty)}
            />
            <span className="text-sm text-[var(--foreground-secondary)]">{atom.difficulty}/5</span>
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
          <button
            onClick={onEdit}
            className="p-1.5 rounded-full hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
            title="Edit atom"
          >
            <Edit size={16} />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 rounded-full hover:bg-red-100 text-red-600"
            title="Delete atom"
          >
            <Trash size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
