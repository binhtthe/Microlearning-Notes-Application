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

interface Note {
  id: string;
  title: string;
  preview: string;
  isArchived: boolean;
  createdAt: string;
  tags?: string[];
}

export default function RecycleBinPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<NotificationData | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [pendingRestoreId, setPendingRestoreId] = useState<string | null>(null);

  const fetchTrashNotes = useCallback(async () => {
    setLoading(true);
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
      const mapped = notes.map((note: {
        noteId: string;
        title: string;
        content: string;
        isArchived?: boolean;
        createdAt: string;
        tags?: string[];
      }) => ({
        id: note.noteId,
        title: note.title,
        preview: note.content,
        isArchived: note.isArchived ?? false,
        createdAt: note.createdAt,
        tags: note.tags
      }));
      setNotes(mapped);
    } catch {
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTrashNotes();
  }, [fetchTrashNotes]);

  // Restore note from trash
  const handleRestore = async (noteId: string) => {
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
      await axios.post(`${API_URL}/notes/restore-from-trash`, { NoteId: noteId, UserId: userId }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotification({ title: "Restored", message: "Note restored successfully!", type: "success" });
      setNotes(prev => prev.filter(n => n.id !== noteId));
    } catch {
      setNotification({ title: "Error", message: "Failed to restore note.", type: "error" });
    }
  };

  // Permanently delete note
  const handlePermanentDelete = async (noteId: string) => {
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
      setNotification({ title: "Deleted", message: "Note permanently deleted!", type: "success" });
      setNotes(prev => prev.filter(n => n.id !== noteId));
    } catch {
      setNotification({ title: "Error", message: "Failed to permanently delete note.", type: "error" });
    }
  };

  return (
    <div className="flex h-screen">
      <Sidebar todayReviewCount={0} sidebarCollapsed={sidebarCollapsed} setSidebarCollapsed={setSidebarCollapsed} />
      <div className="flex-1 overflow-y-auto p-6 transition-all duration-300">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-3xl font-bold">Recycle Bin</h1>
          </div>
          {loading ? (
            <div className="text-center py-20 text-[var(--muted)]">Loading notes...</div>
          ) : notes.length === 0 ? (
            <div className="text-center py-20 text-[var(--muted)]">No notes in recycle bin.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-10">
              {notes.map(note => (
                <div key={note.id} className="relative">
                  <NoteCard
                    note={note}
                    onDelete={handlePermanentDelete}
                    onArchiveToggle={handleRestore}
                  />
                  <div className="absolute top-2 right-2 flex gap-2">
                    <button
                      onClick={() => { setPendingRestoreId(note.id); setShowRestoreModal(true); }}
                      className="p-2 bg-green-100 hover:bg-green-200 rounded-md"
                      title="Restore"
                    >
                      <RotateCcw className="w-4 h-4 text-green-700" />
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(note.id)}
                      className="p-2 bg-red-100 hover:bg-red-200 rounded-md"
                      title="Delete Permanently"
                    >
                      <Trash2 className="w-4 h-4 text-red-700" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {notification && (
            <Notification
              title={notification.title}
              message={notification.message}
              type={notification.type}
              onClose={() => setNotification(null)}
            />
          )}
          {showRestoreModal && pendingRestoreId && (
            <DeleteConfirmationModal
              noteId={pendingRestoreId}
              onCancel={() => { setShowRestoreModal(false); setPendingRestoreId(null); }}
              onConfirm={async () => {
                await handleRestore(pendingRestoreId);
                setShowRestoreModal(false);
                setPendingRestoreId(null);
              }}
              customTitle="Restore Note"
              customMessage="Are you sure you want to restore this note from the recycle bin?"
              confirmText="Restore"
              confirmColor="green"
            />
          )}
        </div>
      </div>
    </div>
  );
} 