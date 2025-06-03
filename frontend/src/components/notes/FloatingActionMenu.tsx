"use client";

import { useState, useEffect } from 'react';
import { 
  Plus, Brain, Link as LinkIcon, Search, BookOpen, 
  Timer, BarChart3, Map, Lightbulb, Target, Zap,
  X, Settings, Save, Share, Download
} from 'lucide-react';

interface FloatingActionMenuProps {
  onAction: (action: string, data?: unknown) => void;
  className?: string;
}

interface QuickAction {
  id: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  color: string;
  shortcut?: string;
  category: 'create' | 'analyze' | 'study' | 'tools';
}

const quickActions: QuickAction[] = [
  // Create actions
  {
    id: 'extract-atoms',
    label: 'Extract Atoms',
    icon: Brain,
    color: 'bg-blue-500 hover:bg-blue-600',
    shortcut: 'Ctrl+E',
    category: 'create'
  },
  {
    id: 'create-link',
    label: 'Create Link',
    icon: LinkIcon,
    color: 'bg-purple-500 hover:bg-purple-600',
    shortcut: 'Ctrl+L',
    category: 'create'
  },
  {
    id: 'new-template',
    label: 'Use Template',
    icon: BookOpen,
    color: 'bg-green-500 hover:bg-green-600',
    shortcut: 'Ctrl+T',
    category: 'create'
  },
  
  // Analyze actions
  {
    id: 'search-filter',
    label: 'Search & Filter',
    icon: Search,
    color: 'bg-indigo-500 hover:bg-indigo-600',
    shortcut: 'Ctrl+F',
    category: 'analyze'
  },
  {
    id: 'view-insights',
    label: 'View Insights',
    icon: BarChart3,
    color: 'bg-orange-500 hover:bg-orange-600',
    shortcut: 'Ctrl+I',
    category: 'analyze'
  },
  {
    id: 'concept-map',
    label: 'Concept Map',
    icon: Map,
    color: 'bg-teal-500 hover:bg-teal-600',
    shortcut: 'Ctrl+M',
    category: 'analyze'
  },
  
  // Study actions
  {
    id: 'start-study',
    label: 'Start Study Session',
    icon: Timer,
    color: 'bg-red-500 hover:bg-red-600',
    shortcut: 'Ctrl+S',
    category: 'study'
  },
  {
    id: 'ai-suggestions',
    label: 'AI Suggestions',
    icon: Lightbulb,
    color: 'bg-yellow-500 hover:bg-yellow-600',
    shortcut: 'Ctrl+A',
    category: 'study'
  },
  {
    id: 'review-due',
    label: 'Review Due Items',
    icon: Target,
    color: 'bg-pink-500 hover:bg-pink-600',
    shortcut: 'Ctrl+R',
    category: 'study'
  },
  
  // Tools actions
  {
    id: 'save-note',
    label: 'Save Note',
    icon: Save,
    color: 'bg-gray-500 hover:bg-gray-600',
    shortcut: 'Ctrl+S',
    category: 'tools'
  },
  {
    id: 'share-note',
    label: 'Share Note',
    icon: Share,
    color: 'bg-cyan-500 hover:bg-cyan-600',
    category: 'tools'
  },
  {
    id: 'export-data',
    label: 'Export Data',
    icon: Download,
    color: 'bg-emerald-500 hover:bg-emerald-600',
    category: 'tools'
  }
];

