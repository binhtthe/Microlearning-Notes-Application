'use client';


import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { API_URL } from '@/API/URIB';
import Link from 'next/link';
import { FilePlus, Search } from 'lucide-react';
import NoteCard from '@/components/notes/NoteCard';
import Notification from '@/components/common/Notification';
import ArchiveNoteModal from '@/components/notes/ArchiveNoteModal';
import { toast } from 'react-toastify';
import Sidebar from '@/components/Sidebar'
import { NotificationData } from '@/types/notification';
import React from 'react';


interface ApiNote {
  noteId: string;
  title: string;
  content: string;
  isArchived: boolean;
  createdAt: string;
  tags?: string[];
}


interface Note {
  id: string;
  title: string;
  preview: string;
  isArchived: boolean;
  createdAt: string;
  tags?: string[];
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


export default function NotesListPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [filteredNotes, setFilteredNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [tags, setTags] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [notesPerPage] = useState(4);
  const [selectedNoteIdToArchive, setSelectedNoteIdToArchive] = useState<string | null>(null);
  const [notification, setNotification] = useState<NotificationData | null>(null);
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [showDeleteAtomsModal, setShowDeleteAtomsModal] = useState(false);
  const [pendingDeleteNoteId, setPendingDeleteNoteId] = useState<string | null>(null);
  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.warn('No token found');
        return;
      }

      // Extract userId from token
      let userId = '';
      try {
        const tokenPayload = JSON.parse(atob(token.split('.')[1]));
        userId = tokenPayload.userId || tokenPayload.sub || '';
      } catch {
        console.warn('Could not extract userId from token, using token as userId');
        userId = token;
      }
 
      if (!userId) {
        console.warn('No userId found in token');
        return;
      }
 
