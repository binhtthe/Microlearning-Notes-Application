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
import { useNoteAutoSave } from "@/hooks/useNoteAutoSave";
import { useAudioRecording } from "@/hooks/useAudioRecording";

// Utils and Services
import { handleFormatting } from "@/utils/editorUtils";
import { noteService } from "@/services/noteService";

// Edit Note Header Component (matching EditAtomHeader exactly)
function EditNoteHeader({
  noteTitle,
  isEditingTitle,
  onTitleClick,
  onTitleChange,
  onTitleBlur,
  onTitleKeyDown,
  onMenuToggle,
  autoSaveStatus,
}: {
  noteTitle: string;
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
        {/* Left Section - Document Icon and Menu */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] rounded-lg flex items-center justify-center">
              <span className="text-lg">📝</span>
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
                  value={noteTitle}
                  onChange={onTitleChange}
                  onBlur={onTitleBlur}
                  onKeyDown={onTitleKeyDown}
                  className="text-center text-[var(--foreground)] bg-transparent border-none outline-none focus:ring-0 text-sm font-medium px-2 py-1 rounded"
                  placeholder="Untitled Note"
                  autoFocus
                />
              ) : (
                <button
                  onClick={onTitleClick}
                  className="text-[var(--foreground)] hover:bg-[var(--accent)] px-2 py-1 rounded text-sm font-medium transition-colors"
                >
                  {noteTitle || "Untitled Note"}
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

        {/* Right Section - Empty for notes (no extract/mindmap buttons) */}
        <div className="flex items-center space-x-2">
          {/* Empty space to maintain layout balance */}
        </div>
      </div>
    </header>
  );
}

function EditNotePage() {
  const router = useRouter()
  const params = useParams()
  const noteId = params.noteId as string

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
  const [savedNoteId, setSavedNoteId] = useState<string | undefined>(noteId);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [wordCount, setWordCount] = useState(0);

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);

  // Note configuration state
  const [tags, setTags] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState(3.0);
  const [importance, setImportance] = useState(3.0);
  const [sourceType, setSourceType] = useState<string>('manual');
  const [sourceUrl, setSourceUrl] = useState<string>('');

  // Loading state
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Computed values
  const hasContent = title.trim().length > 0 || editorContent.trim().length > 0;

  // Load note data on mount
  useEffect(() => {
    const loadNoteData = async () => {
      if (!noteId) {
        setLoadError('No note ID provided');
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setLoadError(null);

        const noteData = await noteService.getNoteById(noteId);

        if (!noteData) {
          setLoadError('Note not found');
          setIsLoading(false);
          return;
        }

        // Pre-populate form fields with note data
        const noteTitle = noteData.title || '';
        const noteContent = noteData.content || '';
        const noteFormat = noteData.format || 'plain';
        const noteTags = noteData.tags || [];
        const noteSourceType = noteData.sourceType || 'manual';
        const noteSourceUrl = noteData.sourceUrl || '';

        console.log('📝 Setting state with note data:', {
          title: noteTitle,
          content: noteContent,
          format: noteFormat,
          tags: noteTags,
          sourceType: noteSourceType,
          sourceUrl: noteSourceUrl,
          noteId: noteData.id
        });

        // Set all state values at once to ensure consistency
        setTitle(noteTitle);
        setEditorContent(noteContent);
        setTags(noteTags);
        setSourceType(noteSourceType);
        setSourceUrl(noteSourceUrl);
        setSavedNoteId(noteData.id);

        setIsLoading(false);
        console.log('✅ Note data loaded and state updated successfully');
        console.log('📄 Note format:', noteFormat, 'Content preview:', noteContent.substring(0, 100));
      } catch (error) {
        console.error('Error loading note data:', error);
        setLoadError('Failed to load note data');
        setIsLoading(false);
      }
    };

    loadNoteData();
  }, [noteId]);

  // Debug effect to track state changes
  useEffect(() => {
    console.log('🔍 Component state updated:', {
      title,
      editorContent: editorContent?.substring(0, 100) + '...',
      tags,
      difficulty,
      importance,
      sourceType,
      sourceUrl,
      isLoading,
      savedNoteId
    });
  }, [title, editorContent, tags, difficulty, importance, sourceType, sourceUrl, isLoading, savedNoteId]);

  // Auto-save hook for notes (editing mode)
  const { saveStatus } = useNoteAutoSave({
    title,
    content: editorContent,
    tags: tags,
    hasContent,
    contentChanged,
    savedNoteId: savedNoteId,
    onContentSaved: (noteId?: string) => {
      setSavedNoteId(noteId);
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
        placeholder: "Type your note content here...",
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

  // Update editor content when note data is loaded
  useEffect(() => {
    if (editor && !isLoading && savedNoteId && editorContent !== undefined) {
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
  }, [editor, isLoading, savedNoteId, editorContent]);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[var(--background)]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
          <p className="text-[var(--foreground-secondary)]">Loading note data...</p>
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
            onClick={() => router.push('/notes/by-user')}
            className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2 rounded-lg"
          >
            Back to All Notes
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

  // Note configuration handlers
  const handleTagsChange = (newTags: string[]) => {
    setTags(newTags);
    setContentChanged(true);
    // Auto-save will handle sending the updated tags to the backend
  };

  const handleDifficultyChange = (newDifficulty: number) => {
    setDifficulty(newDifficulty);
    setContentChanged(true);
    // Auto-save will handle sending the updated note to the backend
  };

  const handleImportanceChange = (newImportance: number) => {
    setImportance(newImportance);
    setContentChanged(true);
    // Auto-save will handle sending the updated note to the backend
  };

  // const handleSourceTypeChange = (newSourceType: string) => {
  //   setSourceType(newSourceType);
  //   setContentChanged(true);
  //   // Note: Backend API doesn't currently support sourceType in update request
  //   // This will be saved when the note service is extended to support it
  // };

  // const handleSourceUrlChange = (newSourceUrl: string) => {
  //   setSourceUrl(newSourceUrl);
  //   setContentChanged(true);
  //   // Note: Backend API doesn't currently support sourceUrl in update request
  //   // This will be saved when the note service is extended to support it
  // };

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
            <EditNoteHeader
              noteTitle={title || "Loading..."}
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
                {/* Note Editor Container */}
                <div className="min-h-[calc(100vh-73px)] relative">
                  {/* Note Content Area */}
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
                    />
                  )}
                </div>
              </div>
            </main>
          </div>

          {/* Note Configuration Sidebar - Right Side */}
          <AtomConfigSidebar
            tags={tags}
            onTagsChange={handleTagsChange}
            difficulty={difficulty}
            onDifficultyChange={handleDifficultyChange}
            importance={importance}
            onImportanceChange={handleImportanceChange}
            sourceNoteId={null} // Notes don't have source notes, atoms do
            onSourceNoteChange={() => {}} // No-op for notes
          />
        </>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <EditNotePage />
    </Suspense>
  );
}
