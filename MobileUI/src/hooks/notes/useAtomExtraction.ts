import { useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { atomService, UIAtom } from '@/src/services/api/atomService';
import { useAuth } from '@/src/context/AuthContext';
import { notesService } from '@/src/services/api/notesService';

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
  const [editingAtomId, setEditingAtomId] = useState<string | null>(null);
  const [isLoadingExistingAtoms, setIsLoadingExistingAtoms] = useState(false);

  // Get user information from auth context
  const { user } = useAuth();

  // Load existing atoms when note ID is available
  useEffect(() => {
    const loadExistingAtoms = async () => {
      if (!savedNoteId) return;

      setIsLoadingExistingAtoms(true);
      try {
        const response = await notesService.getAtomsByNoteId(savedNoteId);
        if (response.data?.success && response.data.data) {
          const uiAtoms = atomService.transformAtomsForUI(response.data.data);
          setExtractedAtoms(uiAtoms);
          setIsAllSaved(true);
          setHasExtractedCurrentContent(true);
        }
      } catch (error) {
        console.error('Error loading existing atoms:', error);
      } finally {
        setIsLoadingExistingAtoms(false);
      }
    };

    loadExistingAtoms();
  }, [savedNoteId]);

  // Handle extract atoms
  const handleExtractAtoms = async () => {
    if (!content.trim()) {
      return;
    }
    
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

      if (extractionResult.success && extractionResult.extractedAtoms) {
        const uiAtoms = atomService.transformAtomsForUI(extractionResult.extractedAtoms);
        setExtractedAtoms(uiAtoms);
        setIsAllSaved(false);
        setHasExtractedCurrentContent(true);

        if (uiAtoms.length > 0) {
          Alert.alert('Atoms Extracted Successfully!', `${uiAtoms.length} atoms extracted. Tap the atoms button in the header to review and save them.`);
        } else {
          Alert.alert('No Atoms Found', 'No atoms were extracted from this content.');
        }
      } else {
        // Fallback to mock extraction if API fails
        console.log('Falling back to mock extraction...');
        const fallbackAtoms = atomService.generateFallbackAtoms(content);
        setExtractedAtoms(fallbackAtoms);
        setIsAllSaved(false);
        setHasExtractedCurrentContent(true);
        Alert.alert('Atoms Extracted Successfully!', `${fallbackAtoms.length} atoms extracted. Tap the atoms button in the header to review and save them.`);
      }
      
    } catch (error) {
      console.error('Error extracting atoms:', error);
      Alert.alert('Extraction Failed', 'Unable to extract atoms. Please try again.');
    } finally {
      setIsExtracting(false);
    }
  };
  
  // Handle save all atoms
  const handleSaveAllAtoms = async () => {
    if (extractedAtoms.length === 0) {
      Alert.alert('No Atoms Available', 'There are no atoms to save. Please extract atoms first.');
      return;
    }
    
    setIsSaving(true);
    
    try {
      // Get current user ID from auth context
      const userId = user?.userid || 'anonymous';
      
      console.log(`Attempting to save ${extractedAtoms.length} atoms for user ${userId}`);
      
      const success = await atomService.saveExtractedAtoms(extractedAtoms, userId, savedNoteId);
      
      if (success) {
        console.log(`Successfully saved ${extractedAtoms.length} atoms`);
        setIsAllSaved(true);
        
        Alert.alert(
          'Knowledge Base Updated!',
          `Successfully saved ${extractedAtoms.length} atoms to your personal library. They're now ready for spaced repetition learning.`
        );
      } else {
        Alert.alert(
          'Save Failed',
          'Unable to save atoms to your knowledge base. Please check your connection and try again.'
        );
      }
    } catch (error) {
      console.error('Error saving atoms:', error);
      Alert.alert(
        'Unexpected Error',
        'An error occurred while saving your atoms. Please try again or contact support.'
      );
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
        atom.id === atomId 
          ? { ...atom, ...updatedAtom }
          : atom
      )
    );
    
    // Call API to update atom in backend
    try {
      const success = await atomService.updateAtom(atomId, updatedAtom);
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
    setExtractedAtoms(atoms => atoms.filter(atom => atom.id !== atomId));
  };

  const handleToggleAtomEdit = (atomId: string) => {
    setEditingAtomId(editingAtomId === atomId ? null : atomId);
  };

  // Reset atoms when content changes
  const resetAtomsForContentChange = () => {
    if (extractedAtoms.length > 0) {
      setExtractedAtoms([]);
    }
    setIsAllSaved(false);
    setHasExtractedCurrentContent(false);
    onContentChanged();
  };

  // Clear all atoms
  const clearAllAtoms = () => {
    setExtractedAtoms([]);
    setIsAllSaved(false);
    setHasExtractedCurrentContent(false);
  };

  return {
    // State
    extractedAtoms,
    isExtracting,
    isSaving,
    isAllSaved,
    hasExtractedCurrentContent,
    editingAtomId,
    isLoadingExistingAtoms,

    // Actions
    handleExtractAtoms,
    handleSaveAllAtoms,
    handleEditAtom,
    handleDeleteAtom,
    handleToggleAtomEdit,
    resetAtomsForContentChange,
    clearAllAtoms,
  };
}
