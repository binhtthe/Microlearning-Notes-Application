"use client";

import { useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';
import {
  BookMarked, Brain, Plus, Maximize2, Minimize2,
  Search, Settings, Bell, Save,
  ChevronRight, ChevronLeft, Home, BookOpen, Library, Layers, User
} from 'lucide-react';
import Link from 'next/link';
import AtomCard from '@/components/notes/AtomCard';
import AtomEditor from '@/components/notes/AtomEditor';
import LinkVisualizer from '@/components/notes/LinkVisualizer';
import AtomLinkCreator from '@/components/notes/AtomLinkCreator';
import SmartNoteEditor from '@/components/notes/SmartNoteEditor';
import AtomSuggestionPanel from '@/components/notes/AtomSuggestionPanel';
import AtomInsightsDashboard from '@/components/notes/AtomInsightsDashboard';
import ConceptMapBuilder from '@/components/notes/ConceptMapBuilder';

import NoteTemplates from '@/components/notes/NoteTemplates';
import FloatingActionMenu from '@/components/notes/FloatingActionMenu';

//test
interface JwtPayload {
  Email: string;
  FirstName?: string;
  LastName?: string;
}

interface Atom {
  id: string;
  content: string;
  importance: number;
  difficulty: number;
  tags?: string[];
}

interface Link {
  source: string;
  target: string;
  strength: number;
  type: 'new-old' | 'new-new';
}

interface NoteTemplate {
  id: string;
  name: string;
  description: string;
  category: 'academic' | 'research' | 'meeting' | 'personal' | 'project';
  content: string;
  tags: string[];
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  color: string;
  isCustom?: boolean;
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

export default function NotesPage() {
  const [note, setNote] = useState(`# Database Operations

Database operations are fundamental to any data-driven application. They include:

## CRUD Operations
- **Create**: INSERT statements to add new records
- **Read**: SELECT statements to retrieve data
- **Update**: UPDATE statements to modify existing records
- **Delete**: DELETE statements to remove records

## Transaction Management
Transactions ensure data integrity through ACID properties:
- Atomicity: All operations succeed or fail together
- Consistency: Database remains in valid state
- Isolation: Concurrent transactions don't interfere
- Durability: Committed changes persist

## Indexing Strategy
Proper indexing improves query performance:
- Primary indexes on unique identifiers
- Secondary indexes on frequently queried columns
- Composite indexes for multi-column queries
- Avoid over-indexing to prevent write performance issues

## Query Optimization
- Use EXPLAIN to analyze query execution plans
- Avoid SELECT * in production queries
- Use appropriate JOIN types
- Consider query caching for frequently accessed data`);

  const [extractedAtoms, setExtractedAtoms] = useState<Atom[]>([
    {
      id: 'atom-1',
      content: 'CRUD Operations: Create, Read, Update, Delete - fundamental database operations for data manipulation',
      importance: 5,
      difficulty: 2,
      tags: ['database', 'operations', 'fundamental']
    },
    {
      id: 'atom-2',
      content: 'ACID Properties: Atomicity, Consistency, Isolation, Durability - ensures transaction reliability',
      importance: 5,
      difficulty: 4,
      tags: ['database', 'transactions', 'acid']
    },
    {
      id: 'atom-3',
      content: 'Database Indexing: Primary, Secondary, and Composite indexes improve query performance',
      importance: 4,
      difficulty: 3,
      tags: ['database', 'performance', 'indexing']
    },
    {
      id: 'atom-4',
      content: 'Query Optimization: Use EXPLAIN, avoid SELECT *, proper JOINs, and query caching',
      importance: 4,
      difficulty: 4,
      tags: ['database', 'optimization', 'performance']
    },
    {
      id: 'atom-5',
      content: 'Transaction Management: Ensures data integrity through coordinated database operations',
      importance: 5,
      difficulty: 3,
      tags: ['database', 'transactions', 'integrity']
    }
  ]);

  const [suggestedLinks, setSuggestedLinks] = useState<Link[]>([
    {
      source: 'atom-2',
      target: 'atom-5',
      strength: 85,
      type: 'new-new'
    },
    {
      source: 'atom-3',
      target: 'atom-4',
      strength: 75,
      type: 'new-old'
    }
  ]);
  const [editingAtom, setEditingAtom] = useState<Atom | null>(null);
  const [linkMode, setLinkMode] = useState<{active: boolean; sourceAtom: Atom | null}>({
    active: false,
    sourceAtom: null
  });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [showVisualizer, setShowVisualizer] = useState(false);
  const [expandVisualizer, setExpandVisualizer] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');

  // New enhanced features state
  const [showSmartEditor] = useState(true);
  const [showSuggestionPanel, setShowSuggestionPanel] = useState(true);
  const [showInsightsDashboard, setShowInsightsDashboard] = useState(false);
  const [showConceptMap, setShowConceptMap] = useState(false);

  const [showNoteTemplates, setShowNoteTemplates] = useState(false);
  const [activeView, setActiveView] = useState<'notes' | 'insights' | 'map' | 'study' | 'search'>('notes');

  useEffect(() => {
    try {
      const token = localStorage.getItem("token");
      if (token) {
        const decoded = jwtDecode<JwtPayload>(token);
        const email = decoded.Email;
        const firstName = decoded.FirstName ?? "";
        const lastName = decoded.LastName ?? "";
        const fullName = `${firstName} ${lastName}`.trim();

        setUserEmail(email);
        setUserName(fullName);
      }
    } catch (error) {
      console.error("Failed to decode token:", error);
    }
  }, []);

  const handleNoteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNote(e.target.value);
  };

  const extractAtoms = () => {
    // Simulated atom extraction - in a real implementation, this would use
    // natural language processing or AI to extract important concepts
    const newAtom = {
      id: `atom-${Date.now()}`,
      content: note.substring(0, 100) + (note.length > 100 ? '...' : ''),
      importance: Math.floor(Math.random() * 5) + 1,
      difficulty: Math.floor(Math.random() * 5) + 1,
      tags: ['extracted']
    };

    setExtractedAtoms(prev => [...prev, newAtom]);

    // Generate suggested links between atoms
    if (extractedAtoms.length > 0) {
      const newLink = {
        source: extractedAtoms[0].id,
        target: newAtom.id,
        strength: Math.floor(Math.random() * 100),
        type: Math.random() > 0.5 ? 'new-old' as const : 'new-new' as const
      };

      setSuggestedLinks(prev => [...prev, newLink]);
    }
  };

  const saveNote = () => {
    // In a real implementation, this would save to a backend API
    const noteData = {
      id: `note-${Date.now()}`,
      content: note,
      atoms: extractedAtoms,
      links: suggestedLinks,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // For now, just save to localStorage as a demo
    const savedNotes = JSON.parse(localStorage.getItem('savedNotes') || '[]');
    savedNotes.push(noteData);
    localStorage.setItem('savedNotes', JSON.stringify(savedNotes));

    // Show success feedback (you could add a toast notification here)
    console.log('Note saved successfully!', noteData);
    alert('Note saved successfully!');
  };

  const handleEditAtom = (atom: Atom) => {
    setEditingAtom(atom);
  };

  const handleSaveAtom = (updatedAtom: Atom) => {
    setExtractedAtoms(prev => 
      prev.map(atom => atom.id === updatedAtom.id ? updatedAtom : atom)
    );
    setEditingAtom(null);
  };

  const handleDeleteAtom = (atomId: string) => {
    setExtractedAtoms(prev => prev.filter(atom => atom.id !== atomId));
    setSuggestedLinks(prev =>
      prev.filter(link => link.source !== atomId && link.target !== atomId)
    );
  };

  const handleCreateLinkStart = (atom: Atom) => {
    setLinkMode({
      active: true,
      sourceAtom: atom
    });
  };

  const handleCreateLink = (
    sourceId: string,
    targetId: string,
    strength: number,
    type: 'new-old' | 'new-new'
  ) => {
    const newLink = {
      source: sourceId,
      target: targetId,
      strength,
      type
    };
    
    setSuggestedLinks(prev => [...prev, newLink]);
    setLinkMode({
      active: false,
      sourceAtom: null
    });
  };

  const handleCancelLinkCreation = () => {
    setLinkMode({
      active: false,
      sourceAtom: null
    });
  };

  // New enhanced feature handlers
  const handleFloatingAction = (action: string) => {
    switch (action) {
      case 'extract-atoms':
        extractAtoms();
        break;
      case 'create-link':
        if (extractedAtoms.length >= 2) {
          handleCreateLinkStart(extractedAtoms[0]);
        }
        break;
      case 'new-template':
        setShowNoteTemplates(true);
        break;

      case 'view-insights':
        setActiveView('insights');
        setShowInsightsDashboard(true);
        break;
      case 'concept-map':
        setActiveView('map');
        setShowConceptMap(true);
        break;

      case 'ai-suggestions':
        setShowSuggestionPanel(true);
        break;
      case 'save-note':
        saveNote();
        break;
      default:
        console.log('Unknown action:', action);
    }
  };

  const handleTemplateSelect = (template: NoteTemplate) => {
    setNote(template.content);
    setShowNoteTemplates(false);
  };

  const handleSuggestionAccept = (suggestion: Suggestion) => {
    switch (suggestion.type) {
      case 'atom':
        if (suggestion.suggestedContent) {
          const newAtom = {
            id: `atom-${Date.now()}`,
            content: suggestion.suggestedContent,
            importance: 3,
            difficulty: 3,
            tags: ['ai-suggested']
          };
          setExtractedAtoms(prev => [...prev, newAtom]);
        }
        break;
      case 'link':
        if (suggestion.atomId && suggestion.targetAtomId) {
          handleCreateLink(suggestion.atomId, suggestion.targetAtomId, 75, 'new-new');
        }
        break;
      default:
        console.log('Handling suggestion:', suggestion);
    }
  };

  const handleSuggestionReject = (suggestionId: string) => {
    console.log('Rejected suggestion:', suggestionId);
  };

  const handleAtomDetected = (potentialAtom: string) => {
    // Implementation
    console.log("Potential atom detected:", potentialAtom);
  };

  const navigationItems = [
    { name: 'Home', path: '/home', icon: Home },
    { name: 'Notes', path: '/notes', icon: BookOpen },
    { name: 'Library', path: '/library', icon: Library },
    { name: 'Atoms', path: '/atoms', icon: Layers },
    { name: 'Settings', path: '/settings', icon: Settings },
    { name: 'Profile', path: '/profile', icon: User },
  ];

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Header */}
      <header className="border-b border-[var(--border)] bg-[var(--card)] sticky top-0 z-50 backdrop-blur-md bg-opacity-95">
        <div className="flex items-center justify-between px-6 py-3">
          {/* Logo and Brand */}
          <div className="flex items-center space-x-3 min-w-0">
            <div className="relative flex items-center space-x-3 group">
              {/* Modern atom-inspired logo */}
              <div className="relative w-10 h-10 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-2xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300 group-hover:scale-105">
                <div className="relative">
                  {/* Central nucleus */}
                  <div className="w-2 h-2 bg-white rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"></div>
                  {/* Orbital rings */}
                  <div className="w-6 h-6 border border-white/60 rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 animate-spin" style={{animationDuration: '8s'}}></div>
                  <div className="w-4 h-4 border border-white/40 rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 rotate-45 animate-spin" style={{animationDuration: '6s', animationDirection: 'reverse'}}></div>
                  {/* Electrons */}
                  <div className="w-1 h-1 bg-white rounded-full absolute -top-0.5 left-1/2 transform -translate-x-1/2 animate-pulse"></div>
                  <div className="w-1 h-1 bg-white rounded-full absolute top-1/2 -right-0.5 transform -translate-y-1/2 animate-pulse" style={{animationDelay: '0.5s'}}></div>
                </div>
              </div>
              
              <div className="flex flex-col min-w-0">
                <h1 className="text-primary text-xl font-bold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-all duration-300">
                  MicroNotes
                </h1>
                <p className="text-xs text-[var(--muted)] font-medium tracking-wide">Microlearning application</p>
              </div>
            </div>
          </div>

          {/* Enhanced Search Bar */}
          <div className="flex-1 max-w-xl mx-8">
            <div className="relative group">
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-pink-500/10 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[var(--muted)] group-focus-within:text-[var(--primary)] transition-colors" />
                <input
                  type="text"
                  placeholder="Search atoms, notes, or concepts..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-20 py-2.5 bg-[var(--accent)] border border-[var(--border)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] transition-all duration-200 text-sm placeholder:text-[var(--muted)] hover:bg-[var(--accent)]/80"
                />
                {/* Search shortcut hint */}
                <div className="absolute right-3 top-1/2 transform -translate-y-1/2 hidden sm:flex items-center space-x-1">
                  <kbd className="px-1.5 py-0.5 text-xs font-medium text-[var(--muted)] bg-[var(--card)] border border-[var(--border)] rounded shadow-sm">⌘</kbd>
                  <kbd className="px-1.5 py-0.5 text-xs font-medium text-[var(--muted)] bg-[var(--card)] border border-[var(--border)] rounded shadow-sm">K</kbd>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-1">
            {/* Quick Add Button */}
            <button 
              className="relative p-2.5 hover:bg-[var(--accent)] rounded-xl transition-all duration-200 group"
              title="Create new note"
            >
              <Plus className="w-5 h-5 text-[var(--foreground-secondary)] group-hover:text-[var(--primary)] transition-colors" />
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-[var(--primary)] rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
            </button>
            
            {/* Notifications */}
            <button 
              className="relative p-2.5 hover:bg-[var(--accent)] rounded-xl transition-all duration-200 group"
              title="Notifications"
            >
              <Bell className="w-5 h-5 text-[var(--foreground-secondary)] group-hover:text-[var(--primary)] transition-colors" />
              {/* Enhanced notification badge */}
              <div className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                <span className="text-[10px] text-white font-semibold px-1">3</span>
              </div>
            </button>
            
            {/* Settings */}
            <button 
              className="p-2.5 hover:bg-[var(--accent)] rounded-xl transition-all duration-200 group"
              title="Settings"
            >
              <Settings className="w-5 h-5 text-[var(--foreground-secondary)] group-hover:text-[var(--primary)] group-hover:rotate-90 transition-all duration-300" />
            </button>
            
            {/* User Profile */}
            <div className="relative ml-2">
              <button className="flex items-center space-x-3 pl-3 pr-4 py-2 hover:bg-[var(--accent)] rounded-xl transition-all duration-200 group">
                <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow">
                  <span className="text-white font-semibold text-sm">
                    {userName ? userName.split(' ').map(n => n[0]).join('').toUpperCase() : 'U'}
                  </span>
                </div>
                <div className="hidden lg:block text-left">
                  <p className="text-sm font-medium text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors leading-tight">
                    {userName || userEmail || 'User'}
                  </p>
                  <p className="text-xs text-[var(--muted)] leading-tight">Pro Plan</p>
                </div>
              </button>
            </div>
          </div>
        </div>
        
        {/* Progress bar for daily goals */}
        <div className="px-6 pb-2">
          <div className="flex items-center justify-between text-xs text-[var(--muted)] mb-1">
            <span>Daily Learning Goal</span>
            <span>12/15 atoms reviewed</span>
          </div>
          <div className="w-full bg-[var(--accent)] rounded-full h-1.5">
            <div className="bg-gradient-to-r from-indigo-500 to-purple-600 h-1.5 rounded-full transition-all duration-500" style={{width: '80%'}}></div>
          </div>
        </div>
      </header>

      <div className="flex relative">
        {/* Sidebar */}
        <aside className={`${sidebarCollapsed ? 'w-20' : 'w-64'} bg-[var(--card)] border-r border-[var(--border)] min-h-[calc(100vh-73px)] transition-all duration-300 ease-in-out relative`}>
          {/* Toggle Button - positioned on the border */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="absolute -right-3 top-6 w-6 h-6 bg-[var(--secondary)] text-white rounded-full flex items-center justify-center hover:bg-[var(--secondary-hover)] transition-colors shadow-md border-2 border-white z-10"
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
          <div className="p-4">
            {sidebarCollapsed ? (
              <button
                className="w-12 h-12 mx-auto flex items-center justify-center bg-[var(--primary)] text-white rounded-xl hover:bg-[var(--primary-hover)] transition-colors shadow-md"
                title="New Note"
                onClick={extractAtoms}
              >
                <Plus className="w-7 h-7" />
              </button>
            ) : (
              <button 
                className="w-full flex items-center justify-center space-x-2 bg-[var(--primary)] text-white px-4 py-2 rounded-lg hover:bg-[var(--primary-hover)] transition-colors"
                onClick={extractAtoms}
              >
                <Plus className="w-4 h-4" />
                <span>New Note</span>
              </button>
            )}
          </div>

          <nav className="px-4 space-y-1">
            {!sidebarCollapsed && (
              <div className="mb-4">
                <h3 className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider mb-2">Workspace</h3>
              </div>
            )}
            <div className="space-y-2">
              {navigationItems.map((item) => (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex items-center ${sidebarCollapsed ? 'justify-center h-12 rounded-xl' : 'space-x-3 px-3 py-2 rounded-lg'} ${item.path === '/notes' ? 'bg-[var(--accent)] text-[var(--primary)]' : 'hover:bg-[var(--accent)]'} transition-all hover:shadow-sm`}
                  title={sidebarCollapsed ? item.name : ""}
                >
                  <item.icon className={sidebarCollapsed ? "w-6 h-6" : "w-4 h-4"} />
                  {!sidebarCollapsed && <span>{item.name}</span>}
                </Link>
              ))}
            </div>
          </nav>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col bg-[var(--background-secondary)]">


          {/* Note Content Area */}
          <div className="flex flex-1 overflow-hidden">
            {/* Note Taking Section */}
            <div className="w-1/2 p-4 overflow-y-auto space-y-4">
              {/* Note Editor Section */}
              <div className="bg-white border border-gray-300 rounded-lg p-6 shadow-sm">
                {/* Title for Note Editor */}
                <div className="mb-4">
                  <h2 className="text-xl font-semibold text-[var(--foreground)]">Smart Note</h2>
                  <p className="text-sm text-[var(--muted)]">Create your notes here to extract knowledge atoms</p>
                </div>
                
                {/* Enhanced Note Editor */}
                {showSmartEditor ? (
                  <SmartNoteEditor
                    value={note}
                    onChange={setNote}
                    onAtomDetected={handleAtomDetected}
                    extractedAtoms={extractedAtoms}
                    className="mb-4"
                  />
                ) : (
                  <textarea
                    className="w-full h-48 p-4 border rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                    placeholder="Start taking notes here..."
                    value={note}
                    onChange={handleNoteChange}
                  />
                )}

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <button
                    className="flex items-center gap-2 px-4 py-2 bg-[#c026d3] text-white rounded-md hover:bg-[#a21caf] transition-colors"
                    onClick={saveNote}
                  >
                    <Save size={16} />
                    Save Note
                  </button>
                  <button
                    className="flex items-center gap-2 px-4 py-2 bg-[var(--primary)] text-white rounded-md hover:bg-[var(--primary-hover)] transition-colors"
                    onClick={extractAtoms}
                  >
                    <Brain size={16} />
                    Extract Atoms
                  </button>
                </div>
              </div>

              {showVisualizer && (
                <div className={`relative rounded-lg overflow-hidden mb-4 ${expandVisualizer ? 'h-[500px]' : 'h-[300px]'}`}>
                  <div className="absolute top-2 right-2 z-10">
                    <button
                      className="p-1.5 bg-white rounded-full shadow-md hover:bg-gray-100"
                      onClick={() => setExpandVisualizer(!expandVisualizer)}
                    >
                      {expandVisualizer ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                    </button>
                  </div>
                  <LinkVisualizer atoms={extractedAtoms} links={suggestedLinks} />
                </div>
              )}
              


              {/* AI Suggestions Section */}
              {showSuggestionPanel && (
                <div className="bg-white border border-blue-300 rounded-lg p-6 shadow-sm">
                  <AtomSuggestionPanel
                    atoms={extractedAtoms}
                    currentNote={note}
                    onAcceptSuggestion={handleSuggestionAccept}
                    onRejectSuggestion={handleSuggestionReject}
                  />
                </div>
              )}



              {/* Enhanced Views Based on Active View */}
              {activeView === 'insights' && showInsightsDashboard && (
                <div className="mb-6">
                  <AtomInsightsDashboard
                    atoms={extractedAtoms}
                    links={suggestedLinks}
                  />
                </div>
              )}

              {activeView === 'map' && showConceptMap && (
                <div className="mb-6">
                  <ConceptMapBuilder
                    atoms={extractedAtoms}
                    links={suggestedLinks}
                    onCreateLink={(sourceId: string, targetId: string) => handleCreateLink(sourceId, targetId, 75, 'new-new')}
                  />
                </div>
              )}





              {showNoteTemplates && (
                <div className="mb-6">
                  <NoteTemplates
                    onSelectTemplate={handleTemplateSelect}
                  />
                </div>
              )}
            </div>
            
            {/* Extracted Atoms Section */}
            <div className="w-1/2 border-l bg-gray-50 p-6 overflow-y-auto">
              <div className="mb-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-semibold">Extracted Atoms</h2>
                  {linkMode.active && linkMode.sourceAtom && (
                    <div className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded-md">
                      Link Mode: Select Target
                    </div>
                  )}
                </div>
                
                {/* Add atom stats */}
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <div className="bg-white p-2 rounded shadow-sm">
                    <div className="text-xs text-gray-500">Total atoms</div>
                    <div className="text-lg font-semibold">{extractedAtoms.length}</div>
                  </div>
                  <div className="bg-white p-2 rounded shadow-sm">
                    <div className="text-xs text-gray-500">Avg. importance</div>
                    <div className="text-lg font-semibold">
                      {extractedAtoms.length ? 
                        (extractedAtoms.reduce((sum, atom) => sum + atom.importance, 0) / extractedAtoms.length).toFixed(1) 
                        : '0'}
                    </div>
                  </div>
                  <div className="bg-white p-2 rounded shadow-sm">
                    <div className="text-xs text-gray-500">Linked</div>
                    <div className="text-lg font-semibold">
                      {suggestedLinks.length}
                    </div>
                  </div>
                </div>
                
                {/* Add sorting options */}
                <div className="mt-3 flex">
                  <select className="text-xs border rounded p-1 w-full">
                    <option>Sort by newest</option>
                    <option>Sort by importance (high to low)</option>
                    <option>Sort by difficulty (low to high)</option>
                    <option>Sort by most connections</option>
                  </select>
                </div>
              </div>
              
              <div className="space-y-3">
                {extractedAtoms.map((atom) => (
                  <AtomCard
                    key={atom.id}
                    atom={atom}
                    onEdit={() => handleEditAtom(atom)}
                    onDelete={() => handleDeleteAtom(atom.id)}
                    onCreateLink={!linkMode.active ? () => handleCreateLinkStart(atom) : undefined}

                    isLinkMode={linkMode.active && linkMode.sourceAtom?.id !== atom.id}
                  />
                ))}
                
                {extractedAtoms.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <BookMarked size={48} className="mx-auto mb-2 opacity-50" />
                    <p>Extract atoms from your notes to see them here</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Modals */}
      {editingAtom && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <AtomEditor
            atom={editingAtom}
            onSave={handleSaveAtom}
            onCancel={() => setEditingAtom(null)}
          />
        </div>
      )}
      
      {linkMode.active && linkMode.sourceAtom && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <AtomLinkCreator
            sourceAtom={linkMode.sourceAtom}
            targetAtoms={extractedAtoms.filter(atom => atom.id !== linkMode.sourceAtom?.id)}
            onCreateLink={handleCreateLink}
            onCancel={handleCancelLinkCreation}
          />
        </div>
      )}
      


      {/* Floating Action Menu */}
      <FloatingActionMenu onAction={handleFloatingAction} />
    </div>
  );
}

