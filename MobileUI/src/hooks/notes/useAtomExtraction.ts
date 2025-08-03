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
  
  // Function to call when user starts editing (focus on title or content, or actual content changes)
  const handleUserStartedEditing = () => {
    // If we have loaded existing atoms and user hasn't started editing yet, mark content as needing re-extraction
    if (!userHasStartedEditing && hasLoadedExistingAtoms) {
      setHasExtractedCurrentContent(false);
      setUserHasStartedEditing(true);
    }
    // If user has already started editing, we can call this multiple times safely
    else if (hasLoadedExistingAtoms && hasExtractedCurrentContent) {
      setHasExtractedCurrentContent(false);
      setUserHasStartedEditing(true);
    }
  };

  // Load existing atoms when note ID is available
  useEffect(() => {
    // Immediate execution to avoid async issues
    if (!savedNoteId) {
      return;
    }

    const loadExistingAtoms = async () => {
      try {
        if (!isMountedRef.current) {
          return;
        }
        setIsLoadingExistingAtoms(true);

        const response = await notesService.getAtomsByNoteId(savedNoteId);

        if (!isMountedRef.current) return;

        // Handle successful response
        // The actual API response structure is: { data: { atoms: Atom[], totalCount: number } }
        if (response.data?.data) {
          // Get atoms from the response - use lowercase 'atoms' as per actual API
          // Type assertion to handle mismatch between TypeScript types and actual API response
          const responseData = response.data.data as any;
          const atomsData = responseData.atoms || responseData.Atoms;

          if (Array.isArray(atomsData)) {
            const uiAtoms = atomService.transformAtomsForUI(atomsData);
            console.log('🔍 [ATOM EXTRACTION] Loaded existing atoms:', {
              atomsCount: uiAtoms.length,
              noteId: savedNoteId,
              totalCount: responseData.totalCount || responseData.TotalCount,
              atomsData: atomsData.slice(0, 2) // Log first 2 atoms for debugging
            });
            setExtractedAtoms(uiAtoms);
            setIsAllSaved(true);
            setHasLoadedExistingAtoms(true);
            setHasExtractedCurrentContent(true);
          } else {
            console.log('🔍 [ATOM EXTRACTION] No atoms found or invalid format:', atomsData);
            setExtractedAtoms([]);
            setHasLoadedExistingAtoms(false);
          }
        } else {
          console.log('🔍 [ATOM EXTRACTION] Invalid response format:', response.data);
          setExtractedAtoms([]);
          setHasLoadedExistingAtoms(false);
        }
      } catch (error) {
        console.error('Error loading existing atoms:', error);
        if (isMountedRef.current) {
          setExtractedAtoms([]);
          setHasLoadedExistingAtoms(false);
          setHasExtractedCurrentContent(false);
        }
      } finally {
        if (isMountedRef.current) {
          setIsLoadingExistingAtoms(false);
        }
      }
    };

    try {
      loadExistingAtoms().catch(error => {
        console.error('Unhandled error in loadExistingAtoms:', error);
      });
    } catch (error) {
      console.error('Synchronous error calling loadExistingAtoms:', error);
    }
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
        setUserHasStartedEditing(false); // Reset editing state since we've extracted current content

        if (uiAtoms.length > 0) {
          success(`${uiAtoms.length} atoms extracted. Tap the atoms button in the header to review and save them.`);
        } else {
          info('No atoms were extracted from this content.');
        }
      } else {
        // Fallback to mock extraction if API fails
        const fallbackAtoms = atomService.generateFallbackAtoms(content);
        setExtractedAtoms(fallbackAtoms);
        setIsAllSaved(false);
        setHasExtractedCurrentContent(true);
        setHasLoadedExistingAtoms(false); // Clear existing atoms flag
        setUserHasStartedEditing(false); // Reset editing state since we've extracted current content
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
      
      const saveSuccess = await atomService.saveExtractedAtoms(extractedAtoms, userId, savedNoteId);

      if (saveSuccess) {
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
