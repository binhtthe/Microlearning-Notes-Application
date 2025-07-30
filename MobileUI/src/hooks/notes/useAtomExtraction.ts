import { useState, useEffect, useRef } from 'react';
import { atomService, UIAtom } from '@/src/services/api/atomService';
import { useAuth } from '@/src/context/AuthContext';
import { notesService } from '@/src/services/api/notesService';
import { useToastContext } from '@/src/contexts/ToastContext';

interface UseAtomExtractionProps {
  content: string;
  savedNoteId?: string;
  onContentChanged: () => void;
}

export function useAtomExtraction({
  content,
  savedNoteId,
  onContentChanged,
}: UseAtomExtractionProps) {
  // State for atoms
  const [extractedAtoms, setExtractedAtoms] = useState<UIAtom[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAllSaved, setIsAllSaved] = useState(false);
  const [hasExtractedCurrentContent, setHasExtractedCurrentContent] = useState(false);
  const [hasLoadedExistingAtoms, setHasLoadedExistingAtoms] = useState(false);
  const [editingAtomId, setEditingAtomId] = useState<string | null>(null);
  const [isLoadingExistingAtoms, setIsLoadingExistingAtoms] = useState(false);

  // Get user information from auth context
  const { user } = useAuth();

  // Get toast functions
  const { success, error: showError, info } = useToastContext();

  // Add safety mechanisms to prevent React errors
  const isMountedRef = useRef(true);
  const isUpdatingRef = useRef(false);

  // Track user interaction to reset hasExtractedCurrentContent when user starts editing
  const [userHasStartedEditing, setUserHasStartedEditing] = useState(false);
  
  // Function to call when user starts editing (focus on title or content)
  const handleUserStartedEditing = () => {
    if (!userHasStartedEditing && hasLoadedExistingAtoms) {
      setHasExtractedCurrentContent(false);
      setUserHasStartedEditing(true);
    }
  };

  // Load existing atoms when note ID is available
  useEffect(() => {
    const loadExistingAtoms = async () => {
      if (!savedNoteId) {
        return;
      }

      try {
        if (!isMountedRef.current) return;
        setIsLoadingExistingAtoms(true);

        const response = await notesService.getAtomsByNoteId(savedNoteId);
        
        if (!isMountedRef.current) return;

        if (response.data?.success && response.data.data) {
          const uiAtoms = atomService.transformAtomsForUI(response.data.data);
          setExtractedAtoms(uiAtoms);
          setIsAllSaved(true);
          setHasLoadedExistingAtoms(true);
          setHasExtractedCurrentContent(true);
        } else if (response.data?.data && Array.isArray(response.data.data)) {
          // Handle different API response format: {data: [...]}
          const uiAtoms = atomService.transformAtomsForUI(response.data.data);
          setExtractedAtoms(uiAtoms);
          setIsAllSaved(true);
          setHasLoadedExistingAtoms(true);
          setHasExtractedCurrentContent(true);
        } else {
          setExtractedAtoms([]);
          setHasLoadedExistingAtoms(false);
        }
      } catch (error) {
        console.error('Error loading existing atoms:', error);
      } finally {
        if (isMountedRef.current) {
          setIsLoadingExistingAtoms(false);
        }
      }
    };

    loadExistingAtoms();
  }, [savedNoteId]);

  // Handle extract atoms
  const handleExtractAtoms = async () => {
    if (!content.trim() || !isMountedRef.current || isUpdatingRef.current) {
      return;
    }
    
    isUpdatingRef.current = true;
    setIsExtracting(true);
    
    try {
      // Get current user ID from auth context
      const userId = user?.userid || 'anonymous';
      
      // Calculate optimal chunk parameters
      const extractionParams = atomService.getExtractionParameters(content);
      console.log(`Content length: ${content.length} chars, will use chunk size: ${extractionParams.chunkSize}, overlap: ${extractionParams.chunkOverlap}`);
      
      const extractRequest = {
        userId: userId,
        content: content,
        chunkSize: extractionParams.chunkSize,
        chunkOverlap: extractionParams.chunkOverlap,
        noteId: savedNoteId, // Use saved note ID if available
      };
      
      const extractionResult = await atomService.extractAtoms(extractRequest);

      // Check mount state before updating state
      if (!isMountedRef.current) return;

      if (extractionResult.success && extractionResult.extractedAtoms) {
        const uiAtoms = atomService.transformAtomsForUI(extractionResult.extractedAtoms);
        setExtractedAtoms(uiAtoms);
        setIsAllSaved(false);
        setHasExtractedCurrentContent(true);
        setHasLoadedExistingAtoms(false); // Clear existing atoms flag since we have new atoms

        if (uiAtoms.length > 0) {
          success(`${uiAtoms.length} atoms extracted. Tap the atoms button in the header to review and save them.`);
        } else {
          info('No atoms were extracted from this content.');
        }
      } else {
        // Fallback to mock extraction if API fails
        console.log('Falling back to mock extraction...');
        const fallbackAtoms = atomService.generateFallbackAtoms(content);
        setExtractedAtoms(fallbackAtoms);
        setIsAllSaved(false);
        setHasExtractedCurrentContent(true);
        setHasLoadedExistingAtoms(false); // Clear existing atoms flag
        success(`${fallbackAtoms.length} atoms extracted. Tap the atoms button in the header to review and save them.`);
      }
      
    } catch (error) {
      console.error('Error extracting atoms:', error);
      if (isMountedRef.current) {
        showError('Unable to extract atoms. Please try again.');
      }
    } finally {
      if (isMountedRef.current) {
        setIsExtracting(false);
      }
      isUpdatingRef.current = false;
    }
  };
  
  // Handle save all atoms
  const handleSaveAllAtoms = async () => {
    if (extractedAtoms.length === 0) {
      showError('There are no atoms to save. Please extract atoms first.');
      return;
    }
    
    setIsSaving(true);
    
    try {
      // Get current user ID from auth context
      const userId = user?.userid || 'anonymous';
      
      console.log(`Attempting to save ${extractedAtoms.length} atoms for user ${userId}`);
      
      const saveSuccess = await atomService.saveExtractedAtoms(extractedAtoms, userId, savedNoteId);

      if (saveSuccess) {
        console.log(`Successfully saved ${extractedAtoms.length} atoms`);
        setIsAllSaved(true);

        success(`Successfully saved ${extractedAtoms.length} atoms to your personal library. They're now ready for spaced repetition learning.`);
      } else {
        showError('Unable to save atoms to your knowledge base. Please check your connection and try again.');
      }
    } catch (error) {
      console.error('Error saving atoms:', error);
      showError('An error occurred while saving your atoms. Please try again or contact support.');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle atom editing
  const handleEditAtom = async (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => {
    console.log('Edit atom:', atomId, updatedAtom);
    
    // Update the atom in the local state immediately for better UX
    setExtractedAtoms(atoms =>
      atoms.map(atom =>
        atom.atomId === atomId
          ? { ...atom, ...updatedAtom }
          : atom
      )
    );
    
    // Call API to update atom in backend
    try {
      // Find the current atom to get the required scores
      const currentAtom = extractedAtoms.find(atom => atom.atomId === atomId);
      const updateRequest = {
        ...updatedAtom,
        importanceScore: currentAtom?.importanceScore || 5,
        difficultyScore: currentAtom?.difficultyScore || 5,
      };
      const success = await atomService.updateAtom(atomId, updateRequest);
      if (!success) {
        console.error('Failed to update atom on server');
        // Optionally revert the local change or show error message
      }
    } catch (error) {
      console.error('Error updating atom:', error);
      // Optionally revert the local change or show error message
    }
  };

  const handleDeleteAtom = (atomId: string) => {
    setExtractedAtoms(atoms => atoms.filter(atom => atom.atomId !== atomId));
  };

  const handleToggleAtomEdit = (atomId: string) => {
    setEditingAtomId(editingAtomId === atomId ? null : atomId);
  };

  // Reset atoms when content changes
  const resetAtomsForContentChange = () => {
    // Don't clear existing atoms, just mark that current content hasn't been extracted
    setHasExtractedCurrentContent(false);
    onContentChanged();
  };

  // Clear all atoms
  const clearAllAtoms = () => {
    setExtractedAtoms([]);
    setIsAllSaved(false);
    setHasExtractedCurrentContent(false);
    setHasLoadedExistingAtoms(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      isUpdatingRef.current = false;
    };
  }, []);

  return {
    // State
    extractedAtoms,
    isExtracting,
    isSaving,
    isAllSaved,
    hasExtractedCurrentContent,
    hasLoadedExistingAtoms,
    editingAtomId,
    isLoadingExistingAtoms,
    userHasStartedEditing,

    // Actions
    handleExtractAtoms,
    handleSaveAllAtoms,
    handleEditAtom,
    handleDeleteAtom,
    handleToggleAtomEdit,
    handleUserStartedEditing,
    resetAtomsForContentChange,
    clearAllAtoms,
  };
}
