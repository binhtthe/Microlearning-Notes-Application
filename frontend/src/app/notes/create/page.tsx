"use client";

import { useState, useEffect } from 'react';
import {
  Star, Menu, Bold, Italic, Underline, Link, List, ListOrdered, Type,
  X, Home, Plus, Upload, Download, Printer, Clock, Undo, Redo, Scissors, Copy,
  ClipboardPaste, MousePointer, Settings, FileText, Save
} from 'lucide-react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExtension from '@tiptap/extension-link';
import UnderlineExtension from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import AtomSuggestionPanel from '@/components/notes/AtomSuggestionPanel';
import AtomCard from '@/components/notes/AtomCard';
import '@/styles/tiptap.css';
import MarkdownIt from 'markdown-it';
import { atomService } from '@/services/atomService';
import { UIAtom } from '@/types/atom';
import { getCurrentUserId } from '@/utils/auth';
import { toast } from 'react-toastify';
import { noteService } from '@/services/noteService';
import { AudioRecorder } from '@/components/AudioRecorder';


const md = new MarkdownIt();

function isMarkdown(text: string): boolean {
  const markdownPatterns = [
    /^#{1,6}\s/m, // Headers
    /^\*\s/m, // Bullet lists
    /^\d+\.\s/m, // Numbered lists
    /\*\*.*\*\*/g, // Bold
    /\*.*\*/g, // Italic
    /\[.*\]\(.*\)/g, // Links
    /```[\s\S]*```/g, // Code blocks
    /`.*`/g, // Inline code
    /^>\s/m, // Blockquotes
  ];
  
  return markdownPatterns.some(pattern => pattern.test(text));
}

// Using UIAtom from atomService instead of local interface

