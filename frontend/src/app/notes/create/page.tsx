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
import ImportModal from "@/components/notes/ImportModal";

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

const API_URL = process.env.NEXT_PUBLIC_EXPORT_NOTE_API || "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com";
const EXPORT_ENDPOINT = API_URL + "/notes/export";
const EXPORT_GDOCS_ENDPOINT = API_URL + "/notes/export-to-google-docs";

// Helper to extract only the inner HTML of <body>
function extractBodyInnerHTML(html: string): string {
  const match = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return match ? match[1] : html;
}

// Helper to sanitize HTML for Tiptap (remove class/style, unwrap span)
function sanitizeHtmlForTiptap(html: string): string {
  // Remove all class and style attributes
  html = html.replace(/<(\w+)([^>]*)>/g, (match, tag) => `<${tag}>`);
  // Unwrap <span> tags but keep their content
  html = html.replace(/<span[^>]*>([\s\S]*?)<\/span>/gi, '$1');
  // Remove outer <div> if it wraps everything
  html = html.trim();
  if (html.startsWith('<div>') && html.endsWith('</div>')) {
    html = html.slice(5, -6);
  }
  return html;
}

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
    addManualAtom,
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
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState("");
  const [exportGdocsUrl, setExportGdocsUrl] = useState("");
  const [googleAccessToken, setGoogleAccessToken] = useState("");
  const CLIENT_ID = "916500698287-g6987pu1vp5uvi51tklkrukcmn8ets00.apps.googleusercontent.com";
  const SCOPES = "openid email profile https://www.googleapis.com/auth/documents https://www.googleapis.com/auth/drive.file";
  const [showImportModal, setShowImportModal] = useState(false);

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
    content: '', // We'll set content below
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
      const newContent = editor.getHTML();
      setEditorContent(newContent);
      updateContentState(editor.getText(), false, isAllSaved, hasExtractedCurrentContent);

      // Clear extracted atoms when content changes significantly
      if (contentChanged && extractedAtoms.length > 0) {
        resetExtractionState();
      }
    },
  });

  // Set imported content with correct format (HTML or plain)
  useEffect(() => {
    if (!editor) return;

    if (searchParams.get('imported') === '1') {
      const importedContent = localStorage.getItem('importedNoteContent') || '';
      const importedFormat = localStorage.getItem('importedNoteFormat') || 'plain';
      console.log('Imported content:', importedContent);
      console.log('Imported format:', importedFormat);

      let contentToSet = importedContent;
      if (importedFormat === 'html') {
        let bodyContent = extractBodyInnerHTML(importedContent);
        bodyContent = sanitizeHtmlForTiptap(bodyContent);
        contentToSet = bodyContent;
      }
      console.log('Final content to set in editor:', contentToSet);
      if (contentToSet) {
        setTimeout(() => {
          editor.commands.setContent(contentToSet);
        }, 50);
      }
      localStorage.removeItem('importedNoteContent');
      localStorage.removeItem('importedNoteFormat');
    } else if (initialContent) {
      // Fallback: still support legacy query string import
      console.log('Initial content:', initialContent);
      setTimeout(() => {
        editor.commands.setContent(initialContent);
      }, 50);
    }
  }, [editor, searchParams, initialContent]);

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

  // Google login
  useEffect(() => {
    if (typeof window === "undefined") return;
    import("gapi-script").then(({ gapi }) => {
      function start() {
        (gapi as { auth2: { init: (opts: unknown) => void } }).auth2.init({
          client_id: CLIENT_ID,
          scope: SCOPES,
        });
      }
      (window as unknown as { gapi?: unknown }).gapi = gapi;
      (gapi as { load: (lib: string, cb: () => void) => void }).load("auth2", start);
    });
  }, []);

  const handleGoogleLogin = async () => {
    if (typeof window === "undefined" || !(window as unknown as { gapi?: unknown }).gapi) return;
    const gapi = (window as unknown as { gapi: unknown }).gapi as { auth2: { getAuthInstance: () => { signIn: () => Promise<{ getAuthResponse: () => { access_token: string } }> } } };
    const auth2 = gapi.auth2.getAuthInstance();
    try {
      const user = await auth2.signIn();
      const token = user.getAuthResponse().access_token;
      setGoogleAccessToken(token);
      return token;
    } catch {
      setExportError("Đăng nhập Google thất bại!");
      return null;
    }
  };

  // Export logic
  const handleExport = async (type: 'docx'|'pdf'|'gdocs') => {
    setExportLoading(true);
    setExportError("");
    setExportGdocsUrl("");
    try {
      if (!savedNoteId) throw new Error("Bạn cần lưu note trước khi export!");
      if (type === 'docx' || type === 'pdf') {
        const res = await fetch(EXPORT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ noteId: savedNoteId, userId: getCurrentUserId?.(), format: type }),
        });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        if (!data.FileBase64 || !data.FileName || !data.ContentType) throw new Error("Export failed: Missing file data from server.");
        const link = document.createElement("a");
        link.href = `data:${data.ContentType};base64,${data.FileBase64}`;
        link.download = data.FileName;
        link.click();
      } else if (type === 'gdocs') {
        let token: string = googleAccessToken;
        if (!token) token = (await handleGoogleLogin()) || "";
        if (!token) throw new Error("Bạn cần đăng nhập Google để export Google Docs!");
        const res = await fetch(EXPORT_GDOCS_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ noteId: savedNoteId, userId: getCurrentUserId?.(), accessToken: token }),
        });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        if (data.url) setExportGdocsUrl(data.url);
        else throw new Error("Export to Google Docs failed: No URL returned.");
      }
      setShowExportModal(false);
    } catch (e: unknown) {
      if (e instanceof Error) setExportError(e.message || "Export failed");
      else setExportError("Export failed");
    } finally {
      setExportLoading(false);
    }
  };

  // Export modal
  const renderExportModal = () => (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-[2px] flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-2xl p-8 min-w-[340px] max-w-[90vw] flex flex-col items-center relative">
        <h2 className="text-xl font-bold mb-6 text-center flex items-center gap-2">
          Export Note
        </h2>
        <div className="flex flex-col gap-4 w-full">
          <button className="flex items-center gap-3 px-5 py-3 rounded-lg border border-blue-500 text-blue-700 font-medium bg-blue-50 hover:bg-blue-100 transition-colors group" onClick={() => handleExport('docx')} disabled={exportLoading}>
            Export Word (.docx)
          </button>
          <button className="flex items-center gap-3 px-5 py-3 rounded-lg border border-green-500 text-green-700 font-medium bg-green-50 hover:bg-green-100 transition-colors group" onClick={() => handleExport('pdf')} disabled={exportLoading}>
            Export PDF (.pdf)
          </button>
          <button className="flex items-center gap-3 px-5 py-3 rounded-lg border border-yellow-500 text-yellow-700 font-medium bg-yellow-50 hover:bg-yellow-100 transition-colors group" onClick={() => handleExport('gdocs')} disabled={exportLoading}>
            Export Google Docs
          </button>
        </div>
        {exportGdocsUrl && (
          <div className="mt-4">
            <a href={exportGdocsUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">Open exported Google Doc</a>
          </div>
        )}
        {exportError && <div className="mt-4 text-red-600">{exportError}</div>}
        <button className="mt-8 px-5 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold w-full transition-colors" onClick={() => setShowExportModal(false)}>
          Close
        </button>
      </div>
    </div>
  );

  // Modal hiển thị link Google Docs sau khi export thành công
  const renderGdocsSuccessModal = () => (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-3xl shadow-2xl p-8 min-w-[340px] max-w-[90vw] flex flex-col items-center relative border border-gray-200">
        <div className="flex flex-col items-center mb-4">
          <div className="bg-green-100 rounded-full p-3 mb-2 shadow">
            <svg width="36" height="36" fill="none" viewBox="0 0 24 24" stroke="green" strokeWidth="2"><circle cx="12" cy="12" r="10" stroke="green" strokeWidth="2" fill="#d1fae5"/><path strokeLinecap="round" strokeLinejoin="round" d="M7 13l3 3 7-7" /></svg>
          </div>
          <h2 className="text-xl font-bold text-gray-800 text-center">Export to Google Docs successful!</h2>
        </div>
        <a href={exportGdocsUrl} target="_blank" rel="noopener noreferrer" className="mb-4 px-6 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow transition-colors text-base">Open exported Google Doc</a>
        <button className="mt-1 px-5 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium w-full transition-colors border border-gray-200" onClick={() => setExportGdocsUrl("")}>Close</button>
      </div>
    </div>
  );

  // Hàm xử lý khi import thành công
  const handleImportSuccess = (content: string, format: string) => {
    if (!editor) return;
    if (format === "html") {
      let bodyContent = extractBodyInnerHTML(content);
      bodyContent = sanitizeHtmlForTiptap(bodyContent);
      editor.commands.setContent(bodyContent);
    } else {
      editor.commands.setContent(content);
    }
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
          onImportClick={() => setShowImportModal(true)}
          onExportClick={() => setShowExportModal(true)}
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
                content={editor?.getHTML() || ""}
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
        onAddManualAtom={(atomData) => addManualAtom(atomData, savedNoteId)}
        noteId={savedNoteId}
      />
      {showExportModal && renderExportModal()}
      {exportGdocsUrl && renderGdocsSuccessModal()}
      {showImportModal && (
        <ImportModal open={showImportModal} onClose={() => setShowImportModal(false)} onImportSuccess={handleImportSuccess} />
      )}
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
