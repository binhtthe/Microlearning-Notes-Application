import { useEffect, useState, useRef, useCallback } from 'react';
import { atomService } from '@/src/services/api/atomService';
import { useAuth } from '@/src/context/AuthContext';

interface UseAtomAutoSaveProps {
  title: string;
  content: string;
  tags: string[];
  difficulty: number;
  importance: number;
  sourceNoteId: string | null;
  hasContent: boolean;
  contentChanged: boolean;
  onContentSaved: () => void;
}

export type AutoSaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'unsaved';

export function useAtomAutoSave({
  title,
  content,
  tags,
  difficulty,
  importance,
  sourceNoteId,
  hasContent,
  contentChanged,
  onContentSaved,
}: UseAtomAutoSaveProps) {
  const [savedAtomId, setSavedAtomId] = useState<string | undefined>(undefined);
  const [saveStatus, setSaveStatus] = useState<AutoSaveStatus>('idle');
  const [lastSaveError, setLastSaveError] = useState<string | null>(null);
  const saveTimeoutRef = useRef<number | null>(null);
  const statusTimeoutRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  // Get user information from auth context
  const { user } = useAuth();

  // Enhanced auto-save functionality with update support using useCallback
  const handleAutoSave = useCallback(async () => {
    // Use functional updates to avoid stale closure issues
    setSaveStatus(currentStatus => {
      if (currentStatus === 'saving') {
        return currentStatus; // Already saving, don't start another save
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
      if (savedAtomId) {
        // Update existing atom
        const success = await atomService.updateAtom(savedAtomId, {
          title: title.trim() || 'Untitled Atom',
          content: content.trim() || 'No content',
          tags,
          importanceScore: importance,
          difficultyScore: difficulty,
          noteId: sourceNoteId
        });

        if (success && isMountedRef.current) {
          setSaveStatus('saved');
          onContentSaved();

          // Show "Auto-saved" status for 3 seconds, then hide
          statusTimeoutRef.current = setTimeout(() => {
            if (isMountedRef.current) {
              setSaveStatus('idle');
            }
          }, 3000);
        } else {
          throw new Error('Failed to update atom');
        }
      } else {
        // Create new atom
        const atomData = {
          title: title.trim() || 'Untitled Atom',
          content: content.trim() || 'No content',
          type: 'concept',
          importance,
          difficulty,
          tags,
          noteId: sourceNoteId
        };

        // Debug user authentication
        console.log('[AutoSave] User object:', user);
        console.log('[AutoSave] User ID:', user?.userid);

        if (!user?.userid) {
          console.error('[AutoSave] No valid user ID found - user not authenticated');
          throw new Error('User not authenticated - cannot create atom');
        }

        if (!atomData.content || atomData.content.trim().length === 0) {
          console.error('[AutoSave] Content is required but empty');
          throw new Error('Content is required to create atom');
        }

        // Use the mobile atom service to create atom
        const newAtom = await atomService.createAtom({
          userId: user.userid,
          title: atomData.title,
          content: atomData.content,
          type: atomData.type,
          importanceScore: atomData.importance,
          difficultyScore: atomData.difficulty,
          tags: atomData.tags,
          noteId: atomData.noteId
        });

        if (newAtom && isMountedRef.current) {
          setSavedAtomId(newAtom.id);
          setSaveStatus('saved');
          onContentSaved();

          // Show "Auto-saved" status for 3 seconds, then hide
          statusTimeoutRef.current = setTimeout(() => {
            if (isMountedRef.current) {
              setSaveStatus('idle');
            }
          }, 3000);
        } else {
          throw new Error('Failed to create atom');
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      if (isMountedRef.current) {
        setSaveStatus('error');
        setLastSaveError(errorMessage);
        console.error('Error auto-saving atom:', errorMessage);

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
    }
  }, [savedAtomId, title, content, tags, difficulty, importance, sourceNoteId, hasContent, onContentSaved, user]);

  // Auto-save functionality with improved logic and stable references
  useEffect(() => {
    // Clear any existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }

    // Set status to unsaved when content changes (using functional update)
    const hasAnyContent = hasContent || title.trim().length > 0;
    if (hasAnyContent && contentChanged && isMountedRef.current) {
      setSaveStatus(currentStatus => {
        // Only update if not already in a saving state
        if (currentStatus === 'saving') {
          return currentStatus;
        }
        return 'unsaved';
      });
    }

    // Auto-save if content has changed and there's meaningful content
    if (contentChanged && hasAnyContent) {
      saveTimeoutRef.current = setTimeout(() => {
        handleAutoSave();
      }, 500); // Auto-save after 0.5 seconds of inactivity
    }

    // Cleanup function
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
    };
  }, [content, title, tags, difficulty, importance, sourceNoteId, hasContent, contentChanged, handleAutoSave]);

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
    savedAtomId,
    saveStatus,
    lastSaveError,
    handleAutoSave,
  };
}
