"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { noteService } from "@/services/noteService";

export type AutoSaveStatus =
  | "idle"
  | "saving"
  | "saved"
  | "error"
  | "unsaved"
  | "blocked";

interface UseNoteAutoSaveProps {
  title: string;
  content: string;
  tags?: string[];
  hasContent: boolean;
  contentChanged: boolean;
  savedNoteId?: string;
  // canCreateNote: boolean; // NEW: Authorization state
  // onUpgradeRequired?: () => void; // NEW: Callback when upgrade is needed
  onContentSaved: (noteId?: string, serverTitle?: string) => void;
  showNotification?: (
    title: string,
    message: string,
    type?: "success" | "error" | "info"
  ) => void;
}

export function useNoteAutoSave({
  title,
  content,
  tags = [],
  hasContent,
  contentChanged,
  savedNoteId: externalSavedNoteId,
  // canCreateNote, // NEW
  // onUpgradeRequired,
  onContentSaved,
  showNotification,
}: UseNoteAutoSaveProps) {
  const [internalSavedNoteId, setInternalSavedNoteId] = useState<
    string | undefined
  >(undefined);

  // Use external savedNoteId if provided, otherwise use internal state
  const savedNoteId = externalSavedNoteId || internalSavedNoteId;
  const [saveStatus, setSaveStatus] = useState<AutoSaveStatus>("idle");
  const [lastSaveError, setLastSaveError] = useState<string | null>(null);
  const saveTimeoutRef = useRef<number | null>(null);
  const statusTimeoutRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  // Enhanced auto-save functionality with update support using useCallback
  const handleAutoSave = useCallback(async () => {
     console.log('🚀 AUTO-SAVE TRIGGERED');
  
    // if (!canCreateNote && !savedNoteId) {
    //   console.log('🚫 BLOCKED - Should show popup now!');
    //   // Block new note creation when user can't create notes
    //   setSaveStatus("blocked");

    //   // Trigger upgrade popup
    //   if (onUpgradeRequired) {
    //     console.log('✅ Calling onUpgradeRequired');
    //     onUpgradeRequired();
    //   }else {
    //   console.log('❌ onUpgradeRequired is null/undefined');
    // }

    //   return;
    // }
    // Use functional updates to avoid stale closure issues
    setSaveStatus((currentStatus) => {
      if (currentStatus === "saving") {
        return currentStatus; // Already saving, don't start another save
      }
      return "saving";
    });

    setLastSaveError(null);

    // Clear any existing status timeout
    if (statusTimeoutRef.current) {
      clearTimeout(statusTimeoutRef.current);
      statusTimeoutRef.current = null;
    }

    try {
      if (savedNoteId) {
        // Update existing note - allow empty title (server will auto-generate if needed)
        const noteTitle = title.trim() === "Untitled document" ? "" : title.trim();
        const noteContent = content.trim() || '.';
        const updateData = {
          id: savedNoteId,
          title: noteTitle,
          content: noteContent,
          format: "html" as const,
          tags: tags,
        };

        const response = await noteService.updateNote(updateData);

        if (response && isMountedRef.current) {
          setSaveStatus("saved");
          onContentSaved(savedNoteId, response.title);

          // Show "Auto-saved" status for 3 seconds, then hide
          statusTimeoutRef.current = window.setTimeout(() => {
            if (isMountedRef.current) {
              setSaveStatus("idle");
            }
          }, 3000);
        } else {
          throw new Error("Failed to update note");
        }
      } else {
        // Create new note - allow empty title (server will auto-generate)
        const noteTitle = title.trim() === "Untitled document" ? "" : title.trim();
        const noteContent = content.trim() || '.';
        const noteData = {
          title: noteTitle,
          content: noteContent,
          format: "html" as const,
          tags: tags,
          sourceType: "manual" as const,
        };

        const response = await noteService.createNote(noteData);

        if (response && isMountedRef.current) {
          // Update internal state if no external savedNoteId is provided
          if (!externalSavedNoteId) {
            setInternalSavedNoteId(response.id);
          }
          setSaveStatus("saved");
          onContentSaved(response.id, response.title);

          // Show "Auto-saved" status for 3 seconds, then hide
          statusTimeoutRef.current = window.setTimeout(() => {
            if (isMountedRef.current) {
              setSaveStatus("idle");
            }
          }, 3000);
        } else {
          throw new Error("Failed to create note");
        }
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error occurred";
      if (isMountedRef.current) {
        setSaveStatus("error");
        setLastSaveError(errorMessage);
        console.error("Error auto-saving note:", errorMessage);

        // Optionally show error notification
        if (showNotification) {
          showNotification(
            "Auto-save Failed",
            "Failed to automatically save your note. Please try again.",
            "error"
          );
        }

        // Show error status for 5 seconds, then reset to unsaved if there's content
        statusTimeoutRef.current = window.setTimeout(() => {
          if (isMountedRef.current) {
            setSaveStatus(() => {
              const hasAnyContent = hasContent || title.trim().length > 0;
              if (hasAnyContent) {
                return "unsaved";
              } else {
                return "idle";
              }
            });
          }
        }, 5000);
      }
    }
  }, [
    savedNoteId,
    externalSavedNoteId,
    title,
    content,
    hasContent,
    onContentSaved,
    showNotification,
    tags,
    // canCreateNote, // THÊM
    // onUpgradeRequired,
  ]);

  // Auto-save functionality with improved logic and stable references
  useEffect(() => {
    // Clear any existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }

    // Set status to unsaved when content changes (using functional update)
    // Now we prioritize content over title - auto-save if there's meaningful content
    const hasAnyContent = hasContent || title.trim().length > 0;

    if (hasAnyContent && contentChanged && isMountedRef.current) {
      setSaveStatus((currentStatus) => {
        // Only update if not already in a saving state
        if (currentStatus === "saving") {
          return currentStatus;
        }
        return "unsaved";
      });
    }

    // Auto-save if we have content (title is optional now), and content has changed
    if (hasAnyContent && contentChanged) {

      
      saveTimeoutRef.current = window.setTimeout(() => {
        // Check current conditions before calling handleAutoSave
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
  }, [
    content,
    title,
    hasContent,
    contentChanged,
    // canCreateNote,
    handleAutoSave,
  ]);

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
