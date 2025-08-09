"use client";

import { useState, useEffect, Suspense } from "react";
import { Editor } from "@tiptap/core";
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
import "@/styles/tiptap.css";
import MarkdownIt from "markdown-it";
import { useSearchParams } from "next/navigation";
import { useRef } from "react";
import { MoreVertical, Plus, Minus } from "lucide-react";
import { useRouter } from "next/navigation";
// Thêm vào phần import Components:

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
import { useCreateNote } from "@/hooks/useCreateNote";
import { useAtomExtraction } from "@/hooks/useAtomExtraction";
import { useAudioRecording } from "@/hooks/useAudioRecording";
import { useNoteAutoSave } from "@/hooks/useNoteAutoSave";

// Utils and Services
import {
  handlePasteAsync,
  isMarkdown,
  handleFormatting,
} from "@/utils/editorUtils";
import { noteService } from "@/services/noteService";
import { getCurrentUserId } from "@/utils/auth";

const md = new MarkdownIt();

const API_URL =
  process.env.NEXT_PUBLIC_EXPORT_NOTE_API ||
  "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com";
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
  html = html.replace(/<span[^>]*>([\s\S]*?)<\/span>/gi, "$1");
  // Remove outer <div> if it wraps everything
  html = html.trim();
  if (html.startsWith("<div>") && html.endsWith("</div>")) {
    html = html.slice(5, -6);
  }
  return html;
}

