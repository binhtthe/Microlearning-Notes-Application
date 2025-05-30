"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Note } from '../../../types/notes';

export default function ArchivedNotesPage() {
  const router = useRouter();
  const [archivedNotes, setArchivedNotes] = useState<Note[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Mock function to fetch archived notes
  const fetchArchivedNotes = async (): Promise<Note[]> => {
    await new Promise(resolve => setTimeout(resolve, 500));

    return [
      {
        id: '4',
        title: 'Old Project Notes',
        content: 'These are notes from an old project that has been completed...',
        tags: [
          { id: '7', name: 'archived' },
          { id: '8', name: 'project' }
        ],
        isArchived: true,
        isPinned: false,
        createdAt: '2023-12-01T10:00:00Z',
        updatedAt: '2023-12-15T14:30:00Z',
        userId: 'user-1'
      },
      {
        id: '5',
        title: 'Deprecated API Documentation',
        content: 'Documentation for an API that is no longer in use...',
        tags: [
          { id: '9', name: 'api' },
          { id: '10', name: 'deprecated' }
        ],
        isArchived: true,
        isPinned: false,
        createdAt: '2023-11-20T16:45:00Z',
        updatedAt: '2023-11-25T09:20:00Z',
        userId: 'user-1'
      }
    ];
  };

  useEffect(() => {
    const loadArchivedNotes = async () => {
      try {
        setIsLoading(true);
        const notesData = await fetchArchivedNotes();
        setArchivedNotes(notesData);
      } catch (error) {
        console.error('Error loading archived notes:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadArchivedNotes();
  }, []);

  const handleRestoreNote = async (noteId: string) => {
    // Mock function to restore note
    console.log('Restoring note:', noteId);
    // In a real app, you would make an API call here
    // Remove from archived notes list
    setArchivedNotes(prev => prev.filter(note => note.id !== noteId));
  };

  const handleDeletePermanently = async (noteId: string) => {
    if (window.confirm('Are you sure you want to permanently delete this note? This action cannot be undone.')) {
      console.log('Permanently deleting note:', noteId);
      // In a real app, you would make an API call here
      setArchivedNotes(prev => prev.filter(note => note.id !== noteId));
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading archived notes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Archived Notes</h1>
          <p className="text-gray-600 mt-1">{archivedNotes.length} archived notes</p>
        </div>
        <button
          onClick={() => router.push('/notes')}
          className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
        >
          Back to Notes
        </button>
      </div>

      {/* Archived Notes List */}
      {archivedNotes.length > 0 ? (
        <div className="space-y-4">
          {archivedNotes.map((note) => (
            <ArchivedNoteCard
              key={note.id}
              note={note}
              onRestore={() => handleRestoreNote(note.id)}
              onDelete={() => handleDeletePermanently(note.id)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <div className="text-gray-400 text-6xl mb-4">📦</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No archived notes</h3>
          <p className="text-gray-600 mb-4">
            Notes you archive will appear here
          </p>
          <button
            onClick={() => router.push('/notes')}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Go to Notes
          </button>
        </div>
      )}
    </div>
  );
}

// Archived Note Card Component
function ArchivedNoteCard({
  note,
  onRestore,
  onDelete
}: {
  note: Note;
  onRestore: () => void;
  onDelete: () => void;
}) {
  const router = useRouter();

  const truncateContent = (content: string, maxLength: number = 150) => {
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength) + '...';
  };

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="font-semibold text-gray-900">{note.title}</h3>
            <span className="px-2 py-1 bg-gray-200 text-gray-600 text-xs rounded-full">
              Archived
            </span>
          </div>

          <p className="text-gray-600 text-sm mb-3">
            {truncateContent(note.content)}
          </p>

          {note.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {note.tags.map((tag) => (
                <span
                  key={tag.id}
                  className="inline-block px-2 py-1 bg-gray-200 text-gray-600 text-xs rounded-full"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          )}

          <div className="text-xs text-gray-500">
            Archived on {new Date(note.updatedAt).toLocaleDateString()}
          </div>
        </div>

        <div className="flex flex-col gap-2 ml-4">
          <button
            onClick={() => router.push(`/notes/${note.id}`)}
            className="px-3 py-1 text-sm text-blue-600 border border-blue-300 rounded-md hover:bg-blue-50"
          >
            View
          </button>
          <button
            onClick={onRestore}
            className="px-3 py-1 text-sm text-green-600 border border-green-300 rounded-md hover:bg-green-50"
          >
            Restore
          </button>
          <button
            onClick={onDelete}
            className="px-3 py-1 text-sm text-red-600 border border-red-300 rounded-md hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}