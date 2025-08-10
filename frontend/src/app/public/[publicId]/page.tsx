"use client";

import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import axiosInstance, { getCurrentUserEmail, getCurrentUserId } from "@/API/axiosInstance";
import parse, { HTMLReactParserOptions, Text } from 'html-react-parser';
import {
  MessageCircle,
  Send,
  MoreHorizontal,
  Trash2,
  Link2,
  Pencil,
  Undo2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import MindmapModal from "@/components/notes/MindmapModal";
import MindmapViewer from "@/components/notes/MindmapViewer";
import { isTokenExpired } from "@/utils/auth";
import Notification from "@/components/common/Notification";
import { UINotificationData } from "@/types/notification";

// Add comment type
interface Comment {
  commentId: string;
  parentCommentId?: string;
  noteId: string;
  atomId?: string;
  content: string;
  authorName: string;
  authorEmail: string;
  attachmentUrls: string[];
  createdAt: string;
  isResolved: boolean;
  resolvedBy?: string;
}

interface NoteData {
  noteId: string;
  title: string;
  content: string;
  format: string;
  tags: string[];
  createdAt: string;
  updatedAt?: string | null;
  isArchived: boolean;
  sourceType: string;
  sourceUrl?: string | null;
  qualityScore: number;
  knowledgeDensity: number;
  wordCount: number;
  atomCount: number;
  userId: string;
  isDeleted: boolean;
  publicId?: string;
}

// Add interface for backend comment data
interface BackendComment {
  CommentId: string;
  Content: string;
  CreatedAt: string;
  AuthorName: string;
  AuthorEmail: string;
  AtomId?: string;
  ParentCommentId?: string;
  AttachmentUrls: string[];
  IsResolved: boolean;
  ResolvedBy?: string;
}

// Debounce utility function
function debounce<T extends (...args: unknown[]) => unknown>(func: T, wait: number): T {
  let timeout: NodeJS.Timeout;
  return ((...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  }) as T;
}

// Utility to split HTML into paragraphs and assign block IDs
function splitHtmlIntoBlocks(html: string) {
  // Simple split by <p> tags for demo; can be improved for more block types
  const div = document.createElement("div");
  div.innerHTML = html;
  const blocks: { id: string; html: string }[] = [];
  Array.from(div.childNodes).forEach((node, idx) => {
    const id = `block-${idx}`;
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as HTMLElement;
      blocks.push({ id, html: element.outerHTML });
    } else if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
      blocks.push({ id, html: `<span>${node.textContent}</span>` });
    }
  });
  return blocks;
}

