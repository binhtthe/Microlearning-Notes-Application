"use client";

import { useEffect, useState, useCallback } from 'react';
import axiosInstance from '@/API/axiosInstance';
import Sidebar from '@/components/Sidebar';
import NoteCard from '@/components/notes/NoteCard';
import Notification from '@/components/common/Notification';
import { ChevronLeft, ChevronRight, ArchiveRestore, Trash2 } from 'lucide-react';
import { UINotificationData } from '@/types/notification';

interface ApiNote {
    noteId: string;
    title: string;
    content: string;
    isArchived: boolean;
    createdAt: string;
    tags?: string[];
    atomCount?: number;
    wordCount?: number;
}

interface Note {
    id: string;
    title: string;
    preview: string;
    isArchived: boolean;
    createdAt: string;
    tags?: string[];
    atomCount?: number;
    wordCount?: number;
}

function htmlToText(html: string) {
    if (typeof window !== "undefined") {
        const div = document.createElement("div");
        div.innerHTML = html;
        return div.textContent || div.innerText || "";
    }
    return html.replace(/<[^>]+>/g, "");
}

export default function ArchiveNotesPage() {
    const [notes, setNotes] = useState<Note[]>([]);
    const [loading, setLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [notesPerPage] = useState(4);
    const [notification, setNotification] = useState<UINotificationData | null>(null);
    const [showRecoverConfirm, setShowRecoverConfirm] = useState(false);
    const [pendingRecoverNoteId, setPendingRecoverNoteId] = useState<string | null>(null);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [pendingDeleteNoteId, setPendingDeleteNoteId] = useState<string | null>(null);

    const fetchArchivedNotes = useCallback(async () => {
        setLoading(true);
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
            const res = await axiosInstance.post(`/notes/by-user`, {
                userId: userId,
                includeArchived: true
            });
            const notes = res.data?.data || [];
            if (!Array.isArray(notes)) return;
            const mapped = notes
                .filter((note: ApiNote) => note.isArchived)
                .map((note: ApiNote) => ({
                    id: note.noteId,
                    title: note.title,
                    preview: htmlToText(note.content),
                    isArchived: note.isArchived,
                    createdAt: note.createdAt,
                    tags: note.tags,
                    atomCount: note.atomCount !== undefined ? note.atomCount : undefined,
                    wordCount: note.wordCount !== undefined ? note.wordCount : (note.content ? htmlToText(note.content).split(/\s+/).filter(Boolean).length : undefined),
                }));
            setNotes(mapped);
        } catch {
            setNotes([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchArchivedNotes();
    }, [fetchArchivedNotes]);

    // Pagination logic
    const indexOfLastNote = currentPage * notesPerPage;
    const indexOfFirstNote = indexOfLastNote - notesPerPage;
    const currentNotes = notes.slice(indexOfFirstNote, indexOfLastNote);
    const totalPages = Math.ceil(notes.length / notesPerPage);
    const startIndex = (currentPage - 1) * notesPerPage;
    const endIndex = Math.min(startIndex + notesPerPage, notes.length);
    const totalNotes = notes.length;

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };
    const handlePreviousPage = () => {
        if (currentPage > 1) setCurrentPage(currentPage - 1);
    };
    const handleNextPage = () => {
        if (currentPage < totalPages) setCurrentPage(currentPage + 1);
    };

    const handleRecoverConfirm = async () => {
        if (!pendingRecoverNoteId) return;
        setShowRecoverConfirm(false);
        try {
            await axiosInstance.put(`/notes/${pendingRecoverNoteId}/archive`, { archive: false });
            setNotification({
                title: 'Recovered',
                message: 'Note and its atoms have been recovered.',
                type: 'success',
            });
            setNotes(prev => prev.filter(n => n.id !== pendingRecoverNoteId));
        } catch {
            setNotification({
                title: 'Failed',
                message: 'Failed to recover note.',
                type: 'error',
            });
        } finally {
            setPendingRecoverNoteId(null);
        }
    };

    // UnPin (Unarchive) logic
    const handleUnPin = async (noteId: string) => {
        try {
            await axiosInstance.put(`/notes/${noteId}/archive`, { archive: false });
            setNotification({
                title: 'Unarchived',
                message: 'Note has been unarchived.',
                type: 'success',
            });
            setNotes(prev => prev.filter(n => n.id !== noteId));
        } catch {
            setNotification({
                title: 'Failed',
                message: 'Failed to unarchive note.',
                type: 'error',
            });
        }
    };
    // Delete logic
    const handleDelete = async (noteId: string) => {
        setShowDeleteConfirm(false);
        try {
            await axiosInstance.delete(`/notes/permanent-delete`, { data: { NoteId: noteId } });
            setNotification({
                title: 'Deleted',
                message: 'Note has been permanently deleted.',
                type: 'success',
            });
            setNotes(prev => prev.filter(n => n.id !== noteId));
        } catch {
            setNotification({
                title: 'Failed',
                message: 'Failed to delete note.',
                type: 'error',
            });
        }
        setPendingDeleteNoteId(null);
    };

    return (
        <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
            <Sidebar sidebarCollapsed={sidebarCollapsed} setSidebarCollapsed={setSidebarCollapsed} />
            <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden transition-all duration-300 ease-in-out`}>
                <div className="flex-1 overflow-hidden p-6">
                    <div className="max-w-7xl mx-auto h-full flex flex-col">
                        <div className="flex items-center justify-between mb-6">
                            <h1 className="text-3xl font-bold">Archived Notes</h1>
                        </div>
                        <div className="flex-1 flex flex-col min-h-0">
                            {loading ? (
                                <div className="text-center py-20 text-[var(--muted)]">Loading notes...</div>
                            ) : currentNotes.length === 0 ? (
                                <div className="flex items-center justify-center py-12">
                                    <div className="text-center">
                                        <div className="text-[var(--foreground-secondary)] mb-4">
                                            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                            </svg>
                                        </div>
                                        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No Archived Notes</h3>
                                        <p className="text-[var(--foreground-secondary)]">No notes have been archived yet.</p>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex-1 min-h-0">
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 h-full overflow-y-auto" style={{ maxHeight: '100%' }}>
                                        {currentNotes.map((note) => (
                                            <div key={note.id} className="relative group">
                                                <NoteCard note={note} onDelete={() => { }} onArchiveToggle={() => { }} onlyArchivePage />
                                                <div className="absolute top-4 right-4 flex gap-2 opacity-100 group-hover:opacity-100 transition-opacity">
                                                    <button
                                                        className="p-2 bg-transparent hover:bg-green-100 rounded-md transition-colors"
                                                        title="UnArchive"
                                                        onClick={() => handleUnPin(note.id)}
                                                    >
                                                        <ArchiveRestore className="w-4 h-4 text-[var(--muted)] hover:text-green-700 transition-colors" />
                                                    </button>
                                                    <button
                                                        className="p-2 bg-transparent hover:bg-red-100 rounded-md transition-colors"
                                                        title="Delete"
                                                        onClick={() => { setPendingDeleteNoteId(note.id); setShowDeleteConfirm(true); }}
                                                    >
                                                        <Trash2 className="w-4 h-4 text-[var(--muted)] hover:text-red-700 transition-colors" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {totalNotes > 0 && (
                                <div className="flex items-center justify-between mt-2.5">
                                    <div className="text-sm text-[var(--foreground-secondary)]">
                                        Showing {startIndex + 1}-{endIndex} of {totalNotes} notes
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <button
                                            onClick={handlePreviousPage}
                                            disabled={currentPage === 1}
                                            className={`px-3 py-1 text-sm rounded-md border border-[var(--border)] transition-colors ${currentPage === 1
                                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                                                }`}
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                        </button>
                                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                                            <button
                                                key={pageNum}
                                                onClick={() => handlePageChange(pageNum)}
                                                className={`px-3 py-1 text-sm rounded-md border border-[var(--border)] transition-colors ${currentPage === pageNum
                                                    ? 'bg-[var(--primary)] text-white'
                                                    : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)]'
                                                    }`}
                                            >
                                                {pageNum}
                                            </button>
                                        ))}
                                        <button
                                            onClick={handleNextPage}
                                            disabled={currentPage === totalPages}
                                            className={`px-3 py-1 text-sm rounded-md border border-[var(--border)] transition-colors ${currentPage === totalPages
                                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                                                }`}
                                        >
                                            <ChevronRight className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                        {/* Recover confirm modal */}
                        {showRecoverConfirm && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
                                <div className="bg-white rounded-lg p-6 shadow-lg max-w-sm w-full">
                                    <h2 className="text-lg font-semibold mb-4">Recover Note</h2>
                                    <p className="mb-6">All the atoms attached to this note will also be recovered. Are you sure?</p>
                                    <div className="flex justify-end gap-2">
                                        <button
                                            className="px-4 py-2 rounded-lg border border-gray-300 text-gray-600 bg-white hover:bg-gray-100 font-medium"
                                            onClick={() => setShowRecoverConfirm(false)}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            className="px-4 py-2 rounded-lg bg-green-500 text-white font-semibold hover:bg-green-600"
                                            onClick={handleRecoverConfirm}
                                        >
                                            Recover
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                        {/* Delete confirm modal */}
                        {showDeleteConfirm && pendingDeleteNoteId && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
                                <div className="bg-white rounded-lg p-6 shadow-lg max-w-sm w-full">
                                    <h2 className="text-lg font-semibold mb-4">Delete Note</h2>
                                    <p className="mb-6">This note will be permanently deleted. This action cannot be undone. Are you sure?</p>
                                    <div className="flex justify-end gap-2">
                                        <button
                                            className="px-4 py-2 rounded-lg border border-gray-300 text-gray-600 bg-white hover:bg-gray-100 font-medium"
                                            onClick={() => setShowDeleteConfirm(false)}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            className="px-4 py-2 rounded-lg bg-red-500 text-white font-semibold hover:bg-red-600"
                                            onClick={() => handleDelete(pendingDeleteNoteId)}
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                        {/* Notification */}
                        {notification && (
                            <Notification
                                title={notification.title}
                                message={notification.message}
                                type={notification.type}
                                onClose={() => setNotification(null)}
                            />
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
