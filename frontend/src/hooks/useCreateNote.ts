"use client";

import { useState, useCallback } from "react";
import { noteService } from "@/services/noteService";
//import { authorizationService } from "@/services/authorizationService";
//import { useAuthorization } from "./useAuthorization";

/**
 * Custom hook for managing note creation state
 */
export function useCreateNote() {
  const [documentTitle, setDocumentTitle] = useState("Untitled document");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [savedNoteId, setSavedNoteId] = useState<string | undefined>(undefined);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [isNoteSaved, setIsNoteSaved] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  const [contentChanged, setContentChanged] = useState(false);
  const [showUpgradePopup, setShowUpgradePopup] = useState(false);
  // Thêm sau các useState:
  //const { canCreateNote, authState, refreshAuthorization } = useAuthorization();

  const handleTitleClick = useCallback(() => {
    setIsEditingTitle(true);
    // If current title is "Untitled document", clear it for editing
    if (documentTitle === "Untitled document") {
      setDocumentTitle("");
    }
  }, [documentTitle]);

  const handleTitleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setDocumentTitle(e.target.value);
      setContentChanged(true);
      setIsNoteSaved(false);
    },
    []
  );

  const handleTitleBlur = useCallback(() => {
    setIsEditingTitle(false);
    if (documentTitle.trim() === "") {
      setDocumentTitle("Untitled document");
    }
  }, [documentTitle]);

  const handleTitleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        setIsEditingTitle(false);
        if (documentTitle.trim() === "") {
          setDocumentTitle("Untitled document");
        }
      }
    },
    [documentTitle]
  );

  const handleUpgradeRequired = useCallback(() => {
    setShowUpgradePopup(true);
  }, []);

  const handleCloseUpgradePopup = useCallback(() => {
    setShowUpgradePopup(false);
  }, []);

  const saveNote = useCallback(
    async (
      editor: { getText: () => string },
      showNotification: (
        title: string,
        message: string,
        type?: "success" | "error" | "info"
      ) => void
    ) => {
      if (!editor || !hasContent) {
        showNotification(
          "Content Required",
          "Please add some content before saving the note.",
          "error"
        );
        return null;
      }

      if (!documentTitle.trim()) {
        showNotification(
          "Title Required",
          "Please add a title before saving the note.",
          "error"
        );
        return null;
      }

      // Kiểm tra authorization trước khi tạo note
      
      // if (!canCreateNote) {
      //   setShowUpgradePopup(true);
      //   return null;
      // }

      setIsSavingNote(true);

      try {
        const noteData = {
          title: documentTitle,
          content: editor.getText(),
          format: "plain",
          tags: [],
          sourceType: "manual",
        };

        const savedNote = await noteService.createNote(noteData);

        if (savedNote) {
          setSavedNoteId(savedNote.id);
          setIsNoteSaved(true);
          setContentChanged(false);
          showNotification(
            "Note Saved Successfully!",
            "Your note has been saved to the system.",
            "success"
          );
          return savedNote;
        } else {
          showNotification(
            "Save Failed",
            "Unable to save note. Please try again.",
            "error"
          );
          return null;
        }
      } catch (error) {
        console.error("Error saving note:", error);

        // Handle specific authorization errors
        if (
          error instanceof Error &&
          error.message.includes("limit exceeded")
        ) {
          showNotification("Note Creation Restricted", error.message, "error");
        } else {
          showNotification(
            "System Error",
            "An error occurred while saving the note.",
            "error"
          );
        }
        return null;
      } finally {
        setIsSavingNote(false);
      }
    },
    [documentTitle, hasContent]
  );

  const updateContentState = useCallback(
    (
      text: string,
      isNoteSaved: boolean,
      isAllSaved: boolean,
      hasExtractedCurrentContent: boolean
    ) => {
      const words = text
        .trim()
        .split(/\s+/)
        .filter((word) => word.length > 0);
      setWordCount(words.length);

      const hasContentNow = text.trim().length > 0;
      setHasContent(hasContentNow);

      // Fix: Set contentChanged to true whenever there's content, regardless of save state
      // This ensures auto-save triggers for new notes
      if (hasContentNow) {
        setContentChanged(true);
        if (isNoteSaved || isAllSaved || hasExtractedCurrentContent) {
          setIsNoteSaved(false);
        }
      } else {
        setContentChanged(false);
      }
    },
    []
  );

  const markContentSaved = useCallback((noteId?: string) => {
    setContentChanged(false);
    setIsNoteSaved(true);
    if (noteId) {
      setSavedNoteId(noteId);
    }
  }, []);

  return {
    // State
    documentTitle,
    isEditingTitle,
    wordCount,
    savedNoteId,
    isSavingNote,
    isNoteSaved,
    hasContent,
    contentChanged,
    showUpgradePopup,
    // canCreateNote,
    // authState,
    // showUpgradePopup,

    // Actions
    setDocumentTitle,
    handleTitleClick,
    handleTitleChange,
    handleTitleBlur,
    handleTitleKeyDown,
    saveNote,
    updateContentState,
    markContentSaved,
    setIsNoteSaved,
    setContentChanged,
    setSavedNoteId,
    setWordCount, // <-- thêm dòng này
    handleUpgradeRequired,
    handleCloseUpgradePopup,
    //refreshAuthorization,
  };
}
