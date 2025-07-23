import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';

// Services
import { atomService, UIAtom } from '@/src/services/api/atomService';
import { useToastContext } from '@/src/contexts/ToastContext';

export function useTrashAtoms(userId?: string) {
  // State
  const [trashAtoms, setTrashAtoms] = useState<UIAtom[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { success: showToastSuccess, error: showToastError } = useToastContext();

  // Fetch trash atoms
  const fetchTrashAtoms = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    setError(null);

    try {
      console.log('[useTrashAtoms] Fetching trash atoms for user:', userId);
      const atoms = await atomService.getTrashAtoms(userId);
      
      console.log('[useTrashAtoms] Fetched trash atoms:', atoms.length);
      setTrashAtoms(atoms);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch trash atoms';
      console.error('[useTrashAtoms] Error fetching trash atoms:', errorMessage);
      setError(errorMessage);
      Alert.alert('Error', 'Failed to load trash atoms');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  // Refresh trash atoms
  const refreshTrashAtoms = useCallback(async () => {
    await fetchTrashAtoms();
  }, [fetchTrashAtoms]);

  // Restore atom from trash
  const restoreAtom = useCallback(async (atomId: string): Promise<boolean> => {
    if (!userId) {
      showToastError('User not authenticated');
      return false;
    }

    try {
      console.log('[useTrashAtoms] Restoring atom:', atomId);
      const success = await atomService.restoreAtom(atomId, userId);
      
      if (success) {
        // Remove from trash list
        setTrashAtoms(prev => prev.filter(atom => atom.atomId !== atomId));
        showToastSuccess('Atom restored successfully!');
        return true;
      } else {
        showToastError('Failed to restore atom');
        return false;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to restore atom';
      console.error('[useTrashAtoms] Error restoring atom:', errorMessage);
      showToastError(errorMessage);
      return false;
    }
  }, [userId]);

  // Permanently delete atom
  const permanentlyDeleteAtom = useCallback(async (atomId: string): Promise<boolean> => {
    if (!userId) {
      showToastError('User not authenticated');
      return false;
    }

    try {
      console.log('[useTrashAtoms] Permanently deleting atom:', atomId);
      const success = await atomService.permanentlyDeleteAtom(atomId, userId);
      
      if (success) {
        // Remove from trash list
        setTrashAtoms(prev => prev.filter(atom => atom.atomId !== atomId));
        showToastSuccess('Atom permanently deleted!');
        return true;
      } else {
        showToastError('Failed to permanently delete atom');
        return false;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to permanently delete atom';
      console.error('[useTrashAtoms] Error permanently deleting atom:', errorMessage);
      showToastError(errorMessage);
      return false;
    }
  }, [userId]);

  // Empty entire trash
  const emptyTrash = useCallback(async (): Promise<boolean> => {
    if (!userId) {
      Alert.alert('Error', 'User not authenticated');
      return false;
    }

    if (trashAtoms.length === 0) {
      Alert.alert('Info', 'Trash is already empty');
      return true;
    }

    try {
      console.log('[useTrashAtoms] Emptying trash for user:', userId);
      const success = await atomService.emptyTrash(userId);
      
      if (success) {
        // Clear trash list
        setTrashAtoms([]);
        return true;
      } else {
        Alert.alert('Error', 'Failed to empty trash');
        return false;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to empty trash';
      console.error('[useTrashAtoms] Error emptying trash:', errorMessage);
      Alert.alert('Error', errorMessage);
      return false;
    }
  }, [userId, trashAtoms.length]);

  // Soft delete atom (move to trash) - for use in other components
  const moveToTrash = useCallback(async (atomId: string): Promise<boolean> => {
    if (!userId) {
      Alert.alert('Error', 'User not authenticated');
      return false;
    }

    try {
      console.log('[useTrashAtoms] Moving atom to trash:', atomId);
      const success = await atomService.softDeleteAtom(atomId, userId);
      
      if (success) {
        Alert.alert('Success', 'Atom moved to trash');
        // Refresh trash atoms to include the newly deleted one
        await fetchTrashAtoms();
        return true;
      } else {
        Alert.alert('Error', 'Failed to move atom to trash');
        return false;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to move atom to trash';
      console.error('[useTrashAtoms] Error moving atom to trash:', errorMessage);
      Alert.alert('Error', errorMessage);
      return false;
    }
  }, [userId, fetchTrashAtoms]);

  // Batch restore atoms
  const batchRestoreAtoms = useCallback(async (atomIds: string[]): Promise<{ success: number; failed: number }> => {
    if (!userId) {
      Alert.alert('Error', 'User not authenticated');
      return { success: 0, failed: atomIds.length };
    }

    let successCount = 0;
    let failedCount = 0;

    for (const atomId of atomIds) {
      try {
        const success = await atomService.restoreAtom(atomId, userId);
        if (success) {
          successCount++;
        } else {
          failedCount++;
        }
      } catch (err) {
        console.error('[useTrashAtoms] Error restoring atom in batch:', atomId, err);
        failedCount++;
      }
    }

    // Refresh trash atoms
    if (successCount > 0) {
      await fetchTrashAtoms();
    }

    return { success: successCount, failed: failedCount };
  }, [userId, fetchTrashAtoms]);

  // Batch permanently delete atoms
  const batchPermanentlyDeleteAtoms = useCallback(async (atomIds: string[]): Promise<{ success: number; failed: number }> => {
    if (!userId) {
      Alert.alert('Error', 'User not authenticated');
      return { success: 0, failed: atomIds.length };
    }

    let successCount = 0;
    let failedCount = 0;

    for (const atomId of atomIds) {
      try {
        const success = await atomService.permanentlyDeleteAtom(atomId, userId);
        if (success) {
          successCount++;
        } else {
          failedCount++;
        }
      } catch (err) {
        console.error('[useTrashAtoms] Error permanently deleting atom in batch:', atomId, err);
        failedCount++;
      }
    }

    // Refresh trash atoms
    if (successCount > 0) {
      await fetchTrashAtoms();
    }

    return { success: successCount, failed: failedCount };
  }, [userId, fetchTrashAtoms]);

  // Get trash statistics
  const getTrashStats = useCallback(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getTime() - 86400000);
    const weekAgo = new Date(today.getTime() - 7 * 86400000);

    let todayCount = 0;
    let yesterdayCount = 0;
    let weekCount = 0;
    let olderCount = 0;

    trashAtoms.forEach(atom => {
      if (!atom.deletedAt) {
        olderCount++;
        return;
      }

      const deletedDate = new Date(atom.deletedAt);
      const deletedDay = new Date(deletedDate.getFullYear(), deletedDate.getMonth(), deletedDate.getDate());

      if (deletedDay.getTime() === today.getTime()) {
        todayCount++;
      } else if (deletedDay.getTime() === yesterday.getTime()) {
        yesterdayCount++;
      } else if (deletedDate >= weekAgo) {
        weekCount++;
      } else {
        olderCount++;
      }
    });

    return {
      total: trashAtoms.length,
      today: todayCount,
      yesterday: yesterdayCount,
      thisWeek: weekCount,
      older: olderCount,
    };
  }, [trashAtoms]);

  // Initial fetch on mount and when userId changes
  useEffect(() => {
    if (userId) {
      fetchTrashAtoms();
    }
  }, [userId, fetchTrashAtoms]);

  return {
    // State
    trashAtoms,
    isLoading,
    error,
    
    // Actions
    refreshTrashAtoms,
    restoreAtom,
    permanentlyDeleteAtom,
    emptyTrash,
    moveToTrash,
    
    // Batch operations
    batchRestoreAtoms,
    batchPermanentlyDeleteAtoms,
    
    // Utilities
    getTrashStats,
  };
}