"use client";

import { useState, useEffect, Suspense } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import LinkExtension from "@tiptap/extension-link";
import UnderlineExtension from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import Image from '@tiptap/extension-image';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import "@/styles/tiptap.css";
import MarkdownIt from "markdown-it";
import { Menu } from "lucide-react";
import { MoreVertical, Plus, Minus, Home } from 'lucide-react';
import { useRef } from "react";
import { Editor } from '@tiptap/core';
import { useRouter } from 'next/navigation';
import Link from "next/link";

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
const EXPORT_ATOM_ENDPOINT = API_URL + "/atoms/export";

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
        {/* Left Section - Home Icon and Menu */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <Link href="/home" className="w-8 h-8 bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] rounded-lg flex items-center justify-center hover:opacity-80 transition-opacity">
              <Home className="w-4 h-4 text-white" />
            </Link>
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

// Helper to extract only the inner HTML of <body>
function extractBodyInnerHTML(html: string): string {
  const match = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return match ? match[1] : html;
}

// TableFloatingMenu and TableMenuButton copied from notes create page
function TableFloatingMenu({ editor }: { editor: Editor | null }) {
  const [hoveredCell, setHoveredCell] = useState<HTMLElement | null>(null);
  const [rowIconPos, setRowIconPos] = useState<{top: number, left: number} | null>(null);
  const [colIconPos, setColIconPos] = useState<{top: number, left: number} | null>(null);
  const [showRowMenu, setShowRowMenu] = useState(false);
  const [showColMenu, setShowColMenu] = useState(false);
  const [rowMenuCoords, setRowMenuCoords] = useState<{top: number, left: number}>({top: 0, left: 0});
  const [colMenuCoords, setColMenuCoords] = useState<{top: number, left: number}>({top: 0, left: 0});
  const rowIconRef = useRef<HTMLDivElement>(null);
  const colIconRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isHoveringRowIcon, setIsHoveringRowIcon] = useState(false);
  const [isHoveringColIcon, setIsHoveringColIcon] = useState(false);
  const [isHoveringMenu, setIsHoveringMenu] = useState(false);
  useEffect(() => {
    if (!editor) return;
    const handleMouseMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        (rowIconRef.current && rowIconRef.current.contains(target)) ||
        (colIconRef.current && colIconRef.current.contains(target)) ||
        (menuRef.current && menuRef.current.contains(target))
      ) {
        return;
      }
      const cell = target.closest('td,th');
      if (cell && editor && editor.view.dom.contains(cell)) {
        setHoveredCell(cell as HTMLElement);
        const table = cell.closest('table');
        if (table && cell.parentElement) {
          // Cast for correct types
          const rowElement = cell.parentElement as HTMLTableRowElement;
          const cellElement = cell as HTMLTableCellElement;
          // Lấy cell đầu của hàng đang hover
          const rowCell = table.rows[rowElement.rowIndex]?.cells[0];
          // Lấy cell cùng cột với ô đang hover ở hàng đầu tiên
          const colCell = table.rows[0]?.cells[cellElement.cellIndex];
          if (rowCell) {
            const rect = rowCell.getBoundingClientRect();
            setRowIconPos({
              top: rect.top + window.scrollY + rect.height / 2 - 90,
              left: rect.left + window.scrollX - 35,
            });
          } else {
            setRowIconPos(null);
          }
          if (colCell) {
            const rect = colCell.getBoundingClientRect();
            setColIconPos({
              top: rect.top + window.scrollY - 100,
              left: rect.left + window.scrollX + rect.width / 2 - 14,
            });
          } else {
            setColIconPos(null);
          }
        }
      } else {
        setHoveredCell(null);
        setRowIconPos(null);
        setColIconPos(null);
      }
    };
    document.addEventListener('mousemove', handleMouseMove);
    return () => document.removeEventListener('mousemove', handleMouseMove);
  }, [editor]);
  useEffect(() => {
    setShowRowMenu(false);
    setShowColMenu(false);
  }, [hoveredCell]);
  const handleRowIconClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (rowIconRef.current) {
      const rect = rowIconRef.current.getBoundingClientRect();
      setRowMenuCoords({
        top: rect.top - 30,
        left: rect.left + window.scrollX + rect.width / 2 - 20,
      });
      setShowRowMenu(true);
    }
  };
  const handleColIconClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (colIconRef.current) {
      const rect = colIconRef.current.getBoundingClientRect();
      setColMenuCoords({
        top: rect.top -30,
        left: rect.left + window.scrollX + rect.width / 2 - 60,
      });
      setShowColMenu(true);
    }
  };
  const handleRowIconMouseEnter = () => setIsHoveringRowIcon(true);
  const handleRowIconMouseLeave = () => setIsHoveringRowIcon(false);
  const handleColIconMouseEnter = () => setIsHoveringColIcon(true);
  const handleColIconMouseLeave = () => setIsHoveringColIcon(false);
  useEffect(() => {
    if (!hoveredCell && !isHoveringRowIcon && !isHoveringColIcon && !isHoveringMenu) {
      setHoveredCell(null);
      setRowIconPos(null);
      setColIconPos(null);
      setShowRowMenu(false);
      setShowColMenu(false);
    }
  }, [hoveredCell, isHoveringRowIcon, isHoveringColIcon, isHoveringMenu]);
  useEffect(() => {
    if (!showRowMenu && !showColMenu) return;
    const handleClick = (e: MouseEvent) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target as Node) &&
        (!rowIconRef.current || !rowIconRef.current.contains(e.target as Node)) &&
        (!colIconRef.current || !colIconRef.current.contains(e.target as Node))
      ) {
        setShowRowMenu(false);
        setShowColMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showRowMenu, showColMenu]);
  return (
    <>
      {rowIconPos && (
        <div
          ref={rowIconRef}
          style={{
            position: 'absolute',
            top: rowIconPos.top,
            left: rowIconPos.left,
            zIndex: 200,
            background: 'transparent',
            borderRadius: '50%',
            width: 50,
            height: 50,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            marginLeft: -8,
          }}
          onClick={handleRowIconClick}
          onMouseEnter={handleRowIconMouseEnter}
          onMouseLeave={handleRowIconMouseLeave}
        >
          <MoreVertical size={18} color="#6366f1" />
        </div>
      )}
      {colIconPos && (
        <div
          ref={colIconRef}
          style={{
            position: 'absolute',
            top: colIconPos.top,
            left: colIconPos.left,
            zIndex: 200,
            background: 'transparent',
            borderRadius: '50%',
            width: 50,
            height: 50,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            marginTop: -8,
          }}
          onClick={handleColIconClick}
          onMouseEnter={handleColIconMouseEnter}
          onMouseLeave={handleColIconMouseLeave}
        >
          <MoreVertical size={18} color="#6366f1" />
        </div>
      )}
      {showRowMenu && (
        <div
          ref={menuRef}
          style={{
            position: 'absolute',
            top: rowMenuCoords.top,
            left: rowMenuCoords.left,
            zIndex: 210,
            background: '#fff',
            borderRadius: 10,
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
            padding: '0 0 8px 0',
            display: 'flex',
            flexDirection: 'column',
            minWidth: 140,
            marginTop: 0,
          }}
          onMouseEnter={() => setIsHoveringMenu(true)}
          onMouseLeave={() => setIsHoveringMenu(false)}
        >
          {[
            { onClick: () => { editor?.chain().focus().addRowBefore().run(); setShowRowMenu(false); }, title: 'Add row above', content: (<><Plus size={16}/> Add row above</>) },
            { onClick: () => { editor?.chain().focus().addRowAfter().run(); setShowRowMenu(false); }, title: 'Add row below', content: (<><Plus size={16}/> Add row below</>) },
            { onClick: () => { editor?.chain().focus().deleteRow().run(); setShowRowMenu(false); }, title: 'Delete row', content: (<><Minus size={16}/> Delete row</>) },
          ].map((item, i, arr) => (
            <TableMenuButton key={i} onClick={item.onClick} title={item.title} isLast={i === arr.length - 1}>
              {item.content}
            </TableMenuButton>
          ))}
        </div>
      )}
      {showColMenu && (
        <div
          ref={menuRef}
          style={{
            position: 'absolute',
            top: colMenuCoords.top,
            left: colMenuCoords.left,
            zIndex: 210,
            background: '#fff',
            borderRadius: 10,
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
            padding: '0 0 8px 0',
            display: 'flex',
            flexDirection: 'column',
            minWidth: 140,
            marginTop: 0,
          }}
          onMouseEnter={() => setIsHoveringMenu(true)}
          onMouseLeave={() => setIsHoveringMenu(false)}
        >
          {[
            { onClick: () => { editor?.chain().focus().addColumnBefore().run(); setShowColMenu(false); }, title: 'Add column left', content: (<><Plus size={16}/> Add column left</>) },
            { onClick: () => { editor?.chain().focus().addColumnAfter().run(); setShowColMenu(false); }, title: 'Add column right', content: (<><Plus size={16}/> Add column right</>) },
            { onClick: () => { editor?.chain().focus().deleteColumn().run(); setShowColMenu(false); }, title: 'Delete column', content: (<><Minus size={16}/> Delete column</>) },
          ].map((item, i, arr) => (
            <TableMenuButton key={i} onClick={item.onClick} title={item.title} isLast={i === arr.length - 1}>
              {item.content}
            </TableMenuButton>
          ))}
        </div>
      )}
    </>
  );
}
interface TableMenuButtonProps {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
  isLast: boolean;
}
function TableMenuButton({ onClick, title, children, isLast }: TableMenuButtonProps) {
  return (
    <>
      <button
        onClick={onClick}
        title={title}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          background: 'transparent',
          border: 'none',
          borderRadius: 6,
          padding: '10px 18px',
          fontSize: 15,
          fontWeight: 400,
          color: '#222',
          cursor: 'pointer',
          transition: 'background 0.15s, color 0.15s',
          justifyContent: 'flex-start',
          width: '100%',
        }}
        onMouseOver={e => {
          e.currentTarget.style.background = '#f3f4f6';
          e.currentTarget.style.color = '#1e293b';
        }}
        onMouseOut={e => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = '#222';
        }}
      >
        {children}
      </button>
      {!isLast && (
        <div style={{
          height: 1,
          background: '#eee',
          margin: '0 10px',
        }} />
      )}
    </>
  );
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
      Table.configure({
        resizable: true,
        HTMLAttributes: { class: 'tiptap-table' },
      }),
      TableRow,
      TableCell,
      TableHeader,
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
      const html = editor.getHTML();
      setEditorContent(html);
      setWordCount(text.trim().split(/\s+/).filter((w) => w.length > 0).length);
      setContentChanged(true);
      // If you have updateContentState for atoms, call it here
      // If you want to clear extracted atoms, add logic here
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
      // Insert text at cursor position instead of replacing all content
      editor?.commands.insertContent(extractedText);
      showNotification("Extracted Text", "Text extracted from image and inserted at cursor position.", "success");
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
    let htmlToSet = content;
    if (format === "html") {
      let bodyContent = extractBodyInnerHTML(content);
      bodyContent = sanitizeHtmlForTiptap(bodyContent);
      htmlToSet = bodyContent;
    } else if (format === "plain") {
      const html = content.includes("<br>") ? content : content.replace(/\n/g, "<br>");
      htmlToSet = `<div>${html}</div>`;
    }
    editor.commands.setContent(htmlToSet);
    setEditorContent(htmlToSet);
    setContentChanged(true);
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
        const res = await fetch(EXPORT_ATOM_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ AtomId: savedAtomId, UserId: getCurrentUserId?.(), Format: type }),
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
        const res = await fetch(EXPORT_ATOM_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ AtomId: savedAtomId, UserId: getCurrentUserId?.(), Format: "gdocs", AccessToken: token }),
        });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        if (data.Url) setExportGdocsUrl(data.Url);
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
    <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex items-center justify-center z-50 animate-fadeInOverlay">
      <div className="bg-white rounded-2xl shadow-2xl p-8 min-w-[340px] max-w-[90vw] flex flex-col items-center relative animate-fadeIn">
        <h2 className="text-xl font-bold mb-10 text-center flex items-center gap-2">
          Export Atom
        </h2>
        <div className="flex flex-col gap-4 w-full">
          <button className="mt-6 flex items-center gap-3 px-5 py-3 rounded-lg border border-blue-500 text-blue-700 font-medium bg-blue-50 hover:bg-blue-100 transition-colors group" onClick={() => handleExport('docx')} disabled={exportLoading}>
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
      <style jsx global>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.25s ease;
        }
        @keyframes fadeInOverlay {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        .animate-fadeInOverlay {
          animation: fadeInOverlay 0.25s ease;
        }
      `}</style>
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

  const router = useRouter();

  // Các hàm thao tác clipboard và select all cho TipTap
  const handleCopy = () => {
    if (editor) {
      const selectedText = editor.state.doc.textBetween(
        editor.state.selection.from,
        editor.state.selection.to,
        '\n'
      );
      if (selectedText) {
        navigator.clipboard.writeText(selectedText);
      }
    }
  };

  const handleCut = () => {
    if (editor) {
      const { from, to } = editor.state.selection;
      const selectedText = editor.state.doc.textBetween(from, to, '\n');
      if (selectedText) {
        navigator.clipboard.writeText(selectedText).then(() => {
          editor.chain().focus().deleteSelection().run();
        });
      }
    }
  };

  const handlePaste = async () => {
    if (editor) {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          editor.chain().focus().insertContent(text).run();
        }
      } catch {
        alert('Trình duyệt không cho phép dán nội dung qua menu. Hãy dùng Ctrl+V.');
      }
    }
  };

  const handleSelectAll = () => {
    if (editor) {
      editor.chain().focus().selectAll().run();
    }
  };

  const handleNewDocumentClick = () => {
    if (typeof window !== 'undefined' && window.location.pathname === '/atoms/create') {
      window.location.reload();
    } else {
      router.push('/atoms/create');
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
          onImportClick={() => {
            setShowExportModal(false); // Đóng export nếu đang mở
            setShowImportModal(true);
          }}
          onExportClick={() => {
            setShowImportModal(false); // Đóng import nếu đang mở
            setShowExportModal(true);
          }}
          onUndoClick={() => editor && editor.can().undo() && editor.chain().focus().undo().run()}
          onRedoClick={() => editor && editor.can().redo() && editor.chain().focus().redo().run()}
          canUndo={!!editor?.can().undo()}
          canRedo={!!editor?.can().redo()}
          onCutClick={handleCut}
          onCopyClick={handleCopy}
          onPasteClick={handlePaste}
          onSelectAllClick={handleSelectAll}
          onNewDocumentClick={handleNewDocumentClick}
        />

        {/* Main Content Area */}
        <main className="flex-1 flex justify-center">
          <div className="w-full">
            {/* Atom Editor Container */}
            <div className="min-h-[calc(100vh-73px)] relative">
              {/* Atom Content Area */}
              <div className="relative">
                <EditorContent editor={editor} className="tiptap-editor" />
                {editor && <TableFloatingMenu editor={editor} />}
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