function TableFloatingMenu({ editor }: { editor: Editor | null }) {
  const [hoveredCell, setHoveredCell] = useState<HTMLElement | null>(null);
  // const [rowIndex, setRowIndex] = useState<number | null>(null);
  // const [colIndex, setColIndex] = useState<number | null>(null);
  const [rowIconPos, setRowIconPos] = useState<{ top: number, left: number } | null>(null);
  const [colIconPos, setColIconPos] = useState<{ top: number, left: number } | null>(null);
  const [showRowMenu, setShowRowMenu] = useState(false);
  const [showColMenu, setShowColMenu] = useState(false);
  const [rowMenuCoords, setRowMenuCoords] = useState<{ top: number, left: number }>({ top: 0, left: 0 });
  const [colMenuCoords, setColMenuCoords] = useState<{ top: number, left: number }>({ top: 0, left: 0 });
  const rowIconRef = useRef<HTMLDivElement>(null);
  const colIconRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isHoveringRowIcon, setIsHoveringRowIcon] = useState(false);
  const [isHoveringColIcon, setIsHoveringColIcon] = useState(false);
  const [isHoveringMenu, setIsHoveringMenu] = useState(false);

  // Theo dõi hover vào ô bảng, lấy rowIndex, colIndex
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
      const cell = target.closest("td,th");
      if (cell && editor && editor.view.dom.contains(cell)) {
        setHoveredCell(cell as HTMLElement);
        const table = cell.closest("table");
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
    document.addEventListener("mousemove", handleMouseMove);
    return () => document.removeEventListener("mousemove", handleMouseMove);
  }, [editor]);

  // Đóng menu khi hover sang ô khác
  useEffect(() => {
    setShowRowMenu(false);
    setShowColMenu(false);
  }, [hoveredCell]);

  // Hiện menu thao tác hàng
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
  // Hiện menu thao tác cột
  const handleColIconClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (colIconRef.current) {
      const rect = colIconRef.current.getBoundingClientRect();
      setColMenuCoords({
        top: rect.top -  30,
        left: rect.left + window.scrollX + rect.width / 2 - 60,
      });
      setShowColMenu(true);
    }
  };

  // Xử lý hover icon để giữ icon không biến mất khi di chuột qua lại
  const handleRowIconMouseEnter = () => setIsHoveringRowIcon(true);
  const handleRowIconMouseLeave = () => setIsHoveringRowIcon(false);
  const handleColIconMouseEnter = () => setIsHoveringColIcon(true);
  const handleColIconMouseLeave = () => setIsHoveringColIcon(false);

  // Khi chuột rời khỏi ô và không hover icon, ẩn icon ngay lập tức
  useEffect(() => {
    if (
      !hoveredCell &&
      !isHoveringRowIcon &&
      !isHoveringColIcon &&
      !isHoveringMenu
    ) {
      setHoveredCell(null);
      setRowIconPos(null);
      setColIconPos(null);
      setShowRowMenu(false);
      setShowColMenu(false);
    }
  }, [hoveredCell, isHoveringRowIcon, isHoveringColIcon, isHoveringMenu]);

  // Hide menu when click ngoài
  useEffect(() => {
    if (!showRowMenu && !showColMenu) return;
    const handleClick = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        (!rowIconRef.current ||
          !rowIconRef.current.contains(e.target as Node)) &&
        (!colIconRef.current || !colIconRef.current.contains(e.target as Node))
      ) {
        setShowRowMenu(false);
        setShowColMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showRowMenu, showColMenu]);

  return (
    <>
      {/* Icon control hàng */}
      {rowIconPos && (
        <div
          ref={rowIconRef}
          style={{
            position: "absolute",
            top: rowIconPos.top,
            left: rowIconPos.left,
            zIndex: 200,
            background: "transparent",
            borderRadius: "50%",
            width: 50,
            height: 50,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            marginLeft: -8,
          }}
          onClick={handleRowIconClick}
          onMouseEnter={handleRowIconMouseEnter}
          onMouseLeave={handleRowIconMouseLeave}
        >
          <MoreVertical size={18} color="#6366f1" />
        </div>
      )}
      {/* Icon control cột */}
      {colIconPos && (
        <div
          ref={colIconRef}
          style={{
            position: "absolute",
            top: colIconPos.top,
            left: colIconPos.left,
            zIndex: 200,
            background: "transparent",
            borderRadius: "50%",
            width: 50,
            height: 50,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            marginTop: -8,
          }}
          onClick={handleColIconClick}
          onMouseEnter={handleColIconMouseEnter}
          onMouseLeave={handleColIconMouseLeave}
        >
          <MoreVertical size={18} color="#6366f1" />
        </div>
      )}
      {/* Menu thao tác hàng */}
      {showRowMenu && (
        <div
          ref={menuRef}
          style={{
            position: "absolute",
            top: rowMenuCoords.top,
            left: rowMenuCoords.left,
            zIndex: 210,
            background: "#fff",
            borderRadius: 10,
            boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
            padding: "0 0 8px 0",
            display: "flex",
            flexDirection: "column",
            minWidth: 140,
            marginTop: 0,
          }}
          onMouseEnter={() => setIsHoveringMenu(true)}
          onMouseLeave={() => setIsHoveringMenu(false)}
        >
          {[
            {
              onClick: () => {
                editor?.chain().focus().addRowBefore().run();
                setShowRowMenu(false);
              },
              title: "Add row above",
              content: (
                <>
                  <Plus size={16} /> Add row above
                </>
              ),
            },
            {
              onClick: () => {
                editor?.chain().focus().addRowAfter().run();
                setShowRowMenu(false);
              },
              title: "Add row below",
              content: (
                <>
                  <Plus size={16} /> Add row below
                </>
              ),
            },
            {
              onClick: () => {
                editor?.chain().focus().deleteRow().run();
                setShowRowMenu(false);
              },
              title: "Delete row",
              content: (
                <>
                  <Minus size={16} /> Delete row
                </>
              ),
            },
          ].map((item, i, arr) => (
            <TableMenuButton
              key={i}
              onClick={item.onClick}
              title={item.title}
              isLast={i === arr.length - 1}
            >
              {item.content}
            </TableMenuButton>
          ))}
        </div>
      )}
      {/* Menu thao tác cột */}
      {showColMenu && (
        <div
          ref={menuRef}
          style={{
            position: "absolute",
            top: colMenuCoords.top,
            left: colMenuCoords.left,
            zIndex: 210,
            background: "#fff",
            borderRadius: 10,
            boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
            padding: "0 0 8px 0",
            display: "flex",
            flexDirection: "column",
            minWidth: 140,
            marginTop: 0,
          }}
          onMouseEnter={() => setIsHoveringMenu(true)}
          onMouseLeave={() => setIsHoveringMenu(false)}
        >
          {[
            { onClick: () => { editor?.chain().focus().addColumnBefore().run(); setShowColMenu(false); }, title: 'Add column left', content: (<><Plus size={16} /> Add column left</>) },
            { onClick: () => { editor?.chain().focus().addColumnAfter().run(); setShowColMenu(false); }, title: 'Add column right', content: (<><Plus size={16} /> Add column right</>) },
            { onClick: () => { editor?.chain().focus().deleteColumn().run(); setShowColMenu(false); }, title: 'Delete column', content: (<><Minus size={16} /> Delete column</>) },
          ].map((item, i, arr) => (
            <TableMenuButton
              key={i}
              onClick={item.onClick}
              title={item.title}
              isLast={i === arr.length - 1}
            >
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
function TableMenuButton({
  onClick,
  title,
  children,
  isLast,
}: TableMenuButtonProps) {
  return (
    <>
      <button
        onClick={onClick}
        title={title}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: "transparent",
          border: "none",
          borderRadius: 6,
          padding: "10px 18px",
          fontSize: 15,
          fontWeight: 400,
          color: "#222",
          cursor: "pointer",
          transition: "background 0.15s, color 0.15s",
          justifyContent: "flex-start",
          width: "100%",
        }}
        onMouseOver={(e) => {
          e.currentTarget.style.background = "#f3f4f6";
          e.currentTarget.style.color = "#1e293b";
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.background = "transparent";
          e.currentTarget.style.color = "#222";
        }}
      >
        {children}
      </button>
      {!isLast && (
        <div
          style={{
            height: 1,
            background: "#eee",
            margin: "0 10px",
          }}
        />
      )}
    </>
  );
}

function CreateNotePage() {
  // State management hooks
  const {
    documentTitle,
    isEditingTitle,
    wordCount,
    savedNoteId,
    isNoteSaved, // thêm dòng này để lấy trạng thái đã lưu
    hasContent,
    contentChanged,
    isTitleAutoGenerated,
    handleTitleClick,
    handleTitleChange,
    handleTitleBlur,
    handleTitleKeyDown,
    updateContentState,
    markContentSaved,
    setContentChanged,
    setWordCount, // thêm dòng này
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

  const { isRecording, toggleRecording } = useAudioRecording();

  const { notifications, showNotification, removeNotification } =
    useNotifications();

  // Local state
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showMindmapModal, setShowMindmapModal] = useState(false);
  const searchParams = useSearchParams();
  const initialContent = searchParams.get("content") || "";
  const [editorContent, setEditorContent] = useState(initialContent);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState("");
  const [exportGdocsUrl, setExportGdocsUrl] = useState("");
  const [googleAccessToken, setGoogleAccessToken] = useState("");
  const CLIENT_ID =
    "916500698287-g6987pu1vp5uvi51tklkrukcmn8ets00.apps.googleusercontent.com";
  const SCOPES =
    "openid email profile https://www.googleapis.com/auth/documents https://www.googleapis.com/auth/drive.file";
  const [showImportModal, setShowImportModal] = useState(false);
  const router = useRouter();

  // Mindmap state
  const [hasExistingMindmap, setHasExistingMindmap] = useState(false);
  const [showMindmapViewer, setShowMindmapViewer] = useState(false);
  const [mindmapViewMode, setMindmapViewMode] = useState<'view' | 'edit'>('view');

  // Auto-save hook
  const { saveStatus } = useNoteAutoSave({
    title: documentTitle,
    content: editorContent,
    hasContent,
    contentChanged,
    savedNoteId,
    onContentSaved: (noteId, serverTitle) => markContentSaved(noteId, serverTitle),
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
      Table.configure({
        resizable: true,
        HTMLAttributes: { class: "tiptap-table" },
      }),
      TableRow,
      TableCell,
      TableHeader, // Bắt buộc phải có
    ],
    content: "", // We'll set content below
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
      updateContentState(
        text,
        isNoteSaved,
        isAllSaved,
        hasExtractedCurrentContent
      ); // truyền đúng trạng thái isNoteSaved
      setContentChanged(true); // Đảm bảo auto-save luôn kích hoạt khi thay đổi HTML
      // Clear extracted atoms when content changes significantly
      if (contentChanged && extractedAtoms.length > 0) {
        resetExtractionState();
      }
    },
  });

  // Set imported content with correct format (HTML or plain)
  useEffect(() => {
    if (!editor) return;

    if (searchParams.get("imported") === "1") {
      const importedContent = localStorage.getItem("importedNoteContent") || "";
      const importedFormat =
        localStorage.getItem("importedNoteFormat") || "plain";

      let contentToSet = importedContent;
      if (importedFormat === "html") {
        let bodyContent = extractBodyInnerHTML(importedContent);
        bodyContent = sanitizeHtmlForTiptap(bodyContent);
        contentToSet = bodyContent;
      }
      if (contentToSet) {
        setTimeout(() => {
          editor.commands.setContent(contentToSet);
        }, 50);
      }
      localStorage.removeItem("importedNoteContent");
      localStorage.removeItem("importedNoteFormat");
    } else if (initialContent) {
      // Fallback: still support legacy query string import
      setTimeout(() => {
        editor.commands.setContent(initialContent);
      }, 50);
    }
  }, [editor, searchParams, initialContent]);

  const handleMindmapClick = async () => {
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

  // Handle view mindmap
  const handleViewMindmap = () => {
    if (!savedNoteId) {
      showNotification(
        "Note Not Saved",
        "Please save your note before viewing the mindmap.",
        "error"
      );
      return;
    }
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
    setShowMindmapModal(false);
    setMindmapViewMode('view');
    setShowMindmapViewer(true);
    showNotification(
      "View Mode",
      "Switched to read-only view mode.",
      "info"
    );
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

  // Sửa các hàm không dùng tham số
  const handleCreateLink = () => {
    // Implementation would handle linking atoms together
  };

  const handleAddToCollection = () => {
    // Implementation would add atom to a collection
  };

  // Handlers for AI suggestions
  const handleAcceptSuggestion = () => {
    // Implementation would apply the suggestion
  };

  const handleRejectSuggestion = () => {
    // Implementation would reject and possibly learn from the rejection
  };

  // Handler for image upload and extract text
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const userId = getCurrentUserId?.() || "anonymous";
    showNotification("Extracting Text", "Processing image...", "info");
    const extractedText = await noteService.extractTextFromImage(
      file,
      userId,
      documentTitle || "Note from image"
    );
    if (extractedText) {
      // Insert text at cursor position instead of replacing all content
      editor?.commands.insertContent(extractedText);
      showNotification("Extracted Text", "Text extracted from image and inserted at cursor position.", "success");
    } else {
      showNotification(
        "Extraction Failed",
        "Could not extract text from image.",
        "error"
      );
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
      (gapi as { load: (lib: string, cb: () => void) => void }).load(
        "auth2",
        start
      );
    });
  }, []);

  const handleGoogleLogin = async () => {
    if (
      typeof window === "undefined" ||
      !(window as unknown as { gapi?: unknown }).gapi
    )
      return;
    const gapi = (window as unknown as { gapi: unknown }).gapi as {
      auth2: {
        getAuthInstance: () => {
          signIn: () => Promise<{
            getAuthResponse: () => { access_token: string };
          }>;
        };
      };
    };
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
  const handleExport = async (type: 'docx' | 'pdf' | 'gdocs') => {
    setExportLoading(true);
    setExportError("");
    setExportGdocsUrl("");
    try {
      if (!savedNoteId) throw new Error("Bạn cần lưu note trước khi export!");
      if (type === "docx" || type === "pdf") {
        const res = await fetch(EXPORT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            NoteId: savedNoteId,
            UserId: getCurrentUserId(),
            Format: type,
          }),
        });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        if (!data.FileBase64 || !data.FileName || !data.ContentType)
          throw new Error("Export failed: Missing file data from server.");
        const link = document.createElement("a");
        link.href = `data:${data.ContentType};base64,${data.FileBase64}`;
        link.download = data.FileName;
        link.click();
      } else if (type === "gdocs") {
        let token: string = googleAccessToken;
        if (!token) token = (await handleGoogleLogin()) || "";
        if (!token)
          throw new Error("Bạn cần đăng nhập Google để export Google Docs!");
        const res = await fetch(EXPORT_GDOCS_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            NoteId: savedNoteId,
            UserId: getCurrentUserId(),
            AccessToken: token,
          }),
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
    <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex items-center justify-center z-50 animate-fadeInOverlay">
      <div className="bg-white rounded-2xl shadow-2xl p-8 min-w-[340px] max-w-[90vw] flex flex-col items-center relative animate-fadeIn">
        <h2 className="text-xl font-bold mb-10 text-center flex items-center gap-2">
          Export Note
        </h2>
        <div className="flex flex-col gap-4 w-full">
          <button
            className="mt-6 flex items-center gap-3 px-5 py-3 rounded-lg border border-blue-500 text-blue-700 font-medium bg-blue-50 hover:bg-blue-100 transition-colors group"
            onClick={() => handleExport("docx")}
            disabled={exportLoading}
          >
            Export Word (.docx)
          </button>
          <button
            className="flex items-center gap-3 px-5 py-3 rounded-lg border border-green-500 text-green-700 font-medium bg-green-50 hover:bg-green-100 transition-colors group"
            onClick={() => handleExport("pdf")}
            disabled={exportLoading}
          >
            Export PDF (.pdf)
          </button>
          <button
            className="flex items-center gap-3 px-5 py-3 rounded-lg border border-yellow-500 text-yellow-700 font-medium bg-yellow-50 hover:bg-yellow-100 transition-colors group"
            onClick={() => handleExport("gdocs")}
            disabled={exportLoading}
          >
            Export Google Docs
          </button>
        </div>
        {exportGdocsUrl && (
          <div className="mt-4">
            <a
              href={exportGdocsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 underline"
            >
              Open exported Google Doc
            </a>
          </div>
        )}
        {exportError && <div className="mt-4 text-red-600">{exportError}</div>}
        <button
          className="mt-8 px-5 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold w-full transition-colors"
          onClick={() => setShowExportModal(false)}
        >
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
            <svg width="36" height="36" fill="none" viewBox="0 0 24 24" stroke="green" strokeWidth="2"><circle cx="12" cy="12" r="10" stroke="green" strokeWidth="2" fill="#d1fae5" /><path strokeLinecap="round" strokeLinejoin="round" d="M7 13l3 3 7-7" /></svg>
          </div>
          <h2 className="text-xl font-bold text-gray-800 text-center">
            Export to Google Docs successful!
          </h2>
        </div>
        <a
          href={exportGdocsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-4 px-6 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow transition-colors text-base"
        >
          Open exported Google Doc
        </a>
        <button
          className="mt-1 px-5 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium w-full transition-colors border border-gray-200"
          onClick={() => setExportGdocsUrl("")}
        >
          Close
        </button>
      </div>
    </div>
  );

  // Hàm xử lý khi import thành công
  const handleImportSuccess = (content: string, format: string) => {
    console.log("[IMPORT DEBUG] Imported content:", content);
    console.log("[IMPORT DEBUG] Imported format:", format);
    if (!editor) return;
    let htmlToSet = content;
    if (format === "html") {
      let bodyContent = extractBodyInnerHTML(content);
      bodyContent = sanitizeHtmlForTiptap(bodyContent);
      htmlToSet = bodyContent;
    } else if (format === "plain") {
      const html = content.includes("<br>")
        ? content
        : content.replace(/\n/g, "<br>");
      htmlToSet = `<div>${html}</div>`;
    }
    editor.commands.setContent(htmlToSet);
    setEditorContent(htmlToSet);
    setContentChanged(true);
  };

  // Các hàm thao tác clipboard và select all cho TipTap
  const handleCopy = () => {
    if (editor) {
      const selectedText = editor.state.doc.textBetween(
        editor.state.selection.from,
        editor.state.selection.to,
        "\n"
      );
      if (selectedText) {
        navigator.clipboard.writeText(selectedText);
      }
    }
  };

  const handleCut = () => {
    if (editor) {
      const { from, to } = editor.state.selection;
      const selectedText = editor.state.doc.textBetween(from, to, "\n");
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
        alert(
          "Trình duyệt không cho phép dán nội dung qua menu. Hãy dùng Ctrl+V."
        );
      }
    }
  };

  const handleSelectAll = () => {
    if (editor) {
      editor.chain().focus().selectAll().run();
    }
  };

  const handleNewDocumentClick = () => {
    if (
      typeof window !== "undefined" &&
      window.location.pathname === "/notes/create"
    ) {
      window.location.reload();
    } else {
      router.push("/notes/create");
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
          isTitleAutoGenerated={isTitleAutoGenerated}
          onTitleClick={handleTitleClick}
          onTitleChange={handleTitleChange}
          onTitleBlur={handleTitleBlur}
          onTitleKeyDown={handleTitleKeyDown}
          onMenuToggle={toggleMenu}
          onExtractAtoms={handleExtractAtoms}
          onMindmapClick={handleMindmapClick}
          onViewMindmap={handleViewMindmap}
          hasContent={hasContent}
          isExtracting={isExtracting}
          hasExtractedCurrentContent={hasExtractedCurrentContent}
          hasExistingMindmap={hasExistingMindmap}
          autoSaveStatus={saveStatus}
          isEditMode={false}
        />

        {/* Note Limit Indicator */}
        {/* <div className="px-6 py-2 bg-gray-50 border-b border-gray-200">
          <NoteLimitIndicator showUpgradeButton={true} />
        </div> */}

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
          onUndoClick={() =>
            editor && editor.can().undo() && editor.chain().focus().undo().run()
          }
          onRedoClick={() =>
            editor && editor.can().redo() && editor.chain().focus().redo().run()
          }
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
            {/* Note Editor Container */}
            <div className="min-h-[calc(100vh-73px)] relative">
              {/* Note Content Area */}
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

            {showMindmapModal && savedNoteId && (
              <MindmapModal
                key={savedNoteId}
                noteId={savedNoteId}
                title={documentTitle}
                content={editor?.getHTML() || ""}
                mode="create"
                onClose={() => {
                  setShowMindmapModal(false);
                  // After mindmap modal closes, assume mindmap was created successfully
                  setHasExistingMindmap(true);
                }}
                onSwitchToViewMode={handleSwitchToViewMode}
                showSuccessNotification={true}
              />
            )}

            {/* Mindmap Viewer - Show when mindmap exists */}
            {showMindmapViewer && savedNoteId && (
              <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
                <div className="relative w-[95vw] max-w-7xl h-[90vh] bg-white rounded-xl shadow-2xl overflow-hidden">
                  {/* Header with action buttons */}
                  <div className="absolute top-0 left-0 right-0 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200 px-6 py-4 z-10">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center">
                          <span className="text-white text-lg">🧠</span>
                        </div>
                        <h2 className="text-xl font-semibold text-gray-800">
                          {documentTitle} - Mindmap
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
                          <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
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
        <ImportModal
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
          onImportSuccess={handleImportSuccess}
        />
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
