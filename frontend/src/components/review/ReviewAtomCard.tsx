"use client";

import { useState } from 'react';
import { ExtractedAtom } from '../../types/atom';
import { Card, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Clock, Brain, Target, ChevronDown, ChevronUp, Play } from 'lucide-react';

interface ReviewAtomCardProps {
  atom: ExtractedAtom;
  showContent?: boolean;
  onStartReview?: (atomId: string) => void;
  className?: string;
}

export default function ReviewAtomCard({ 
  atom, 
  showContent = false, 
  onStartReview, 
  className = "" 
}: ReviewAtomCardProps) {
  const [isExpanded, setIsExpanded] = useState(showContent);

  // Calculate if atom is overdue
  const isOverdue = new Date(atom.nextReviewDate!) < new Date();
  const daysSinceLastReview = atom.lastReviewDate 
    ? Math.floor((Date.now() - new Date(atom.lastReviewDate).getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  // Get mastery level color
  const getMasteryColor = (level: number) => {
    if (level >= 80) return 'text-[var(--success)]';
    if (level >= 60) return 'text-[var(--warning)]';
    return 'text-[var(--error)]';
  };

  // Calculate mastery level from ease factor (2.5 is default, higher is better)
  const masteryLevel = Math.min(100, Math.round(((atom.easeFactor || 2.5) - 1.3) * 50));

  // Get difficulty color
  const getDifficultyColor = (score?: number) => {
    if (!score) return 'text-[var(--muted)]';
    if (score >= 0.7) return 'text-[var(--error)]';
    if (score >= 0.4) return 'text-[var(--warning)]';
    return 'text-[var(--success)]';
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return `${Math.floor(diffDays / 30)} months ago`;
  };

  return (
    <Card 
      hover 
      className={`
        ${className}
        ${isOverdue ? 'border-l-4 border-l-[var(--error)]' : ''}
        transition-all duration-200
      `}
    >
      <CardContent className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-[var(--foreground)] truncate">
              {atom.title}
            </h3>
            <div className="flex items-center space-x-4 mt-1">
              <span className={`text-xs px-2 py-1 rounded-full bg-[var(--accent)] ${isOverdue ? 'text-[var(--error)]' : 'text-[var(--muted)]'}`}>
                {isOverdue ? 'Overdue' : 'Due Today'}
              </span>
              <div className="flex items-center space-x-1 text-xs text-[var(--muted)]">
                <Target className="w-3 h-3" />
                <span>Review #{atom.reviewCount}</span>
              </div>
            </div>
          </div>
          
          {/* Mastery Level Circle */}
          <div className="flex-shrink-0 ml-4">
            <div className="relative w-12 h-12">
              <svg className="w-12 h-12 transform -rotate-90" viewBox="0 0 36 36">
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2"
                />
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray={`${masteryLevel}, 100`}
                  className={getMasteryColor(masteryLevel)}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className={`text-xs font-medium ${getMasteryColor(masteryLevel)}`}>
                  {masteryLevel}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="flex items-center justify-between text-xs text-[var(--muted)] mb-3">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1">
              <Clock className="w-3 h-3" />
              <span>Last: {atom.lastReviewDate ? formatDate(atom.lastReviewDate) : 'Never'}</span>
            </div>
            <div className="flex items-center space-x-1">
              <Brain className={`w-3 h-3 ${getDifficultyColor(atom.difficultyScore)}`} />
              <span>Difficulty: {atom.difficultyScore ? Math.round(atom.difficultyScore * 5) : 'N/A'}/5</span>
            </div>
          </div>
          
          {/* Tags */}
          <div className="flex items-center space-x-1">
            {atom.tags.slice(0, 2).map((tag, index) => (
              <span 
                key={index}
                className="px-2 py-0.5 bg-[var(--accent)] text-[var(--muted)] rounded text-xs"
              >
                {tag}
              </span>
            ))}
            {atom.tags.length > 2 && (
              <span className="text-[var(--muted)]">+{atom.tags.length - 2}</span>
            )}
          </div>
        </div>

        {/* Content Preview */}
        {isExpanded && (
          <div className="mb-3 p-3 bg-[var(--accent)] rounded-lg">
            <p className="text-sm text-[var(--foreground)] leading-relaxed">
              {atom.content}
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="w-4 h-4 mr-1" />
                Hide Content
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4 mr-1" />
                Preview
              </>
            )}
          </Button>

          {onStartReview && (
            <Button
              size="sm"
              onClick={() => onStartReview(atom.atomId)}
              className={`
                ${isOverdue 
                  ? 'bg-[var(--error)] hover:bg-[var(--error)]/90' 
                  : 'bg-[var(--primary)] hover:bg-[var(--primary-hover)]'
                }
              `}
            >
              <Play className="w-4 h-4 mr-1" />
              {isOverdue ? 'Review Now' : 'Start Review'}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
