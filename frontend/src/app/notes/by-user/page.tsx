'use client';

import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { API_URL } from '@/API/URIB';
import Link from 'next/link';
import { FilePlus, Search } from 'lucide-react';
import NoteCard from '@/components/notes/NoteCard';
import TagBadge from '@/components/notes/TagBadge';
import Notification from '@/components/common/Notification';
import DeleteConfirmationModal from '@/components/notes/DeleteConfirmationModal';
import ArchiveNoteModal from '@/components/notes/ArchiveNoteModal';
import { toast } from 'react-toastify';
import DashboardLayout from '@/components/DashboardLayout';
import { decodeJWT } from '@/utils/auth';
import { NotificationData } from '@/types/notification';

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
//test

export default function NotesListPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [filteredNotes, setFilteredNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [notesPerPage] = useState(4);
  const [selectedNoteIdToDelete, setSelectedNoteIdToDelete] = useState<string | null>(null);
  const [selectedNoteIdToArchive, setSelectedNoteIdToArchive] = useState<string | null>(null);
  const [notification, setNotification] = useState<NotificationData | null>(null);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.warn('No token found');
        return;
      }
  
      const decoded = decodeJWT(token);
      const userId = decoded?.sub || decoded?.userId || decoded?.user_id;
  
      if (!userId) {
        console.warn('No userId found in token');
        return;
      }
  
      const res = await axios.get(`${API_URL}/notes/by-user`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-user-id': userId
        }
      });
  
      const notes = res.data?.data;

      if (!Array.isArray(notes)) {
        console.error('Unexpected response format:', res.data);
        return;
      }
  
      const mapped = notes.map((note: ApiNote) => ({
        id: note.noteId,
        title: note.title,
        preview: note.content,
        isArchived: note.isArchived,
        createdAt: note.createdAt,
        tags: note.tags ?? []
      }));
  
      const sorted = mapped.sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  
      setNotes(sorted);
      setFilteredNotes(sorted);
      extractTags(sorted);
    } catch (error) {
      console.error('Failed to fetch notes', error);
    } finally {
      setLoading(false);
    }
  }, []);


  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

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
    setSelectedNoteIdToDelete(noteId);
  };
//   const handleUpdate = async (noteId: string, updatedNoteData: UpdateNoteRequest) => {
//   try {
//     const token = localStorage.getItem("token");
//     if (!token) {
//       console.warn("No token found");
//       return;
//     }

//     const decoded = decodeJWT(token);
//     const userId = decoded?.sub || decoded?.userId || decoded?.user_id;
//     if (!userId) {
//       console.warn("No userId found in token");
//       return;
//     }

//     await axios.put(`${API_URL}/notes/${noteId}`, updatedNoteData, {
//       headers: {
//         Authorization: `Bearer ${token}`,
//         'x-user-id': userId
//       }
//     });

//     setNotes(prevNotes =>
//       prevNotes.map(note =>
//         note.id === noteId
//           ? { ...note, ...updatedNoteData }
//           : note
//       )
//     );

//     setFilteredNotes(prevNotes =>
//       prevNotes.map(note =>
//         note.id === noteId
//           ? { ...note, ...updatedNoteData }
//           : note
//       )
//     );

