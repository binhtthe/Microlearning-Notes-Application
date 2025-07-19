import { useState, useEffect } from 'react';
import { notesService } from '@/src/services/api/notesService';

export const useAtomSourceNote = (noteId: string | undefined) => {
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchNoteTitle = async () => {
      if (!noteId) {
        setNoteTitle('');
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await notesService.getNoteById(noteId);
        if (response.error) {
          setError(response.error.message);
          setNoteTitle('');
        } else if (!response.data) {
          setError('Note not found');
          setNoteTitle('');
        } else {
          setNoteTitle(response.data.title);
        }
      } catch (e) {
        setError('Failed to load note');
        setNoteTitle('');
      } finally {
        setIsLoading(false);
      }
    };

    fetchNoteTitle();
  }, [noteId]);

  return { noteTitle, isLoading, error };
}; 