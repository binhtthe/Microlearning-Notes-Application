"use client";
import { useState, useEffect, Suspense, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import LinkExtension from "@tiptap/extension-link";
import UnderlineExtension from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import MarkdownIt from "markdown-it";
// Thêm vào phần import:
import { useAuthorization } from "@/hooks/useAuthorization";
import { UpgradePopup } from "@/components/notes/UpgradePopup";

// Components
import {
  NotificationSystem,
  useNotifications,
} from "@/components/notes/NotificationSystem";
import { CreateNoteHeader } from "@/components/notes/CreateNoteHeader";
import { SlideOutMenu } from "@/components/notes/SlideOutMenu";

import { EditorToolbar } from "@/components/notes/EditorToolbar";
import { ExtractionSidebar } from "@/components/notes/ExtractionSidebar";
import MindmapModal from "@/components/notes/MindmapModal";
import ImportModal from "@/components/notes/ImportModal";
import MindmapViewer from "@/components/notes/MindmapViewer";
import { Badge } from "@/components/ui/badge";
// import { NoteLimitIndicator } from "@/components/notes/NoteLimitIndicator";

// Hooks
import { useNoteAutoSave } from "@/hooks/useNoteAutoSave";
import { useAudioRecording } from "@/hooks/useAudioRecording";
import { useAtomExtraction } from "@/hooks/useAtomExtraction";

// Utils and Services
import {
  handlePasteAsync,
  isMarkdown,
  handleFormatting,
} from "@/utils/editorUtils";
import { noteService } from "@/services/noteService";
import { getCurrentUserId } from "@/utils/auth";

const md = new MarkdownIt();

function EditNotePage() {
  const router = useRouter();
  const params = useParams();
  const noteId = params.noteId as string;

  // Notification system
  const { notifications, showNotification, removeNotification } =
    useNotifications();

  // Audio recording hook
  const { isRecording, toggleRecording } = useAudioRecording();

  // Atom extraction hook
  const {
    extractedAtoms,
    isExtracting,
    isSaving,
    isAllSaved,
    hasExtractedCurrentContent,
    extractAtoms,
    editAtom,
    deleteAtom,
    addManualAtom,
    saveAllAtoms,
    resetExtractionState,
    hasNewExtractedAtoms,
  } = useAtomExtraction(noteId);
  const {authState} = useAuthorization();
  const [showUpgradePopup, setShowUpgradePopup] = useState(false);

  // const handleUpgradeRequired = useCallback(() => {
  //   setShowUpgradePopup(true);
  // }, []);

  const handleCloseUpgradePopup = useCallback(() => {
    setShowUpgradePopup(false);
  }, []);
  // State management
  const [title, setTitle] = useState("");
  const [editorContent, setEditorContent] = useState("");
  const [contentChanged, setContentChanged] = useState(false);
  const [savedNoteId, setSavedNoteId] = useState<string | undefined>(noteId);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [showMindmapModal, setShowMindmapModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showMindmapViewer, setShowMindmapViewer] = useState(false);
  const [hasExistingMindmap, setHasExistingMindmap] = useState(false);
  const [mindmapViewMode, setMindmapViewMode] = useState<'view' | 'edit'>('view');
  // Thêm sau các hooks hiện có:

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);

  // Note configuration state
  const [tags, setTags] = useState<string[]>([]);
  const [sourceType, setSourceType] = useState<string>("manual");
  const [sourceUrl, setSourceUrl] = useState<string>("");

  // Loading state
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Computed values
  const hasContent = title.trim().length > 0 || editorContent.trim().length > 0;

  // Load note data on mount
  useEffect(() => {
    const loadNoteData = async () => {
      if (!noteId) {
        setLoadError("No note ID provided");
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setLoadError(null);

        const noteData = await noteService.getNoteById(noteId);

        if (!noteData) {
          setLoadError("Note not found");
          setIsLoading(false);
          return;
        }

        // Pre-populate form fields with note data
        const noteTitle = noteData.title || "";
        const noteContent = noteData.content || "";
        const noteFormat = noteData.format || "plain";
        const noteTags = noteData.tags || [];
        const noteSourceType = noteData.sourceType || "manual";
        const noteSourceUrl = noteData.sourceUrl || "";

        console.log("📝 Setting state with note data:", {
          title: noteTitle,
          content: noteContent,
          format: noteFormat,
          tags: noteTags,
          sourceType: noteSourceType,
          sourceUrl: noteSourceUrl,
          noteId: noteData.id,
        });

        // Set all state values at once to ensure consistency
        setTitle(noteTitle);
        setEditorContent(noteContent);
        setTags(noteTags);
        setSourceType(noteSourceType);
        setSourceUrl(noteSourceUrl);
        setSavedNoteId(noteData.id);

        // Check if mindmap exists for this note
        try {
          // Check if note has mindmap field populated
          const mindmapVal = noteData.mindmap?.trim().toLowerCase();
          if (mindmapVal && mindmapVal !== '' && mindmapVal !== '<empty>') {
            setHasExistingMindmap(true);
          } else {
            setHasExistingMindmap(false);
          }
        } catch {
          console.log("No existing mindmap found for this note");
          setHasExistingMindmap(false);
        }

        setIsLoading(false);
        console.log("✅ Note data loaded and state updated successfully");
        console.log(
          "📄 Note format:",
          noteFormat,
          "Content preview:",
          noteContent.substring(0, 100)
        );
      } catch {
        console.error("Error loading note data");
        setLoadError("Failed to load note data");
        setIsLoading(false);
      }
    };

    loadNoteData();
  }, [noteId]);

  // Debug effect to track state changes
  useEffect(() => {
    console.log("🔍 Component state updated:", {
      title,
      editorContent: editorContent?.substring(0, 100) + "...",
      tags,
      sourceType,
      sourceUrl,
      isLoading,
      savedNoteId,
    });
  }, [
    title,
    editorContent,
    tags,
    sourceType,
    sourceUrl,
    isLoading,
    savedNoteId,
  ]);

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
      Table.configure({
        resizable: true,
        HTMLAttributes: { class: "tiptap-table" },
      }),
      TableRow,
      TableCell,
      TableHeader,
    ],
    content: "", // Start with empty content, will be updated via useEffect
    editorProps: {
      attributes: {
        class:
          "w-full h-[calc(100vh-200px)] px-16 py-12 text-[var(--foreground)] bg-transparent border-none outline-none overflow-auto text-base leading-relaxed prose prose-lg max-w-none focus:outline-none",
        style:
          "font-family: var(--font-geist-sans), system-ui, sans-serif; outline: none;",
      },
      handlePaste: (_, event) => {
        handlePasteAsync(event as ClipboardEvent, editor, isMarkdown, md);
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      const text = editor.getText();
      const html = editor.getHTML();
      setEditorContent(html);
      setWordCount(
        text
          .trim()
          .split(/\s+/)
          .filter((w) => w.length > 0).length
      );
      setContentChanged(true);
      // Clear extracted atoms when content changes significantly
      if (contentChanged && extractedAtoms.length > 0) {
        resetExtractionState();
      }
    },
  });

  // Update editor content when note data is loaded
  useEffect(() => {
    if (editor && !isLoading && savedNoteId && editorContent !== undefined) {
      // Set content when data is loaded
      const contentToSet = editorContent || "";
      console.log("📝 Setting editor content:", contentToSet);
      console.log("📝 Editor current content before set:", editor.getHTML());

      // Use setTimeout to ensure the editor is ready
      setTimeout(() => {
        editor.commands.setContent(contentToSet, false);

        // Update word count after content is set
        const text = editor.getText();
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        setWordCount(words);
        console.log("📊 Word count updated:", words);
        console.log("📝 Editor content after set:", editor.getHTML());
      }, 100);
    }
  }, [editor, isLoading, savedNoteId, editorContent]);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[var(--background)]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
          <p className="text-[var(--foreground-secondary)]">
            Loading note data...
          </p>
          <p className="text-sm text-[var(--foreground-secondary)] mt-2">
            Fetching title, content, and settings...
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
            onClick={() => router.push("/notes/by-user")}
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

  const handleTitleChangeWithUpdate = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setTitle(e.target.value);
    setContentChanged(true);
  };

  const handleTitleBlur = () => {
    setIsEditingTitle(false);
    setContentChanged(true);
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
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

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const userId = getCurrentUserId?.() || "anonymous";
    showNotification("Extracting Text", "Processing image...", "info");
    const extractedText = await noteService.extractTextFromImage(file, userId, title || "Note from image");
    if (extractedText) {
      // Insert text at cursor position instead of replacing all content
      editor?.commands.insertContent(extractedText);
      showNotification("Extracted Text", "Text extracted from image and inserted at cursor position.", "success");
    } else {
      showNotification("Extraction Failed", "Could not extract text from image.", "error");
    }
  };
  // Atom extraction handlers
  const handleExtractAtoms = async () => {
    if (editor) {
      await extractAtoms(editor, savedNoteId, showNotification);
    }
  };

  const handleSaveAllAtoms = async () => {
    await saveAllAtoms(savedNoteId, showNotification);
  };

  const handleCreateLink = (atomId: string) => {
    console.log("Create link for atom:", atomId);
    // Implementation would handle linking atoms together
  };

  const handleAddToCollection = (atomId: string) => {
    console.log("Add to collection:", atomId);
    // Implementation would add atom to a collection
  };

  // Handlers for AI suggestions
  const handleAcceptSuggestion = (suggestion: unknown) => {
    console.log("Accept suggestion:", suggestion);
    // Implementation would apply the suggestion
  };

  const handleRejectSuggestion = (suggestionId: string) => {
    console.log("Reject suggestion:", suggestionId);
    // Implementation would reject and possibly learn from the rejection
  };

  const handleMindmapClick = async () => {
    if (!savedNoteId) {
      showNotification(
        "Note Not Saved",
        "Please save your note before generating a mindmap.",
        "error"
      );
      return;
    }

    console.log("🔄 Opening Mindmap Modal - Starting in Edit Mode for new mindmap creation");
    console.log("📝 Edit Mode: Users can create and modify mindmap structure");
    setShowMindmapModal(true);
  };

  const handleViewMindmap = () => {
    if (!savedNoteId) {
      showNotification(
        "Note Not Saved",
        "Please save your note before viewing the mindmap.",
        "error"
      );
      return;
    }
    console.log("👁️ Opening Mindmap in View Mode - Initial read-only display");
    console.log("📖 View Mode: Users can explore the mindmap without making changes");
    setMindmapViewMode('view');
    setShowMindmapViewer(true);
    // Show helpful guidance
    showNotification(
      "View Mode",
      "This is a read-only view. Click 'Edit Mode' to modify nodes and structure.",
      "info"
    );
  };

  // Handle switching to edit mode
  const handleSwitchToEditMode = () => {
    console.log("🔄 Switching to Edit Mode - User can now modify mindmap structure");
    console.log("📝 Edit Mode capabilities: Add nodes, edit nodes, delete nodes, modify connections");
    setShowMindmapViewer(false);
    setShowMindmapModal(true);
    showNotification(
      "Edit Mode",
      "You can now edit nodes, add new nodes, and modify the mindmap structure.",
      "success"
    );
  };

  // Handle switching back to view mode
  const handleSwitchToViewMode = () => {
    console.log("👁️ Switching to View Mode - Read-only display of mindmap");
    console.log("📖 View Mode capabilities: Navigate, zoom, pan, but no modifications allowed");
    setShowMindmapModal(false);
    setMindmapViewMode('view');
    setShowMindmapViewer(true);
    showNotification(
      "View Mode",
      "Switched to read-only view mode.",
      "info"
    );
  };

  // Hàm xử lý khi import thành công
  const handleImportSuccess = (content: string, format: string) => {
    if (!editor) return;
    let htmlToSet = content;
    if (format === "html") {
      // Handle HTML content if needed
      htmlToSet = content;
    }
    editor.commands.setContent(htmlToSet);
    setEditorContent(htmlToSet);
    setContentChanged(true);
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex">
      {/* Notifications */}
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
            <CreateNoteHeader
              documentTitle={title || "Loading..."}
              isEditingTitle={isEditingTitle}
              onTitleClick={handleTitleClick}
              onTitleChange={handleTitleChangeWithUpdate}
              onTitleBlur={handleTitleBlur}
              onTitleKeyDown={handleTitleKeyDown}
              onMenuToggle={toggleMenu}
              onExtractAtoms={handleExtractAtoms}
              onMindmapClick={handleMindmapClick}
              onViewMindmap={hasExistingMindmap ? handleViewMindmap : undefined}
              hasContent={hasContent}
              isExtracting={isExtracting}
              hasExtractedCurrentContent={hasExtractedCurrentContent}
              hasExistingMindmap={hasExistingMindmap}
              autoSaveStatus={saveStatus}
              isEditMode={true}
            />

            {/* Note Limit Indicator */}
            {/* <div className="px-6 py-2 bg-gray-50 border-b border-gray-200">
              <NoteLimitIndicator 
                showUpgradeButton={true}
              />
            </div> */}

            {/* Slide-out Menu */}
            <SlideOutMenu
              isOpen={isMenuOpen}
              onClose={() => setIsMenuOpen(false)}
              onImportClick={() => setShowImportModal(true)}
              onExportClick={() => {}} // No export for edit mode
              onUndoClick={() =>
                editor &&
                editor.can().undo() &&
                editor.chain().focus().undo().run()
              }
              onRedoClick={() =>
                editor &&
                editor.can().redo() &&
                editor.chain().focus().redo().run()
              }
              canUndo={!!editor?.can().undo()}
              canRedo={!!editor?.can().redo()}
            />

            {/* Main Content Area */}
            <main className="flex-1 flex justify-center">
              <div className="w-full">
                {/* Note Editor Container */}
                <div className="min-h-[calc(100vh-73px)] relative">
                  {/* Note Content Area */}
                  <div className="relative">
                    {editor ? (
                      <EditorContent
                        editor={editor}
                        className="tiptap-editor"
                      />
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

                {/* Mindmap Viewer - Show when mindmap is generated */}
                {showMindmapViewer && savedNoteId && (
                  <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="relative w-[95vw] max-w-7xl h-[90vh] bg-white rounded-xl shadow-2xl overflow-hidden">
                      {/* Header with action buttons */}
                      <div className="absolute top-0 left-0 right-0 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200 px-6 py-4 z-10">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center">
                              <span className="text-white text-lg">🗺️</span>
                            </div>
                            <h2 className="text-xl font-semibold text-gray-800">
                              {title} - Mindmap
                            </h2>
                            {/* Mode indicator */}
                            <Badge variant="secondary" className="ml-2">
                              {mindmapViewMode === 'view' ? 'View Mode' : 'Edit Mode'}
                            </Badge>
                          </div>
                          <div className="flex items-center space-x-3">
                            {/* Toggle Mode Button */}
                            <button
                              onClick={handleSwitchToEditMode}
                              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium flex items-center space-x-2"
                              title="Switch to edit mode"
                            >
                              <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                              <span>Edit Mode</span>
                            </button>
                            {/* Close button */}
                            <button
                              onClick={() => setShowMindmapViewer(false)}
                              className="p-2 hover:bg-gray-200 rounded-full transition-colors"
                              title="Close mindmap viewer"
                            >
                              <svg
                              width="20"
                              height="20"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                                <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                              />
                              </svg>
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="w-full h-full pt-20">
                        <MindmapViewer 
                          noteId={savedNoteId} 
                          readOnly={true} 
                        />
                      </div>
                    </div>
                  </div>
                )}

                {showMindmapModal && savedNoteId && (
                  <MindmapModal
                    noteId={savedNoteId}
                    title={title}
                    content={editor?.getHTML() || ""}
                    mode={hasExistingMindmap ? "view" : "create"}
                    onClose={() => {
                      setShowMindmapModal(false);
                      // Set hasExistingMindmap to true after successful mindmap creation
                      setHasExistingMindmap(true);
                    }}
                    onSwitchToViewMode={handleSwitchToViewMode}
                    showSuccessNotification={false}
                  />
                )}
              </div>
            </main>
          </div>

          {/* Extraction Sidebar - Right Side */}
          <ExtractionSidebar
            extractedAtoms={extractedAtoms}
            currentNote={editor?.getHTML() || ""}
            isSaving={isSaving}
            isAllSaved={isAllSaved}
            onEditAtom={editAtom}
            onDeleteAtom={deleteAtom}
            onCreateLink={handleCreateLink}
            onAddToCollection={handleAddToCollection}
            onSaveAllAtoms={handleSaveAllAtoms}
            onAcceptSuggestion={handleAcceptSuggestion}
            onRejectSuggestion={handleRejectSuggestion}
            onAddManualAtom={(atomData) => addManualAtom(atomData, savedNoteId)}
            noteId={savedNoteId}
            isEditMode={true}
            hasNewExtractedAtoms={hasNewExtractedAtoms}
            // Remove tags and onTagsChange props if present
          />

          {showImportModal && (
            <ImportModal
              open={showImportModal}
              onClose={() => setShowImportModal(false)}
              onImportSuccess={handleImportSuccess}
            />
          )}
        </>
      )}
      <UpgradePopup
        isOpen={showUpgradePopup}
        onClose={handleCloseUpgradePopup}
        limits={authState?.limits}
      />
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
