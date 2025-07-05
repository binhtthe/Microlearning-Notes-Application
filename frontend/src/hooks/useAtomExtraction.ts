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

  const editAtom = useCallback(async (
    atomId: string,
    updatedAtom: { title: string; content: string; tags: string[]; importance?: number; difficulty?: number }
  ) => {
    console.log("Edit atom:", atomId, updatedAtom);

    setExtractedAtoms((atoms) =>
      atoms.map((atom) =>
        atom.id === atomId ? { ...atom, ...updatedAtom } : atom
      )
    );

    try {
      const success = await atomService.updateAtom(atomId, {
        title: updatedAtom.title,
        content: updatedAtom.content,
        tags: updatedAtom.tags,
        importanceScore: updatedAtom.importance,
        difficultyScore: updatedAtom.difficulty
      });
      if (!success) {
        console.error("Failed to update atom on server");
      }
    } catch (error) {
      console.error("Error updating atom:", error);
    }
  }, []);

  const deleteAtom = useCallback((atomId: string) => {
    setExtractedAtoms((atoms) => atoms.filter((atom) => atom.id !== atomId));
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
    saveAllAtoms,
    resetExtractionState,
    setIsAllSaved,
    setHasExtractedCurrentContent,
  };
}
