import { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { notesService } from '@/src/services/api/notesService';
import { useAuth } from '@/src/context/AuthContext';

interface UseDeleteNoteWithAtomsReturn {
  isDeleting: boolean;
  showModal: boolean;
  selectedNoteId: string | null;
  selectedNoteTitle: string;
  showDeleteModal: (noteId: string, noteTitle: string) => void;
  hideDeleteModal: () => void;
  confirmDelete: (selectedAtomIds: string[]) => Promise<boolean>;
}

export function useDeleteNoteWithAtoms(): UseDeleteNoteWithAtomsReturn {
  const { user } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [selectedNoteTitle, setSelectedNoteTitle] = useState('');

  const showDeleteModal = useCallback((noteId: string, noteTitle: string) => {
    setSelectedNoteId(noteId);
    setSelectedNoteTitle(noteTitle);
    setShowModal(true);
  }, []);

  const hideDeleteModal = useCallback(() => {
    setSelectedNoteId(null);
    setSelectedNoteTitle('');
    setShowModal(false);
  }, []);

  const confirmDelete = useCallback(async (selectedAtomIds: string[]): Promise<boolean> => {
    if (!selectedNoteId || !user?.userid) {
      Alert.alert('Error', 'Note ID or user authentication is missing');
      return false;
    }

    setIsDeleting(true);
    
    try {
      console.log('🗑️ Deleting note with atoms:', {
        noteId: selectedNoteId,
        userId: user.userid,
        atomCount: selectedAtomIds.length
      });

      const success = await notesService.softDeleteNoteWithAtoms(
        selectedNoteId,
        user.userid,
        selectedAtomIds
      );

      if (success) {
        Alert.alert(
          'Success',
          `Note "${selectedNoteTitle}" has been moved to recycle bin${selectedAtomIds.length > 0 ? ` along with ${selectedAtomIds.length} selected atoms` : ''}.`,
          [{ text: 'OK' }]
        );
        
        hideDeleteModal();
        return true;
      } else {
        Alert.alert(
          'Error',
          'Failed to delete the note. Please try again.',
          [{ text: 'OK' }]
        );
        return false;
      }
    } catch (error) {
      console.error('Error deleting note with atoms:', error);
      Alert.alert(
        'Error',
        'An unexpected error occurred while deleting the note.',
        [{ text: 'OK' }]
      );
      return false;
    } finally {
      setIsDeleting(false);
    }
  }, [selectedNoteId, selectedNoteTitle, user?.userid, hideDeleteModal]);

  return {
    isDeleting,
    showModal,
    selectedNoteId,
    selectedNoteTitle,
    showDeleteModal,
    hideDeleteModal,
    confirmDelete,
  };
}