//     toast.success("Note updated successfully!");
//   } catch (error) {
//     console.error("Error updating note", error);
//     toast.error("Failed to update note");
//   }
// };


  const handleDelete = async (noteId: string) => {
  console.log("Attempting to delete note:", noteId);
  try {
    // Optimistic update local state trước
    setNotes(prevNotes => prevNotes.filter(note => note.id !== noteId));
    setFilteredNotes(prevNotes => prevNotes.filter(note => note.id !== noteId));

    const token = localStorage.getItem("token");
    if (!token) {
      console.warn("No token found");
      return;
    }

    const decoded = decodeJWT(token);
    const userId = decoded?.sub || decoded?.userId || decoded?.user_id;
    if (!userId) {
      console.warn("No userId found in token");
      return;
    }

    await axios.delete(`${API_URL}/notes/${noteId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'x-user-id': userId
      }
    });

    // toast.success("Note deleted successfully!");
    setNotification({
      title: 'Note Deleted 🗑️',
      message: 'The note has been successfully removed from your collection.',
      type: 'success'
    });
    setSelectedNoteIdToDelete(null);
  } catch (error) {
    console.error("Error deleting note", error);
    toast.error("Failed to delete note");
    // Optional: rollback state nếu cần
    fetchNotes(); 
  }
};


  const handleSearch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value;
    setSearchTerm(term);
    
    if (!term) {
      // If search term is empty, fetch all notes
      fetchNotes();
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.warn('No token found');
        return;
      }

      const response = await axios.get(`${API_URL}/notes/search`, {
        params: {
          query: term,
          searchType: 'fulltext',
          page: currentPage,
          pageSize: notesPerPage,
          includeArchived: false
        },
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const searchResults = response.data?.Data?.Notes || [];
      const mapped = searchResults.map((note: ApiNote) => ({
        id: note.NoteId,
        title: note.Title,
        preview: note.Content,
        isArchived: note.IsArchived,
        createdAt: note.CreatedAt,
        tags: note.Tags
      }));

      setFilteredNotes(mapped);
    } catch (error) {
      console.error('Failed to search notes', error);
      toast.error('Failed to search notes');
    } finally {
      setLoading(false);
    }
  };

  const handleTagFilter = (tag: string) => {
    setSelectedTag(tag === selectedTag ? '' : tag);
    filterNotes(searchTerm, tag === selectedTag ? '' : tag);
    setCurrentPage(1);
  };

  const filterNotes = (term: string, tag: string) => {
    const filtered = notes.filter(note => {
      const matchText =
        note.title.toLowerCase().includes(term.toLowerCase()) ||
        note.preview.toLowerCase().includes(term.toLowerCase());
      const matchTag = tag ? note.tags?.includes(tag) : true;
      return matchText && matchTag;
    });
    setFilteredNotes(filtered);
  };

  const indexOfLastNote = currentPage * notesPerPage;
  const indexOfFirstNote = indexOfLastNote - notesPerPage;
  const currentNotes = filteredNotes.slice(indexOfFirstNote, indexOfLastNote);
  const totalPages = Math.ceil(filteredNotes.length / notesPerPage);

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold">View Notes</h1>
          <Link href="/notes/create">
            <button className="flex items-center bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors space-x-2">
              <FilePlus className="w-4 h-4" />
              <span>New Note</span>
            </button>
          </Link>
        </div>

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

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <TagBadge
                  key={tag}
                  tag={tag}
                  selected={selectedTag === tag}
                  onClick={() => handleTagFilter(tag)}
                />
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="text-center py-20 text-[var(--muted)]">Loading notes...</div>
        ) : currentNotes.length === 0 ? (
          <div className="text-center py-20 text-[var(--muted)]">No notes found.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-10">
            {currentNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onDelete={confirmDeleteNote}
                onArchiveToggle={handleArchiveToggle}
              />
            ))}
          </div>
        )}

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

        {selectedNoteIdToDelete && (
          <DeleteConfirmationModal
            noteId={selectedNoteIdToDelete}
            onCancel={() => setSelectedNoteIdToDelete(null)}
            onConfirm={handleDelete}
          />
        )}

        {selectedNoteIdToArchive && (
          <ArchiveNoteModal
            noteId={selectedNoteIdToArchive}
            onCancel={() => setSelectedNoteIdToArchive(null)}
            onConfirm={handleArchiveConfirm}
            setNotification={setNotification}
          />
        )}
        {notification && (
          <Notification
            title={notification.title}
            message={notification.message}
            type={notification.type}
            onClose={() => setNotification(null)}
          />
        )}
      </div>
    </DashboardLayout>
  );
}