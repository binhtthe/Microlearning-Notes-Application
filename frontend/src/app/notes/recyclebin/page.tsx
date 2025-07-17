"use client";
import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { API_URL } from "@/API/URIB";
import { Trash2, RotateCcw } from "lucide-react";
import NoteCard from "@/components/notes/NoteCard";
import Notification from "@/components/common/Notification";
import Sidebar from "@/components/Sidebar";
import { NotificationData } from "@/types/notification";
import DeleteConfirmationModal from "@/components/notes/DeleteConfirmationModal";
import PaginationControls from '@/components/review/PaginationControls';
import RestoreNoteWithAtomsModal from '@/components/notes/RestoreNoteWithAtomsModal';

interface Note {
  id: string;
  title: string;
  preview: string;
  isArchived: boolean;
  createdAt: string;
  tags?: string[];
}

interface Atom {
  id: string;
  title: string;
  content: string;
  isArchived: boolean;
  createdAt: string;
  tags?: string[];
  level?: string;
  importanceScore?: number;
  difficultyScore?: number;
  reviewCount?: number;
}

// Helper to convert HTML to plain text
function htmlToText(html: string) {
  if (typeof window !== "undefined") {
    const div = document.createElement("div");
    div.innerHTML = html;
    return div.textContent || div.innerText || "";
  }
  return html.replace(/<[^>]+>/g, "");
}

