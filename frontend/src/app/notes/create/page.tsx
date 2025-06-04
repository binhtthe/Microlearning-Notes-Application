"use client";

import { useState } from 'react';
import {
  Brain, Star, BarChart3, Menu, Bold, Italic, Underline, Link, List, ListOrdered, Type,
  X, Home, Plus, Upload, Download, Printer, Clock, Undo, Redo, Scissors, Copy,
  ClipboardPaste, MousePointer, Settings, ChevronLeft
} from 'lucide-react';
import AtomSuggestionPanel from '@/components/notes/AtomSuggestionPanel';
import AtomCard from '@/components/notes/AtomCard';

export default function CreateNotePage() {
  const [documentTitle, setDocumentTitle] = useState('AI & Machine Learning Notes');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [noteContent, setNoteContent] = useState(`Machine Learning is a subset of artificial intelligence that enables computers to learn from data without being explicitly programmed.

Neural Networks are computational models inspired by biological neural networks in animal brains. They consist of interconnected nodes called neurons that process information.

Deep Learning uses multiple layers of neural networks to model and understand complex patterns in data. For example, image classification uses convolutional neural networks to identify objects in pictures.

Supervised Learning is a type of machine learning where the algorithm learns from labeled training data. The model makes predictions based on input-output pairs.`);
  const [wordCount, setWordCount] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isExtractionSidebarOpen, setIsExtractionSidebarOpen] = useState(false);
  const [activeExtractionTab, setActiveExtractionTab] = useState('atoms');

  // Initial extracted atoms data - HARDCODED FOR EASY TESTING
  const [extractedAtoms, setExtractedAtoms] = useState([
    {
      id: 'initial-1',
      content: '🎯 INITIAL STATE: Click "Extract Atoms" button to load test data and see the extraction in action!',
      tags: ['instruction', 'test'],
      importance: 3,
      difficulty: 1
    }
  ]);

  const handleTitleClick = () => {
    setIsEditingTitle(true);
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDocumentTitle(e.target.value);
  };

  const handleTitleBlur = () => {
    setIsEditingTitle(false);
    if (documentTitle.trim() === '') {
      setDocumentTitle('Untitled document');
    }
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      setIsEditingTitle(false);
      if (documentTitle.trim() === '') {
        setDocumentTitle('Untitled document');
      }
    }
  };

  const handleNoteContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const content = e.target.value;
    setNoteContent(content);

    // Calculate word count
    const words = content.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
  };

  const handleFormatting = (format: string) => {
    // Placeholder for formatting functionality
    console.log(`Applying format: ${format}`);
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const toggleExtractionSidebar = () => {
    setIsExtractionSidebarOpen(!isExtractionSidebarOpen);
  };

  // Handle Extract Atoms button click - HARDCODED FOR TESTING
  const handleExtractAtoms = () => {
    console.log('🔥 Extract Atoms button clicked!');
    console.log('🔥 Current isExtractionSidebarOpen:', isExtractionSidebarOpen);
    console.log('🔥 Current activeExtractionTab:', activeExtractionTab);
    console.log('🔥 Current extractedAtoms:', extractedAtoms);

    // HARDCODED TEST ATOMS - Easy to visualize
    const testAtoms = [
      {
        id: 'test-1',
        content: 'Machine Learning is a subset of artificial intelligence that enables computers to learn from data without being explicitly programmed.',
        tags: ['AI', 'machine-learning', 'definition'],
        importance: 5,
        difficulty: 4
      },
      {
        id: 'test-2',
        content: 'Neural Networks are computational models inspired by biological neural networks in animal brains.',
        tags: ['neural-networks', 'AI', 'concept'],
        importance: 4,
        difficulty: 4
      },
      {
        id: 'test-3',
        content: 'Deep Learning uses multiple layers of neural networks to model and understand complex patterns in data.',
        tags: ['deep-learning', 'neural-networks', 'advanced'],
        importance: 5,
        difficulty: 5
      },
      {
        id: 'test-4',
        content: 'Supervised Learning is a type of machine learning where the algorithm learns from labeled training data.',
        tags: ['supervised-learning', 'training', 'data'],
        importance: 4,
        difficulty: 3
      },
      {
        id: 'test-5',
        content: 'For example, image classification uses convolutional neural networks to identify objects in pictures.',
        tags: ['example', 'CNN', 'image-processing'],
        importance: 3,
        difficulty: 3
      }
    ];

    console.log('🔥 Setting hardcoded test atoms:', testAtoms);

    // Set the hardcoded atoms
    setExtractedAtoms(testAtoms);
    console.log('🔥 Called setExtractedAtoms');

    // Show the extraction sidebar
    setIsExtractionSidebarOpen(true);
    console.log('🔥 Called setIsExtractionSidebarOpen(true)');

    // Switch to atoms tab
    setActiveExtractionTab('atoms');
    console.log('🔥 Called setActiveExtractionTab("atoms")');

    // Success - no notification needed
    console.log('🔥 Successfully extracted atoms and opened sidebar');
  };

  // Handlers for atom operations
  const handleEditAtom = (atomId: string) => () => {
    console.log('Edit atom:', atomId);
  };

  const handleDeleteAtom = (atomId: string) => () => {
    setExtractedAtoms(atoms => atoms.filter(atom => atom.id !== atomId));
  };

  const handleCreateLink = (atomId: string) => () => {
    console.log('Create link for atom:', atomId);
  };

  const handleAddToCollection = (atomId: string) => () => {
    console.log('Add to collection:', atomId);
  };

  // Handlers for AI suggestions
  const handleAcceptSuggestion = (suggestion: any) => {
    console.log('Accept suggestion:', suggestion);
    // Add logic to handle different suggestion types
  };

  const handleRejectSuggestion = (suggestionId: string) => {
    console.log('Reject suggestion:', suggestionId);
  };

  console.log('🔥 RENDER - isExtractionSidebarOpen:', isExtractionSidebarOpen);
  console.log('🔥 RENDER - activeExtractionTab:', activeExtractionTab);
  console.log('🔥 RENDER - extractedAtoms.length:', extractedAtoms.length);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Header Section */}
      <header className="border-b border-[var(--border)] bg-[var(--card)] sticky top-0 z-50 backdrop-blur-md bg-opacity-95">
        <div className={`flex items-center justify-between px-6 py-3 transition-all duration-300 ${isExtractionSidebarOpen ? 'pr-80' : ''}`}>
          {/* Left Section - Brain Icon and Menu */}
          <div className="flex items-center space-x-3">
            {/* Brain Icon */}
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] rounded-lg flex items-center justify-center">
                <span className="text-lg">🧠</span>
              </div>
              <button
                onClick={toggleMenu}
                className="p-1 hover:bg-[var(--accent)] rounded-md transition-colors"
              >
                <Menu className="w-5 h-5 text-[var(--muted)]" />
              </button>
            </div>
          </div>

          {/* Center Section - Document Title */}
          <div className="flex-1 flex justify-center">
            <div className="flex items-center">
              {isEditingTitle ? (
                <input
                  type="text"
                  value={documentTitle}
                  onChange={handleTitleChange}
                  onBlur={handleTitleBlur}
                  onKeyDown={handleTitleKeyDown}
                  className="text-center text-[var(--foreground)] bg-transparent border-none outline-none focus:ring-0 text-sm font-medium px-2 py-1 rounded"
                  autoFocus
                />
              ) : (
                <button
                  onClick={handleTitleClick}
                  className="text-[var(--foreground)] hover:bg-[var(--accent)] px-2 py-1 rounded text-sm font-medium transition-colors"
                >
                  {documentTitle}
                </button>
              )}
            </div>
          </div>

          {/* Right Section - Extract Atoms Button */}
          {!isExtractionSidebarOpen && (
            <div className="flex items-center">
              <button
                onClick={(e) => {
                  console.log('🔥 BUTTON CLICKED - Event:', e);
                  handleExtractAtoms();
                }}
                className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2"
                style={{ boxShadow: 'var(--shadow-md)' }}
              >
                <Brain className="w-4 h-4" />
                <span>Extract Atoms</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Slide-out Menu */}
      {isMenuOpen && (
        <>
          {/* Menu Panel */}
          <div className="fixed left-0 top-0 h-screen w-64 bg-[var(--card)] shadow-xl z-50 transform transition-transform duration-300 ease-in-out translate-x-0 border-r border-[var(--border)]">
            {/* Menu Content */}
            <div className="p-2 space-y-3 overflow-y-auto h-full">
              {/* Close Button */}
              <button
                onClick={toggleMenu}
                className="w-full flex items-center space-x-2 p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left"
              >
                <X className="w-4 h-4 text-[var(--foreground-secondary)]" />
                <span className="text-sm text-[var(--foreground)]">Close</span>
              </button>

              {/* MicroNotes Home */}
              <div className="flex items-center space-x-2 p-2 hover:bg-[var(--accent)] rounded-md transition-colors cursor-pointer">
                <Home className="w-4 h-4 text-[var(--foreground-secondary)]" />
                <span className="text-sm text-[var(--foreground)] font-medium">MicroNotes Home</span>
              </div>

              {/* Document Section */}
              <div>
                <div className="text-xs font-semibold text-[var(--muted)] uppercase tracking-wider mb-2 px-2">
                  Document
                </div>
                <div className="space-y-0.5">
                  <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                    <div className="flex items-center space-x-2">
                      <Plus className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      <span className="text-sm text-[var(--foreground)]">New document</span>
                    </div>
                  </button>

                  <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                    <div className="flex items-center space-x-2">
                      <Upload className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      <span className="text-sm text-[var(--foreground)]">Upload file</span>
                    </div>
                    <span className="text-xs text-[var(--muted)]">.docx, .odt, .rtf, .txt</span>
                  </button>

                  <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                    <div className="flex items-center space-x-2">
                      <Download className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      <span className="text-sm text-[var(--foreground)]">Download</span>
                    </div>
                    <span className="text-xs text-[var(--muted)]">as .docx</span>
                  </button>

                  <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                    <div className="flex items-center space-x-2">
                      <Printer className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      <span className="text-sm text-[var(--foreground)]">Print</span>
                    </div>
                    <span className="text-xs text-[var(--muted)]">Ctrl+P</span>
                  </button>

                  <button className="w-full flex items-center space-x-2 p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                    <Clock className="w-4 h-4 text-[var(--foreground-secondary)]" />
                    <span className="text-sm text-[var(--foreground)]">Version history</span>
                  </button>
                </div>
              </div>

              {/* Edit Section */}
              <div>
                <div className="text-xs font-semibold text-[var(--muted)] uppercase tracking-wider mb-2 px-2">
                  Edit
                </div>
                <div className="space-y-0.5">
                  <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                    <div className="flex items-center space-x-2">
                      <Undo className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      <span className="text-sm text-[var(--foreground)]">Undo</span>
                    </div>
                    <span className="text-xs text-[var(--muted)]">Ctrl+Z</span>
                  </button>

                  <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left opacity-50">
                    <div className="flex items-center space-x-2">
                      <Redo className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      <span className="text-sm text-[var(--foreground)]">Redo</span>
                    </div>
                    <span className="text-xs text-[var(--muted)]">Ctrl+Y</span>
                  </button>

                  <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left opacity-50">
                    <div className="flex items-center space-x-2">
                      <Scissors className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      <span className="text-sm text-[var(--foreground)]">Cut</span>
                    </div>
                    <span className="text-xs text-[var(--muted)]">Ctrl+X</span>
                  </button>

                  <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left opacity-50">
                    <div className="flex items-center space-x-2">
                      <Copy className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      <span className="text-sm text-[var(--foreground)]">Copy</span>
                    </div>
                    <span className="text-xs text-[var(--muted)]">Ctrl+C</span>
                  </button>

                  <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                    <div className="flex items-center space-x-2">
                      <ClipboardPaste className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      <span className="text-sm text-[var(--foreground)]">Paste</span>
                    </div>
                    <span className="text-xs text-[var(--muted)]">Ctrl+V</span>
                  </button>

                  <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                    <div className="flex items-center space-x-2">
                      <MousePointer className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      <span className="text-sm text-[var(--foreground)]">Select all</span>
                    </div>
                    <span className="text-xs text-[var(--muted)]">Ctrl+A</span>
                  </button>
                </div>
              </div>

              {/* Editor Settings */}
              <div className="pt-2 border-t border-[var(--border)]">
                <button className="w-full flex items-center space-x-2 p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                  <Settings className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">Editor settings</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex">
        {/* Note Editor Section */}
        <div className={`transition-all duration-300 ${isExtractionSidebarOpen ? 'w-2/3' : 'w-full'} flex justify-center`}>
          <div className="w-full max-w-2xl">
          {/* Note Editor Container */}
          <div className="min-h-[calc(100vh-73px)] relative">
            {/* Note Content Area */}
            <div className="relative">
              <textarea
                value={noteContent}
                onChange={handleNoteContentChange}
                placeholder="Type or paste (Ctrl+V) your text here or upload a document."
                className="w-full h-[calc(100vh-150px)] px-16 py-12 text-[var(--foreground)] bg-transparent border-none outline-none resize-none text-base leading-relaxed placeholder:text-[var(--muted)]"
                style={{
                  fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
                  outline: 'none'
                }}
              />
            </div>

            {/* Bottom Toolbar */}
            <div className="absolute bottom-0 left-0 right-0 bg-[var(--background)] border-t border-[var(--border)]">
              <div className="max-w-2xl mx-auto px-16 py-4">
                <div className="flex items-center justify-between">
                {/* Formatting Tools */}
                <div className="flex items-center space-x-1">
                  {/* Bold */}
                  <button
                    onClick={() => handleFormatting('bold')}
                    className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
                    title="Bold"
                  >
                    <Bold className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  </button>

                  {/* Italic */}
                  <button
                    onClick={() => handleFormatting('italic')}
                    className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
                    title="Italic"
                  >
                    <Italic className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  </button>

                  {/* Underline */}
                  <button
                    onClick={() => handleFormatting('underline')}
                    className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
                    title="Underline"
                  >
                    <Underline className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  </button>

                  {/* Separator */}
                  <div className="w-px h-6 bg-[var(--border)] mx-2"></div>

                  {/* Headings */}
                  <button
                    onClick={() => handleFormatting('h1')}
                    className="px-2 py-1 hover:bg-[var(--accent)] rounded-md transition-colors text-sm font-medium text-[var(--foreground-secondary)]"
                    title="Heading 1"
                  >
                    H1
                  </button>
                  <button
                    onClick={() => handleFormatting('h2')}
                    className="px-2 py-1 hover:bg-[var(--accent)] rounded-md transition-colors text-sm font-medium text-[var(--foreground-secondary)]"
                    title="Heading 2"
                  >
                    H2
                  </button>

                  {/* Separator */}
                  <div className="w-px h-6 bg-[var(--border)] mx-2"></div>

                  {/* Link */}
                  <button
                    onClick={() => handleFormatting('link')}
                    className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
                    title="Insert Link"
                  >
                    <Link className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  </button>

                  {/* Bullet List */}
                  <button
                    onClick={() => handleFormatting('bulletList')}
                    className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
                    title="Bullet List"
                  >
                    <List className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  </button>

                  {/* Numbered List */}
                  <button
                    onClick={() => handleFormatting('numberedList')}
                    className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
                    title="Numbered List"
                  >
                    <ListOrdered className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  </button>

                  {/* Separator */}
                  <div className="w-px h-6 bg-[var(--border)] mx-2"></div>

                  {/* Text Style */}
                  <button
                    onClick={() => handleFormatting('textStyle')}
                    className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
                    title="Text Style"
                  >
                    <Type className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  </button>
                </div>

                {/* Word Count */}
                <div className="flex items-center space-x-2 text-sm text-[var(--muted)]">
                  <span>{wordCount} words</span>
                  <button className="hover:text-[var(--foreground-secondary)] transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    </svg>
                  </button>
                </div>
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>

        {/* Extraction Sidebar - Right Side */}
        {isExtractionSidebarOpen && (
          <div className="w-1/3 border-l border-[var(--border)] bg-[var(--card)] h-screen overflow-hidden relative flex flex-col">
            {/* Toggle Arrow Button */}
            <button
              onClick={toggleExtractionSidebar}
              className="absolute -left-5 top-1/2 transform -translate-y-1/2 w-10 h-12 bg-[var(--primary)] border-2 border-white rounded-l-xl flex items-center justify-center hover:bg-[var(--primary-hover)] transition-all duration-200 z-20 shadow-xl hover:shadow-2xl hover:scale-105"
              title="Close sidebar"
            >
              <ChevronLeft className="w-6 h-6 text-white" />
            </button>

            {/* Tab Navigation */}
            <div className="flex border-b border-[var(--border)] flex-shrink-0">
              <button
                onClick={() => setActiveExtractionTab('atoms')}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeExtractionTab === 'atoms'
                    ? 'text-[var(--primary)] border-b-2 border-[var(--primary)] bg-[var(--primary-light)]'
                    : 'text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                }`}
              >
                Extracted Atoms
              </button>
              <button
                onClick={() => setActiveExtractionTab('suggestions')}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeExtractionTab === 'suggestions'
                    ? 'text-[var(--primary)] border-b-2 border-[var(--primary)] bg-[var(--primary-light)]'
                    : 'text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                }`}
              >
                AI Suggestions
              </button>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto h-full">
              {activeExtractionTab === 'atoms' && (
                <div className="p-4 space-y-4 h-full">
                  <div className="text-sm text-[var(--muted)] mb-4">
                    {extractedAtoms.length} atoms extracted
                  </div>
                  {extractedAtoms.length > 0 ? (
                    <div className="space-y-4">
                      {extractedAtoms.map((atom) => (
                        <AtomCard
                          key={atom.id}
                          atom={atom}
                          onEdit={handleEditAtom(atom.id)}
                          onDelete={handleDeleteAtom(atom.id)}
                          onCreateLink={handleCreateLink(atom.id)}
                          onAddToCollection={handleAddToCollection(atom.id)}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-[var(--muted)]">
                      <p>No atoms extracted yet.</p>
                      <p className="text-sm">Write some content and click "Extract Atoms"</p>
                    </div>
                  )}
                </div>
              )}

              {activeExtractionTab === 'suggestions' && (
                <div className="h-full">
                  <AtomSuggestionPanel
                    atoms={extractedAtoms}
                    currentNote={noteContent}
                    onAcceptSuggestion={handleAcceptSuggestion}
                    onRejectSuggestion={handleRejectSuggestion}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}