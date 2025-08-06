"use client";

import { useEffect, useState, useRef, useCallback } from 'react';
import { atomService } from '@/services/atomService';

export type AutoSaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'unsaved';

interface UseAtomAutoSaveProps {
  title: string;
  content: string;
  tags: string[];
  difficulty: number;
  importance: number;
  sourceNoteId: string | null;
  hasContent: boolean;
  contentChanged: boolean;
  savedAtomId?: string;
  onContentSaved: (atomId?: string, serverTitle?: string) => void;
  showNotification?: (title: string, message: string, type?: "success" | "error" | "info") => void;
}

export function useAtomAutoSave({
  title,
  content,
  tags,
  difficulty,
  importance,
  sourceNoteId,
  hasContent,
  contentChanged,
  savedAtomId: externalSavedAtomId,
  onContentSaved,
  showNotification,
}: UseAtomAutoSaveProps) {
  const [internalSavedAtomId, setInternalSavedAtomId] = useState<string | undefined>(undefined);

  // Use external savedAtomId if provided, otherwise use internal state
  const savedAtomId = externalSavedAtomId || internalSavedAtomId;
  const [saveStatus, setSaveStatus] = useState<AutoSaveStatus>('idle');
  const [lastSaveError, setLastSaveError] = useState<string | null>(null);
  const saveTimeoutRef = useRef<number | null>(null);
  const statusTimeoutRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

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
        // Update existing atom - allow empty title (server will auto-generate)
        const atomTitle = title.trim();
        const atomContent = content.trim() || 'New atom content'; // Provide default content

        const updateData = {
          atomId: savedAtomId,
          title: atomTitle,
          content: atomContent,
          tags: tags,
          importanceScore: importance,
          difficultyScore: difficulty,
          noteId: sourceNoteId
        };

        const response = await atomService.updateAtom(savedAtomId, updateData);

        if (response && isMountedRef.current) {
          setSaveStatus('saved');
          // Pass the server title if available (may be auto-generated)
          const serverTitle = typeof response === 'object' && response.title ? response.title : atomTitle;
          onContentSaved(savedAtomId, serverTitle);

          // Show "Auto-saved" status for 3 seconds, then hide
          statusTimeoutRef.current = window.setTimeout(() => {
            if (isMountedRef.current) {
              setSaveStatus('idle');
            }
          }, 3000);
        } else {
          throw new Error('Failed to update atom');
        }
      } else {
        // Create new atom - allow empty title (server will auto-generate)
        const atomTitle = title.trim();
        const atomContent = content.trim() || 'New atom content'; // Provide default content

        const atomData = {
          title: atomTitle,
          content: atomContent,
          type: 'concept',
          importance: importance,
          difficulty: difficulty,
          tags: tags,
          noteId: sourceNoteId
        };

        console.log('🔄 Creating atom with data:', atomData);
        const response = await atomService.createAtom(atomData);
        console.log('📝 Atom creation response:', response);

        if (response && isMountedRef.current) {
          console.log('✅ Atom created successfully with ID:', response.id);
          // Update internal state if no external savedAtomId is provided
          if (!externalSavedAtomId) {
            setInternalSavedAtomId(response.id);
          }
          setSaveStatus('saved');
          // Pass the server-generated title if available
          onContentSaved(response.id, response.title);

          // Show "Auto-saved" status for 3 seconds, then hide
          statusTimeoutRef.current = window.setTimeout(() => {
            if (isMountedRef.current) {
              setSaveStatus('idle');
            }
          }, 3000);
        } else {
          console.error('❌ Atom creation failed - no response received');
          throw new Error('Failed to create atom - no response from server');
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      if (isMountedRef.current) {
        setSaveStatus('error');
        setLastSaveError(errorMessage);
        console.error('Error auto-saving atom:', errorMessage);

        // Optionally show error notification
        if (showNotification) {
          showNotification(
            'Auto-save Failed',
            'Failed to automatically save your atom. Please try again.',
            'error'
          );
        }

        // Show error status for 5 seconds, then reset to unsaved if there's content
        statusTimeoutRef.current = window.setTimeout(() => {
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
  }, [savedAtomId, externalSavedAtomId, title, content, tags, difficulty, importance, sourceNoteId, hasContent, onContentSaved, showNotification]);

  // Auto-save functionality with improved logic and stable references
  useEffect(() => {
    // Clear any existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }

    // Set status to unsaved when content changes (using functional update)
    // For atoms, we can save with default content if user hasn't entered anything
    const hasAnyContent = hasContent || title.trim().length > 0 || contentChanged;

    if (hasAnyContent && contentChanged && isMountedRef.current) {
      setSaveStatus(currentStatus => {
        // Only update if not already in a saving state
        if (currentStatus === 'saving') {
          return currentStatus;
        }
        return 'unsaved';
      });
    }

    // Auto-save if content has changed (even if empty, we'll use default content)
    if (contentChanged) {
      saveTimeoutRef.current = window.setTimeout(() => {
        handleAutoSave();
      }, 3000); // Auto-save after 3 seconds of inactivity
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