export default function RecycleBinPage() {
  const [activeTab, setActiveTab] = useState<'note' | 'atom'>('note');
  // Note states
  const [notes, setNotes] = useState<Note[]>([]);
  const [loadingNote, setLoadingNote] = useState(false);
  const [notificationNote, setNotificationNote] = useState<NotificationData | null>(null);
  // Thêm state cho modal mới
  const [showRestoreNoteWithAtomsModal, setShowRestoreNoteWithAtomsModal] = useState(false);
  const [pendingRestoreNoteIdForAtoms, setPendingRestoreNoteIdForAtoms] = useState<string | null>(null);
  // Atom states
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [loadingAtom, setLoadingAtom] = useState(false);
  const [notificationAtom, setNotificationAtom] = useState<NotificationData | null>(null);
  const [showRestoreModalAtom, setShowRestoreModalAtom] = useState(false);
  const [pendingRestoreIdAtom, setPendingRestoreIdAtom] = useState<string | null>(null);
  // Sidebar
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  // State cho popup xác nhận xóa atom
  const [showDeleteModalAtom, setShowDeleteModalAtom] = useState(false);
  const [pendingDeleteIdAtom, setPendingDeleteIdAtom] = useState<string | null>(null);
  // State cho popup xác nhận xóa note
  const [showDeleteModalNote, setShowDeleteModalNote] = useState(false);
  const [pendingDeleteIdNote, setPendingDeleteIdNote] = useState<string | null>(null);
  // State cho phân trang Note
  const [currentPageNote, setCurrentPageNote] = useState(1);
  const notesPerPage = 6;
  const totalPagesNote = Math.ceil(notes.length / notesPerPage);
  const paginatedNotes = notes.slice((currentPageNote - 1) * notesPerPage, currentPageNote * notesPerPage);
  // State cho phân trang Atom
  const [currentPageAtom, setCurrentPageAtom] = useState(1);
  const atomsPerPage = 6;
  const totalPagesAtom = Math.ceil(atoms.length / atomsPerPage);
  const paginatedAtoms = atoms.slice((currentPageAtom - 1) * atomsPerPage, currentPageAtom * atomsPerPage);

  // Fetch notes
  const fetchTrashNotes = useCallback(async () => {
    setLoadingNote(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      let userId = "";
      try {
        const tokenPayload = JSON.parse(atob(token.split(".")[1]));
        userId = tokenPayload.userId || tokenPayload.sub || "";
      } catch {
        userId = token;
      }
      const res = await axios.post(`${API_URL}/notes/trash`, { UserId: userId }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const notes = res.data?.data?.notes || [];
      const mapped = notes.map((note: { noteId: string; title: string; content: string; isArchived?: boolean; createdAt: string; tags?: string[] }) => ({
        id: note.noteId,
        title: note.title,
        preview: htmlToText(note.content),
        isArchived: note.isArchived ?? false,
        createdAt: note.createdAt,
        tags: note.tags
      }));
      setNotes(mapped);
    } catch {
      setNotes([]);
    } finally {
      setLoadingNote(false);
    }
  }, []);

  // Fetch atoms
  const fetchTrashAtoms = useCallback(async () => {
    setLoadingAtom(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      let userId = "";
      try {
        const tokenPayload = JSON.parse(atob(token.split(".")[1]));
        userId = tokenPayload.userId || tokenPayload.sub || "";
      } catch {
        userId = token;
      }
      console.log('RecycleBin userId:', userId);
      const res = await axios.post(`${API_URL}/atoms/trash`, { UserId: userId });
      console.log('RecycleBin atoms API full response:', res);
      const atomsRaw = res.data?.atoms || res.data?.data?.atoms || [];
      console.log('Atoms trash API response:', atomsRaw);
      const mapped = atomsRaw.map((atom: { atomId: string; title: string; content: string; isArchived?: boolean; isDeleted?: boolean; deletedAt?: string; createdAt: string; tags?: string[]; level?: string; importanceScore?: number; difficultyScore?: number; reviewCount?: number }) => ({
        id: atom.atomId,
        title: atom.title,
        content: atom.content,
        isArchived: atom.isArchived ?? false,
        isDeleted: atom.isDeleted ?? false,
        deletedAt: atom.deletedAt,
        createdAt: atom.createdAt,
        tags: atom.tags,
        level: atom.level,
        importanceScore: atom.importanceScore,
        difficultyScore: atom.difficultyScore,
        reviewCount: atom.reviewCount
      }));
      setAtoms(mapped);
    } catch {
      setAtoms([]);
    } finally {
      setLoadingAtom(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'note') fetchTrashNotes();
    else fetchTrashAtoms();
  }, [activeTab, fetchTrashNotes, fetchTrashAtoms]);

  // Khi bấm restore note, mở modal mới
  const handleRestoreNoteClick = (noteId: string) => {
    setPendingRestoreNoteIdForAtoms(noteId);
    setShowRestoreNoteWithAtomsModal(true);
  };

  // Hàm xử lý xác nhận restore note với danh sách atomId đã chọn
  const handleRestoreNoteWithAtoms = async (selectedAtomIds: string[]) => {
    if (!pendingRestoreNoteIdForAtoms) return;
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      let userId = '';
      try {
        const tokenPayload = JSON.parse(atob(token.split('.')[1]));
        userId = tokenPayload.userId || tokenPayload.sub || '';
      } catch {
        userId = token;
      }
      await axios.post(`${API_URL}/notes/restore-from-trash`, {
        NoteId: pendingRestoreNoteIdForAtoms,
        UserId: userId,
        AtomIds: selectedAtomIds // truyền danh sách atomId đã chọn
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotificationNote({ title: 'Restored', message: 'Note restored successfully!', type: 'success' });
      setNotes(prev => prev.filter(n => n.id !== pendingRestoreNoteIdForAtoms));
      setPendingRestoreNoteIdForAtoms(null);
      setShowRestoreNoteWithAtomsModal(false);
    } catch {
      setNotificationNote({ title: 'Error', message: 'Failed to restore note.', type: 'error' });
    }
  };

  // Restore atom
  const handleRestoreAtom = async (atomId: string) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      let userId = "";
      try {
        const tokenPayload = JSON.parse(atob(token.split(".")[1]));
        userId = tokenPayload.userId || tokenPayload.sub || "";
      } catch {
        userId = token;
      }
      await axios.post(`${API_URL}/atoms/restore-from-trash`, { AtomId: atomId, UserId: userId }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotificationAtom({ title: "Restored", message: "Atom restored successfully!", type: "success" });
      setAtoms(prev => prev.filter(a => a.id !== atomId));
    } catch {
      setNotificationAtom({ title: "Error", message: "Failed to restore atom.", type: "error" });
    }
  };
  // Delete note
  const handlePermanentDeleteNote = async (noteId: string) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      let userId = "";
      try {
        const tokenPayload = JSON.parse(atob(token.split(".")[1]));
        userId = tokenPayload.userId || tokenPayload.sub || "";
      } catch {
        userId = token;
      }
      await axios.delete(`${API_URL}/notes/permanent-delete`, {
        data: { NoteId: noteId, UserId: userId },
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotificationNote({ title: "Deleted", message: "Note permanently deleted!", type: "success" });
      setNotes(prev => prev.filter(n => n.id !== noteId));
    } catch {
      setNotificationNote({ title: "Error", message: "Failed to permanently delete note.", type: "error" });
    }
  };
  // Delete atom
  const handlePermanentDeleteAtom = async (atomId: string) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      let userId = "";
      try {
        const tokenPayload = JSON.parse(atob(token.split(".")[1]));
        userId = tokenPayload.userId || tokenPayload.sub || "";
      } catch {
        userId = token;
      }
      console.log("[FRONTEND] Permanent delete atom", { atomId, userId });
      await axios.delete(`${API_URL}/atoms/permanent-delete`, {
        data: { AtomId: atomId, UserId: userId },
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotificationAtom({ title: "Deleted", message: "Atom permanently deleted!", type: "success" });
      setAtoms(prev => prev.filter(a => a.id !== atomId));
    } catch {
      setNotificationAtom({ title: "Error", message: "Failed to permanently delete atom.", type: "error" });
    }
  };

  // AtomCard component
  const AtomCard = ({ atom }: { atom: Atom }) => {
    // Format ngày tạo
    const createdDate = atom.createdAt ? atom.createdAt.split('T')[0] : '';
    return (
      <div className="relative bg-white rounded-xl shadow p-6 mb-4 border border-[var(--border)]">
        <div className="flex items-center space-x-2 mb-2">
          {atom.tags && atom.tags.length > 0 && atom.tags.map((tag: string) => (
            <span key={tag} className="px-2 py-1 rounded bg-purple-50 text-purple-700 text-xs font-medium">{tag}</span>
          ))}
        </div>
        <h3 className="text-base font-semibold text-[var(--foreground)] mb-1 truncate">{atom.title}</h3>
        <p className="text-sm text-[var(--muted)] line-clamp-2">{htmlToText(atom.content)}</p>
        <div className="text-xs text-[var(--foreground-secondary)] mt-1 flex flex-wrap gap-x-4 gap-y-1">
          <span>Created: {createdDate}</span>
          {atom.level && <span>Level: {atom.level}</span>}
          {atom.importanceScore && <span>Importance: {atom.importanceScore}/5</span>}
          {atom.difficultyScore && <span>Difficulty: {atom.difficultyScore}/5</span>}
          {atom.reviewCount !== undefined && <span>Reviews: {atom.reviewCount}</span>}
        </div>
        <div className="absolute top-2 right-2 flex gap-1">
          <button
            onClick={() => { setPendingRestoreIdAtom(atom.id); setShowRestoreModalAtom(true); }}
            className="p-2 bg-transparent hover:bg-green-100 rounded-md transition-colors"
            title="Restore"
          >
            <RotateCcw className="w-4 h-4 text-[var(--muted)] hover:text-green-700 transition-colors" />
          </button>
          <button
            onClick={() => { setPendingDeleteIdAtom(atom.id); setShowDeleteModalAtom(true); }}
            className="p-2 bg-transparent hover:bg-red-100 rounded-md transition-colors"
            title="Delete Permanently"
          >
            <Trash2 className="w-4 h-4 text-[var(--muted)] hover:text-red-700 transition-colors" />
          </button>
        </div>
      </div>
    );
  };

  // Auto go to previous page if current page is empty after deletion
  useEffect(() => {
    if (paginatedNotes.length === 0 && currentPageNote > 1) {
      setCurrentPageNote(currentPageNote - 1);
    }
  }, [paginatedNotes, currentPageNote]);
  useEffect(() => {
    if (paginatedAtoms.length === 0 && currentPageAtom > 1) {
      setCurrentPageAtom(currentPageAtom - 1);
    }
  }, [paginatedAtoms, currentPageAtom]);

  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
      <Sidebar todayReviewCount={0} sidebarCollapsed={sidebarCollapsed} setSidebarCollapsed={setSidebarCollapsed} />
      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden transition-all duration-300 ease-in-out`}>
        <div className={`flex-1 overflow-y-auto p-6 ${!sidebarCollapsed ? 'max-w-7xl' : ''}`}>
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-3xl font-bold">Recycle Bin</h1>
            <div className="flex gap-2">
              <button
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'note' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--card)] text-[var(--foreground-secondary)]'}`}
                onClick={() => setActiveTab('note')}
              >
                Note
              </button>
              <button
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'atom' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--card)] text-[var(--foreground-secondary)]'}`}
                onClick={() => setActiveTab('atom')}
              >
                Atom
              </button>
            </div>
          </div>
          {/* Tab content */}
          {activeTab === 'note' ? (
            loadingNote ? (
              <div className="text-center py-20 text-[var(--muted)]">Loading notes...</div>
            ) : notes.length === 0 ? (
              <div className="text-center py-20 text-[var(--muted)]">No notes in recycle bin.</div>
            ) : (
              <div>
                <div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-10">
                    {paginatedNotes.map(note => (
                      <div key={note.id} className="relative">
                        <NoteCard
                          note={note}
                          onDelete={() => { setPendingDeleteIdNote(note.id); setShowDeleteModalNote(true); }}
                          onArchiveToggle={handleRestoreNoteClick}
                          onlyRecycleBin
                          onlyRecycleBinLargeAction
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )
          ) : (
            loadingAtom ? (
              <div className="text-center py-20 text-[var(--muted)]">Loading atoms...</div>
            ) : atoms.length === 0 ? (
              <div className="text-center py-20 text-[var(--muted)]">No atoms in recycle bin.</div>
            ) : (
              <div>
                <div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
                    {paginatedAtoms.map(atom => (
                      <AtomCard
                        key={atom.id}
                        atom={atom}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )
          )}
          {/* Notifications & Modals */}
          {activeTab === 'note' && notificationNote && (
            <Notification
              title={notificationNote.title}
              message={notificationNote.message}
              type={notificationNote.type}
              onClose={() => setNotificationNote(null)}
            />
          )}
          {activeTab === 'atom' && notificationAtom && (
            <Notification
              title={notificationAtom.title}
              message={notificationAtom.message}
              type={notificationAtom.type}
              onClose={() => setNotificationAtom(null)}
            />
          )}
          {activeTab === 'atom' && showRestoreModalAtom && pendingRestoreIdAtom && (
            <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
              {/* Notification lỗi khi restore atom */}
              {notificationAtom && notificationAtom.type === 'error' && (
                <div className="absolute top-8 left-1/2 -translate-x-1/2 z-50">
                  <Notification
                    title={notificationAtom.title}
                    message={notificationAtom.message}
                    type={notificationAtom.type}
                    onClose={() => setNotificationAtom(null)}
                  />
                </div>
              )}
              <DeleteConfirmationModal
                noteId={pendingRestoreIdAtom}
                onCancel={() => { setShowRestoreModalAtom(false); setPendingRestoreIdAtom(null); }}
                onConfirm={async () => {
                  await handleRestoreAtom(pendingRestoreIdAtom);
                  setShowRestoreModalAtom(false);
                  setPendingRestoreIdAtom(null);
                }}
                customTitle="Restore Atom"
                customMessage="Are you sure you want to restore this atom from the recycle bin?"
                confirmText="Restore"
                confirmColor="green"
              />
            </div>
          )}
          {activeTab === 'atom' && showDeleteModalAtom && pendingDeleteIdAtom && (
            <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
              {/* Notification lỗi khi xóa atom */}
              {notificationAtom && notificationAtom.type === 'error' && (
                <div className="absolute top-8 left-1/2 -translate-x-1/2 z-50">
                  <Notification
                    title={notificationAtom.title}
                    message={notificationAtom.message}
                    type={notificationAtom.type}
                    onClose={() => setNotificationAtom(null)}
                  />
                </div>
              )}
              <DeleteConfirmationModal
                noteId={pendingDeleteIdAtom}
                onCancel={() => { setShowDeleteModalAtom(false); setPendingDeleteIdAtom(null); }}
                onConfirm={async () => {
                  await handlePermanentDeleteAtom(pendingDeleteIdAtom);
                  setShowDeleteModalAtom(false);
                  setPendingDeleteIdAtom(null);
                }}
                customTitle="Delete Atom"
                customMessage="Are you sure you want to permanently delete this atom? This action cannot be undone."
                confirmText="Delete"
                confirmColor="red"
              />
            </div>
          )}
          {activeTab === 'note' && showDeleteModalNote && pendingDeleteIdNote && (
            <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
              {/* Notification lỗi khi xóa note */}
              {notificationNote && notificationNote.type === 'error' && (
                <div className="absolute top-8 left-1/2 -translate-x-1/2 z-50">
                  <Notification
                    title={notificationNote.title}
                    message={notificationNote.message}
                    type={notificationNote.type}
                    onClose={() => setNotificationNote(null)}
                  />
                </div>
              )}
              <DeleteConfirmationModal
                noteId={pendingDeleteIdNote}
                onCancel={() => { setShowDeleteModalNote(false); setPendingDeleteIdNote(null); }}
                onConfirm={async () => {
                  await handlePermanentDeleteNote(pendingDeleteIdNote);
                  setShowDeleteModalNote(false);
                  setPendingDeleteIdNote(null);
                }}
                customTitle="Delete Note"
                customMessage="Are you sure you want to permanently delete this note? This action cannot be undone."
                confirmText="Delete"
                confirmColor="red"
              />
            </div>
          )}
          {activeTab === 'note' && showRestoreNoteWithAtomsModal && pendingRestoreNoteIdForAtoms && (
            <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
              {/* Notification lỗi khi restore note */}
              {notificationNote && notificationNote.type === 'error' && (
                <div className="absolute top-8 left-1/2 -translate-x-1/2 z-50">
                  <Notification
                    title={notificationNote.title}
                    message={notificationNote.message}
                    type={notificationNote.type}
                    onClose={() => setNotificationNote(null)}
                  />
                </div>
              )}
              <RestoreNoteWithAtomsModal
                noteId={pendingRestoreNoteIdForAtoms}
                onCancel={() => { setShowRestoreNoteWithAtomsModal(false); setPendingRestoreNoteIdForAtoms(null); }}
                onConfirm={handleRestoreNoteWithAtoms}
              />
            </div>
          )}
        </div>
        {/* Fixed Pagination Controls at the bottom */}
        {(activeTab === 'note' && totalPagesNote >= 1) && (
          <div className="sticky bottom-0 left-0 w-full bg-[var(--background-secondary)] z-20 border-t border-[var(--border)] px-6 py-3 flex justify-center">
            <div className="max-w-7xl w-full">
              <PaginationControls
                currentPage={currentPageNote}
                totalPages={totalPagesNote}
                startIndex={(currentPageNote - 1) * notesPerPage}
                endIndex={currentPageNote * notesPerPage}
                totalAtoms={notes.length}
                onPageChange={setCurrentPageNote}
              />
            </div>
          </div>
        )}
        {(activeTab === 'atom' && totalPagesAtom >= 1) && (
          <div className="sticky bottom-0 left-0 w-full bg-[var(--background-secondary)] z-20 border-t border-[var(--border)] px-6 py-3 flex justify-center">
            <div className="max-w-7xl w-full">
              <PaginationControls
                currentPage={currentPageAtom}
                totalPages={totalPagesAtom}
                startIndex={(currentPageAtom - 1) * atomsPerPage}
                endIndex={currentPageAtom * atomsPerPage}
                totalAtoms={atoms.length}
                onPageChange={setCurrentPageAtom}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
} 