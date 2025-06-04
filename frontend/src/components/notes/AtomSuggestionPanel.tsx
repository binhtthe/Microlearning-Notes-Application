"use client";

import { useState, useEffect } from 'react';
import { 
  Lightbulb, Brain, TrendingUp, Link as LinkIcon, 
  RefreshCw, ThumbsUp, ThumbsDown, Sparkles, Target,
  Plus
} from 'lucide-react';

interface Atom {
  id: string;
  content: string;
  importance: number;
  difficulty: number;
  tags?: string[];
}

interface Suggestion {
  id: string;
  type: 'atom' | 'link' | 'improvement' | 'related';
  title: string;
  description: string;
  confidence: number;
  atomId?: string;
  targetAtomId?: string;
  suggestedContent?: string;
  reasoning: string;
}

interface AtomSuggestionPanelProps {
  atoms: Atom[];
  currentNote: string;
  onAcceptSuggestion: (suggestion: Suggestion) => void;
  onRejectSuggestion: (suggestionId: string) => void;
  className?: string;
}

export default function AtomSuggestionPanel({
  atoms,
  currentNote,
  onAcceptSuggestion,
  onRejectSuggestion,
  className = ""
}: AtomSuggestionPanelProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedType, setSelectedType] = useState<'all' | 'atom' | 'link' | 'improvement' | 'related'>('all');

  // Generate AI-powered suggestions
  useEffect(() => {
    const generateSuggestions = () => {
      setLoading(true);
      
      // Simulate AI suggestion generation
      setTimeout(() => {
        const newSuggestions: Suggestion[] = [];

        // Atom extraction suggestions
        if (currentNote.length > 100) {
          newSuggestions.push({
            id: `atom-${Date.now()}-1`,
            type: 'atom',
            title: 'Extract Key Definition',
            description: 'Found a potential definition that could be extracted as an atom',
            confidence: 0.85,
            suggestedContent: currentNote.substring(0, 80) + '...',
            reasoning: 'This text contains a clear definition pattern with explanatory content'
          });
        }

        // Link suggestions between existing atoms
        if (atoms.length >= 2) {
          const randomAtom1 = atoms[Math.floor(Math.random() * atoms.length)];
          const randomAtom2 = atoms[Math.floor(Math.random() * atoms.length)];
          
          if (randomAtom1.id !== randomAtom2.id) {
            newSuggestions.push({
              id: `link-${Date.now()}-1`,
              type: 'link',
              title: 'Connect Related Concepts',
              description: `Link "${randomAtom1.content.substring(0, 20)}..." with "${randomAtom2.content.substring(0, 20)}..."`,
              confidence: 0.72,
              atomId: randomAtom1.id,
              targetAtomId: randomAtom2.id,
              reasoning: 'These atoms share similar conceptual themes and could benefit from being linked'
            });
          }
        }

        // Improvement suggestions
        if (atoms.length > 0) {
          const lowImportanceAtoms = atoms.filter(atom => atom.importance < 3);
          if (lowImportanceAtoms.length > 0) {
            const atom = lowImportanceAtoms[0];
            newSuggestions.push({
              id: `improvement-${Date.now()}-1`,
              type: 'improvement',
              title: 'Enhance Atom Content',
              description: `Add more detail to "${atom.content.substring(0, 30)}..."`,
              confidence: 0.68,
              atomId: atom.id,
              reasoning: 'This atom has low importance rating and could benefit from additional context or examples'
            });
          }
        }

        // Related concept suggestions
        newSuggestions.push({
          id: `related-${Date.now()}-1`,
          type: 'related',
          title: 'Explore Related Topics',
          description: 'Consider adding content about prerequisite concepts',
          confidence: 0.75,
          reasoning: 'Based on your current content, these related topics might provide valuable context'
        });

        setSuggestions(newSuggestions);
        setLoading(false);
      }, 1000);
    };

    if (atoms.length > 0 || currentNote.length > 50) {
      generateSuggestions();
    }
  }, [atoms, currentNote]);

  const filteredSuggestions = selectedType === 'all' 
    ? suggestions 
    : suggestions.filter(s => s.type === selectedType);

  const getSuggestionIcon = (type: string) => {
    switch (type) {
      case 'atom': return <Brain className="w-4 h-4" />;
      case 'link': return <LinkIcon className="w-4 h-4" />;
      case 'improvement': return <TrendingUp className="w-4 h-4" />;
      case 'related': return <Sparkles className="w-4 h-4" />;
      default: return <Lightbulb className="w-4 h-4" />;
    }
  };

  const getSuggestionColor = (type: string) => {
    switch (type) {
      case 'atom': return 'border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950';
      case 'link': return 'border-purple-200 bg-purple-50 dark:border-purple-800 dark:bg-purple-950';
      case 'improvement': return 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950';
      case 'related': return 'border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950';
      default: return 'border-[var(--border)] bg-[var(--accent)]';
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-green-600 bg-green-100';
    if (confidence >= 0.6) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  return (
    <div className={`bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-[var(--border)]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <Lightbulb className="w-5 h-5 text-yellow-500" />
            <h3 className="text-lg font-semibold text-[var(--foreground)]">AI Suggestions</h3>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="p-1.5 text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--accent)] rounded-md"
            title="Refresh suggestions"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex space-x-1">
          {[
            { key: 'all', label: 'All', count: suggestions.length },
            { key: 'atom', label: 'Atoms', count: suggestions.filter(s => s.type === 'atom').length },
            { key: 'link', label: 'Links', count: suggestions.filter(s => s.type === 'link').length },
            { key: 'improvement', label: 'Improve', count: suggestions.filter(s => s.type === 'improvement').length },
            { key: 'related', label: 'Related', count: suggestions.filter(s => s.type === 'related').length }
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setSelectedType(tab.key as 'all' | 'atom' | 'link' | 'improvement' | 'related')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                selectedType === tab.key
                  ? 'bg-[var(--primary-light)] text-[var(--primary)] border border-[var(--primary)]'
                  : 'text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--accent)]'
              }`}
            >
              {tab.label} {tab.count > 0 && <span className="ml-1 text-xs opacity-75">({tab.count})</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Suggestions List */}
      <div className="p-4 space-y-3 max-h-96 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <RefreshCw className="w-6 h-6 animate-spin text-[var(--muted)]" />
            <span className="ml-2 text-[var(--muted)]">Generating suggestions...</span>
          </div>
        ) : filteredSuggestions.length > 0 ? (
          filteredSuggestions.map(suggestion => (
            <div
              key={suggestion.id}
              className={`p-3 border rounded-lg ${getSuggestionColor(suggestion.type)}`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center space-x-2">
                  {getSuggestionIcon(suggestion.type)}
                  <h4 className="text-sm font-medium text-[var(--foreground)]">{suggestion.title}</h4>
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${getConfidenceColor(suggestion.confidence)}`}>
                    {Math.round(suggestion.confidence * 100)}%
                  </span>
                </div>
              </div>

              <p className="text-sm text-[var(--foreground-secondary)] mb-2">{suggestion.description}</p>
              
              {suggestion.suggestedContent && (
                <div className="p-2 bg-[var(--background)] border border-[var(--border)] rounded text-xs text-[var(--foreground-secondary)] mb-2">
                  <span className="font-medium">Suggested content:</span> {suggestion.suggestedContent}
                </div>
              )}

              <div className="flex items-center justify-between">
                <p className="text-xs text-[var(--muted)] italic">{suggestion.reasoning}</p>
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => onRejectSuggestion(suggestion.id)}
                    className="p-1.5 text-[var(--muted)] hover:text-red-500 hover:bg-red-50 rounded-md"
                    title="Reject suggestion"
                  >
                    <ThumbsDown className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => onAcceptSuggestion(suggestion)}
                    className="flex items-center space-x-1 px-2 py-1 text-xs bg-[var(--primary)] text-white rounded-md hover:bg-[var(--primary-hover)]"
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span>Accept</span>
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-8 text-[var(--muted)]">
            <Target className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No suggestions available</p>
            <p className="text-xs">Keep writing to get AI-powered suggestions</p>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      {suggestions.length > 0 && (
        <div className="p-3 border-t border-[var(--border)] bg-[var(--accent)]">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--foreground-secondary)]">
              {filteredSuggestions.length} suggestion{filteredSuggestions.length !== 1 ? 's' : ''} available
            </span>
            <button className="flex items-center space-x-1 text-[var(--primary)] hover:text-[var(--primary-hover)]">
              <Plus className="w-3 h-3" />
              <span>Accept all high-confidence</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
