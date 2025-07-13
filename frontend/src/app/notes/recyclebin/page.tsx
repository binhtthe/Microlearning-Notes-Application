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
  const [showRestoreAtomsModal, setShowRestoreAtomsModal] = useState(false);
  const [pendingRestoreNoteId, setPendingRestoreNoteId] = useState<string | null>(null);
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

  // Restore note
  const handleRestoreNoteClick = (noteId: string) => {
    setPendingRestoreNoteId(noteId);
    setShowRestoreAtomsModal(true);
  };

  // Hàm gọi API restore note với lựa chọn restoreAtoms
  const handleRestoreNoteWithAtomsChoice = async (restoreAtoms: boolean) => {
    if (!pendingRestoreNoteId) return;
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
      await axios.post(`${API_URL}/notes/restore-from-trash`, { NoteId: pendingRestoreNoteId, UserId: userId, RestoreAtoms: restoreAtoms }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotificationNote({ title: "Restored", message: "Note restored successfully!", type: "success" });
      setNotes(prev => prev.filter(n => n.id !== pendingRestoreNoteId));
      setPendingRestoreNoteId(null);
      setShowRestoreAtomsModal(false);
    } catch {
      setNotificationNote({ title: "Error", message: "Failed to restore note.", type: "error" });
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
        <div className="text-xs text-[var(--foreground-secondary)] mt-1">
          <span>Created: {createdDate}</span>
          {atom.level && <span>Level: {atom.level}</span>}
          {atom.importanceScore && <span>Importance: {atom.importanceScore}/5</span>}
          {atom.difficultyScore && <span>Difficulty: {atom.difficultyScore}/5</span>}
          {atom.reviewCount !== undefined && <span>Reviews: {atom.reviewCount}</span>}
        </div>
        <div className="absolute top-2 right-2 flex gap-2">
          <button
            onClick={() => { setPendingRestoreIdAtom(atom.id); setShowRestoreModalAtom(true); }}
            className="p-2 bg-green-100 hover:bg-green-200 rounded-md"
            title="Restore"
          >
            <RotateCcw className="w-4 h-4 text-green-700" />
          </button>
          <button
            onClick={() => { setPendingDeleteIdAtom(atom.id); setShowDeleteModalAtom(true); }}
            className="p-2 bg-red-100 hover:bg-red-200 rounded-md"
            title="Delete Permanently"
          >
            <Trash2 className="w-4 h-4 text-red-700" />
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
                          onArchiveToggle={() => handleRestoreNoteClick(note.id)}
                          onlyRecycleBin
                          onlyRecycleBinLargeAction
                        />
                      </div>
                    ))}
                  </div>
                </div>
                {totalPagesNote >= 1 && (
                  <PaginationControls
                    currentPage={currentPageNote}
                    totalPages={totalPagesNote}
                    startIndex={(currentPageNote - 1) * notesPerPage}
                    endIndex={currentPageNote * notesPerPage}
                    totalAtoms={notes.length}
                    onPageChange={setCurrentPageNote}
                  />
                )}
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
                {totalPagesAtom >= 1 && (
                  <PaginationControls
                    currentPage={currentPageAtom}
                    totalPages={totalPagesAtom}
                    startIndex={(currentPageAtom - 1) * atomsPerPage}
                    endIndex={currentPageAtom * atomsPerPage}
                    totalAtoms={atoms.length}
                    onPageChange={setCurrentPageAtom}
                  />
                )}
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
          {activeTab === 'note' && showRestoreAtomsModal && pendingRestoreNoteId && (
            <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
              <div className="bg-white p-8 rounded-2xl shadow-2xl w-96 max-w-[90vw] flex flex-col items-center animate-fadeIn">
                <h3 className="text-lg font-semibold mb-4 text-yellow-700 flex items-center gap-2">
                  <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" className="text-yellow-500"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l2 2"/></svg>
                  Restore Note
                </h3>
                <p className="text-sm text-gray-700 mb-6 text-center">
                  Do you want to restore all atoms belonging to this note?
                </p>
                <div className="flex flex-col gap-2 w-full">
                  <button
                    onClick={() => handleRestoreNoteWithAtomsChoice(true)}
                    className="px-4 py-2 text-sm text-white rounded-md transition-colors shadow-md bg-green-600 hover:bg-green-700"
                  >
                    Yes, restore all atoms
                  </button>
                  <button
                    onClick={() => handleRestoreNoteWithAtomsChoice(false)}
                    className="px-4 py-2 text-sm text-white rounded-md transition-colors shadow-md bg-yellow-500 hover:bg-yellow-600"
                  >
                    No, only restore the note
                  </button>
                  <button
                    onClick={() => { setShowRestoreAtomsModal(false); setPendingRestoreNoteId(null); }}
                    className="px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors mt-2"
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <style jsx global>{`
                @keyframes fadeIn {
                  from { opacity: 0; transform: translateY(20px); }
                  to { opacity: 1; transform: none; }
                }
                .animate-fadeIn { animation: fadeIn 0.25s ease; }
                @keyframes fadeInOverlay {
                  from { opacity: 0; }
                  to { opacity: 1; }
                }
                .animate-fadeInOverlay { animation: fadeInOverlay 0.25s ease; }
              `}</style>
            </div>
          )}
          {activeTab === 'atom' && showRestoreModalAtom && pendingRestoreIdAtom && (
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
          )}
          {activeTab === 'atom' && showDeleteModalAtom && pendingDeleteIdAtom && (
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
          )}
          {activeTab === 'note' && showDeleteModalNote && pendingDeleteIdNote && (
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
          )}
        </div>
      </main>
    </div>
  );
} 