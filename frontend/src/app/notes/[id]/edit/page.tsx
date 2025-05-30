"use client";

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import NoteEditor from '../../../../components/notes/NoteEditor';
import { Note, UpdateNotePayload } from '../../../../types/notes';

export default function EditNotePage() {
  const router = useRouter();
  const params = useParams();
  const noteId = params.id as string;

  const [note, setNote] = useState<Note | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Mock function to fetch note data
  // In a real app, this would make an API call
  const fetchNote = async (id: string): Promise<Note> => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Mock note data
    return {
      id,
      title: 'Sample Note Title',
      content: 'This is a sample note content that can be edited. In a real application, this would be fetched from your backend API.',
      tags: [
        { id: '1', name: 'sample' },
        { id: '2', name: 'demo' }
      ],
      isArchived: false,
      isPinned: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      userId: 'user-1'
    };
  };

  // Mock function to update note
  // In a real app, this would make an API call
  const updateNote = async (noteData: UpdateNotePayload): Promise<void> => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log('Updating note:', noteData);
    // In a real app, you would make an API call here
    // const response = await fetch(`/api/notes/${noteData.id}`, {
    //   method: 'PUT',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify(noteData)
    // });
    // if (!response.ok) throw new Error('Failed to update note');
  };

  useEffect(() => {
    const loadNote = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const noteData = await fetchNote(noteId);
        setNote(noteData);
      } catch (err) {
        console.error('Error loading note:', err);
        setError('Failed to load note. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    if (noteId) {
      loadNote();
    }
  }, [noteId]);

  const handleSave = async (noteData: UpdateNotePayload) => {
    try {
      await updateNote(noteData);
      // Navigate back to note view page
      router.push(`/notes/${noteId}`);
    } catch (error) {
      console.error('Error saving note:', error);
      throw error; // Re-throw to let NoteEditor handle the error display
    }
  };

  const handleCancel = () => {
    // Navigate back to note view page
    router.push(`/notes/${noteId}`);
  };

  if (error) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Error</h3>
              <div className="mt-2 text-sm text-red-700">
                <p>{error}</p>
              </div>
              <div className="mt-4">
                <button
                  onClick={() => router.push('/notes')}
                  className="bg-red-100 px-3 py-2 rounded-md text-sm font-medium text-red-800 hover:bg-red-200"
                >
                  Go back to notes
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <NoteEditor
        note={note || undefined}
        onSave={handleSave}
        onCancel={handleCancel}
        isLoading={isLoading}
      />
    </div>
  );
}