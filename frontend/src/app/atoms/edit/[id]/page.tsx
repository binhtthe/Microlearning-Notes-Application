'use client'
import { useState, useEffect, Suspense } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import LinkExtension from '@tiptap/extension-link'
import UnderlineExtension from '@tiptap/extension-underline'
import Placeholder from '@tiptap/extension-placeholder'
import Image from '@tiptap/extension-image'

// Components
import { NotificationSystem, useNotifications } from "@/components/notes/NotificationSystem";
import { SlideOutMenu } from "@/components/notes/SlideOutMenu";
import { AutoSaveStatusIndicator } from "@/components/notes/AutoSaveStatusIndicator";
import { EditorToolbar } from "@/components/notes/EditorToolbar";
import { AtomConfigSidebar } from "@/components/atoms/AtomConfigSidebar";

// Hooks
import { useAtomAutoSave } from "@/hooks/useAtomAutoSave";
import { useAudioRecording } from "@/hooks/useAudioRecording";

// Utils and Services
import { handleFormatting } from "@/utils/editorUtils";
import { atomService } from "@/services/atomService";

// Edit Atom Header Component (matching CreateAtomHeader exactly)
function EditAtomHeader({
  atomTitle,
  isEditingTitle,
  onTitleClick,
  onTitleChange,
  onTitleBlur,
  onTitleKeyDown,
  onMenuToggle,
  autoSaveStatus,
}: {
  atomTitle: string;
  isEditingTitle: boolean;
  onTitleClick: () => void;
  onTitleChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onTitleBlur: () => void;
  onTitleKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onMenuToggle: () => void;
  autoSaveStatus?: 'idle' | 'saving' | 'saved' | 'error' | 'unsaved';
}) {
  return (
    <header className="border-b border-[var(--border)] bg-[var(--card)] sticky top-0 z-50 backdrop-blur-md bg-opacity-95">
      <div className="flex items-center justify-between px-6 py-3">
        {/* Left Section - Brain Icon and Menu */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] rounded-lg flex items-center justify-center">
              <span className="text-lg">🧠</span>
            </div>
            <button
              onClick={onMenuToggle}
              className="p-1 hover:bg-[var(--accent)] rounded-md transition-colors"
            >
              <svg className="w-5 h-5 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* Center Section - Document Title and Auto-Save Status */}
        <div className="flex-1 flex justify-center">
          <div className="flex flex-col items-center">
            <div className="flex items-center">
              {isEditingTitle ? (
                <input
                  type="text"
                  value={atomTitle}
                  onChange={onTitleChange}
                  onBlur={onTitleBlur}
                  onKeyDown={onTitleKeyDown}
                  className="text-center text-[var(--foreground)] bg-transparent border-none outline-none focus:ring-0 text-sm font-medium px-2 py-1 rounded"
                  placeholder="Untitled Atom"
                  autoFocus
                />
              ) : (
                <button
                  onClick={onTitleClick}
                  className="text-[var(--foreground)] hover:bg-[var(--accent)] px-2 py-1 rounded text-sm font-medium transition-colors"
                >
                  {atomTitle || "Untitled Atom"}
                </button>
              )}
            </div>
            {/* Auto-Save Status Indicator */}
            <AutoSaveStatusIndicator
              status={autoSaveStatus || 'idle'}
              size="small"
              className="mt-1"
            />
          </div>
        </div>

        {/* Right Section - Empty for atoms (no extract/mindmap buttons) */}
        <div className="flex items-center space-x-2">
          {/* Empty space to maintain layout balance */}
        </div>
      </div>
    </header>
  );
}

