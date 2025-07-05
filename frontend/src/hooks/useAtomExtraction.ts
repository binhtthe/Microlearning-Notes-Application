"use client";

import { useState, useCallback } from "react";
import { UIAtom } from "@/types/atom";
import { atomService } from "@/services/atomService";
import { getCurrentUserId } from "@/utils/auth";

/**
 * Custom hook for managing atom extraction state and operations
 */
export function useAtomExtraction() {
  const [extractedAtoms, setExtractedAtoms] = useState<UIAtom[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAllSaved, setIsAllSaved] = useState(false);
  const [hasExtractedCurrentContent, setHasExtractedCurrentContent] = useState(false);

  const extractAtoms = useCallback(async (
    editor: { getText: () => string },
    savedNoteId: string | undefined,
    showNotification: (title: string, message: string, type?: "success" | "error" | "info") => void
  ) => {
    if (!editor || !editor.getText().trim()) {
      return;
    }

    setIsExtracting(true);

    try {
      const textContent = editor.getText();
      const extractionParams = atomService.getExtractionParameters(textContent);
      
      console.log(
        `Content length: ${textContent.length} chars, will use chunk size: ${extractionParams.chunkSize}, overlap: ${extractionParams.chunkOverlap}`
      );

      const userId = getCurrentUserId();
      console.log("🔍 Authentication Info:");
      console.log("  - User ID:", userId);
      console.log("  - Token exists:", !!localStorage.getItem("token"));

      try {
        const extractRequest = {
          userId: userId,
          content: textContent,
          chunkSize: extractionParams.chunkSize,
          chunkOverlap: extractionParams.chunkOverlap,
          noteId: savedNoteId,
        };

        const extractionResult = await atomService.extractAtoms(extractRequest);
        const apiAtoms = extractionResult.extractedAtoms || [];
        const uiAtoms = atomService.transformAtomsForUI(apiAtoms);
        
        setExtractedAtoms(uiAtoms);

        if (uiAtoms.length > 0) {
          setIsAllSaved(false);
          setHasExtractedCurrentContent(true);
          showNotification(
            "Atoms Extracted Successfully!",
            `${uiAtoms.length} atoms extracted. Review and save them.`,
            "success"
          );
        } else {
          setHasExtractedCurrentContent(true);
          showNotification(
            "No Atoms Found",
            "No atoms were extracted from this content.",
            "info"
          );
        }
      } catch (error) {
        console.error("Error extracting atoms:", error);
        showNotification(
          "Extraction Failed",
          "Unable to extract atoms. Please try again.",
          "error"
        );
      }
    } catch (error) {
      console.error("Error extracting atoms:", error);
      
      // Fallback to mock extraction if API fails
      console.log("Falling back to mock extraction...");
      const textContent = editor.getText();
      const fallbackAtoms = atomService.generateFallbackAtoms(textContent);
      
      setExtractedAtoms(fallbackAtoms);
      setIsAllSaved(false);
      setHasExtractedCurrentContent(true);
    } finally {
      setIsExtracting(false);
    }
  }, []);

  const editAtom = useCallback((
    atomId: string,
    updatedAtom: { title: string; content: string; tags: string[]; importance?: number; difficulty?: number }
  ) => {
    console.log("Edit atom (preview mode):", atomId, updatedAtom);

    // During preview phase, only update local state
    // No API calls until "Save All" is clicked
    setExtractedAtoms((atoms) =>
      atoms.map((atom) =>
        atom.id === atomId ? {
          ...atom,
          title: updatedAtom.title,
          content: updatedAtom.content,
          tags: updatedAtom.tags,
          importance: updatedAtom.importance ?? atom.importance,
          difficulty: updatedAtom.difficulty ?? atom.difficulty
        } : atom
      )
    );
  }, []);

  const deleteAtom = useCallback((atomId: string) => {
    setExtractedAtoms((atoms) => atoms.filter((atom) => atom.id !== atomId));
  }, []);

  const addManualAtom = useCallback((
    atomData: {
      title: string;
      content: string;
      tags: string[];
      importance?: number;
      difficulty?: number;
    },
    noteId?: string
  ) => {
    console.log("Adding manual atom:", atomData);

    // Generate unique ID for the manual atom
    const manualAtomId = `manual-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const newAtom: UIAtom = {
      id: manualAtomId,
      title: atomData.title,
      content: atomData.content,
      tags: atomData.tags,
      importance: atomData.importance ?? 3.0,
      difficulty: atomData.difficulty ?? 3.0,
      noteId: noteId,
      atomType: 'manual', // Mark as manually created
    };

    // Add to local state (no API calls until "Save All")
    setExtractedAtoms((atoms) => [...atoms, newAtom]);
    setIsAllSaved(false); // Reset save state since we have new content
  }, []);

  const saveAllAtoms = useCallback(async (
    savedNoteId: string | undefined,
    showNotification: (title: string, message: string, type?: "success" | "error" | "info") => void
  ) => {
    if (extractedAtoms.length === 0) {
      showNotification(
        "No Atoms Available",
        "There are no atoms to save. Please extract atoms first.",
        "error"
      );
      return;
    }

    setIsSaving(true);

    try {
      const userId = getCurrentUserId();

      if (!userId) {
        showNotification(
          "Authentication Required",
          "Please log in to save atoms to your knowledge base.",
          "error"
        );
        return;
      }

      console.log(
        `Attempting to save ${extractedAtoms.length} atoms for user ${userId}`
      );

      const success = await atomService.saveExtractedAtoms(
        extractedAtoms,
        userId,
        savedNoteId
      );

      if (success) {
        console.log(`Successfully saved ${extractedAtoms.length} atoms`);
        setIsAllSaved(true);

        showNotification(
          "Knowledge Base Updated!",
          `Successfully saved ${extractedAtoms.length} atoms to your personal library. They're now ready for spaced repetition learning.`,
          "success"
        );
      } else {
        showNotification(
          "Save Failed",
          "Unable to save atoms to your knowledge base. Please check your connection and try again.",
          "error"
        );
      }
    } catch (error) {
      console.error("Error saving atoms:", error);
      showNotification(
        "Unexpected Error",
        "An error occurred while saving your atoms. Please try again or contact support.",
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  }, [extractedAtoms]);

  const resetExtractionState = useCallback(() => {
    setExtractedAtoms([]);
    setIsAllSaved(false);
    setHasExtractedCurrentContent(false);
  }, []);

  return {
    // State
    extractedAtoms,
    isExtracting,
    isSaving,
    isAllSaved,
    hasExtractedCurrentContent,

    // Actions
    extractAtoms,
    editAtom,
    deleteAtom,
    addManualAtom,
    saveAllAtoms,
    resetExtractionState,
    setIsAllSaved,
    setHasExtractedCurrentContent,
  };
}
