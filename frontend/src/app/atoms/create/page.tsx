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
import { Menu } from "lucide-react";

// Components
import { NotificationSystem, useNotifications } from "@/components/notes/NotificationSystem";
import { SlideOutMenu } from "@/components/notes/SlideOutMenu";
import { AutoSaveStatusIndicator } from "@/components/notes/AutoSaveStatusIndicator";
import { EditorToolbar } from "@/components/notes/EditorToolbar";
import { AtomConfigSidebar } from "@/components/atoms/AtomConfigSidebar";
import ImportModal from "@/components/notes/ImportModal";

// Hooks
import { useAtomAutoSave } from "@/hooks/useAtomAutoSave";
import { useAudioRecording } from "@/hooks/useAudioRecording";

// Utils and Services
import { handlePasteAsync, isMarkdown, handleFormatting } from "@/utils/editorUtils";
import { noteService } from "@/services/noteService";
import { getCurrentUserId } from "@/utils/auth";

const md = new MarkdownIt();

const API_URL = process.env.NEXT_PUBLIC_EXPORT_NOTE_API || "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com";
const EXPORT_ENDPOINT = API_URL + "/notes/export";
const EXPORT_GDOCS_ENDPOINT = API_URL + "/notes/export-to-google-docs";

// Create Atom Header Component (matching CreateNoteHeader exactly)
function CreateAtomHeader({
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
              <Menu className="w-5 h-5 text-[var(--muted)]" />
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

function CreateAtomPage() {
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

  // Local state
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [savedAtomId, setSavedAtomId] = useState<string | undefined>(undefined);
  const [contentChanged, setContentChanged] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState("");
  const [exportGdocsUrl, setExportGdocsUrl] = useState("");
  const [googleAccessToken, setGoogleAccessToken] = useState("");
  const CLIENT_ID = "916500698287-g6987pu1vp5uvi51tklkrukcmn8ets00.apps.googleusercontent.com";
  const SCOPES = "openid email profile https://www.googleapis.com/auth/documents https://www.googleapis.com/auth/drive.file";
  const [showImportModal, setShowImportModal] = useState(false);

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);

  // Atom configuration state
  const [tags, setTags] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState(3.0);
  const [importance, setImportance] = useState(3.0);
  const [sourceNoteId, setSourceNoteId] = useState<string | null>(null);

  // Computed values
  const hasContent = title.trim().length > 0 || editorContent.trim().length > 0;

  // Auto-save hook for atoms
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
    content: '',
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
      setWordCount(text.split(/\s+/).filter(word => word.length > 0).length);
      setContentChanged(true);
    },
  });

  // Title handlers (similar to CreateNoteHeader)
  const handleTitleClick = () => {
    setIsEditingTitle(true);
  };

  const handleTitleBlur = () => {
    setIsEditingTitle(false);
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      setIsEditingTitle(false);
    }
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  // Cleanup effect for editor
  useEffect(() => {
    return () => {
      if (editor) {
        editor.destroy();
      }
    };
  }, [editor]);



  // Toolbar handlers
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
    const extractedText = await noteService.extractTextFromImage(file, userId, title || "Atom from image");
    if (extractedText) {
      editor?.commands.setContent(extractedText);
      showNotification("Extracted Text", "Text extracted from image and loaded into editor.", "success");
    } else {
      showNotification("Extraction Failed", "Could not extract text from image.", "error");
    }
  };

  // Title change handler that triggers content change
  const handleTitleChangeWithUpdate = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value);
    setContentChanged(true);
  };

  // Atom configuration change handlers that trigger content change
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

  const handleSourceNoteChange = (newSourceNoteId: string | null) => {
    setSourceNoteId(newSourceNoteId);
    setContentChanged(true);
  };

  // Hàm xử lý khi import thành công
  const handleImportSuccess = (content: string, format: string) => {
    if (!editor) return;
    if (format === "html") {
      let bodyContent = content;
      bodyContent = sanitizeHtmlForTiptap(bodyContent);
      editor.commands.setContent(bodyContent);
    } else {
      editor.commands.setContent(content);
    }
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
      if (!savedAtomId) throw new Error("Bạn cần lưu atom trước khi export!");
      if (type === 'docx' || type === 'pdf') {
        const res = await fetch(EXPORT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ noteId: savedAtomId, userId: getCurrentUserId?.(), format: type }),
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
          body: JSON.stringify({ noteId: savedAtomId, userId: getCurrentUserId?.(), accessToken: token }),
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
          Export Atom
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
        <CreateAtomHeader
          atomTitle={title}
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
          onImportClick={() => setShowImportModal(true)}
          onExportClick={() => setShowExportModal(true)}
        />

        {/* Main Content Area */}
        <main className="flex-1 flex justify-center">
          <div className="w-full">
            {/* Atom Editor Container */}
            <div className="min-h-[calc(100vh-73px)] relative">
              {/* Atom Content Area */}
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
      <CreateAtomPage />
    </Suspense>
  );
}
