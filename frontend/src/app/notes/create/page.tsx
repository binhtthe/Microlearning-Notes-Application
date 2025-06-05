"use client";

import { useState, useRef, useEffect } from 'react';
import {
  Star, Menu, Bold, Italic, Underline, Link, List, ListOrdered, Type,
  X, Home, Plus, Upload, Download, Printer, Clock, Undo, Redo, Scissors, Copy,
  ClipboardPaste, MousePointer, Settings, FileText
} from 'lucide-react';
import AtomSuggestionPanel from '@/components/notes/AtomSuggestionPanel';
import AtomCard from '@/components/notes/AtomCard';

interface Atom {
  id: string;
  content: string;
  tags: string[];
  importance: number;
  difficulty: number;
}

export default function CreateNotePage() {
  const [documentTitle, setDocumentTitle] = useState('Untitled document');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [noteContent, setNoteContent] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeExtractionTab, setActiveExtractionTab] = useState('atoms');
  const [extractedAtoms, setExtractedAtoms] = useState<Atom[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  // Add state for active formatting options
  const [activeFormats, setActiveFormats] = useState<{
    bold: boolean;
    italic: boolean;
    underline: boolean;
    h1: boolean;
    h2: boolean;
    bulletList: boolean;
    numberedList: boolean;
  }>({
    bold: false,
    italic: false,
    underline: false,
    h1: false,
    h2: false,
    bulletList: false,
    numberedList: false,
  });

  // Initialize editor content
  useEffect(() => {
    if (editorRef.current && noteContent && !editorRef.current.innerHTML) {
      editorRef.current.innerHTML = noteContent;
    }
  }, [noteContent, editorRef.current]);

  // Add effect to check for active formatting on selection change
  useEffect(() => {
    const checkActiveFormats = () => {
      if (!document.queryCommandEnabled('bold')) return;
      
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        h1: !!window.getSelection()?.anchorNode?.parentElement?.closest('h1'),
        h2: !!window.getSelection()?.anchorNode?.parentElement?.closest('h2'),
        bulletList: document.queryCommandState('insertUnorderedList'),
        numberedList: document.queryCommandState('insertOrderedList'),
      });
    };

    //test
    // Check formatting when selection changes
    document.addEventListener('selectionchange', checkActiveFormats);
    
    return () => {
      document.removeEventListener('selectionchange', checkActiveFormats);
    };
  }, []);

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

  const handleNoteContentChange = () => {
    if (!editorRef.current) return;
    
    const content = editorRef.current.innerHTML;
    setNoteContent(content);

    // Calculate word count (strip HTML tags for accurate count)
    const textContent = editorRef.current.textContent || '';
    const words = textContent.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
    
    // Update active formats when content changes
    if (document.queryCommandEnabled('bold')) {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        h1: !!window.getSelection()?.anchorNode?.parentElement?.closest('h1'),
        h2: !!window.getSelection()?.anchorNode?.parentElement?.closest('h2'),
        bulletList: document.queryCommandState('insertUnorderedList'),
        numberedList: document.queryCommandState('insertOrderedList'),
      });
    }
  };

  const handleFormatting = (format: string) => {
    if (!editorRef.current) return;
    
    // Focus the editor
    editorRef.current.focus();
    
    // Apply formatting using execCommand
    switch (format) {
      case 'bold':
        document.execCommand('bold', false);
        // Update bold state immediately
        setActiveFormats(prev => ({
          ...prev,
          bold: !prev.bold
        }));
        break;
      case 'italic':
        document.execCommand('italic', false);
        // Update italic state immediately
        setActiveFormats(prev => ({
          ...prev,
          italic: !prev.italic
        }));
        break;
      case 'underline':
        document.execCommand('underline', false);
        // Update underline state immediately
        setActiveFormats(prev => ({
          ...prev,
          underline: !prev.underline
        }));
        break;
      case 'h1':
        document.execCommand('formatBlock', false, '<h1>');
        // Immediately update h1 state
        setActiveFormats(prev => ({
          ...prev,
          h1: true,
          h2: false
        }));
        break;
      case 'h2':
        document.execCommand('formatBlock', false, '<h2>');
        // Immediately update h2 state
        setActiveFormats(prev => ({
          ...prev,
          h1: false,
          h2: true
        }));
        break;
      case 'link':
        const url = prompt('Enter URL:', 'https://');
        if (url) {
          document.execCommand('createLink', false, url);
        }
        break;
      case 'bulletList':
        document.execCommand('insertUnorderedList', false);
        // Update bulletList state immediately
        setActiveFormats(prev => ({
          ...prev,
          bulletList: !prev.bulletList,
          numberedList: false
        }));
        break;
      case 'numberedList':
        document.execCommand('insertOrderedList', false);
        // Update numberedList state immediately
        setActiveFormats(prev => ({
          ...prev,
          numberedList: !prev.numberedList,
          bulletList: false
        }));
        break;
      case 'textStyle':
        // Font style options could be implemented here
        break;
      default:
        break;
    }
    
    // Update state after formatting
    handleNoteContentChange();
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  // Handle Extract Atoms button click
  const handleExtractAtoms = async () => {
    if (!editorRef.current || !editorRef.current.textContent?.trim()) {
      // Don't extract from empty content
      return;
    }
    
    setIsExtracting(true);
    
    try {
      // In a real app, this would be an API call to extract atoms
      // For now, we'll simulate a delay and extract based on paragraphs
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Get plain text from HTML content for processing
      const textContent = editorRef.current.textContent || '';
      const paragraphs = textContent
        .split('\n\n')
        .filter(p => p.trim().length > 0);
      
      const extractedAtoms = paragraphs.map((content, index) => ({
        id: `atom-${Date.now()}-${index}`,
        content,
        tags: generateTagsFromContent(content),
        importance: Math.floor(Math.random() * 3) + 3, // 3-5
        difficulty: Math.floor(Math.random() * 3) + 2  // 2-4
      }));
      
      setExtractedAtoms(extractedAtoms);
      setActiveExtractionTab('atoms');
    } catch (error) {
      console.error('Error extracting atoms:', error);
    } finally {
      setIsExtracting(false);
    }
  };
  
  // Generate tags based on content
  const generateTagsFromContent = (content: string): string[] => {
    const tags: string[] = [];
    
    // Simple keyword extraction
    const keywords = [
      { word: 'machine learning', tag: 'machine-learning' },
      { word: 'neural network', tag: 'neural-networks' },
      { word: 'deep learning', tag: 'deep-learning' },
      { word: 'supervised learning', tag: 'supervised-learning' },
      { word: 'unsupervised learning', tag: 'unsupervised-learning' },
      { word: 'reinforcement learning', tag: 'reinforcement-learning' },
      { word: 'AI', tag: 'AI' },
      { word: 'algorithm', tag: 'algorithm' },
      { word: 'data', tag: 'data' },
      { word: 'model', tag: 'model' },
      { word: 'training', tag: 'training' },
      { word: 'example', tag: 'example' },
      { word: 'concept', tag: 'concept' },
      { word: 'definition', tag: 'definition' }
    ];
    
    const contentLower = content.toLowerCase();
    keywords.forEach(({ word, tag }) => {
      if (contentLower.includes(word.toLowerCase()) && !tags.includes(tag)) {
        tags.push(tag);
      }
    });
    
    // Add a default tag if none found
    if (tags.length === 0) {
      tags.push('general');
    }
    
    return tags.slice(0, 3); // Limit to 3 tags
  };

  // Handlers for atom operations
  const handleEditAtom = (atomId: string) => () => {
    console.log('Edit atom:', atomId);
    // Implementation would open an edit modal or inline editor
  };

  const handleDeleteAtom = (atomId: string) => () => {
    setExtractedAtoms(atoms => atoms.filter(atom => atom.id !== atomId));
  };

  const handleCreateLink = (atomId: string) => () => {
    console.log('Create link for atom:', atomId);
    // Implementation would handle linking atoms together
  };

  const handleAddToCollection = (atomId: string) => () => {
    console.log('Add to collection:', atomId);
    // Implementation would add atom to a collection
  };

  // Handlers for AI suggestions
  const handleAcceptSuggestion = (suggestion: unknown) => {
    console.log('Accept suggestion:', suggestion);
    // Implementation would apply the suggestion
  };

  const handleRejectSuggestion = (suggestionId: string) => {
    console.log('Reject suggestion:', suggestionId);
    // Implementation would reject and possibly learn from the rejection
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex">
      {/* Left Side - Main Content with Header */}
      <div className="flex-1 flex flex-col">
        {/* Header Section - Only spans the left side */}
        <header className="border-b border-[var(--border)] bg-[var(--card)] sticky top-0 z-50 backdrop-blur-md bg-opacity-95">
          <div className="flex items-center justify-between px-6 py-3">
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
            <div className="flex items-center">
              <button
                onClick={(e) => {
                  console.log('🔥 BUTTON CLICKED - Event:', e);
                  handleExtractAtoms();
                }}
                className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2"
                style={{ boxShadow: 'var(--shadow-md)' }}
                disabled={isExtracting || !noteContent.trim()}
              >
                {isExtracting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Extracting...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>Extract Atoms</span>
                  </>
                )}
              </button>
            </div>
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
        <main className="flex-1 flex justify-center">
          <div className="w-full">
          {/* Note Editor Container */}
          <div className="min-h-[calc(100vh-73px)] relative">
            {/* Note Content Area */}
            <div className="relative">
              <div
                ref={editorRef}
                contentEditable
                onInput={handleNoteContentChange}
                className="w-full h-[calc(100vh-200px)] px-16 py-12 text-[var(--foreground)] bg-transparent border-none outline-none overflow-auto text-base leading-relaxed"
                style={{
                  fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
                  outline: 'none'
                }}
              />
              {(!editorRef.current || !editorRef.current.textContent) && (
                <div className="absolute top-12 left-16 text-[var(--muted)] pointer-events-none">
                  Type or paste (Ctrl+V) your text here or upload a document.
                </div>
              )}
            </div>

            {/* Bottom Toolbar */}
            <div className="fixed bottom-0 left-0 right-0 bg-[var(--background)] border-t border-[var(--border)] z-10" style={{ width: "66.666667%" }}>
              <div className="max-w-2xl mx-auto px-16 py-4">
                <div className="flex items-center justify-between">
                {/* Formatting Tools */}
                <div className="flex items-center space-x-1">
                  {/* Bold */}
                  <button
                    onClick={() => handleFormatting('bold')}
                    className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                      activeFormats.bold ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Bold"
                  >
                    <Bold className={`w-4 h-4 ${activeFormats.bold ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'}`} />
                  </button>

                  {/* Italic */}
                  <button
                    onClick={() => handleFormatting('italic')}
                    className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                      activeFormats.italic ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Italic"
                  >
                    <Italic className={`w-4 h-4 ${activeFormats.italic ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'}`} />
                  </button>

                  {/* Underline */}
                  <button
                    onClick={() => handleFormatting('underline')}
                    className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                      activeFormats.underline ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Underline"
                  >
                    <Underline className={`w-4 h-4 ${activeFormats.underline ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'}`} />
                  </button>

                  {/* Separator */}
                  <div className="w-px h-6 bg-[var(--border)] mx-2"></div>

                  {/* Headings */}
                  <button
                    onClick={() => handleFormatting('h1')}
                    className={`px-2 py-1 hover:bg-[var(--accent)] rounded-md transition-colors text-sm font-medium ${
                      activeFormats.h1 ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Heading 1"
                  >
                    H1
                  </button>
                  <button
                    onClick={() => handleFormatting('h2')}
                    className={`px-2 py-1 hover:bg-[var(--accent)] rounded-md transition-colors text-sm font-medium ${
                      activeFormats.h2 ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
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
                    className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                      activeFormats.bulletList ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Bullet List"
                  >
                    <List className={`w-4 h-4 ${activeFormats.bulletList ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'}`} />
                  </button>

                  {/* Numbered List */}
                  <button
                    onClick={() => handleFormatting('numberedList')}
                    className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                      activeFormats.numberedList ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Numbered List"
                  >
                    <ListOrdered className={`w-4 h-4 ${activeFormats.numberedList ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'}`} />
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
        </main>
      </div>

      {/* Extraction Sidebar - Right Side - Full Height */}
      <aside className="w-1/3 border-l border-[var(--border)] bg-[var(--card)] h-screen overflow-hidden relative flex flex-col border border-[var(--border)] shadow-md">
        {/* Tab Navigation */}
        <div className="flex border-b border-[var(--border)] flex-shrink-0 border border-[var(--border)] rounded-t-md" style={{ marginTop: 'calc(var(--spacing) * 3)' }}>
          <button
            onClick={() => setActiveExtractionTab('atoms')}
            className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors border-r border-[var(--border)] flex items-center justify-center gap-2 ${
              activeExtractionTab === 'atoms'
                ? 'text-[var(--primary)] border-b-2 border-[var(--primary)] bg-[var(--primary-light)]'
                : 'text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
            }`}
          >
            <FileText className="w-4 h-4" />
            Extracted Atoms
          </button>
          <button
            onClick={() => setActiveExtractionTab('suggestions')}
            className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              activeExtractionTab === 'suggestions'
                ? 'text-[var(--primary)] border-b-2 border-[var(--primary)] bg-[var(--primary-light)]'
                : 'text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
            }`}
          >
            <Star className="w-4 h-4" />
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
                  <p className="text-sm">Write some content and click &quot;Extract Atoms&quot;</p>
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
      </aside>
    </div>
  );
}