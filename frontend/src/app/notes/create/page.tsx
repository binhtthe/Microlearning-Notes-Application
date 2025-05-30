"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import NoteEditor from '../../../components/notes/NoteEditor';
import { UpdateNotePayload } from '../../../types/notes';

export default function CreateNotePage() {
  const router = useRouter();

  // Mock function to create note
  const createNote = async (noteData: Omit<UpdateNotePayload, 'id'>): Promise<void> => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log('Creating note:', noteData);
    // In a real app, you would make an API call here
    // const response = await fetch('/api/notes', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify(noteData)
    // });
    // if (!response.ok) throw new Error('Failed to create note');
    // const newNote = await response.json();
    // return newNote;
  };

  const handleSave = async (noteData: UpdateNotePayload) => {
    try {
      // Remove the id field for creation
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id, ...createData } = noteData;
      await createNote(createData);
      // Navigate to notes list
      router.push('/notes');
    } catch (error) {
      console.error('Error creating note:', error);
      throw error; // Re-throw to let NoteEditor handle the error display
    }
  };

  const handleCancel = () => {
    // Navigate back to notes list
    router.push('/notes');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <NoteEditor
        onSave={handleSave}
        onCancel={handleCancel}
      />
    </div>
  );
}