      const res = await axios.post(`${API_URL}/notes/by-user`, {
        userId: userId,
        includeArchived: false
      }, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
 
      // The backend returns data directly as an array, not nested in a Notes property
      const notes = res.data?.data || [];
 
      if (!Array.isArray(notes)) {
        console.error('Unexpected response format:', res.data);
        return;
      }
 
      const mapped = notes.map((note: ApiNote) => ({
        id: note.noteId,
        title: note.title,
        preview: htmlToText(note.content),
        isArchived: note.isArchived,
        createdAt: note.createdAt,
        tags: note.tags
      }));
 
      const sorted = mapped.sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
 
      setNotes(sorted);
      setFilteredNotes(sorted);
      extractTags(sorted);
    } catch (error) {
      console.error('Failed to fetch notes', error);
      toast.error('Failed to fetch notes');
    } finally {
      setLoading(false);
    }
  }, []);

  // New function to fetch notes with tag filter
  const fetchNotesWithTagFilter = useCallback(async (tag: string) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.warn('No token found');
        return;
      }

      // Extract userId from token
      let userId = '';
      try {
        const tokenPayload = JSON.parse(atob(token.split('.')[1]));
        userId = tokenPayload.userId || tokenPayload.sub || '';
      } catch {
        console.warn('Could not extract userId from token, using token as userId');
        userId = token;
      }
 
      if (!userId) {
        console.warn('No userId found in token');
        return;
      }
 
      const res = await axios.post(`${API_URL}/notes/by-user`, {
        userId: userId,
        includeArchived: false,
        tag: tag // Add tag filter to backend request
      }, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
 
      // The backend returns data directly as an array, not nested in a Notes property
      const notes = res.data?.data || [];
 
      if (!Array.isArray(notes)) {
        console.error('Unexpected response format:', res.data);
        return;
      }
 
      const mapped = notes.map((note: ApiNote) => ({
        id: note.noteId,
        title: note.title,
        preview: htmlToText(note.content),
        isArchived: note.isArchived,
        createdAt: note.createdAt,
        tags: note.tags
      }));
 
      const sorted = mapped.sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
 
      setFilteredNotes(sorted);
      // Keep the original tags list - don't extract from filtered results
      // The dropdown should always show all available tags
    } catch (error) {
      console.error('Failed to fetch notes with tag filter', error);
      toast.error('Failed to fetch notes with tag filter');
    } finally {
      setLoading(false);
    }
  }, []);


  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);


  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout);
      }
    };
  }, [searchTimeout]);


  const extractTags = (notes: Note[]) => {
    const tagSet = new Set<string>();
    notes.forEach((note) => {
      note.tags?.forEach((tag) => tagSet.add(tag));
    });
    setTags(Array.from(tagSet));
  };


  const handleArchiveToggle = (noteId: string) => {
    setSelectedNoteIdToArchive(noteId);
  };


  const handleArchiveConfirm = () => {
    setSelectedNoteIdToArchive(null);
    fetchNotes();
  };


  const confirmDeleteNote = (noteId: string) => {
    setPendingDeleteNoteId(noteId);
    setShowDeleteAtomsModal(true);
  };


  const handleDeleteWithAtomsChoice = async (deleteAtoms: boolean) => {
    if (!pendingDeleteNoteId) return;
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.warn('No token found');
        return;
      }
      let userId = '';
      try {
        const tokenPayload = JSON.parse(atob(token.split('.')[1]));
        userId = tokenPayload.userId || tokenPayload.sub || '';
      } catch {
        userId = token;
      }
      await axios.post(`${API_URL}/notes/soft-delete`, {
        NoteId: pendingDeleteNoteId,
        UserId: userId,
        DeleteAtoms: deleteAtoms
      }, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setNotification({
        title: 'Moved to Recycle Bin',
        message: 'The note has been moved to the recycle bin successfully!',
        type: 'success'
      });
      setNotes(prevNotes =>
        prevNotes.filter(note => note.id !== pendingDeleteNoteId)
      );
      setFilteredNotes(prevNotes =>
        prevNotes.filter(note => note.id !== pendingDeleteNoteId)
      );
      setPendingDeleteNoteId(null);
      setShowDeleteAtomsModal(false);
    } catch (error) {
      console.error('Error moving note to recycle bin', error);
      toast.error('Failed to move note to recycle bin');
    }
  };


  const handleSearch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value;
    setSearchTerm(term);
   
    // Clear existing timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }
   
    // Reset to page 1 when searching
    setCurrentPage(1);
   
    if (!term) {
      // If search term is empty, fetch all notes immediately
      fetchNotes();
      return;
    }

    // Debounce search requests - wait 500ms after user stops typing
    const timeout = setTimeout(async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          console.warn('No token found');
          return;
        }

        // Extract userId from token (assuming token contains userId)
        let userId = '';
        try {
          const tokenPayload = JSON.parse(atob(token.split('.')[1]));
          userId = tokenPayload.userId || tokenPayload.sub || '';
        } catch {
          console.warn('Could not extract userId from token, using token as userId');
          userId = token;
        }

        // Helper function to call search API with a given searchType
        const searchWithType = async (searchType: string) => {
          const response = await axios.get(`${API_URL}/notes/search`, {
            params: {
              query: term,
              userId: userId,
              searchType: searchType,
              page: 1, // Always search from page 1
              pageSize: 100, // Get more results to handle pagination
              includeArchived: false
            },
            headers: {
              Authorization: `Bearer ${token}`
            }
          });
          return response.data?.data?.notes || [];
        };

        // 1. Try basic search
        let searchResults = await searchWithType('basic');
        if (!searchResults || searchResults.length === 0) {
          // 2. Try fulltext search
          searchResults = await searchWithType('fulltext');
        }
        if (!searchResults || searchResults.length === 0) {
          // 3. Try phonetic search
          searchResults = await searchWithType('phonetic');
        }

        const mapped = searchResults.map((note: ApiNote) => ({
          id: note.noteId,
          title: note.title,
          preview: htmlToText(note.content),
          isArchived: note.isArchived,
          createdAt: note.createdAt,
          tags: note.tags
        }));
        setFilteredNotes(mapped);
      } catch (error: unknown) {
        console.error('Failed to search notes', error);
        // Handle specific error cases
        if (error && typeof error === 'object' && 'response' in error) {
          const axiosError = error as { response?: { status?: number } };
          if (axiosError.response?.status === 503) {
            toast.error('Search service is temporarily unavailable. Please try again later.');
          } else if (axiosError.response?.status === 404) {
            toast.error('Search endpoint not found. Please contact support.');
          } else {
            toast.error('Failed to search notes. Please try again.');
          }
        } else {
          toast.error('Failed to search notes. Please try again.');
        }
        // Fallback to local search if API fails
        const localResults = notes.filter(note =>
          note.title.toLowerCase().includes(term.toLowerCase()) ||
          note.preview.toLowerCase().includes(term.toLowerCase())
        );
        setFilteredNotes(localResults);
      } finally {
        setLoading(false);
      }
    }, 500); // 500ms debounce

    setSearchTimeout(timeout);
  };


  // Tag filter handler (dropdown style) - now calls backend
  const handleTagFilterDropdown = (tag: string) => {
    setSelectedTag(tag);
    setCurrentPage(1);
    if (tag === 'All') {
      fetchNotes(); // Fetch all notes
    } else {
      fetchNotesWithTagFilter(tag); // Fetch notes filtered by tag from backend
    }
  };


  const indexOfLastNote = currentPage * notesPerPage;
  const indexOfFirstNote = indexOfLastNote - notesPerPage;
  const currentNotes = filteredNotes.slice(indexOfFirstNote, indexOfLastNote);
  const totalPages = Math.ceil(filteredNotes.length / notesPerPage);




  return (
  <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
    {/* Sidebar */}
    <Sidebar
      todayReviewCount={0}
      sidebarCollapsed={sidebarCollapsed}
      setSidebarCollapsed={setSidebarCollapsed}
    />

    {/* Main content */}
    <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden transition-all duration-300 ease-in-out`}>
      <div className="flex-1 overflow-hidden p-6">
        <div className="max-w-7xl mx-auto h-full flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-3xl font-bold">View Notes</h1>
            <Link href="/notes/create">
              <button className="flex items-center bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors space-x-2">
                <FilePlus className="w-4 h-4" />
                <span>New Note</span>
              </button>
            </Link>
          </div>
          {/* Search + Tags */}
          <div className="mb-6 flex flex-col gap-4">
            <div className="relative w-full">
              <input
                type="text"
                value={searchTerm}
                onChange={handleSearch}
                placeholder="Search notes..."
                className="w-full border border-[var(--border)] bg-[var(--card)] rounded-lg py-2 px-4 text-sm text-[var(--foreground)] focus:outline-none"
              />
              <Search className="w-4 h-4 absolute right-3 top-2.5 text-[var(--muted)]" />
            </div>
            {/* Tag filter dropdown giống atoms/all */}
            {tags.length > 0 && (
              <div className="flex flex-row items-center gap-2">
                <label htmlFor="tag-filter" className="text-sm font-medium text-[var(--foreground-secondary)]">Filter by tag:</label>
                <select
                  id="tag-filter"
                  className="w-40 border border-[var(--border)] bg-[var(--card)] rounded-lg py-2 px-3 text-sm text-[var(--foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]/50 focus:border-transparent"
                  value={selectedTag}
                  onChange={e => handleTagFilterDropdown(e.target.value)}
                >
                  <option value="All">All</option>
                  {tags.map(tag => (
                    <option key={tag} value={tag}>{tag}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {/* Notes list + Pagination */}
          <div className="flex-1 flex flex-col min-h-0">
            {loading ? (
              <div className="text-center py-20 text-[var(--muted)]">Loading notes...</div>
            ) : currentNotes.length === 0 ? (
              <div className="text-center py-20 text-[var(--muted)]">No notes found.</div>
            ) : (
              <div className="flex-1 min-h-0">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 h-full overflow-y-auto" style={{maxHeight: '100%'}}>
                  {currentNotes.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      onDelete={confirmDeleteNote}
                      onArchiveToggle={handleArchiveToggle}
                    />
                  ))}
                </div>
              </div>
            )}
            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center mt-8 space-x-2">
                {Array.from({ length: totalPages }, (_, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentPage(index + 1)}
                    className={`px-3 py-1 text-sm rounded-md border border-[var(--border)] transition-colors ${
                      currentPage === index + 1
                        ? 'bg-[var(--primary)] text-white'
                        : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)]'
                    }`}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Modals */}
          {selectedNoteIdToArchive && (
            <ArchiveNoteModal
              noteId={selectedNoteIdToArchive}
              onCancel={() => setSelectedNoteIdToArchive(null)}
              onConfirm={handleArchiveConfirm}
              setNotification={setNotification}
            />
          )}

          {/* Modal xác nhận xóa atom */}
          {showDeleteAtomsModal && (
            <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
              <div className="bg-white p-8 rounded-2xl shadow-2xl w-96 max-w-[90vw] flex flex-col items-center animate-fadeIn">
                <h3 className="text-lg font-semibold mb-4 text-yellow-700 flex items-center gap-2">
                  <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" className="text-yellow-500"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l2 2"/></svg>
                  Delete Note
                </h3>
                <p className="text-sm text-gray-700 mb-6 text-center">
                  Do you want to move all atoms belonging to this note to the recycle bin?
                </p>
                <div className="flex flex-col gap-2 w-full">
                  <button
                    onClick={() => handleDeleteWithAtomsChoice(true)}
                    className="px-4 py-2 text-sm text-white rounded-md transition-colors shadow-md bg-red-600 hover:bg-red-700"
                  >
                    Yes, move all atoms to recycle bin
                  </button>
                  <button
                    onClick={() => handleDeleteWithAtomsChoice(false)}
                    className="px-4 py-2 text-sm text-white rounded-md transition-colors shadow-md bg-yellow-500 hover:bg-yellow-600"
                  >
                    No, only move the note
                  </button>
                  <button
                    onClick={() => { setShowDeleteAtomsModal(false); setPendingDeleteNoteId(null); }}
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



