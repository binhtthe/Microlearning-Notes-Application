import { useEffect, useState, useRef, useCallback } from 'react';
import { notesService, CreateNoteRequest, UpdateNoteRequest } from '@/src/services/api/notesService';
import { useAuth } from '@/src/context/AuthContext';

interface UseNoteAutoSaveProps {
  title: string;
  content: string;
  hasContent: boolean;
  contentChanged: boolean;
  existingNoteId?: string; // For edit mode - pass existing note ID
  onContentSaved: (serverTitle?: string) => void;
}

export type AutoSaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'unsaved';

export function useNoteAutoSave({
  title,
  content,
  hasContent,
  contentChanged,
  existingNoteId,
  onContentSaved,
}: UseNoteAutoSaveProps) {
  const [savedNoteId, setSavedNoteId] = useState<string | undefined>(existingNoteId);
  const [saveStatus, setSaveStatus] = useState<AutoSaveStatus>('idle');
  const [lastSaveError, setLastSaveError] = useState<string | null>(null);
  const saveTimeoutRef = useRef<number | null>(null);
  const statusTimeoutRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);
  const isUpdatingRef = useRef(false);

  // Get user information from auth context
  const { user } = useAuth();

  // Enhanced auto-save functionality with update support using useCallback
  const handleAutoSave = useCallback(async () => {
    // Skip if component is unmounted or already updating
    if (!isMountedRef.current || isUpdatingRef.current) {
      return;
    }

    // Set updating flag to prevent concurrent saves
    isUpdatingRef.current = true;

    // Use functional updates to avoid stale closure issues
    setSaveStatus(currentStatus => {
      // Double-check mounted state in functional update
      if (!isMountedRef.current || currentStatus === 'saving') {
        return currentStatus; // Already saving or unmounted, don't start another save
      }
      return 'saving';
    });

    setLastSaveError(null);

    // Clear any existing status timeout
    if (statusTimeoutRef.current) {
      clearTimeout(statusTimeoutRef.current);
      statusTimeoutRef.current = null;
    }

    try {
      if (savedNoteId) {
        // Update existing note - allow empty title (server will auto-generate)
        const noteTitle = title.trim();
        const noteContent = content.trim() || '.';
        const updateData: UpdateNoteRequest = {
          noteId: savedNoteId,
          title: noteTitle,
          content: noteContent,
          format: 'plain',
          tags: []
        };

        const response = await notesService.updateNote(updateData);

        if (response.data?.success && response.data.data) {
          if (isMountedRef.current) {
            setSaveStatus('saved');
            // Pass the server title if available (may be auto-generated)
            onContentSaved(response.data.data.title);

            // Show "Auto-saved" status for 3 seconds, then hide
            statusTimeoutRef.current = setTimeout(() => {
              if (isMountedRef.current) {
                setSaveStatus('idle');
              }
            }, 3000);
          }
        } else {
          throw new Error(response.data?.message || 'Failed to update note');
        }
      } else {
        // Create new note - allow empty title (server will auto-generate)
        const noteTitle = title.trim();
        const noteContent = content.trim() || '.';
        const noteData: CreateNoteRequest = {
          title: noteTitle,
          content: noteContent,
          format: 'plain',
          tags: [],
          sourceType: 'manual',
          userId: user?.userid || 'anonymous' // Include userId from auth context
        };

        const response = await notesService.createNote(noteData);

        if (response.data?.success && response.data.data) {
          if (isMountedRef.current) {
            setSavedNoteId(response.data.data.noteId);
            setSaveStatus('saved');
            // Pass the server-generated title if available
            onContentSaved(response.data.data.title);

            // Show "Auto-saved" status for 3 seconds, then hide
            statusTimeoutRef.current = setTimeout(() => {
              if (isMountedRef.current) {
                setSaveStatus('idle');
              }
            }, 3000);
          }
        } else {
          throw new Error(response.data?.message || 'Failed to create note');
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      if (isMountedRef.current) {
        setSaveStatus('error');
        setLastSaveError(errorMessage);
        console.error('Error auto-saving note:', errorMessage);

        // Show error status for 5 seconds, then reset to unsaved if there's content
        statusTimeoutRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            setSaveStatus(() => {
              const hasAnyContent = hasContent || title.trim().length > 0;
              if (hasAnyContent) {
                return 'unsaved';
              } else {
                return 'idle';
              }
            });
          }
        }, 5000);
      }
    } finally {
      // Always reset updating flag
      isUpdatingRef.current = false;
    }
  }, [savedNoteId, title, content, hasContent, onContentSaved, user?.userid]);

  // Auto-save functionality with improved logic and stable references
  useEffect(() => {
    // Clear any existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }

    // Skip if component is unmounted or already updating
    if (!isMountedRef.current || isUpdatingRef.current) {
      return;
    }

    // Set status to unsaved when content changes (using functional update)
    const hasAnyContent = hasContent || title.trim().length > 0;
    if (hasAnyContent && contentChanged) {
      setSaveStatus(currentStatus => {
        // Only update if not already in a saving state and component is mounted
        if (!isMountedRef.current || currentStatus === 'saving' || isUpdatingRef.current) {
          return currentStatus;
        }
        return 'unsaved';
      });

      // Only auto-save if we have content or title, and content has changed
      saveTimeoutRef.current = setTimeout(() => {
        // Double-check mounted state and current conditions before calling handleAutoSave
        if (!isMountedRef.current || isUpdatingRef.current) {
          return;
        }
        const currentHasAnyContent = hasContent || title.trim().length > 0;
        if (currentHasAnyContent) {
          handleAutoSave();
        }
      }, 3000); // Auto-save after 3 seconds of inactivity
    }

    // Cleanup function
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
    };
  }, [content, title, hasContent, contentChanged, handleAutoSave]);

  // Initialize savedNoteId when existingNoteId changes (for edit mode)
  useEffect(() => {
    if (existingNoteId && existingNoteId !== savedNoteId) {
      setSavedNoteId(existingNoteId);
    }
  }, [existingNoteId, savedNoteId]);

  // Cleanup timeouts on unmount and set mounted flag
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (statusTimeoutRef.current) {
        clearTimeout(statusTimeoutRef.current);
      }
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  return {
    savedNoteId,
    saveStatus,
    lastSaveError,
    handleAutoSave,
  };
}