function EditAtomPage() {
  const router = useRouter()
  const params = useParams()
  const atomId = params.id as string

  // Notification system
  const {
    notifications,
    showNotification,
    removeNotification,
  } = useNotifications();

  // Audio recording hook
  const {
    isRecording,
    toggleRecording,
  } = useAudioRecording();

  // State management
  const [title, setTitle] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const [contentChanged, setContentChanged] = useState(false);
  const [savedAtomId, setSavedAtomId] = useState<string | undefined>(atomId);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportGdocsUrl, setExportGdocsUrl] = useState<string | null>(null);

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);

  // Atom configuration state
  const [tags, setTags] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState(3.0);
  const [importance, setImportance] = useState(3.0);
  const [sourceNoteId, setSourceNoteId] = useState<string | null>(null);

  // Loading state
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Computed values
  const hasContent = title.trim().length > 0 || editorContent.trim().length > 0;

  // Load atom data on mount
  useEffect(() => {
    const loadAtomData = async () => {
      if (!atomId) {
        setLoadError('No atom ID provided');
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setLoadError(null);

        const atomData = await atomService.getAtomById(atomId);

        if (!atomData) {
          setLoadError('Atom not found');
          setIsLoading(false);
          return;
        }

        // Pre-populate form fields with atom data
        const atomTitle = atomData.title || '';
        const atomContent = atomData.content || '';
        const atomTags = atomData.tags || [];
        const atomDifficulty = atomData.difficulty || 3.0;
        const atomImportance = atomData.importance || 3.0;
        const atomNoteId = atomData.noteId || null;

        console.log('📝 Setting state with atom data:', {
          title: atomTitle,
          content: atomContent,
          tags: atomTags,
          difficulty: atomDifficulty,
          importance: atomImportance,
          noteId: atomNoteId,
          atomId: atomData.id
        });

        // Set all state values at once to ensure consistency
        setTitle(atomTitle);
        setEditorContent(atomContent);
        setTags(atomTags);
        setDifficulty(atomDifficulty);
        setImportance(atomImportance);
        setSourceNoteId(atomNoteId);
        setSavedAtomId(atomData.id);

        setIsLoading(false);
        console.log('✅ Atom data loaded and state updated successfully');
      } catch (error) {
        console.error('Error loading atom data:', error);
        setLoadError('Failed to load atom data');
        setIsLoading(false);
      }
    };

    loadAtomData();
  }, [atomId]);

  // Debug effect to track state changes
  useEffect(() => {
    console.log('🔍 Component state updated:', {
      title,
      editorContent: editorContent?.substring(0, 100) + '...',
      tags,
      difficulty,
      importance,
      sourceNoteId,
      isLoading,
      savedAtomId
    });
  }, [title, editorContent, tags, difficulty, importance, sourceNoteId, isLoading, savedAtomId]);

  // Auto-save hook for atoms (editing mode)
  const { saveStatus } = useAtomAutoSave({
    title,
    content: editorContent,
    tags,
    difficulty,
    importance,
    sourceNoteId,
    hasContent,
    contentChanged,
    savedAtomId: savedAtomId,
    onContentSaved: (atomId?: string) => {
      setSavedAtomId(atomId);
      setContentChanged(false);
    },
    showNotification,
  });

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
          class: "text-blue-600 underline cursor-pointer",
        },
      }),
      UnderlineExtension,
      Placeholder.configure({
        placeholder: "Type your atom content here...",
      }),
      Image,
    ],
    content: '', // Start with empty content, will be updated via useEffect
    editorProps: {
      attributes: {
        class:
          "w-full h-[calc(100vh-200px)] px-16 py-12 text-[var(--foreground)] bg-transparent border-none outline-none overflow-auto text-base leading-relaxed prose prose-lg max-w-none focus:outline-none",
        style:
          "font-family: var(--font-geist-sans), system-ui, sans-serif; outline: none;",
      },
    },
    onUpdate: ({ editor }) => {
      const newContent = editor.getHTML();
      setEditorContent(newContent);
      setContentChanged(true);

      // Update word count
      const text = editor.getText();
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      setWordCount(words);
    },
  }); // Remove dependency array to prevent recreation

  // Update editor content when atom data is loaded
  useEffect(() => {
    if (editor && !isLoading && savedAtomId && editorContent !== undefined) {
      // Set content when data is loaded
      const contentToSet = editorContent || '';
      console.log('📝 Setting editor content:', contentToSet);
      console.log('📝 Editor current content before set:', editor.getHTML());
      
      // Use setTimeout to ensure the editor is ready
      setTimeout(() => {
        editor.commands.setContent(contentToSet, false);
        
        // Update word count after content is set
        const text = editor.getText();
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        setWordCount(words);
        console.log('📊 Word count updated:', words);
        console.log('📝 Editor content after set:', editor.getHTML());
      }, 100);
    }
  }, [editor, isLoading, savedAtomId, editorContent]);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[var(--background)]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
          <p className="text-[var(--foreground-secondary)]">Loading atom data...</p>
          <p className="text-sm text-[var(--foreground-secondary)] mt-2">
            Fetching title, content, tags, and settings...
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (loadError) {
    return (
      <div className="flex items-center justify-center h-screen bg-[var(--background)]">
        <div className="text-center">
          <p className="text-red-500 mb-4">{loadError}</p>
          <button
            onClick={() => router.push('/atoms/all')}
            className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2 rounded-lg"
          >
            Back to All Atoms
          </button>
        </div>
      </div>
    );
  }

  // Event handlers
  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);

  const handleTitleClick = () => {
    setIsEditingTitle(true);
  };

  const handleTitleChangeWithUpdate = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value);
    setContentChanged(true);
  };

  const handleTitleBlur = () => {
    setIsEditingTitle(false);
    setContentChanged(true);
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      setIsEditingTitle(false);
      setContentChanged(true);
    }
  };

  const handleFormattingClick = (format: string) => {
    handleFormatting(format, editor);
  };

  const handleToggleRecording = () => {
    toggleRecording(editor);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Image upload logic would go here
    console.log('Image upload:', e.target.files);
  };

  // Atom configuration handlers
  const handleTagsChange = (newTags: string[]) => {
    setTags(newTags);
    setContentChanged(true);
  };

  const handleDifficultyChange = (newDifficulty: number) => {
    setDifficulty(newDifficulty);
    setContentChanged(true);
  };

  const handleImportanceChange = (newImportance: number) => {
    setImportance(newImportance);
    setContentChanged(true);
  };

  const handleSourceNoteChange = (noteId: string | null) => {
    setSourceNoteId(noteId);
    setContentChanged(true);
  };

  // Export modal rendering functions
  const renderExportModal = () => (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-[var(--card)] p-6 rounded-lg max-w-md w-full mx-4">
        <h3 className="text-lg font-semibold mb-4">Export Options</h3>
        <p className="text-[var(--foreground-secondary)] mb-4">
          Choose how you&apos;d like to export this atom.
        </p>
        <div className="flex justify-end space-x-3">
          <button
            onClick={() => setShowExportModal(false)}
            className="px-4 py-2 text-[var(--foreground-secondary)] hover:bg-[var(--accent)] rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );

  const renderGdocsSuccessModal = () => (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-[var(--card)] p-6 rounded-lg max-w-md w-full mx-4">
        <h3 className="text-lg font-semibold mb-4">Export Successful!</h3>
        <p className="text-[var(--foreground-secondary)] mb-4">
          Your atom has been exported to Google Docs.
        </p>
        <div className="flex justify-end space-x-3">
          <button
            onClick={() => setExportGdocsUrl(null)}
            className="px-4 py-2 text-[var(--foreground-secondary)] hover:bg-[var(--accent)] rounded-lg transition-colors"
          >
            Close
          </button>
          {exportGdocsUrl && (
            <a
              href={exportGdocsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-lg transition-colors"
            >
              Open Document
            </a>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen flex">
      {/* Notification System */}
      <NotificationSystem
        notifications={notifications}
        onRemoveNotification={removeNotification}
      />

      {/* Only render the main interface after data is loaded */}
      {!isLoading && (
        <>
          {/* Left Side - Main Content with Header */}
          <div className="flex-1 flex flex-col">
            {/* Header */}
            <EditAtomHeader
              atomTitle={title || "Loading..."}
              isEditingTitle={isEditingTitle}
              onTitleClick={handleTitleClick}
              onTitleChange={handleTitleChangeWithUpdate}
              onTitleBlur={handleTitleBlur}
              onTitleKeyDown={handleTitleKeyDown}
              onMenuToggle={toggleMenu}
              autoSaveStatus={saveStatus}
            />

            {/* Slide-out Menu */}
            <SlideOutMenu
              isOpen={isMenuOpen}
              onClose={() => setIsMenuOpen(false)}
            />

            {/* Main Content Area */}
            <main className="flex-1 flex justify-center">
              <div className="w-full">
                {/* Atom Editor Container */}
                <div className="min-h-[calc(100vh-73px)] relative">
                  {/* Atom Content Area */}
                  <div className="relative">
                    {editor ? (
                      <EditorContent editor={editor} className="tiptap-editor" />
                    ) : (
                      <div className="w-full h-[calc(100vh-200px)] px-16 py-12 text-[var(--foreground)] bg-transparent border-none outline-none overflow-auto text-base leading-relaxed prose prose-lg max-w-none focus:outline-none">
                        <div className="animate-pulse">
                          <div className="h-4 bg-[var(--accent)] rounded mb-4"></div>
                          <div className="h-4 bg-[var(--accent)] rounded mb-4 w-3/4"></div>
                          <div className="h-4 bg-[var(--accent)] rounded mb-4 w-1/2"></div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom Toolbar */}
                  {editor && (
                    <EditorToolbar
                      editor={editor}
                      wordCount={wordCount}
                      isRecording={isRecording}
                      onFormatting={handleFormattingClick}
                      onToggleRecording={handleToggleRecording}
                      onImageUpload={handleImageUpload}
                      onExport={() => setShowExportModal(true)}
                    />
                  )}
                </div>
              </div>
            </main>
          </div>

          {/* Atom Configuration Sidebar - Right Side */}
          <AtomConfigSidebar
            tags={tags}
            onTagsChange={handleTagsChange}
            difficulty={difficulty}
            onDifficultyChange={handleDifficultyChange}
            importance={importance}
            onImportanceChange={handleImportanceChange}
            sourceNoteId={sourceNoteId}
            onSourceNoteChange={handleSourceNoteChange}
          />
        </>
      )}

      {showExportModal && renderExportModal()}
      {exportGdocsUrl && renderGdocsSuccessModal()}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <EditAtomPage />
    </Suspense>
  );
}