// Helper to format date as 'x days/hours/minutes ago' or 'dd/mm'
function formatCommentDate(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins} minute${diffMins === 1 ? '' : 's'}`;
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'}`;
  if (diffDays <= 3) return `${diffDays} day${diffDays === 1 ? '' : 's'}`;
  // Show as dd/mm
  return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1).toString().padStart(2, '0')}`;
}

// Helper to check if a parentCommentId is root
function isRootParent(parentId: string | null | undefined) {
  return !parentId || parentId === 'root' || parentId === '' || parentId === '<empty>';
}

// Add a helper to group comments by parent (for replies)
function groupCommentsByParent(comments: Comment[]) {
  const map: { [parentId: string]: Comment[] } = {};
  comments.forEach(comment => {
    // Treat null, empty string, 'root', or '<empty>' as root
    const parent = isRootParent(comment.parentCommentId) ? 'root' : String(comment.parentCommentId);
    if (!map[parent]) map[parent] = [];
    map[parent].push(comment);
  });
  return map;
}

// Helper to inject selection spans into React tree
function injectSelectionSpans(html: string, selectionComments: Comment[], hoveredSelectionAtomId: string | null, hoveredCommentAtomId: string | null) {
  // Bỏ highlight nếu comment selection đã resolved
  const activeSelectionComments = selectionComments.filter(c => !c.isResolved);
  if (!activeSelectionComments.length) return parse(html);

  // Sort comments by selection length (longest first)
  const sortedComments = [...activeSelectionComments].sort((a, b) => {
    const aText = a.atomId?.slice('selection:'.length) || '';
    const bText = b.atomId?.slice('selection:'.length) || '';
    return bText.length - aText.length;
  });

  const options: HTMLReactParserOptions = {
    replace: (domNode) => {
      if (domNode.type === 'text') {
        const textNode = domNode as Text;
        const text = textNode.data;
        const result: React.ReactNode[] = [];
        let lastIndex = 0;
        // For each selection comment, find and wrap the selected text
        sortedComments.forEach(comment => {
          if (!comment.atomId || !comment.atomId.startsWith('selection:')) return;
          const selectedText = comment.atomId.slice('selection:'.length);
          if (!selectedText) return;
          let idx = text.indexOf(selectedText, lastIndex);
          while (idx !== -1) {
            // Push text before selection
            if (idx > lastIndex) {
              result.push(text.slice(lastIndex, idx));
            }
            // Only highlight if hoveredSelectionAtomId or hoveredCommentAtomId matches this atomId
            const isActive =
              hoveredSelectionAtomId === comment.atomId ||
              hoveredCommentAtomId === comment.atomId;
            result.push(
              <span
                key={`selection-${comment.commentId}-${idx}`}
                data-selection-atomid={comment.atomId}
                data-selection-text={selectedText}
                className={`${isActive ? 'bg-yellow-300' : 'bg-yellow-200'} px-1 rounded cursor-pointer`}
                style={{
                  userSelect: 'text',
                  WebkitUserSelect: 'text',
                  MozUserSelect: 'text',
                  msUserSelect: 'text'
                }}
              >
                {selectedText}
              </span>
            );
            lastIndex = idx + selectedText.length;
            idx = text.indexOf(selectedText, lastIndex);
          }
        });
        // Push the rest of the text
        if (lastIndex < text.length) {
          result.push(text.slice(lastIndex));
        }
        if (result.length > 0) {
          return <>{result}</>;
        }
      }
    }
  };
  return parse(html, options);
}

// Helper to render replies recursively
function renderReplies(
  commentId: string,
  commentsByParent: { [parentId: string]: Comment[] },
  level: number = 0,
  editingCommentId: string | null,
  editText: string,
  setEditText: (text: string) => void,
  handleEditComment: (comment: Comment) => void,
  handleConfirmEdit: (commentId: string) => void,
  handleCancelEdit: () => void,
  handleDeleteComment: (commentId: string) => void,
  menuOpen: string | null,
  setMenuOpen: (id: string | null) => void,
  handleCopyLink: (commentId: string) => void,
  isAuthenticated: boolean,
  activeReply: string | null,
  replyText: string,
  setReplyText: (text: string) => void,
  setActiveReply: (id: string | null) => void,
  handleSendReply: (parentCommentId: string) => void,
  replyInputRefs: React.MutableRefObject<{ [key: string]: HTMLDivElement | null }>,
  handleKeyPress: (e: React.KeyboardEvent, action: () => void) => void,
  popupRef: React.RefObject<HTMLDivElement | null>,
) {
  const replies = commentsByParent[commentId] || [];
  if (replies.length === 0) return null;

  const currentUserEmail = getCurrentUserEmail();
  // Sort replies by date: oldest first (ascending order)
  const sortedReplies = [...replies].sort((a, b) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  return (
    <div className={`ml-${Math.min(level * 4, 12)} mt-2 space-y-2`}>
      {sortedReplies.map(reply => {
        const isRoot = !reply.parentCommentId;
        return (
          <div key={reply.commentId} className={`bg-gray-50 rounded-lg p-3 border-l-4 border-yellow-400 relative ${isRoot ? 'root-comment' : 'reply-comment'}`}>
            {/* 3-dot menu for reply */}
            {isAuthenticated && currentUserEmail === reply.authorEmail && (
              <div className="relative" ref={menuOpen === reply.commentId ? popupRef : null}>
                <button
                  className="absolute top-2 right-2 p-1 rounded-full hover:bg-gray-100 transition z-20"
                  onClick={() => setMenuOpen(menuOpen === reply.commentId ? null : reply.commentId)}
                >
                  <MoreHorizontal className="w-5 h-5 text-gray-400 hover:text-gray-700" />
                </button>

                {/* Dropdown menu for reply */}
                {isAuthenticated && menuOpen === reply.commentId && currentUserEmail === reply.authorEmail && (
                  <div className="absolute top-8 right-2 bg-white border border-gray-200 rounded-lg shadow-lg z-30 w-48 text-xs">
                    {reply.authorEmail === currentUserEmail && (
                      <>
                        <button
                          className="flex items-center gap-2 w-full px-3 py-2 hover:bg-gray-50 text-left"
                          onClick={() => handleEditComment(reply)}
                        >
                          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          Edit comment
                        </button>
                      </>
                    )}
                    <button
                      className="flex items-center gap-2 w-full px-3 py-2 hover:bg-gray-50 text-left text-red-600"
                      onClick={() => handleDeleteComment(reply.commentId)}
                    >
                      <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                      </svg>
                      Delete comment
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 mb-1">
              <span className="font-semibold text-sm">{reply.authorName}</span>
              <span className="text-xs text-gray-400">{formatCommentDate(reply.createdAt)}</span>
            </div>

            {/* Inline edit UI for reply */}
            {editingCommentId === reply.commentId ? (
              <div className="flex items-center gap-2 mt-1">
                <input
                  data-editing="true"
                  className="flex-1 border border-gray-200 rounded-lg px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  value={editText}
                  onChange={e => setEditText(e.target.value)}
                  onKeyPress={e => handleKeyPress(e, () => editText.trim() && handleConfirmEdit(reply.commentId))}
                  autoFocus
                />
                <button
                  className="w-6 h-6 bg-gray-200 text-gray-400 rounded-full hover:bg-gray-300 transition"
                  onClick={handleCancelEdit}
                >
                  X
                </button>
              </div>
            ) : (
              <div className="text-sm">{reply.content}</div>
            )}

            {/* Reply bar logic for nested replies */}
            {isAuthenticated && (
              <div className="mt-2">
                {activeReply === reply.commentId ? (
                  <div
                    ref={el => { replyInputRefs.current[reply.commentId] = el; }}
                    className="flex items-center gap-1 mt-1 bg-gray-50 rounded-lg border border-purple-400 px-2 py-1 focus-within:ring-2 focus-within:ring-purple-500 focus-within:border-purple-500 transition-all"
                  >
                    <input
                      data-editing="true"
                      className="flex-1 border-none outline-none bg-transparent text-sm px-1 py-0.5"
                      style={{
                        minHeight: 0,
                        boxShadow: 'none',
                        outline: 'none',
                        border: 'none'
                      }}
                      placeholder="Reply..."
                      value={replyText}
                      onChange={e => setReplyText(e.target.value)}
                      onKeyPress={e => handleKeyPress(e, () => replyText && handleSendReply(reply.commentId))}
                    />
                    <button
                      className={`bg-purple-500 text-white rounded-full p-2 transition ${replyText ? 'hover:bg-purple-600 hover:scale-110' : 'opacity-50 cursor-not-allowed'}`}
                      onClick={() => replyText && handleSendReply(reply.commentId)}
                      disabled={!replyText}
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    className="text-xs text-blue-600 hover:text-blue-800 mt-1 transition opacity-100"
                    onClick={() => setActiveReply(reply.commentId)}
                  >
                    Reply
                  </button>
                )}
              </div>
            )}

            {/* Recursively render nested replies */}
            {!reply.isResolved && renderReplies(
              reply.commentId,
              commentsByParent,
              level + 1,
              editingCommentId,
              editText,
              setEditText,
              handleEditComment,
              handleConfirmEdit,
              handleCancelEdit,
              handleDeleteComment,
              menuOpen,
              setMenuOpen,
              handleCopyLink,
              isAuthenticated,
              activeReply,
              replyText,
              setReplyText,
              setActiveReply,
              handleSendReply,
              replyInputRefs,
              handleKeyPress,
              popupRef,
            )}
          </div>
        );
      })}
    </div>
  );
}

// Refactor renderRepliesSidebar để nhận đủ props/hàm xử lý action
function renderRepliesSidebar(
  comments: Comment[],
  parentId: string | null = null,
  props: {
    editingCommentId: string | null;
    editText: string;
    setEditText: (v: string) => void;
    handleEditComment: (c: Comment) => void;
    handleConfirmEdit: (id: string) => void;
    handleCancelEdit: () => void;
    handleDeleteComment: (id: string) => void;
    menuOpen: string | null;
    setMenuOpen: (id: string | null) => void;
    handleReopenComment: (id: string) => void;
    isAuthenticated: boolean;
    currentUserId: string | null;
    noteOwnerId: string | null;
    currentUserEmail: string | null;
    handleKeyPress: (e: React.KeyboardEvent<HTMLInputElement>, cb: () => void) => void;
    popupRef: React.RefObject<HTMLDivElement | null>;
  }
) {
  const commentsByParent: { [parentId: string]: Comment[] } = {};
  comments.forEach(c => {
    const key = c.parentCommentId || '';
    if (!commentsByParent[key]) commentsByParent[key] = [];
    commentsByParent[key].push(c);
  });

  const replies = commentsByParent[parentId || ''] || [];
  if (replies.length === 0) return null;

  // Nếu là root (parentId null/rỗng), không lùi vào
  const containerClass = parentId ? "ml-8 mt-1 space-y-2" : "mt-1 space-y-2";

  return (
    <div className={containerClass}>
      {replies.map(r => {
        const isRoot = !r.parentCommentId;
        return (
          <div key={r.commentId} className={`bg-gray-100 rounded px-3 py-2 text-xs text-gray-800 relative ${isRoot ? 'root-comment' : 'reply-comment'}`}>
            <div className="flex items-center gap-2">
              {/* Avatar */}
              <div className="w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
                {r.authorName.charAt(0).toUpperCase()}
              </div>
              <span className="font-medium">{r.authorName}</span>
              <span className="text-[10px] text-gray-400">{formatCommentDate(r.createdAt)}</span>
              {/* Chỉ hiển thị "Resolved" ở comment gốc */}
              {isRoot && r.isResolved && (
                <span className="text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded-full ml-2">Resolved</span>
              )}
              <div className="flex flex-row items-center gap-x-0.5 ml-auto">
                {/* Chỉ hiển thị nút Re-open ở comment gốc */}
                {isRoot && r.isResolved && props.isAuthenticated && props.currentUserId === props.noteOwnerId && (
                  <button
                    className="inline-flex items-center justify-center w-7 h-7 rounded-full hover:bg-blue-100"
                    title="Re-open comment"
                    onClick={() => props.handleReopenComment(r.commentId)}
                  >
                    <Undo2 className="w-4 h-4 text-blue-600" />
                  </button>
                )}
                {/* Các action khác giữ nguyên */}
                {props.isAuthenticated && props.currentUserEmail === r.authorEmail && (
                  <div className="relative" ref={props.menuOpen === r.commentId ? props.popupRef : null}>
                    <button
                      className="p-1 hover:bg-gray-100 rounded-full transition opacity-100"
                      onClick={() => props.setMenuOpen(props.menuOpen === r.commentId ? null : r.commentId)}
                    >
                      <MoreHorizontal className="w-5 h-5 text-gray-400 hover:text-gray-700" />
                    </button>
                    {/* Dropdown menu for main comment */}
                    {props.menuOpen === r.commentId && (
                      <div className="absolute top-full right-0 mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-30 text-xs">
                        <button
                          className="flex items-center gap-2 w-full px-3 py-2 hover:bg-gray-50 text-left"
                          onClick={() => props.handleEditComment(r)}
                        >
                          <Pencil className="w-4 h-4" /> Edit comment
                        </button>
                        <button
                          className="flex items-center gap-2 w-full px-3 py-2 hover:bg-gray-50 text-left text-red-600"
                          onClick={() => props.handleDeleteComment(r.commentId)}
                        >
                          <Trash2 className="w-4 h-4" /> Delete comment
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            {/* Inline edit UI cho sidebar */}
            {props.editingCommentId === r.commentId ? (
              <div className="flex items-center gap-2 mt-1">
                <input
                  data-editing="true"
                  className="flex-1 border border-gray-200 rounded-lg px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  value={props.editText}
                  onChange={e => props.setEditText(e.target.value)}
                  onKeyPress={e => props.handleKeyPress(e, () => props.editText.trim() && props.handleConfirmEdit(r.commentId))}
                  autoFocus
                />
                <button
                  className="w-6 h-6 bg-gray-200 text-gray-400 rounded-full hover:bg-gray-300 transition"
                  onClick={props.handleCancelEdit}
                >
                  X
                </button>
              </div>
            ) : (
              <div className="text-sm text-black truncate max-w-[180px]">{r.content}</div>
            )}
            {/* Recursively render nested replies */}
            {renderRepliesSidebar(comments, r.commentId, props)}
          </div>
        );
      })}
    </div>
  );
}

export default function PublicNotePage() {
  const { publicId } = useParams();
  const [note, setNote] = useState<NoteData | null>(null);
  // Get current user email
  const currentUserEmail = getCurrentUserEmail();
  // Remove isSharing, shareLink, handleShare
  const [loading, setLoading] = useState(true);
  const [showMindmapModal, setShowMindmapModal] = useState(false);
  // Add authentication state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const contentRef = useRef<HTMLDivElement>(null);
  const [selectionRect, setSelectionRect] = useState<DOMRect | null>(null);
  const [showCommentButton, setShowCommentButton] = useState(false);
  const [selectedText, setSelectedText] = useState<string>("");

  // Modal state
  const [showCommentModal, setShowCommentModal] = useState(false);
  const [commentContext] = useState<{ type: "selection" | "block"; value: string }>({ type: "selection", value: "" });
  const [commentText, setCommentText] = useState("");
  const [commentFile, setCommentFile] = useState<File | null>(null);

  // Sidebar state
  const [showSidebar, setShowSidebar] = useState(false);

  // Comments state
  const [comments, setComments] = useState<Comment[]>([]);


  // Reply/menu state (move here to fix hooks order)
  const [activeReply, setActiveReply] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  // Add hoveredMenuCommentId state to PublicNotePage
  const [hoveredMenuCommentId, setHoveredMenuCommentId] = useState<string | null>(null);
  // In PublicNotePage, add hoveredSelectionAtomId state
  const [hoveredSelectionAtomId, setHoveredSelectionAtomId] = useState<string | null>(null);
  // In PublicNotePage, add hoveredCommentAtomId state
  const [hoveredCommentAtomId, setHoveredCommentAtomId] = useState<string | null>(null);

  //For comment popup

  const popupRef = useRef<HTMLDivElement | null>(null);
  // Debounced hover handlers to prevent excessive re-renders
  const debouncedSetHoveredSelectionAtomId = useCallback(
    (id: string | null) => {
      const debouncedFn = debounce((id: unknown) => setHoveredSelectionAtomId(id as string | null), 50);
      debouncedFn(id);
    },
    [setHoveredSelectionAtomId]
  );
  const debouncedSetHoveredCommentAtomId = useCallback(
    (id: string | null) => {
      const debouncedFn = debounce((id: unknown) => setHoveredCommentAtomId(id as string | null), 50);
      debouncedFn(id);
    },
    [setHoveredCommentAtomId]
  );

  // Add state for inline editing and replying
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  // Add refs for click outside detection
  const replyInputRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  // Add real-time comment update logic
  const [realTimeInterval, setRealTimeInterval] = useState<NodeJS.Timeout | null>(null);
  const [lastCommentCount, setLastCommentCount] = useState<number>(0);

  // Add filter state for comments sidebar
  const [commentFilter, setCommentFilter] = useState<'all' | 'selection' | 'block'>('all');
  const [statusFilter, setStatusFilter] = useState<'open' | 'resolved'>('open');
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);

  // Add state for inline block comment input
  const [activeBlockComment, setActiveBlockComment] = useState<string | null>(null);
  const [blockCommentText, setBlockCommentText] = useState("");

  // Add state for inline selection comment input
  const [activeSelectionComment, setActiveSelectionComment] = useState<string | null>(null);
  const [selectionCommentText, setSelectionCommentText] = useState("");

  // Notification state
  const [notification, setNotification] = useState<UINotificationData | null>(null);

  // Add state for note owner email
  const [noteOwnerId, setNoteOwnerId] = useState<string | null>(null);

  // Get current user ID
  const currentUserId = getCurrentUserId();

  // Filter comments based on selected filters
  const filteredComments = comments.filter(comment => {
    // Filter by type
    if (commentFilter === 'selection' && (!comment.atomId || !comment.atomId.startsWith('selection:'))) {
      return false; // Only show selection comments
    }
    if (commentFilter === 'block' && (comment.atomId && comment.atomId.startsWith('selection:'))) {
      return false; // Only show block comments
    }

    // Filter by status
    if (statusFilter === 'open' && comment.isResolved) {
      return false; // Hide resolved comments when "Open" is selected
    }
    if (statusFilter === 'resolved' && !comment.isResolved) {
      return false; // Hide open comments when "Resolved" is selected
    }

    return true;
  });

  // Group filtered comments by date
  const groupCommentsByDate = (comments: Comment[]) => {
    const groups: { [key: string]: Comment[] } = {};

    comments.forEach(comment => {
      const date = new Date(comment.createdAt);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      let dateKey: string;
      if (date.toDateString() === today.toDateString()) {
        dateKey = 'Today';
      } else if (date.toDateString() === yesterday.toDateString()) {
        dateKey = 'Yesterday';
      } else {
        dateKey = date.toLocaleDateString('vi-VN', {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        });
      }

      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(comment);
    });

    return groups;
  };

  const groupedFilteredComments = groupCommentsByDate(filteredComments);


  // Handler for text selection
  useEffect(() => {
    const handleSelectionChange = () => {
      if (!isAuthenticated) return;
      // Prevent resetting selection state if currently adding a selection comment
      if (activeSelectionComment) return;
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) {
        setShowCommentButton(false);
        setSelectionRect(null);
        setSelectedText("");
        return;
      }
      // Only show if selection is inside the note content
      const anchorNode = selection.anchorNode;
      if (!anchorNode) return;
      const contentEl = contentRef.current;
      if (!contentEl) return;
      if (!contentEl.contains(anchorNode)) {
        setShowCommentButton(false);
        setSelectionRect(null);
        setSelectedText("");
        return;
      }
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect && selection.toString().trim().length > 0) {
        setSelectionRect(rect);
        setShowCommentButton(true);
        setSelectedText(selection.toString());
      } else {
        setShowCommentButton(false);
        setSelectionRect(null);
        setSelectedText("");
      }
    };
    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
    };
  }, [isAuthenticated, contentRef, activeSelectionComment]);

  // Handler for clicking the comment button (selection)
  const handleCommentButtonClick = () => {
    if (!isAuthenticated) {
      setNotification({ title: "Error", message: "Please login to comment", type: "error" });
      return;
    }
    setActiveSelectionComment(selectedText);
    setSelectionCommentText("");
  };

  // Handler for block comment button
  function handleBlockComment(blockId: string) {
    if (!isAuthenticated) {
      setNotification({ title: "Error", message: "Please login to comment", type: "error" });
      return;
    }
    setActiveBlockComment(blockId);
    setBlockCommentText("");
  }

  // Handler for sending block comment
  const handleSendBlockComment = async (blockId: string) => {
    if (!isAuthenticated) {
      setNotification({ title: "Error", message: "Please login to comment", type: "error" });
      return;
    }
    if (!blockCommentText.trim()) return;
    try {
      await axiosInstance.post(`/notes/public/${publicId}/comments`, {
        NoteId: note?.noteId,
        AtomId: blockId,
        Content: blockCommentText,
        ParentCommentId: '', // root comment
      }, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setActiveBlockComment(null);
      setBlockCommentText("");
      fetchComments();
    } catch (err) {
      console.error("Failed to submit comment", err);
    }
  };

  // Handler for sending selection comment
  const handleSendSelectionComment = async (selectedText: string) => {
    if (!isAuthenticated) {
      setNotification({ title: "Error", message: "Please login to comment", type: "error" });
      return;
    }
    if (!selectionCommentText.trim()) return;
    try {
      await axiosInstance.post(`/notes/public/${publicId}/comments`, {
        NoteId: note?.noteId,
        AtomId: `selection:${selectedText}`,
        Content: selectionCommentText,
        ParentCommentId: '', // root comment
      }, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setActiveSelectionComment(null);
      setSelectionCommentText("");
      setShowCommentButton(false);
      setSelectionRect(null);
      setSelectedText("");
      fetchComments();
    } catch (err) {
      console.error("Failed to submit comment", err);
    }
  };

  // Handler for sending comment (to be implemented)
  const handleSendComment = async () => {
    if (!isAuthenticated) {
      setNotification({ title: "Error", message: "Please login to comment", type: "error" });
      return;
    }
    if (!commentText.trim()) return;
    console.log("Sending comment");
    try {
      // Determine atomId for block or selection
      let atomId: string | undefined = undefined;
      if (commentContext.type === "block") atomId = commentContext.value; // value is blockId (e.g., block-0)
      if (commentContext.type === "selection") atomId = `selection:${commentContext.value}`;
      // Build body without AttachmentUrls if no file
      const body: Record<string, unknown> = {
        NoteId: note?.noteId,
        AtomId: atomId,
        Content: commentText,
        ParentCommentId: '', // root comment
      };
      // If file upload is implemented, add AttachmentUrls here
      // if (commentFile) body.AttachmentUrls = [/* file URL here */];
      await axiosInstance.post(`/notes/public/${publicId}/comments`, body, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setShowCommentModal(false);
      setCommentText("");
      setCommentFile(null);
      fetchComments();
    } catch (err) {
      console.error("Failed to submit comment", err);
    }
  };

  // Handler for keyboard events
  const handleKeyPress = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      action();
    }
  };

  // Handler for deleting a comment (real logic)
  const handleDeleteComment = async (commentId: string) => {
    if (!isAuthenticated) {
      setNotification({ title: "Error", message: "Please login to perform this action", type: "error" });
      return;
    }
    try {
      const deletedComment = comments.find(c => c.commentId === commentId);
      await axiosInstance.delete(`/notes/public/comments/${commentId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (deletedComment?.atomId === hoveredCommentAtomId) {
        setHoveredCommentAtomId(null);
      }
      // Only fetch comments from backend for perfect sync
      await fetchComments();
    } catch {
      setNotification({ title: "Error", message: "Failed to delete comment", type: "error" });
    }
    setMenuOpen(null);
  };

  // Handler for sending a reply (real logic)
  const handleSendReply = async (parentCommentId: string) => {
    if (!isAuthenticated) {
      setNotification({ title: "Error", message: "Please login to reply", type: "error" });
      return;
    }
    if (!replyText.trim()) return;
    try {
      await axiosInstance.post(`/notes/public/${publicId}/comments`, {
        NoteId: note?.noteId,
        AtomId: comments.find(c => c.commentId === parentCommentId)?.atomId,
        Content: replyText,
        ParentCommentId: parentCommentId,
      }, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setReplyText("");
      // Immediately fetch updated comments
      await fetchComments();
    } catch {
      console.log("Failed to send reply");
    }
  };

  // Handler for starting inline edit
  const handleEditComment = (comment: Comment) => {
    if (!isAuthenticated) {
      setNotification({ title: "Error", message: "Please login to edit comments", type: "error" });
      return;
    }
    setEditingCommentId(comment.commentId);
    setEditText(comment.content);
    setMenuOpen(null);
  };

  // Handler for confirming inline edit
  const handleConfirmEdit = async (commentId: string) => {
    try {
      await axiosInstance.patch(`/notes/public/comments/${commentId}`, {
        Content: editText,
      }, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setEditingCommentId(null);
      setEditText("");
      // Immediately fetch updated comments
      await fetchComments();
    } catch {
      setNotification({ title: "Error", message: "Failed to edit comment", type: "error" });
    }
  };

  // Handler for canceling inline edit
  const handleCancelEdit = () => {
    setEditingCommentId(null);
    setEditText("");
  };

  // Handler for marking as resolved
  const handleResolveComment = async (commentId: string) => {
    try {
      const resolvedComment = comments.find(c => c.commentId === commentId);
      await axiosInstance.patch(`/notes/public/comments/${commentId}/resolve`, {}, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      // Reset highlight if it's the same atom
      if (resolvedComment?.atomId === hoveredCommentAtomId) {
        setHoveredCommentAtomId(null);
      }
      await fetchComments();
    } catch {
      setNotification({ title: "Error", message: "Failed to resolve comment", type: "error" });
    }
  };

  // Thêm handler gọi API re-open comment
  const handleReopenComment = async (commentId: string) => {
    if (!isAuthenticated) {
      setNotification({ title: "Error", message: "Please login to perform this action", type: "error" });
      return;
    }
    try {
      await axiosInstance.patch(`/notes/public/comments/${commentId}/reopen`, {}, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      fetchComments();
    } catch {
      setNotification({ title: "Error", message: "Failed to re-open comment", type: "error" });
    }
  };

  // Fetch comments for the note
  const fetchComments = useCallback(async (isRealTimeCheck: boolean = false) => {
    if (!publicId) return;
    try {
      const res = await axiosInstance.get(`/notes/public/${publicId}/comments`);
      // Map backend fields to camelCase for frontend
      const mappedComments: Comment[] = (res.data || []).map((c: BackendComment) => ({
        commentId: c.CommentId,
        content: c.Content,
        createdAt: c.CreatedAt,
        authorName: c.AuthorName,
        authorEmail: c.AuthorEmail,
        atomId: c.AtomId,
        parentCommentId: c.ParentCommentId,
        attachmentUrls: c.AttachmentUrls,
        isResolved: c.IsResolved,
        resolvedBy: c.ResolvedBy,
      }));

      // Sort comments by most recent first
      mappedComments.sort((a: Comment, b: Comment) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      // Check if there are actual changes (for real-time updates)
      if (isRealTimeCheck) {
        const hasChanges = mappedComments.length !== lastCommentCount ||
          JSON.stringify(mappedComments.map((c: Comment) => ({ id: c.commentId, content: c.content, isResolved: c.isResolved }))) !==
          JSON.stringify(comments.map((c: Comment) => ({ id: c.commentId, content: c.content, isResolved: c.isResolved })));

        if (!hasChanges) {
          return; // No changes, don't update state
        }

        if (mappedComments.length > lastCommentCount) {
          const newCount = mappedComments.length - lastCommentCount;
          console.log(`📢 ${newCount} new comments detected`);
        }
      }
      setComments(mappedComments);
      setLastCommentCount(mappedComments.length);
    } catch (err) {
      if (!isRealTimeCheck) {
        console.error("Failed to load comments", err);
      }
    }
  }, [publicId, lastCommentCount, comments]);

  useEffect(() => {
    // Check for a valid token in localStorage
    const token = typeof window !== 'undefined' ? localStorage.getItem("token") : null;
    if (token && !isTokenExpired()) {
      setIsAuthenticated(true);
    } else {
      setIsAuthenticated(false);
    }
  }, []);

  // Always fetch the note
  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axiosInstance.get(`/notes/public/${publicId}`);
        const fetchedNote: NoteData = res.data?.data?.note;
        setNote(fetchedNote);
        setNoteOwnerId(fetchedNote.userId);
      } catch (error) {
        console.error("❌ Lỗi khi tải note chia sẻ:", error);
      } finally {
        setLoading(false);
      }
    };
    if (publicId) fetchData();
  }, [publicId]);

  // Setup real-time updates
  useEffect(() => {
    if (!publicId || !isAuthenticated) return;
    // Initial fetch
    fetchComments();
    // Setup polling every 5 seconds for real-time updates (reduced frequency to improve UX)
    const interval = setInterval(() => {
      fetchComments(true); // true = real-time check
    }, 5000);
    setRealTimeInterval(interval);
    // Cleanup on unmount or when dependencies change
    return () => {
      if (interval) {
        clearInterval(interval);
        setRealTimeInterval(null);
      }
    };
  }, [publicId, isAuthenticated, fetchComments]);

  // Cleanup real-time updates when component unmounts
  useEffect(() => {
    return () => {
      if (realTimeInterval) {
        clearInterval(realTimeInterval);
      }
    };
  }, [realTimeInterval]);

  // Handle click outside reply input to close it
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;

      // Close 3-dot menu
      if (menuOpen && popupRef.current && !popupRef.current.contains(target)) {
        setMenuOpen(null);
      }

      // Cancel inline editing
      if (editingCommentId) {
        const input = document.querySelector('input[data-editing="true"]');
        if (input && !input.contains(target)) {
          handleCancelEdit();
        }
      }

      // Cancel reply input
      if (activeReply) {
        const replyInput = replyInputRefs.current[activeReply];
        if (replyInput && typeof replyInput.contains === 'function' && !replyInput.contains(target)) {
          setActiveReply(null);
          setReplyText("");
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [menuOpen, editingCommentId, activeReply]);



  // Group comments for replies - memoized to prevent unnecessary re-renders
  const commentsByParent = useMemo(() => groupCommentsByParent(comments), [comments]);

  // Determine if there are any comments - memoized
  const hasAnyComment = Array.isArray(comments) && comments.some(c => !c.isResolved);
  if (loading) return <div className="text-center py-10">Đang tải...</div>;

  if (!note) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-lg p-8 text-center max-w-md mx-auto">
          <h2 className="text-2xl font-semibold mb-4">Note not found</h2>
          <p className="text-gray-600 dark:text-gray-300 mb-6">The note you are looking for does not exist or could not be loaded.</p>
        </div>
      </div>
    );
  }

  // Handler for copying comment link
  const handleCopyLink = (commentId: string) => {
    const url = `${window.location.origin}${window.location.pathname}#comment-${commentId}`;
    navigator.clipboard.writeText(url);
    setMenuOpen(null);
    setNotification({ title: "Copied", message: "Copied link to comment!", type: "success" });
  };

  return (
    <>
      {/* Warning banner if not authenticated - fixed, full width, top of page */}
      {!isAuthenticated && (
        <div className="fixed top-0 left-0 w-screen z-50 bg-yellow-100 text-yellow-800 text-center py-3 shadow" style={{ borderRadius: 0 }}>
          You can view the note, but commenting is disabled.
          <span>
            {typeof window !== 'undefined' ? (
              <a
                href={`/login?redirect=${encodeURIComponent(window.location.href)}`}
                className="underline text-blue-700 hover:text-blue-900 ml-1"
              >
                Login
              </a>
            ) : (
              <a href="/login" className="underline text-blue-700 hover:text-blue-900 ml-1">login</a>
            )} to comment.
          </span>
        </div>
      )}
      <div className="flex min-h-screen bg-[var(--background)] text-[var(--foreground)]">


        {/* Comments sidebar button - positioned in top-right corner */}
        {isAuthenticated && (
          <button
            className="fixed top-4 right-4 z-50 flex items-center justify-center w-10 h-10 bg-white rounded-full shadow-lg border border-gray-200 hover:bg-gray-100 transition"
            onClick={() => setShowSidebar((v) => !v)}
            title="Show comments sidebar"
          >
            <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </button>
        )}



        {/* Main Content - dynamic layout based on comments */}
        <main className={`pt-8 flex-1 px-6 pb-6 sm:px-10 sm:pb-10 lg:px-16 lg:pb-16 max-w-7xl xl:max-w-8xl 2xl:max-w-[2000px] mx-auto transition-all duration-300 ease-in-out ${showSidebar ? 'mr-[24px]' : ''}`}>
          {/* Header with comment sidebar toggle (only if authenticated) */}
          <div className="flex items-center justify-between mb-8">
            <div />
            {/* Remove the old sidebar button from here */}
          </div>

          {/* Layout: Nếu không có comment thì chỉ hiển thị Note Content và Mindmap Viewer, chia 8/12 và 4/12 */}
          <div className="flex flex-col lg:flex-row gap-6 lg:gap-10 w-full">
            {/* Note Content */}
            <div className={hasAnyComment ? "w-full lg:w-8/12" : "w-full lg:w-9/12"}>
              <div className="bg-[var(--card)]">
                <h1 className="text-4xl font-bold bg-gradient-to-r from-[var(--foreground)] to-[var(--foreground-secondary)] bg-clip-text text-transparent mb-6 text-center">
                  {note.title}
                </h1>
                <div className="bg-[var(--card)] border-2 border-[var(--border)] rounded-xl shadow-md p-4 mt-4">
                  <div
                    ref={contentRef}
                    className="prose dark:prose-invert max-w-none relative"
                    style={{
                      userSelect: 'text',
                      WebkitUserSelect: 'text',
                      MozUserSelect: 'text',
                      msUserSelect: 'text'
                    }}
                  >
                    {splitHtmlIntoBlocks(note.content).map((block, idx) => {
                      const blockId = block.id;
                      // Selection comments: highlight logic (already correct)
                      const selectionComments = comments.filter(
                        c => c.atomId && c.atomId.startsWith('selection:') && isRootParent(c.parentCommentId) && block.html.includes(c.atomId.slice('selection:'.length)) && !c.isResolved
                      );
                      const highlightedContent = injectSelectionSpans(block.html, selectionComments, hoveredSelectionAtomId, hoveredCommentAtomId);

                      // Block comments: highlight logic (make consistent with selection)
                      const unresolvedBlockComments = comments.filter(
                        c => c.atomId === blockId && isRootParent(c.parentCommentId) && !c.isResolved
                      );
                      const hasUnresolvedBlock = unresolvedBlockComments.length > 0;

                      // Highlight if: (1) block is hovered, or (2) has unresolved block comment
                      const isBlockHighlighted = hoveredCommentAtomId === blockId;

                      return (
                        <div
                          key={block.id || idx}
                          data-block-id={block.id}
                          className={`my-6 transition-all duration-200 relative group ${isBlockHighlighted ? 'bg-yellow-100 dark:bg-yellow-900/20 rounded-lg p-2 -m-2' : hasUnresolvedBlock ? 'bg-orange-50 dark:bg-orange-900/10 rounded-lg p-2 -m-2 border-l-4 border-orange-400' : ''}`}
                          style={{
                            userSelect: 'text',
                            WebkitUserSelect: 'text',
                            MozUserSelect: 'text',
                            msUserSelect: 'text'
                          }}
                          title={hasUnresolvedBlock ? `${unresolvedBlockComments.length} unresolved comment${unresolvedBlockComments.length > 1 ? 's' : ''} on this block` : ''}
                        >
                          <div
                            className="select-text"
                            style={{
                              userSelect: 'text',
                              WebkitUserSelect: 'text',
                              MozUserSelect: 'text',
                              msUserSelect: 'text'
                            }}
                            onMouseOver={e => {
                              const target = e.target as HTMLElement;
                              if (target && target.dataset && target.dataset.selectionAtomid) {
                                debouncedSetHoveredSelectionAtomId(target.dataset.selectionAtomid);
                              }
                            }}
                            onMouseOut={e => {
                              const target = e.target as HTMLElement;
                              if (target && target.dataset && target.dataset.selectionAtomid) {
                                debouncedSetHoveredSelectionAtomId(null);
                              }
                            }}
                          >
                            {highlightedContent}
                          </div>

                          {/* Comment button for block - appears on hover */}
                          {isAuthenticated && (
                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                              {activeBlockComment === blockId ? (
                                /* Inline comment input */
                                <div className="bg-white border border-blue-300 rounded-lg p-3 shadow-lg min-w-[300px]">
                                  <div className="flex items-center gap-2">
                                    <input
                                      data-editing="true"
                                      className="flex-1 border-none outline-none text-sm"
                                      placeholder="Add Comment..."
                                      value={blockCommentText}
                                      onChange={e => setBlockCommentText(e.target.value)}
                                      onKeyPress={e => handleKeyPress(e, () => blockCommentText.trim() && handleSendBlockComment(blockId))}
                                      autoFocus
                                    />
                                    <div className="w-px h-4 bg-gray-300"></div>
                                    <button
                                      className={`w-6 h-6 rounded-full transition ${blockCommentText.trim()
                                        ? 'bg-blue-500 text-white hover:bg-blue-600'
                                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                        }`}
                                      onClick={() => blockCommentText.trim() && handleSendBlockComment(blockId)}
                                      disabled={!blockCommentText.trim()}
                                    >
                                      ✓
                                    </button>
                                    <button
                                      className="w-6 h-6 bg-gray-200 text-gray-400 rounded-full hover:bg-gray-300 transition"
                                      onClick={() => {
                                        setActiveBlockComment(null);
                                        setBlockCommentText("");
                                      }}
                                    >
                                      X
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  {/* Chat bubble icon */}
                                  <button
                                    className="absolute -top-6 left-1/4 z-20 w-8 h-8 bg-gray-200 rounded flex items-center justify-center mb-1 hover:bg-gray-300 transition"
                                    onClick={() => handleBlockComment(blockId)}
                                    title="Comment"
                                  >
                                    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                    </svg>
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {isAuthenticated && showCommentButton && selectionRect && (
                    activeSelectionComment === selectedText ? (
                      <div
                        className="fixed z-50 bg-white rounded-lg shadow-lg border border-gray-200 dark:border-zinc-700 p-3 min-w-[300px]"
                        style={{
                          top: selectionRect.bottom + window.scrollY + 8,
                          left: selectionRect.left + window.scrollX,
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            data-editing="true"
                            className="flex-1 border-none outline-none text-sm"
                            placeholder="Add Comment..."
                            value={selectionCommentText}
                            onChange={e => setSelectionCommentText(e.target.value)}
                            onKeyPress={e => handleKeyPress(e, () => selectionCommentText.trim() && handleSendSelectionComment(selectedText))}
                            autoFocus
                          />
                          <div className="w-px h-4 bg-gray-300"></div>
                          <button
                            className="w-6 h-6 bg-gray-200 text-gray-400 rounded-full hover:bg-gray-300 transition"
                            onClick={() => {
                              setActiveSelectionComment(null);
                              setSelectionCommentText("");
                              setShowCommentButton(false);
                              setSelectionRect(null);
                              setSelectedText("");
                            }}
                          >
                            X
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        className="fixed z-50 flex items-center gap-1 px-3 py-1.5 bg-white rounded-full shadow-lg border border-gray-200 dark:border-zinc-700 hover:bg-gray-100 transition text-sm"
                        style={{
                          top: selectionRect.bottom + window.scrollY + 8,
                          left: selectionRect.left + window.scrollX,
                        }}
                        onClick={handleCommentButtonClick}
                      >
                        <MessageCircle className="w-4 h-4 mr-1 text-[var(--primary)]" /> Comment
                      </button>
                    )
                  )}
                  {isAuthenticated && showCommentModal && (
                    <CommentModal
                      context={commentContext}
                      text={commentText}
                      setText={setCommentText}
                      file={commentFile}
                      setFile={setCommentFile}
                      onClose={() => setShowCommentModal(false)}
                      onSend={handleSendComment}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Comments Column: chỉ render nếu có comment và sidebar đang đóng */}
            {hasAnyComment && !showSidebar && (
              <div className="w-full lg:w-4/12 flex flex-col space-y-10">
                {splitHtmlIntoBlocks(note.content).map((block) => {
                  const blockId = block.id;
                  const blockRootComments = comments.filter(c => c.atomId === blockId && isRootParent(c.parentCommentId) && !c.isResolved);
                  const selectionComments = comments.filter(c => c.atomId && c.atomId.startsWith('selection:') && isRootParent(c.parentCommentId) && block.html.includes(c.atomId.slice('selection:'.length)) && !c.isResolved);
                  if (blockRootComments.length === 0 && selectionComments.length === 0) return null;
                  return (
                    <div key={blockId} className="space-y-6">
                      {/* Block comments */}
                      {blockRootComments.map(comment => (
                        <div
                          key={comment.commentId}
                          id={`comment-${comment.commentId}`}
                          onMouseEnter={() => debouncedSetHoveredCommentAtomId(comment.atomId || null)}
                          onMouseLeave={() => debouncedSetHoveredCommentAtomId(null)}
                          className={`bg-white text-black rounded-lg shadow p-4 border-l-4 border-yellow-400 relative transition-transform duration-150 ${hoveredMenuCommentId === comment.commentId ? 'scale-[1.04] shadow-2xl bg-gray-100' : 'hover:scale-[1.02] hover:shadow-lg'}`}
                        >
                          {/* Comment header - luôn hiển thị tên và ngày */}
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-semibold text-sm">{comment.authorName}</span>
                            <span className="text-xs text-gray-400">{formatCommentDate(comment.createdAt)}</span>
                            {comment.isResolved && (
                              <>
                                <span className="text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded-full mr-2">Resolved</span>
                                {isAuthenticated && currentUserId === noteOwnerId && (
                                  <button
                                    className="inline-flex items-center justify-center w-7 h-7 rounded-full hover:bg-blue-100 ml-1"
                                    title="Re-open comment"
                                    onClick={() => handleReopenComment(comment.commentId)}
                                  >
                                    <Undo2 className="w-4 h-4 text-blue-600" />
                                  </button>
                                )}
                              </>
                            )}
                            {/* Group Mark as resolved + 3-dot menu sát phải - chỉ hiển thị khi đã đăng nhập */}
                            {isAuthenticated && (
                              <div className="flex flex-row items-center gap-x-0.5 ml-auto">
                                {/* Nút Resolve - chỉ chủ sở hữu note mới có quyền */}
                                {currentUserId === noteOwnerId && (
                                  <button
                                    className="p-1 rounded-full hover:bg-green-100 transition z-20"
                                    title="Mark as resolved"
                                    onClick={() => handleResolveComment(comment.commentId)}
                                  >
                                    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" /></svg>
                                  </button>
                                )}

                                {/* 3-dot menu - chỉ người tạo comment mới có quyền */}
                                {currentUserEmail === comment.authorEmail && (
                                  <div className="relative" ref={menuOpen === comment.commentId ? popupRef : null}>
                                    <button
                                      className="p-1 rounded-full hover:bg-gray-100 transition z-20"
                                      onClick={() => setMenuOpen(menuOpen === comment.commentId ? null : comment.commentId)}
                                    >
                                      <MoreHorizontal className="w-5 h-5 text-gray-400 hover:text-gray-700" />
                                    </button>

                                    {/* Dropdown menu */}
                                    {isAuthenticated && menuOpen === comment.commentId && currentUserEmail === comment.authorEmail && (
                                      <div className="absolute top-8 right-2 bg-white border border-gray-200 rounded-lg shadow-lg z-30 w-56 text-xs text-left">
                                        <button
                                          className="flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-200"
                                          onMouseEnter={() => setHoveredMenuCommentId(comment.commentId)}
                                          onMouseLeave={() => setHoveredMenuCommentId(null)}
                                          onClick={() => handleEditComment(comment)}
                                        >
                                          <Pencil className="w-4 h-4" /> Edit comment
                                        </button>
                                        <button
                                          className="flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-200"
                                          onMouseEnter={() => setHoveredMenuCommentId(comment.commentId)}
                                          onMouseLeave={() => setHoveredMenuCommentId(null)}
                                          onClick={() => handleCopyLink(comment.commentId)}
                                        >
                                          <Link2 className="w-4 h-4" /> Copy link to this comment
                                        </button>
                                        <button
                                          className="flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-200 text-red-600"
                                          onMouseEnter={() => setHoveredMenuCommentId(comment.commentId)}
                                          onMouseLeave={() => setHoveredMenuCommentId(null)}
                                          onClick={() => handleDeleteComment(comment.commentId)}
                                        >
                                          <Trash2 className="w-4 h-4" /> Delete comment
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          {/* Inline edit UI */}
                          {editingCommentId === comment.commentId ? (
                            <div className="flex items-center gap-2 mt-1">
                              <input
                                data-editing="true"
                                className="flex-1 border border-gray-200 rounded-lg px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                value={editText}
                                onChange={e => setEditText(e.target.value)}
                                onKeyPress={e => handleKeyPress(e, () => editText.trim() && handleConfirmEdit(comment.commentId))}
                                autoFocus
                              />
                              <button
                                className="w-6 h-6 bg-gray-200 text-gray-400 rounded-full hover:bg-gray-300 transition"
                                onClick={handleCancelEdit}
                              >
                                X
                              </button>
                            </div>
                          ) : (
                            <div className="text-sm">
                              {comment.content}
                            </div>
                          )}
                          {/* Reply bar logic */}
                          {isAuthenticated && (
                            <div className="mt-2 ">
                              {activeReply === comment.commentId ? (
                                <div
                                  ref={el => { replyInputRefs.current[comment.commentId] = el; }}
                                  className="flex items-center gap-1 mt-1 bg-gray-50 rounded-lg border border-purple-400 px-2 py-1 focus-within:ring-2 focus-within:ring-purple-500 focus-within:border-purple-500 transition-all"
                                >
                                  <input
                                    data-editing="true"
                                    className="flex-1 border-none outline-none bg-transparent text-sm px-1 py-0.5"
                                    style={{
                                      minHeight: 0,
                                      boxShadow: 'none',
                                      outline: 'none',
                                      border: 'none'
                                    }}
                                    placeholder="Reply..."
                                    value={replyText}
                                    onChange={e => setReplyText(e.target.value)}
                                    onKeyPress={e => handleKeyPress(e, () => replyText && handleSendReply(comment.commentId))}
                                  />
                                  <button
                                    className={`bg-purple-500 text-white rounded-full p-2 transition ${replyText ? 'hover:bg-purple-600 hover:scale-110' : 'opacity-50 cursor-not-allowed'}`}
                                    onClick={() => replyText && handleSendReply(comment.commentId)}
                                    disabled={!replyText}
                                  >
                                    <Send className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  className="text-xs text-blue-600 hover:text-blue-800 mt-1 transition opacity-100"
                                  onClick={() => setActiveReply(comment.commentId)}
                                >
                                  Reply
                                </button>
                              )}
                            </div>
                          )}

                          {/* Render replies */}
                          {renderReplies(
                            comment.commentId,
                            commentsByParent,
                            0,
                            editingCommentId,
                            editText,
                            setEditText,
                            handleEditComment,
                            handleConfirmEdit,
                            handleCancelEdit,
                            handleDeleteComment,
                            menuOpen,
                            setMenuOpen,
                            handleCopyLink,
                            isAuthenticated,
                            activeReply,
                            replyText,
                            setReplyText,
                            setActiveReply,
                            handleSendReply,
                            replyInputRefs,
                            handleKeyPress,
                            popupRef,
                          )}
                        </div>
                      ))}
                      {/* Selection comments - same design as block comments */}
                      {selectionComments.map(comment => (
                        <div
                          key={comment.commentId}
                          onMouseEnter={() => debouncedSetHoveredCommentAtomId(comment.atomId || null)}
                          onMouseLeave={() => debouncedSetHoveredCommentAtomId(null)}
                          className={`bg-white text-black rounded-lg shadow p-4 border-l-4 border-yellow-400 relative group transition-transform duration-150 ${hoveredSelectionAtomId === comment.atomId || hoveredCommentAtomId === comment.atomId ? 'scale-[1.04] shadow-2xl bg-yellow-100' : 'hover:scale-[1.02] hover:shadow-lg'}`}
                        >
                          {/* Comment header - luôn hiển thị tên và ngày */}
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-semibold text-sm">{comment.authorName}</span>
                            <span className="text-xs text-gray-400">{formatCommentDate(comment.createdAt)}</span>
                            {comment.isResolved && (
                              <>
                                <span className="text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded-full mr-2">Resolved</span>
                                {isAuthenticated && currentUserId === noteOwnerId && (
                                  <button
                                    className="inline-flex items-center justify-center w-7 h-7 rounded-full hover:bg-blue-100 ml-1"
                                    title="Re-open comment"
                                    onClick={() => handleReopenComment(comment.commentId)}
                                  >
                                    <Undo2 className="w-4 h-4 text-blue-600" />
                                  </button>
                                )}
                              </>
                            )}
                            {/* Group Mark as resolved + 3-dot menu sát phải - chỉ hiển thị khi đã đăng nhập */}
                            {isAuthenticated && (
                              <div className="flex flex-row items-center gap-x-0.5 ml-auto">
                                {/* Nút Resolve - chỉ chủ sở hữu note mới có quyền */}
                                {currentUserId === noteOwnerId && (
                                  <button
                                    className="p-1 rounded-full hover:bg-green-100 transition z-20"
                                    title="Mark as resolved"
                                    onClick={() => handleResolveComment(comment.commentId)}
                                  >
                                    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" /></svg>
                                  </button>
                                )}

                                {/* 3-dot menu - chỉ người tạo comment mới có quyền */}
                                {currentUserEmail === comment.authorEmail && (
                                  <div className="relative" ref={menuOpen === comment.commentId ? popupRef : null}>
                                    <button
                                      className="p-1 rounded-full hover:bg-gray-100 transition z-20"
                                      onClick={() => setMenuOpen(menuOpen === comment.commentId ? null : comment.commentId)}
                                    >
                                      <MoreHorizontal className="w-5 h-5 text-gray-400 hover:text-gray-700" />
                                    </button>

                                    {/* Dropdown menu */}
                                    {isAuthenticated && menuOpen === comment.commentId && currentUserEmail === comment.authorEmail && (
                                      <div className="absolute top-8 right-2 bg-white border border-gray-200 rounded-lg shadow-lg z-30 w-56 text-xs text-left">
                                        <button
                                          className="flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-200"
                                          onMouseEnter={() => setHoveredMenuCommentId(comment.commentId)}
                                          onMouseLeave={() => setHoveredMenuCommentId(null)}
                                          onClick={() => handleEditComment(comment)}
                                        >
                                          <Pencil className="w-4 h-4" /> Edit comment
                                        </button>
                                        <button
                                          className="flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-200"
                                          onMouseEnter={() => setHoveredMenuCommentId(comment.commentId)}
                                          onMouseLeave={() => setHoveredMenuCommentId(null)}
                                          onClick={() => handleCopyLink(comment.commentId)}
                                        >
                                          <Link2 className="w-4 h-4" /> Copy link to this comment
                                        </button>
                                        <button
                                          className="flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-200 text-red-600"
                                          onMouseEnter={() => setHoveredMenuCommentId(comment.commentId)}
                                          onMouseLeave={() => setHoveredMenuCommentId(null)}
                                          onClick={() => handleDeleteComment(comment.commentId)}
                                        >
                                          <Trash2 className="w-4 h-4" /> Delete comment
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          {/* Inline edit UI */}
                          {editingCommentId === comment.commentId ? (
                            <div className="flex items-center gap-2 mt-1">
                              <input
                                data-editing="true"
                                className="flex-1 border border-gray-200 rounded-lg px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                value={editText}
                                onChange={e => setEditText(e.target.value)}
                                onKeyPress={e => handleKeyPress(e, () => editText.trim() && handleConfirmEdit(comment.commentId))}
                                autoFocus
                              />
                              <button
                                className="w-6 h-6 bg-gray-200 text-gray-400 rounded-full hover:bg-gray-300 transition"
                                onClick={handleCancelEdit}
                              >
                                X
                              </button>
                            </div>
                          ) : (
                            <div className="text-sm">{comment.content}</div>
                          )}
                          {/* Reply bar logic */}
                          {isAuthenticated && (
                            <div className="mt-2 ">
                              {activeReply === comment.commentId ? (
                                <div
                                  ref={el => { replyInputRefs.current[comment.commentId] = el; }}
                                  className="flex items-center gap-1 mt-1 bg-gray-50 rounded-lg border border-purple-400 px-2 py-1 focus-within:ring-2 focus-within:ring-purple-500 focus-within:border-purple-500 transition-all"
                                >
                                  <input
                                    data-editing="true"
                                    className="flex-1 border-none outline-none bg-transparent text-sm px-1 py-0.5"
                                    style={{
                                      minHeight: 0,
                                      boxShadow: 'none',
                                      outline: 'none',
                                      border: 'none'
                                    }}
                                    placeholder="Reply..."
                                    value={replyText}
                                    onChange={e => setReplyText(e.target.value)}
                                    onKeyPress={e => handleKeyPress(e, () => replyText && handleSendReply(comment.commentId))}
                                  />
                                  <button
                                    className={`bg-purple-500 text-white rounded-full p-2 transition ${replyText ? 'hover:bg-purple-600 hover:scale-110' : 'opacity-50 cursor-not-allowed'}`}
                                    onClick={() => replyText && handleSendReply(comment.commentId)}
                                    disabled={!replyText}
                                  >
                                    <Send className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  className="text-xs text-blue-600 hover:text-blue-800 mt-1 transition opacity-100"
                                  onClick={() => setActiveReply(comment.commentId)}
                                >
                                  Reply
                                </button>
                              )}
                            </div>
                          )}

                          {/* Render replies */}
                          {renderReplies(
                            comment.commentId,
                            commentsByParent,
                            0,
                            editingCommentId,
                            editText,
                            setEditText,
                            handleEditComment,
                            handleConfirmEdit,
                            handleCancelEdit,
                            handleDeleteComment,
                            menuOpen,
                            setMenuOpen,
                            handleCopyLink,
                            isAuthenticated,
                            activeReply,
                            replyText,
                            setReplyText,
                            setActiveReply,
                            handleSendReply,
                            replyInputRefs,
                            handleKeyPress,
                            popupRef,
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Mindmap Viewer */}
            <div className="w-full lg:w-3/12">
              <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md mb-6">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Mindmap Viewer</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div
                    className="w-full h-[500px] cursor-pointer hover:ring-2 hover:ring-[var(--primary)] rounded-lg transition overflow-hidden bg-gray-50"
                    title="Click to enlarge mindmap"
                    onClick={() => setShowMindmapModal(true)}
                  >
                    <div className="w-full h-full flex items-center justify-center p-4">
                      <MindmapViewer noteId={note.noteId} readOnly={true} />
                    </div>
                  </div>
                  {showMindmapModal && (
                    <MindmapModal
                      mode="view"
                      noteId={note.noteId}
                      title={note.title}
                      content={note.content}
                      onClose={() => setShowMindmapModal(false)}
                      readOnly={true}
                    />
                  )}
                </CardContent>
              </Card>

            </div>
          </div>
          {notification && (
            <Notification
              title={notification.title}
              message={notification.message}
              type={notification.type}
              onClose={() => setNotification(null)}
            />
          )}
          {/* Right Sidebar for Comments (only if authenticated) */}
          {isAuthenticated && showSidebar && (
            <div className="fixed top-0 right-0 h-full w-[400px] bg-white shadow-2xl z-50 overflow-hidden flex flex-col">
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-200">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-black">Comments</h2>
                </div>
                <div className="flex items-center gap-2">
                  {/* Filter button with dropdown */}
                  <div className="relative">
                    <button
                      className="p-2 hover:bg-gray-100 rounded-full transition"
                      onClick={() => setShowFilterDropdown(!showFilterDropdown)}
                    >
                      <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                      </svg>
                    </button>

                    {/* Filter Dropdown Menu */}
                    {showFilterDropdown && (
                      <div className="absolute top-full right-0 mt-2 w-64 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
                        <div className="p-4">
                          {/* Filter by Type */}
                          <div className="mb-4">
                            <div className="text-xs font-medium text-gray-700 mb-2">Filter by type</div>
                            <div className="space-y-1">
                              <button
                                className={`w-full flex items-center justify-between px-2 py-1.5 text-sm rounded hover:bg-gray-50 transition ${commentFilter === 'all' ? 'text-blue-600' : 'text-gray-700'
                                  }`}
                                onClick={() => {
                                  setCommentFilter('all');
                                  setShowFilterDropdown(false);
                                }}
                              >
                                <span>All</span>
                                {commentFilter === 'all' && (
                                  <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                                    <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z" />
                                  </svg>
                                )}
                              </button>
                              <button
                                className={`w-full flex items-center justify-between px-2 py-1.5 text-sm rounded hover:bg-gray-50 transition ${commentFilter === 'selection' ? 'text-blue-600' : 'text-gray-700'
                                  }`}
                                onClick={() => {
                                  setCommentFilter('selection');
                                  setShowFilterDropdown(false);
                                }}
                              >
                                <span>Comments for selection</span>
                                {commentFilter === 'selection' && (
                                  <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                                    <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z" />
                                  </svg>
                                )}
                              </button>
                              <button
                                className={`w-full flex items-center justify-between px-2 py-1.5 text-sm rounded hover:bg-gray-50 transition ${commentFilter === 'block' ? 'text-blue-600' : 'text-gray-700'
                                  }`}
                                onClick={() => {
                                  setCommentFilter('block');
                                  setShowFilterDropdown(false);
                                }}
                              >
                                <span>Comments for block</span>
                                {commentFilter === 'block' && (
                                  <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                                    <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z" />
                                  </svg>
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Divider */}
                          <div className="border-t border-gray-200 mb-4"></div>

                          {/* Filter by Status */}
                          <div className="mb-4">
                            <div className="text-xs font-medium text-gray-700 mb-2">Filter by status</div>
                            <div className="space-y-1">
                              <button
                                className={`w-full flex items-center justify-between px-2 py-1.5 text-sm rounded hover:bg-gray-50 transition ${statusFilter === 'open' ? 'text-blue-600' : 'text-gray-700'
                                  }`}
                                onClick={() => {
                                  setStatusFilter('open');
                                  setShowFilterDropdown(false);
                                }}
                              >
                                <span>Unresolved</span>
                                {statusFilter === 'open' && (
                                  <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                                    <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z" />
                                  </svg>
                                )}
                              </button>
                              <button
                                className={`w-full flex items-center justify-between px-2 py-1.5 text-sm rounded hover:bg-gray-50 transition ${statusFilter === 'resolved' ? 'text-blue-600' : 'text-gray-700'
                                  }`}
                                onClick={() => {
                                  setStatusFilter('resolved');
                                  setShowFilterDropdown(false);
                                }}
                              >
                                <span>Resolved</span>
                                {statusFilter === 'resolved' && (
                                  <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                                    <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z" />
                                  </svg>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Close button */}
                  <button
                    className="p-2 hover:bg-gray-100 rounded-full transition"
                    onClick={() => setShowSidebar(false)}
                  >
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Comments List - Now with full comment functionality */}
              <div className="flex-1 overflow-y-auto">
                {Object.entries(groupedFilteredComments).map(([dateKey, dateCommentsRaw]) => {
                  const dateComments = dateCommentsRaw as Comment[];
                  return (
                    <div key={dateKey}>
                      {/* Date Header */}
                      <div className="px-4 py-3 bg-white">
                        <h3 className="text-sm font-medium text-gray-700">{dateKey}</h3>
                      </div>
                      {/* Render toàn bộ cây comment của ngày này */}
                      {renderRepliesSidebar(dateComments, null, {
                        editingCommentId,
                        editText,
                        setEditText,
                        handleEditComment,
                        handleConfirmEdit,
                        handleCancelEdit,
                        handleDeleteComment,
                        menuOpen,
                        setMenuOpen,
                        handleReopenComment,
                        isAuthenticated,
                        currentUserId,
                        noteOwnerId,
                        currentUserEmail,
                        handleKeyPress,
                        popupRef,
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main >
      </div >
      {notification && (
        <Notification
          title={notification.title}
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}
    </>
  );
}

// CommentModal component
function CommentModal({ context, text, setText, file, onClose, onSend, }: {
  context: { type: "selection" | "block" | "edit"; value: string };
  text: string;
  setText: (t: string) => void;
  file: File | null;
  setFile: (f: File | null) => void;
  onClose: () => void;
  onSend: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl p-6 w-full max-w-md relative">
        <button className="absolute top-2 right-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200" onClick={onClose}>&times;</button>
        <h3 className="text-lg font-semibold mb-2">
          {context.type === "edit" ? "Edit Comment" : "Add Comment"}
        </h3>
        {context.type === "selection" && (
          <div className="mb-2 text-xs text-gray-500 italic">On selection: <span className="bg-gray-100 dark:bg-zinc-800 px-1 rounded">{context.value}</span></div>
        )}
        {context.type === "block" && (
          <div className="mb-2 text-xs text-gray-500 italic">On block: <span className="bg-gray-100 dark:bg-zinc-800 px-1 rounded">{context.value}</span></div>
        )}
        <textarea
          className="w-full rounded-lg border border-gray-200 dark:border-zinc-700 p-2 mb-3 bg-gray-50 dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] resize-none"
          rows={3}
          placeholder="Write your comment..."
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyPress={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
        />
        <div className="flex items-center gap-2">
          {file && <span className="text-xs text-gray-600 dark:text-gray-300">{file.name}</span>}
          <button
            className="ml-auto px-4 py-2 bg-[var(--primary)] text-white rounded-lg flex items-center gap-1 shadow hover:scale-105 transition"
            onClick={onSend}
          >
            <Send className="w-4 h-4 mr-1" /> Send
          </button>
        </div>
      </div>
    </div>
  );
}