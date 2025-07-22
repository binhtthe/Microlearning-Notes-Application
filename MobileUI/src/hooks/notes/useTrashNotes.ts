import { useState, useCallback } from 'react';
import { Alert } from 'react-native';

// Services
import { notesService, TrashNoteResponse } from '@/src/services/api/notesService';

interface UseTrashNotesReturn {
  trashNotes: TrashNoteResponse[];
  isLoading: boolean;
  error: string | null;
  refreshTrashNotes: () => Promise<void>;
  restoreNote: (noteId: string) => Promise<boolean>;
  permanentlyDeleteNote: (noteId: string) => Promise<boolean>;
  emptyTrash: () => Promise<boolean>;
}

export function useTrashNotes(userId: string | undefined): UseTrashNotesReturn {
  const [trashNotes, setTrashNotes] = useState<TrashNoteResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshTrashNotes = useCallback(async () => {
    if (!userId) {
      setTrashNotes([]);
      return;
    }

    setIsLoading(true);
    setError(null);
    
    try {
      const response = await notesService.getTrashNotes(userId);
      setTrashNotes(response.map(note => ({
        noteId: note.noteId,
        title: note.title,
        content: note.content,
        createdAt: note.createdAt,
        deletedAt: note.deletedAt || '',
        userId: userId,
        tags: note.tags,
        wordCount: note.wordCount,
        qualityScore: note.qualityScore
      })));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load trash notes';
      setError(errorMessage);
      console.error('Failed to load trash notes:', err);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  const restoreNote = useCallback(async (noteId: string): Promise<boolean> => {
    if (!userId) {
      Alert.alert('Error', 'User not authenticated');
      return false;
    }

    try {
      const success = await notesService.restoreNote(noteId, userId);
      
      if (success) {
        // Remove the restored note from trash list
        setTrashNotes(prev => prev.filter(note => note.noteId !== noteId));
        return true;
      } else {
        Alert.alert('Error', 'Failed to restore note');
        return false;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to restore note';
      Alert.alert('Error', errorMessage);
      console.error('Failed to restore note:', err);
      return false;
    }
  }, [userId]);

  const permanentlyDeleteNote = useCallback(async (noteId: string): Promise<boolean> => {
    if (!userId) {
      Alert.alert('Error', 'User not authenticated');
      return false;
    }

    try {
      const success = await notesService.permanentlyDeleteNote(noteId, userId);
      
      if (success) {
        // Remove the permanently deleted note from trash list
        setTrashNotes(prev => prev.filter(note => note.noteId !== noteId));
        return true;
      } else {
        Alert.alert('Error', 'Failed to permanently delete note');
        return false;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to permanently delete note';
      Alert.alert('Error', errorMessage);
      console.error('Failed to permanently delete note:', err);
      return false;
    }
  }, [userId]);

  const emptyTrash = useCallback(async (): Promise<boolean> => {
    if (!userId) {
      Alert.alert('Error', 'User not authenticated');
      return false;
    }

    try {
      const success = await notesService.emptyTrashNotes(userId);
      
      if (success) {
        // Clear all notes from trash list
        setTrashNotes([]);
        return true;
      } else {
        Alert.alert('Error', 'Failed to empty trash');
        return false;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to empty trash';
      Alert.alert('Error', errorMessage);
      console.error('Failed to empty trash:', err);
      return false;
    }
  }, [userId]);

  return {
    trashNotes,
    isLoading,
    error,
    refreshTrashNotes,
    restoreNote,
    permanentlyDeleteNote,
    emptyTrash,
  };
}