export default function FloatingActionMenu({
  onAction,
  className = ""
}: FloatingActionMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('create');
  const [showShortcuts, setShowShortcuts] = useState(false);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        const action = quickActions.find(action => 
          action.shortcut === `${e.ctrlKey ? 'Ctrl' : 'Cmd'}+${e.key.toUpperCase()}`
        );
        
        if (action) {
          e.preventDefault();
          onAction(action.id);
          setIsOpen(false);
        }
      }
      
      // Toggle menu with Ctrl+Space
      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault();
        setIsOpen(!isOpen);
      }
      
      // Close menu with Escape
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onAction]);

  const categories = [
    { key: 'create', label: 'Create', icon: Plus },
    { key: 'analyze', label: 'Analyze', icon: BarChart3 },
    { key: 'study', label: 'Study', icon: Timer },
    { key: 'tools', label: 'Tools', icon: Settings }
  ];

  const filteredActions = quickActions.filter(action => action.category === selectedCategory);

  const handleActionClick = (actionId: string) => {
    onAction(actionId);
    setIsOpen(false);
  };

  return (
    <div className={`fixed bottom-6 right-6 z-50 ${className}`}>
      {/* Shortcuts Help */}
      {showShortcuts && (
        <div className="absolute bottom-16 right-0 w-80 bg-white border border-gray-200 rounded-lg shadow-lg p-4 mb-2">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-medium text-gray-800">Keyboard Shortcuts</h4>
            <button
              onClick={() => setShowShortcuts(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          
          <div className="space-y-2 text-xs">
            {quickActions.filter(action => action.shortcut).map(action => (
              <div key={action.id} className="flex items-center justify-between">
                <span className="text-gray-600">{action.label}</span>
                <kbd className="px-2 py-1 bg-gray-100 border border-gray-300 rounded text-gray-700">
                  {action.shortcut}
                </kbd>
              </div>
            ))}
            <div className="border-t border-gray-200 pt-2 mt-2">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Toggle Menu</span>
                <kbd className="px-2 py-1 bg-gray-100 border border-gray-300 rounded text-gray-700">
                  Ctrl+Space
                </kbd>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Action Menu */}
      {isOpen && (
        <div className="absolute bottom-16 right-0 w-72 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden mb-2">
          {/* Header */}
          <div className="p-3 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-gray-800">Quick Actions</h3>
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => setShowShortcuts(!showShortcuts)}
                  className="p-1 text-gray-400 hover:text-gray-600 rounded"
                  title="Show keyboard shortcuts"
                >
                  <Zap className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 text-gray-400 hover:text-gray-600 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex border-b border-gray-200">
            {categories.map(category => (
              <button
                key={category.key}
                onClick={() => setSelectedCategory(category.key)}
                className={`flex-1 flex items-center justify-center space-x-1 px-3 py-2 text-xs font-medium transition-colors ${
                  selectedCategory === category.key
                    ? 'bg-blue-50 text-blue-700 border-b-2 border-blue-500'
                    : 'text-gray-600 hover:text-gray-800 hover:bg-gray-50'
                }`}
              >
                <category.icon className="w-3 h-3" />
                <span>{category.label}</span>
              </button>
            ))}
          </div>

          {/* Actions List */}
          <div className="max-h-64 overflow-y-auto">
            {filteredActions.map(action => (
              <button
                key={action.id}
                onClick={() => handleActionClick(action.id)}
                className="w-full flex items-center space-x-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0"
              >
                <div className={`p-2 rounded-lg text-white ${action.color}`}>
                  <action.icon className="w-4 h-4" />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-800">{action.label}</div>
                  {action.shortcut && (
                    <div className="text-xs text-gray-500">{action.shortcut}</div>
                  )}
                </div>
              </button>
            ))}
          </div>

          {/* Footer */}
          <div className="p-2 border-t border-gray-200 bg-gray-50">
            <div className="text-xs text-gray-500 text-center">
              Press <kbd className="px-1 py-0.5 bg-gray-200 rounded">Ctrl+Space</kbd> to toggle menu
            </div>
          </div>
        </div>
      )}

      {/* Main FAB Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-200 flex items-center justify-center group ${
          isOpen ? 'rotate-45' : ''
        }`}
        title="Quick Actions (Ctrl+Space)"
      >
        {isOpen ? (
          <X className="w-6 h-6" />
        ) : (
          <Plus className="w-6 h-6 group-hover:scale-110 transition-transform" />
        )}
      </button>

      {/* Pulse Animation for New Users */}
      <div className="absolute inset-0 w-14 h-14 bg-blue-600 rounded-full animate-ping opacity-20 pointer-events-none" />
    </div>
  );
}
