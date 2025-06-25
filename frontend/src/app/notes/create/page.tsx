"use client";

import { useState, useEffect, Suspense } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import LinkExtension from "@tiptap/extension-link";
import UnderlineExtension from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import Image from '@tiptap/extension-image';
import "@/styles/tiptap.css";
import MarkdownIt from "markdown-it";
import { useSearchParams } from 'next/navigation';

// Components
import { NotificationSystem, useNotifications } from "@/components/notes/NotificationSystem";
import { CreateNoteHeader } from "@/components/notes/CreateNoteHeader";
import { SlideOutMenu } from "@/components/notes/SlideOutMenu";
import { EditorToolbar } from "@/components/notes/EditorToolbar";
import { ExtractionSidebar } from "@/components/notes/ExtractionSidebar";
import MindmapModal from "@/components/notes/MindmapModal";

// Hooks
import { useCreateNote } from "@/hooks/useCreateNote";
import { useAtomExtraction } from "@/hooks/useAtomExtraction";
import { useAudioRecording } from "@/hooks/useAudioRecording";
import { useNoteAutoSave } from "@/hooks/useNoteAutoSave";

// Utils and Services
import { handlePasteAsync, isMarkdown, handleFormatting } from "@/utils/editorUtils";
import { noteService } from "@/services/noteService";
import { getCurrentUserId } from "@/utils/auth";

const md = new MarkdownIt();

function CreateNotePage() {
  // State management hooks
  const {
    documentTitle,
    isEditingTitle,
    wordCount,
    savedNoteId,
    hasContent,
    contentChanged,
    handleTitleClick,
    handleTitleChange,
    handleTitleBlur,
    handleTitleKeyDown,
    updateContentState,
    markContentSaved,
  } = useCreateNote();

  const {
    extractedAtoms,
    isExtracting,
    isSaving,
    isAllSaved,
    hasExtractedCurrentContent,
    extractAtoms,
    editAtom,
    deleteAtom,
    saveAllAtoms,
    resetExtractionState,
  } = useAtomExtraction();

  const {
    isRecording,
    toggleRecording,
  } = useAudioRecording();

  const {
    notifications,
    showNotification,
    removeNotification,
  } = useNotifications();

  // Local state
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showMindmapModal, setShowMindmapModal] = useState(false);
  const searchParams = useSearchParams();
  const initialContent = searchParams.get('content') || '';
  const [editorContent, setEditorContent] = useState(initialContent);

  // Auto-save hook
  const { saveStatus } = useNoteAutoSave({
    title: documentTitle,
    content: editorContent,
    hasContent,
    contentChanged,
    savedNoteId,
    onContentSaved: (noteId) => markContentSaved(noteId),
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
        placeholder:
          "Type or paste (Ctrl+V) your text here or upload a document.",
      }),
      Image,
    ],
    content: initialContent,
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
      setEditorContent(text);
      updateContentState(text, false, isAllSaved, hasExtractedCurrentContent);

      // Clear extracted atoms when content changes significantly
      if (contentChanged && extractedAtoms.length > 0) {
        resetExtractionState();
      }
    },
  });

  const handleMindmapClick = () => {
    if (!savedNoteId) {
      showNotification(
        "Note Not Saved",
        "Please save your note before generating a mindmap.",
        "error"
      );
      return;
    }
    setShowMindmapModal(true);
  };

  // Cleanup effect for editor
  useEffect(() => {
    return () => {
      if (editor) {
        editor.destroy();
      }
    };
  }, [editor]);

  const handleFormattingClick = (format: string) => {
    handleFormatting(format, editor);
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  // Handle Extract Atoms button click
  const handleExtractAtoms = async () => {
    if (editor) {
      await extractAtoms(editor, savedNoteId, showNotification);
    }
  };

  // Save all remaining atoms to database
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

  // Handler for image upload and extract text
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const userId = getCurrentUserId?.() || "anonymous";
    showNotification("Extracting Text", "Processing image...", "info");
    const extractedText = await noteService.extractTextFromImage(file, userId, documentTitle || "Note from image");
    if (extractedText) {
      editor?.commands.setContent(extractedText);
      showNotification("Extracted Text", "Text extracted from image and loaded into editor.", "success");
    } else {
      showNotification("Extraction Failed", "Could not extract text from image.", "error");
    }
  };

  // Handler for recording toggle
  const handleToggleRecording = () => {
    toggleRecording(editor);
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex">
      {/* Notifications */}
      <NotificationSystem 
        notifications={notifications}
        onRemoveNotification={removeNotification}
      />

      {/* Left Side - Main Content with Header */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <CreateNoteHeader
          documentTitle={documentTitle}
          isEditingTitle={isEditingTitle}
          onTitleClick={handleTitleClick}
          onTitleChange={handleTitleChange}
          onTitleBlur={handleTitleBlur}
          onTitleKeyDown={handleTitleKeyDown}
          onMenuToggle={toggleMenu}
          onExtractAtoms={handleExtractAtoms}
          onMindmapClick={handleMindmapClick}
          hasContent={hasContent}
          isExtracting={isExtracting}
          hasExtractedCurrentContent={hasExtractedCurrentContent}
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
                <EditorContent editor={editor} className="tiptap-editor" />
              </div>

              {/* Bottom Toolbar */}
              <EditorToolbar
                editor={editor}
                wordCount={wordCount}
                isRecording={isRecording}
                onFormatting={handleFormattingClick}
                onToggleRecording={handleToggleRecording}
                onImageUpload={handleImageUpload}
              />
            </div>
            
            {showMindmapModal && savedNoteId && (
              <MindmapModal
                noteId={savedNoteId}
                title={documentTitle}
                content={editor?.getText() || ""}
                mode="create"
                onClose={() => setShowMindmapModal(false)}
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
      />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <CreateNotePage />
    </Suspense>
  );
}
