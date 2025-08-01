import React, { useState, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Alert,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Components
import { ThemedView, ThemedText } from '@/src/components/shared/common';
import { TrashAtomCard } from '@/src/components/atoms/TrashAtomCard';
import { EmptyTrashModal } from '@/src/components/atoms/EmptyTrashModal';
import { TrashNoteCard } from '@/src/components/notes/TrashNoteCard';
import { EnhancedPermanentDeleteModal } from '@/src/components/notes/EnhancedPermanentDeleteModal';
import { EnhancedRestoreModal } from '@/src/components/notes/EnhancedRestoreModal';

// Hooks
import { useThemeColor } from '@/src/hooks';
import { useTrashAtoms } from '@/src/hooks/atoms/useTrashAtoms';
import { useTrashNotes } from '@/src/hooks/notes/useTrashNotes';

// Context
import { useAuth } from '@/src/context/AuthContext';
import { useToastContext } from '@/src/contexts/ToastContext';

// Services
import { TrashNoteResponse } from '@/src/services/api/notesService';
import { atomService } from '@/src/services/api/atomService';
import { currentColors } from '@/src/constants';

export default function TrashScreen() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const toast = useToastContext();
  console.log('TrashScreen user:', user, 'isAuthenticated:', isAuthenticated, 'isLoading:', isLoading);
  const insets = useSafeAreaInsets();
  
  // Tab state
  const [activeTab, setActiveTab] = useState<'atoms' | 'notes'>('notes');
  
  // Atoms state
  const userId = user?.userid || '';
  console.log('TrashScreen userId:', userId);
  const {
    trashAtoms,
    isLoading: atomsLoading,
    refreshTrashAtoms,
    restoreAtom,
    permanentlyDeleteAtom,
    emptyTrash,
  } = useTrashAtoms(userId);

  // Notes state
  const {
    trashNotes,
    isLoading: notesLoading,
    refreshTrashNotes,
    restoreNote: restoreNoteFromHook,
    permanentlyDeleteNote: permanentlyDeleteNoteFromHook,
    emptyTrash: emptyNotesTrash,
  } = useTrashNotes(userId);
  const [selectedNotes, setSelectedNotes] = useState<Set<string>>(new Set());

  // Calculate atom count for each note
  const getAtomCountForNote = useCallback((noteId: string) => {
    const count = trashAtoms.filter(atom => atom.noteId === noteId).length;
    console.log(`[TRASH] Note ${noteId} has ${count} atoms in trash`);
    return count;
  }, [trashAtoms]);

  // Common state
  const [selectedAtoms, setSelectedAtoms] = useState<Set<string>>(new Set());
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [showEmptyTrashModal, setShowEmptyTrashModal] = useState(false);

  // Enhanced permanent delete modal state
  const [showEnhancedDeleteModal, setShowEnhancedDeleteModal] = useState(false);
  const [selectedNoteForEnhancedDelete, setSelectedNoteForEnhancedDelete] = useState<{
    noteId: string;
    title: string;
  } | null>(null);
  const [isEnhancedDeleting, setIsEnhancedDeleting] = useState(false);

  // Enhanced restore modal state
  const [showEnhancedRestoreModal, setShowEnhancedRestoreModal] = useState(false);
  const [selectedNoteForEnhancedRestore, setSelectedNoteForEnhancedRestore] = useState<{
    noteId: string;
    title: string;
  } | null>(null);
  const [isEnhancedRestoring, setIsEnhancedRestoring] = useState(false);

  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const borderColor = useThemeColor({}, 'border');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = '#7c3aed';
  const dangerColor = '#dc2626';

  const handleBack = () => {
    router.back();
  };

  // Load data on mount and tab change
  useEffect(() => {
    if (activeTab === 'notes') {
      refreshTrashNotes();
    }
  }, [activeTab, refreshTrashNotes]);

  // Debug logging for trash data
  useEffect(() => {
    console.log(`[TRASH] Total notes in trash: ${trashNotes.length}`);
    console.log(`[TRASH] Total atoms in trash: ${trashAtoms.length}`);
    console.log(`[TRASH] Atoms with noteId:`, trashAtoms.map(atom => ({ atomId: atom.atomId, noteId: atom.noteId })));
  }, [trashNotes, trashAtoms]);

  const handleRefresh = useCallback(async () => {
    if (activeTab === 'atoms') {
      await refreshTrashAtoms();
    } else {
      await refreshTrashNotes();
    }
  }, [activeTab, refreshTrashAtoms, refreshTrashNotes]);

  const handleSelectAtom = (atomId: string) => {
    const newSelected = new Set(selectedAtoms);
    if (newSelected.has(atomId)) {
      newSelected.delete(atomId);
    } else {
      newSelected.add(atomId);
    }
    setSelectedAtoms(newSelected);
  };

  const handleSelectNote = (noteId: string) => {
    const newSelected = new Set(selectedNotes);
    if (newSelected.has(noteId)) {
      newSelected.delete(noteId);
    } else {
      newSelected.add(noteId);
    }
    setSelectedNotes(newSelected);
  };

  const handleSelectAll = () => {
    if (activeTab === 'atoms') {
      if (selectedAtoms.size === trashAtoms.length) {
        setSelectedAtoms(new Set());
      } else {
        setSelectedAtoms(new Set(trashAtoms.map(atom => atom.atomId)));
      }
    } else {
      if (selectedNotes.size === trashNotes.length) {
        setSelectedNotes(new Set());
      } else {
        setSelectedNotes(new Set(trashNotes.map(note => note.noteId)));
      }
    }
  };

  const handleRestoreSelected = async () => {
    if (activeTab === 'atoms') {
      if (selectedAtoms.size === 0) return;

      Alert.alert(
        'Restore Atoms',
        `Are you sure you want to restore ${selectedAtoms.size} atom(s)?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            onPress: async () => {
              const selectedIds = Array.from(selectedAtoms);
              let successCount = 0;
              
              for (const atomId of selectedIds) {
                const success = await restoreAtom(atomId);
                if (success) successCount++;
              }
              
              setSelectedAtoms(new Set());
              setIsSelectMode(false);
              
              if (successCount === selectedIds.length) {
                toast.success(`${successCount} atom${successCount === 1 ? '' : 's'} restored successfully`);
              } else {
                toast.warning(`${successCount} of ${selectedIds.length} atom(s) restored`);
              }
            }
          }
        ]
      );
    } else {
      if (selectedNotes.size === 0 || !userId) return;

      Alert.alert(
        'Restore Notes',
        `Are you sure you want to restore ${selectedNotes.size} note(s)?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            onPress: async () => {
              const selectedIds = Array.from(selectedNotes);
              let successCount = 0;
              
              for (const noteId of selectedIds) {
                const success = await restoreNoteFromHook(noteId);
                if (success) successCount++;
              }
              
              setSelectedNotes(new Set());
              setIsSelectMode(false);
              
              if (successCount === selectedIds.length) {
                toast.success(`${successCount} note${successCount === 1 ? '' : 's'} restored successfully`);
              } else {
                toast.warning(`${successCount} of ${selectedIds.length} note(s) restored`);
              }
            }
          }
        ]
      );
    }
  };

  const handlePermanentDeleteSelected = async () => {
    if (activeTab === 'atoms') {
      if (selectedAtoms.size === 0) return;

      Alert.alert(
        'Permanent Delete',
        `Are you sure you want to permanently delete ${selectedAtoms.size} atom(s)? This action cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete Forever',
            style: 'destructive',
            onPress: async () => {
              const selectedIds = Array.from(selectedAtoms);
              let successCount = 0;
              
              for (const atomId of selectedIds) {
                const success = await permanentlyDeleteAtom(atomId);
                if (success) successCount++;
              }
              
              setSelectedAtoms(new Set());
              setIsSelectMode(false);
              
              if (successCount === selectedIds.length) {
                toast.success(`${successCount} atom${successCount === 1 ? '' : 's'} permanently deleted`);
              } else {
                toast.warning(`${successCount} of ${selectedIds.length} atom(s) deleted`);
              }
            }
          }
        ]
      );
    } else {
      if (selectedNotes.size === 0 || !userId) return;

      Alert.alert(
        'Permanent Delete',
        `Are you sure you want to permanently delete ${selectedNotes.size} note(s)? This action cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete Forever',
            style: 'destructive',
            onPress: async () => {
              const selectedIds = Array.from(selectedNotes);
              let successCount = 0;
              
              for (const noteId of selectedIds) {
                const success = await permanentlyDeleteNoteFromHook(noteId);
                if (success) successCount++;
              }
              
              setSelectedNotes(new Set());
              setIsSelectMode(false);
              
              if (successCount === selectedIds.length) {
                toast.success(`${successCount} note${successCount === 1 ? '' : 's'} permanently deleted`);
              } else {
                toast.warning(`${successCount} of ${selectedIds.length} note(s) deleted`);
              }
            }
          }
        ]
      );
    }
  };

  const handleEmptyTrash = () => {
    setShowEmptyTrashModal(true);
  };

  const confirmEmptyTrash = async () => {
    let success = false;
    
    if (activeTab === 'atoms') {
      success = await emptyTrash();
    } else {
      success = await emptyNotesTrash();
    }
    
    setShowEmptyTrashModal(false);
    
    if (success) {
      toast.success(`${activeTab === 'atoms' ? 'Atoms' : 'Notes'} trash emptied successfully`);
      setSelectedAtoms(new Set());
      setSelectedNotes(new Set());
      setIsSelectMode(false);
    } else {
      toast.error('Failed to empty trash');
    }
  };

  const toggleSelectMode = () => {
    setIsSelectMode(!isSelectMode);
    setSelectedAtoms(new Set());
    setSelectedNotes(new Set());
  };

  const renderAtomItem = ({ item }: { item: any }) => (
    <TrashAtomCard
      atom={item}
      isSelected={selectedAtoms.has(item.atomId)}
      isSelectMode={isSelectMode}
      onSelect={() => handleSelectAtom(item.atomId)}
      onRestore={() => restoreAtom(item.atomId)}
      onPermanentDelete={() => permanentlyDeleteAtom(item.atomId)}
    />
  );

  const renderNoteItem = ({ item }: { item: TrashNoteResponse }) => (
    <TrashNoteCard
      note={item}
      atomCount={getAtomCountForNote(item.noteId)}
      isSelected={selectedNotes.has(item.noteId)}
      isSelectMode={isSelectMode}
      onSelect={() => handleSelectNote(item.noteId)}
      onRestore={() => handleRestoreNote(item.noteId)}
      onPermanentDelete={() => handlePermanentDeleteNote(item.noteId)}
    />
  );

  const handleRestoreNote = async (noteId: string) => {
    // Find the note to get its title
    const note = trashNotes.find(n => n.noteId === noteId);
    if (!note) {
      toast.error('Note not found');
      return;
    }

    // Show enhanced restore modal
    setSelectedNoteForEnhancedRestore({
      noteId: noteId,
      title: note.title
    });
    setShowEnhancedRestoreModal(true);
  };

  const handleEnhancedRestoreConfirm = async (selectedAtomIds: string[]) => {
    if (!selectedNoteForEnhancedRestore || !userId) {
      toast.error('Missing required information');
      return;
    }

    setIsEnhancedRestoring(true);

    try {
      console.log('🔄 [ENHANCED RESTORE] Starting enhanced restoration');
      console.log('🔄 [ENHANCED RESTORE] Note:', selectedNoteForEnhancedRestore.noteId);
      console.log('🔄 [ENHANCED RESTORE] Selected atoms:', selectedAtomIds.length);

      // First, restore selected atoms if any
      if (selectedAtomIds.length > 0) {
        console.log('🔄 [ENHANCED RESTORE] Restoring atoms...');
        const atomRestoreResult = await atomService.batchRestoreAtomsFromTrash(selectedAtomIds, userId);

        if (!atomRestoreResult.success) {
          console.error('❌ [ENHANCED RESTORE] Failed to restore some atoms:', atomRestoreResult.errors);
          toast.warning(
            `${atomRestoreResult.restoredCount} atoms restored successfully. ${atomRestoreResult.errors.length} errors occurred.`
          );
        } else {
          console.log('✅ [ENHANCED RESTORE] All atoms restored successfully');
        }
      }

      // Then, restore the note
      console.log('🔄 [ENHANCED RESTORE] Restoring note...');
      const noteRestoreSuccess = await restoreNoteFromHook(selectedNoteForEnhancedRestore.noteId);

      if (noteRestoreSuccess) {
        console.log('✅ [ENHANCED RESTORE] Note restored successfully');
        const message = selectedAtomIds.length > 0
          ? `"${selectedNoteForEnhancedRestore.title}" and ${selectedAtomIds.length} atom${selectedAtomIds.length === 1 ? '' : 's'} restored successfully`
          : `"${selectedNoteForEnhancedRestore.title}" restored successfully`;
        toast.success(message);
      } else {
        console.error('❌ [ENHANCED RESTORE] Failed to restore note');
        toast.error('Failed to restore note');
      }

    } catch (error) {
      console.error('💥 [ENHANCED RESTORE] Error during enhanced restoration:', error);
      toast.error('An error occurred during restoration');
    } finally {
      setIsEnhancedRestoring(false);
      setShowEnhancedRestoreModal(false);
      setSelectedNoteForEnhancedRestore(null);
    }
  };

  const handleEnhancedRestoreCancel = () => {
    setShowEnhancedRestoreModal(false);
    setSelectedNoteForEnhancedRestore(null);
  };

  const handlePermanentDeleteNote = async (noteId: string) => {
    // Find the note to get its title
    const note = trashNotes.find(n => n.noteId === noteId);
    if (!note) {
      toast.error('Note not found');
      return;
    }

    // Show enhanced permanent delete modal
    setSelectedNoteForEnhancedDelete({
      noteId: noteId,
      title: note.title
    });
    setShowEnhancedDeleteModal(true);
  };

  const handleEnhancedDeleteConfirm = async (selectedAtomIds: string[]) => {
    if (!selectedNoteForEnhancedDelete || !userId) {
      toast.error('Missing required information');
      return;
    }

    setIsEnhancedDeleting(true);

    try {
      console.log('🗑️ [ENHANCED DELETE] Starting enhanced permanent deletion');
      console.log('🗑️ [ENHANCED DELETE] Note:', selectedNoteForEnhancedDelete.noteId);
      console.log('🗑️ [ENHANCED DELETE] Selected atoms:', selectedAtomIds.length);

      // First, permanently delete selected atoms if any
      if (selectedAtomIds.length > 0) {
        console.log('🗑️ [ENHANCED DELETE] Permanently deleting atoms...');
        console.log('🗑️ [ENHANCED DELETE] Selected atom IDs for deletion:', selectedAtomIds);
        console.log('🗑️ [ENHANCED DELETE] User ID:', userId);
        const atomDeleteResult = await atomService.batchPermanentlyDeleteAtoms(selectedAtomIds, userId);

        if (!atomDeleteResult.success) {
          console.error('❌ [ENHANCED DELETE] Failed to delete some atoms:', atomDeleteResult.errors);
          toast.warning(
            `${atomDeleteResult.deletedCount} atoms deleted successfully. ${atomDeleteResult.errors.length} errors occurred.`
          );
        } else {
          console.log('✅ [ENHANCED DELETE] All atoms deleted successfully');
        }
      }

      // Then, permanently delete the note
      console.log('🗑️ [ENHANCED DELETE] Permanently deleting note...');
      const noteDeleteSuccess = await permanentlyDeleteNoteFromHook(selectedNoteForEnhancedDelete.noteId);

      if (noteDeleteSuccess) {
        console.log('✅ [ENHANCED DELETE] Note deleted successfully');
        const message = selectedAtomIds.length > 0
          ? `"${selectedNoteForEnhancedDelete.title}" and ${selectedAtomIds.length} atom${selectedAtomIds.length === 1 ? '' : 's'} permanently deleted`
          : `"${selectedNoteForEnhancedDelete.title}" permanently deleted`;
        toast.success(message);
      } else {
        console.error('❌ [ENHANCED DELETE] Failed to delete note');
        toast.error('Failed to permanently delete note');
      }

    } catch (error) {
      console.error('💥 [ENHANCED DELETE] Error during enhanced deletion:', error);
      toast.error('An error occurred during deletion');
    } finally {
      setIsEnhancedDeleting(false);
      setShowEnhancedDeleteModal(false);
      setSelectedNoteForEnhancedDelete(null);
    }
  };

  const handleEnhancedDeleteCancel = () => {
    setShowEnhancedDeleteModal(false);
    setSelectedNoteForEnhancedDelete(null);
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="trash-outline" size={64} color={mutedColor} />
      <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
        Trash is Empty
      </ThemedText>
      <ThemedText style={[styles.emptySubtitle, { color: mutedColor }]}>
        Deleted {activeTab} will appear here
      </ThemedText>
    </View>
  );

  const isTabLoading = activeTab === 'atoms' ? atomsLoading : notesLoading;
  const isTabEmpty = activeTab === 'atoms' ? trashAtoms.length === 0 : trashNotes.length === 0;

  if (!userId || isLoading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor }]}>  
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <Text style={{ fontSize: 16, opacity: 0.7 }}>Loading user...</Text>
        </View>
      </ThemedView>
    );
  }
  return (
    <ThemedView style={[styles.container, { backgroundColor, paddingTop: insets.top }]}>
      {/* Header - Custom giống trang chi tiết atom */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={24} color={currentColors.text} />
        </TouchableOpacity>
        <ThemedText style={styles.headerTitle}>
          Trash
        </ThemedText>
        <View style={styles.headerRight} />
      </View>

      {/* Tab Switcher */}
      <View style={[styles.tabContainer, { backgroundColor, borderBottomColor: borderColor }]}> 
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'notes' && { backgroundColor: primaryColor + '20' }
          ]}
          onPress={() => setActiveTab('notes')}
        >
          <Ionicons 
            name="document-text-outline" 
            size={20} 
            color={activeTab === 'notes' ? primaryColor : mutedColor} 
          />
          <ThemedText style={[
            styles.tabButtonText,
            { color: activeTab === 'notes' ? primaryColor : mutedColor }
          ]}>
            Notes ({trashNotes.length})
          </ThemedText>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'atoms' && { backgroundColor: primaryColor + '20' }
          ]}
          onPress={() => setActiveTab('atoms')}
        >
          <Ionicons 
            name="book-outline" 
            size={20} 
            color={activeTab === 'atoms' ? primaryColor : mutedColor} 
          />
          <ThemedText style={[
            styles.tabButtonText,
            { color: activeTab === 'atoms' ? primaryColor : mutedColor }
          ]}>
            Atoms ({trashAtoms.length})
          </ThemedText>
        </TouchableOpacity>
      </View>

      {/* Selection Actions Bar */}
      {isSelectMode && ((activeTab === 'atoms' && selectedAtoms.size > 0) || (activeTab === 'notes' && selectedNotes.size > 0)) && (
        <View style={[styles.selectionBar, { backgroundColor, borderBottomColor: borderColor }]}>
          <TouchableOpacity
            style={styles.selectionButton}
            onPress={handleSelectAll}
          >
            <ThemedText style={[styles.selectionButtonText, { color: primaryColor }]}>
              {((activeTab === 'atoms' && selectedAtoms.size === trashAtoms.length) || 
                (activeTab === 'notes' && selectedNotes.size === trashNotes.length)) ? 'Deselect All' : 'Select All'}
            </ThemedText>
          </TouchableOpacity>

          <View style={styles.selectionActions}>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: primaryColor }]}
              onPress={handleRestoreSelected}
            >
              <Ionicons name="refresh" size={16} color="white" />
              <Text style={styles.actionButtonText}>Restore</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: dangerColor, marginLeft: 8 }]}
              onPress={handlePermanentDeleteSelected}
            >
              <Ionicons name="trash" size={16} color="white" />
              <Text style={styles.actionButtonText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Content List or Loading */}
      {isTabLoading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <ActivityIndicator size="large" color={primaryColor} />
          <Text style={{ fontSize: 16, opacity: 0.7, marginTop: 12 }}>Loading data...</Text>
        </View>
      ) : (
        <FlatList
          data={activeTab === 'atoms' ? (trashAtoms as any[]) : (trashNotes as any[])}
          renderItem={activeTab === 'atoms' ? renderAtomItem : renderNoteItem}
          keyExtractor={(item) => activeTab === 'atoms' ? (item as any).atomId : (item as any).noteId}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl
              refreshing={isTabLoading}
              onRefresh={handleRefresh}
              tintColor={primaryColor}
            />
          }
          ListEmptyComponent={renderEmptyState}
          extraData={{ selectedAtoms, selectedNotes, isSelectMode, trashAtoms, trashNotes }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Empty Trash Confirmation Modal */}
      <EmptyTrashModal
        visible={showEmptyTrashModal}
        atomCount={activeTab === 'atoms' ? trashAtoms.length : trashNotes.length}
        onConfirm={confirmEmptyTrash}
        onCancel={() => setShowEmptyTrashModal(false)}
      />

      {/* Enhanced Permanent Delete Modal */}
      {selectedNoteForEnhancedDelete && (
        <EnhancedPermanentDeleteModal
          visible={showEnhancedDeleteModal}
          noteId={selectedNoteForEnhancedDelete.noteId}
          noteTitle={selectedNoteForEnhancedDelete.title}
          onConfirm={handleEnhancedDeleteConfirm}
          onCancel={handleEnhancedDeleteCancel}
          isLoading={isEnhancedDeleting}
        />
      )}

      {/* Enhanced Restore Modal */}
      {selectedNoteForEnhancedRestore && (
        <EnhancedRestoreModal
          visible={showEnhancedRestoreModal}
          noteId={selectedNoteForEnhancedRestore.noteId}
          noteTitle={selectedNoteForEnhancedRestore.title}
          onConfirm={handleEnhancedRestoreConfirm}
          onCancel={handleEnhancedRestoreCancel}
          isLoading={isEnhancedRestoring}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
  },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  selectionButton: {
    padding: 8,
  },
  selectionButtonText: {
    fontSize: 16,
    fontWeight: '500',
  },
  selectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  actionButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
  },
  listContainer: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    textAlign: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
  },
});