export default function CreateNotePage() {
  const [documentTitle, setDocumentTitle] = useState('Untitled document');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeExtractionTab, setActiveExtractionTab] = useState('atoms');
  const [extractedAtoms, setExtractedAtoms] = useState<UIAtom[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAllSaved, setIsAllSaved] = useState(false);
  const [savedNoteId, setSavedNoteId] = useState<string | undefined>(undefined);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [isNoteSaved, setIsNoteSaved] = useState(false);



  // Initialize Tiptap editor
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2],
        },
      }),
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-blue-600 underline cursor-pointer',
        },
      }),
      UnderlineExtension,
      Placeholder.configure({
        placeholder: 'Type or paste (Ctrl+V) your text here or upload a document.',
      }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'w-full h-[calc(100vh-200px)] px-16 py-12 text-[var(--foreground)] bg-transparent border-none outline-none overflow-auto text-base leading-relaxed prose prose-lg max-w-none focus:outline-none',
        style: 'font-family: var(--font-geist-sans), system-ui, sans-serif; outline: none;',
      },
      handlePaste: (view, event) => {
        const clipboardData = event.clipboardData;
        if (!clipboardData) return false;

        const text = clipboardData.getData('text/plain');
        
        if (text && isMarkdown(text)) {
          const html = md.render(text);
          const tr = view.state.tr.replaceSelectionWith(
            view.state.schema.nodes.paragraph.create({}, view.state.schema.text(' '))
          );
          view.dispatch(tr);
          
          setTimeout(() => {
            if (editor) {
              editor.commands.insertContent(html);
            }
          }, 0);
          
          return true;
        }
        
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      // Calculate word count
      const text = editor.getText();
      const words = text.trim().split(/\s+/).filter(word => word.length > 0);
      setWordCount(words.length);
    },
  });

  // Helper functions to check active formatting states
  const isActive = (name: string, attrs = {}) => {
    return editor?.isActive(name, attrs) ?? false;
  };

  // Cleanup effect for editor
  useEffect(() => {
    return () => {
      if (editor) {
        editor.destroy();
      }
    };
  }, [editor]);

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

  // Handle Save Note button click
  const handleSaveNote = async () => {
    if (!editor || !editor.getText().trim()) {
      toast.error('Please add some content before saving the note.');
      return;
    }

    if (!documentTitle.trim()) {
      toast.error('Please add a title before saving the note.');
      return;
    }

    setIsSavingNote(true);

    try {
      const noteData = {
        title: documentTitle,
        content: editor.getText(),
        format: 'plain',
        tags: [],
        sourceType: 'manual'
      };

      const savedNote = await noteService.createNote(noteData);

      if (savedNote) {
        setSavedNoteId(savedNote.id);
        setIsNoteSaved(true);
        toast.success('Note saved successfully!');
        console.log('Note saved with ID:', savedNote.id);
      } else {
        toast.error('Failed to save note. Please try again.');
      }
    } catch (error) {
      console.error('Error saving note:', error);
      toast.error('An error occurred while saving the note.');
    } finally {
      setIsSavingNote(false);
    }
  };



  const handleFormatting = (format: string) => {
    if (!editor) return;

    // Apply formatting using Tiptap commands
    switch (format) {
      case 'bold':
        editor.chain().focus().toggleBold().run();
        break;
      case 'italic':
        editor.chain().focus().toggleItalic().run();
        break;
      case 'underline':
        editor.chain().focus().toggleUnderline().run();
        break;
      case 'h1':
        editor.chain().focus().toggleHeading({ level: 1 }).run();
        break;
      case 'h2':
        editor.chain().focus().toggleHeading({ level: 2 }).run();
        break;
      case 'link':
        const url = prompt('Enter URL:', 'https://');
        if (url) {
          editor.chain().focus().setLink({ href: url }).run();
        }
        break;
      case 'bulletList':
        editor.chain().focus().toggleBulletList().run();
        break;
      case 'numberedList':
        editor.chain().focus().toggleOrderedList().run();
        break;
      case 'textStyle':
        // Font style options could be implemented here
        break;
      default:
        break;
    }
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  // Handle Extract Atoms button click
  const handleExtractAtoms = async () => {
    if (!editor || !editor.getText().trim()) {
      // Don't extract from empty content
      return;
    }

    setIsExtracting(true);

    try {
      // Get plain text and HTML content
      const textContent = editor.getText();
      // const htmlContent = editor.getHTML();
      const plainTextContent = editor.getText();

      // Calculate what parameters the backend will use (for logging/debugging)
      const extractionParams = atomService.getExtractionParameters(textContent);
      console.log(`Content length: ${textContent.length} chars, will use chunk size: ${extractionParams.chunkSize}, overlap: ${extractionParams.chunkOverlap}`);

      // Get user ID and log authentication info
      const userId = getCurrentUserId();
      console.log('🔐 Authentication Info:');
      console.log('  - User ID:', userId);
      console.log('  - Token exists:', !!localStorage.getItem('token'));
      console.log('  - Token expired:', import('@/utils/auth').then(auth => {
        const token = localStorage.getItem('token');
        if (token) {
          console.log('  - Token payload:', auth.decodeJWT(token));
        }
      }));

      // Step 1: Use existing saved note ID or save the note first
      let actualNoteId = savedNoteId;

      if (!actualNoteId) {
        console.log('No saved note ID found. Saving note before extracting atoms...');
        try {
          const noteData = {
            title: documentTitle,
            content: plainTextContent,
            format: 'plain',
            tags: [],
            sourceType: 'manual'
          };

          const savedNote = await noteService.createNote(noteData);

          if (!savedNote) {
            console.error('Failed to save note before extracting atoms.');
            toast.error('Failed to save note. Please try again.');
            setIsExtracting(false);
            return;
          }

          actualNoteId = savedNote.id;
          setSavedNoteId(actualNoteId);
          setIsNoteSaved(true);
          console.log(`Note saved with ID: ${actualNoteId}. Proceeding to extract atoms...`);
        } catch (error) {
          console.error('Error saving note before extraction:', error);
          toast.error('Failed to save note before extracting atoms.');
          setIsExtracting(false);
          return;
        }
      } else {
        console.log(`Using existing saved note ID: ${actualNoteId} for atom extraction.`);
      }

      try {

        const extractRequest = {
          userId: userId,
          content: textContent,
          chunkSize: extractionParams.chunkSize,
          chunkOverlap: extractionParams.chunkOverlap,
          noteId: actualNoteId, // Use the actual NoteId
        };

        const extractionResult = await atomService.extractAtoms(extractRequest);
        const apiAtoms = extractionResult.extractedAtoms || [];

        const uiAtoms = atomService.transformAtomsForUI(apiAtoms);
        setExtractedAtoms(uiAtoms);

        // Only display if there are atoms to save
        if (uiAtoms.length > 0) {
          setIsAllSaved(false); // Reset saved state for new extraction
          toast.success('Atoms extracted successfully! Review and save.');
        } else {
          toast.info('No atoms extracted from the content.');
        }

      } catch (error) {
        console.error('Error extracting atoms:', error);
        toast.error('Failed to extract atoms.');
      } finally {
        setIsExtracting(false);
      }

      // Additional logic for handling the extracted atoms, e.g., displaying them
    } catch (error) {
      console.error('Error extracting atoms:', error);

      // Fallback to mock extraction if API fails
      console.log('Falling back to mock extraction...');
      const textContent = editor.getText();
      const fallbackAtoms = atomService.generateFallbackAtoms(textContent);

      setExtractedAtoms(fallbackAtoms);
      setActiveExtractionTab('atoms');
      setIsAllSaved(false); // Reset saved state when new atoms are extracted
    }
  };



  // Handlers for atom operations
  const handleEditAtom = async (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => {
    console.log('Edit atom:', atomId, updatedAtom);
    
    // Update the atom in the local state immediately for better UX
    setExtractedAtoms(atoms => 
      atoms.map(atom => 
        atom.id === atomId 
          ? { ...atom, ...updatedAtom }
          : atom
      )
    );
    
    // Call API to update atom in backend
    try {
      const success = await atomService.updateAtom(atomId, updatedAtom);
      if (!success) {
        console.error('Failed to update atom on server');
        // Optionally revert the local change or show error message
      }
    } catch (error) {
      console.error('Error updating atom:', error);
      // Optionally revert the local change or show error message
    }
  };

  const handleDeleteAtom = (atomId: string) => () => {
    setExtractedAtoms(atoms => atoms.filter(atom => atom.id !== atomId));
  };

  // Custom notification component
  const showNotification = (title: string, message: string, type: 'success' | 'error' = 'success') => {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 z-50 max-w-md w-full bg-white rounded-lg shadow-lg border-l-4 transform transition-all duration-500 translate-x-full ${
      type === 'success' ? 'border-green-500' : 'border-red-500'
    }`;
    
    notification.innerHTML = `
      <div class="p-4">
        <div class="flex items-start">
          <div class="flex-shrink-0">
            <div class="w-6 h-6 rounded-full flex items-center justify-center ${
              type === 'success' ? 'bg-green-100' : 'bg-red-100'
            }">
              <svg class="w-4 h-4 ${
                type === 'success' ? 'text-green-600' : 'text-red-600'
              }" fill="currentColor" viewBox="0 0 20 20">
                ${type === 'success' 
                  ? '<path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"></path>'
                  : '<path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"></path>'
                }
              </svg>
            </div>
          </div>
          <div class="ml-3 flex-1">
            <h3 class="text-sm font-semibold text-gray-900">${title}</h3>
            <p class="mt-1 text-sm text-gray-600">${message}</p>
          </div>
          <div class="ml-4 flex-shrink-0">
            <button onclick="this.parentElement.parentElement.parentElement.parentElement.remove()" class="inline-flex text-gray-400 hover:text-gray-600 focus:outline-none">
              <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"></path>
              </svg>
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    // Animate in
    setTimeout(() => {
      notification.classList.remove('translate-x-full');
    }, 100);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
      notification.classList.add('translate-x-full');
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 500);
    }, 5000);
  };

  // Save all remaining atoms to database
  const handleSaveAllAtoms = async () => {
    if (extractedAtoms.length === 0) {
      showNotification('No Atoms Available', 'There are no atoms to save. Please extract atoms first.', 'error');
      return;
    }

    setIsSaving(true);
    
    try {
      // Get current user ID
      const userId = getCurrentUserId();
      
      if (!userId) {
        showNotification('Authentication Required', 'Please log in to save atoms to your knowledge base.', 'error');
        setIsSaving(false);
        return;
      }

      console.log(`Attempting to save ${extractedAtoms.length} atoms for user ${userId}`);
      
      const success = await atomService.saveExtractedAtoms(extractedAtoms, userId, savedNoteId);
      
      if (success) {
        console.log(`Successfully saved ${extractedAtoms.length} atoms`);
        setIsAllSaved(true);
        
        showNotification(
          'Knowledge Base Updated! 🎉',
          `Successfully saved ${extractedAtoms.length} knowledge atoms to your personal library. They're now ready for spaced repetition learning.`,
          'success'
        );
        
        // Optional: Clear the extracted atoms after saving
        // setExtractedAtoms([]);
      } else {
        showNotification(
          'Save Failed',
          'Unable to save atoms to your knowledge base. Please check your connection and try again.',
          'error'
        );
      }
    } catch (error) {
      console.error('Error saving atoms:', error);
      showNotification(
        'Unexpected Error',
        'An error occurred while saving your atoms. Please try again or contact support if the issue persists.',
        'error'
      );
    } finally {
      setIsSaving(false);
    }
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

  const handleAudioTextReceived = (text: string) => {
    if (editor && text) {
      // Insert the transcribed text at the current cursor position
      editor.commands.insertContent(text + ' ');
    }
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

            {/* Right Section - Save and Extract Buttons */}
            <div className="flex items-center space-x-2">
              {/* Save Note Button */}
              <button
                onClick={handleSaveNote}
                className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 ${
                  isNoteSaved
                    ? 'bg-green-500 text-white cursor-default'
                    : isSavingNote
                    ? 'bg-gray-300 text-gray-600 cursor-not-allowed'
                    : 'bg-blue-500 hover:bg-blue-600 text-white'
                }`}
                style={{ boxShadow: 'var(--shadow-md)' }}
                disabled={isSavingNote || isNoteSaved || !editor?.getText().trim() || !documentTitle.trim()}
              >
                {isSavingNote ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Saving...</span>
                  </>
                ) : isNoteSaved ? (
                  <>
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"></path>
                    </svg>
                    <span>Saved ✓</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Note</span>
                  </>
                )}
              </button>

              {/* Extract Atoms Button */}
              <button
                onClick={(e) => {
                  console.log('🔥 BUTTON CLICKED - Event:', e);
                  handleExtractAtoms();
                }}
                className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2"
                style={{ boxShadow: 'var(--shadow-md)' }}
                disabled={isExtracting || !editor?.getText().trim()}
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
              <EditorContent
                editor={editor}
                className="tiptap-editor"
              />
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
                      isActive('bold') ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Bold"
                  >
                    <Bold className={`w-4 h-4 ${isActive('bold') ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'}`} />
                  </button>

                  {/* Italic */}
                  <button
                    onClick={() => handleFormatting('italic')}
                    className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                      isActive('italic') ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Italic"
                  >
                    <Italic className={`w-4 h-4 ${isActive('italic') ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'}`} />
                  </button>

                  {/* Underline */}
                  <button
                    onClick={() => handleFormatting('underline')}
                    className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                      isActive('underline') ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Underline"
                  >
                    <Underline className={`w-4 h-4 ${isActive('underline') ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'}`} />
                  </button>

                  {/* Separator */}
                  <div className="w-px h-6 bg-[var(--border)] mx-2"></div>

                  {/* Headings */}
                  <button
                    onClick={() => handleFormatting('h1')}
                    className={`px-2 py-1 hover:bg-[var(--accent)] rounded-md transition-colors text-sm font-medium ${
                      isActive('heading', { level: 1 }) ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Heading 1"
                  >
                    H1
                  </button>
                  <button
                    onClick={() => handleFormatting('h2')}
                    className={`px-2 py-1 hover:bg-[var(--accent)] rounded-md transition-colors text-sm font-medium ${
                      isActive('heading', { level: 2 }) ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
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
                      isActive('bulletList') ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Bullet List"
                  >
                    <List className={`w-4 h-4 ${isActive('bulletList') ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'}`} />
                  </button>

                  {/* Numbered List */}
                  <button
                    onClick={() => handleFormatting('numberedList')}
                    className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                      isActive('orderedList') ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'
                    }`}
                    title="Numbered List"
                  >
                    <ListOrdered className={`w-4 h-4 ${isActive('orderedList') ? 'text-[var(--primary)]' : 'text-[var(--foreground-secondary)]'}`} />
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

                  {/* Audio Recorder */}
                  <div className="relative">
                    <AudioRecorder
                      onTextReceived={handleAudioTextReceived}
                      onLoadingChange={() => {}}
                    />
                  </div>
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
              <div className="flex items-center justify-between mb-4">
                <div className="text-sm text-[var(--muted)]">
                  {extractedAtoms.length} atoms extracted
                </div>
                
                {/* Save All Button */}
                {extractedAtoms.length > 0 && (
                  <button
                    onClick={handleSaveAllAtoms}
                    disabled={isSaving || isAllSaved}
                    className={`text-sm px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 min-w-[120px] justify-center ${
                      isAllSaved 
                        ? 'bg-green-500 text-white cursor-default'
                        : isSaving
                        ? 'bg-gray-300 text-gray-600 cursor-not-allowed'
                        : 'bg-purple-500 text-white hover:bg-purple-600 hover:shadow-lg'
                    }`}
                  >
                    {isSaving ? (
                      <>
                        <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Saving...</span>
                      </>
                    ) : isAllSaved ? (
                      <>
                        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"></path>
                        </svg>
                        <span>Saved All ✓</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3 h-3" />
                        <span>Save All ({extractedAtoms.length})</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Status Messages - Removed success notification */}
              {/* {extractionSuccess && (
                <div className="bg-green-50 border border-green-200 text-green-800 px-3 py-2 rounded-md text-sm mb-4">
                  {extractionSuccess}
                </div>
              )} */}

              {extractedAtoms.length > 0 ? (
                <div className="space-y-4">
                  {extractedAtoms.map((atom) => (
                    <AtomCard
                      key={atom.id}
                      atom={atom}
                      onEdit={handleEditAtom}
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
                currentNote={editor?.getHTML() || ''}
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