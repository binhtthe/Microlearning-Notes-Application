import { useEffect, useState } from 'react';
import { notesService, CreateNoteRequest } from '@/src/services/api/notesService';

interface UseNoteAutoSaveProps {
  title: string;
  content: string;
  hasContent: boolean;
  contentChanged: boolean;
  onContentSaved: () => void;
}

export function useNoteAutoSave({
  title,
  content,
  hasContent,
  contentChanged,
  onContentSaved,
}: UseNoteAutoSaveProps) {
  const [savedNoteId, setSavedNoteId] = useState<string | undefined>(undefined);

  // Auto-save functionality
  useEffect(() => {
    if (hasContent && title.trim() && contentChanged) {
      const autoSaveTimer = setTimeout(() => {
        handleAutoSave();
      }, 2000); // Auto-save after 2 seconds of inactivity

      return () => clearTimeout(autoSaveTimer);
    }
  }, [content, title, hasContent, contentChanged]);

  // Auto-save functionality
  const handleAutoSave = async () => {
    if (!hasContent || !title.trim()) {
      return;
    }

    try {
      const noteData: CreateNoteRequest = {
        title: title,
        content: content,
        format: 'plain',
        tags: [],
        sourceType: 'manual'
      };

      const response = await notesService.createNote(noteData);

      if (response.data?.success && response.data.data) {
        setSavedNoteId(response.data.data.noteId);
        onContentSaved();
        console.log('Note auto-saved with ID:', response.data.data.noteId);
      }
    } catch (error) {
      console.error('Error auto-saving note:', error);
    }
  };

  return {
    savedNoteId,
    handleAutoSave,
  };
}
