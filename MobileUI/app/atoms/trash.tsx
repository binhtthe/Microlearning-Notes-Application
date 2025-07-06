import React, { useState, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Alert,
  RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

// Components
import { ThemedView, ThemedText } from '@/src/components/shared/common';
import { TrashAtomCard } from '@/src/components/atoms/TrashAtomCard';
import { EmptyTrashModal } from '@/src/components/atoms/EmptyTrashModal';
import { TrashNoteCard } from '@/src/components/notes/TrashNoteCard';

// Hooks
import { useThemeColor } from '@/src/hooks';
import { useTrashAtoms } from '@/src/hooks/atoms/useTrashAtoms';
import { useTrashNotes } from '@/src/hooks/notes/useTrashNotes';

// Context
import { useAuth } from '@/src/context/AuthContext';

// Services
import { TrashNoteResponse } from '@/src/services/api/notesService';

export default function TrashScreen() {
  const { user } = useAuth();
  
  // Tab state
  const [activeTab, setActiveTab] = useState<'atoms' | 'notes'>('atoms');
  
  // Atoms state
  const {
    trashAtoms,
    isLoading: atomsLoading,
    refreshTrashAtoms,
    restoreAtom,
    permanentlyDeleteAtom,
    emptyTrash,
  } = useTrashAtoms(user?.id);

  // Notes state
  const {
    trashNotes,
    isLoading: notesLoading,
    refreshTrashNotes,
    restoreNote: restoreNoteFromHook,
    permanentlyDeleteNote: permanentlyDeleteNoteFromHook,
    emptyTrash: emptyNotesTrash,
  } = useTrashNotes(user?.id);
  const [selectedNotes, setSelectedNotes] = useState<Set<string>>(new Set());

  // Common state
  const [selectedAtoms, setSelectedAtoms] = useState<Set<string>>(new Set());
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [showEmptyTrashModal, setShowEmptyTrashModal] = useState(false);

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
        setSelectedAtoms(new Set(trashAtoms.map(atom => atom.id)));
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
                Alert.alert('Success', `${successCount} atom(s) restored successfully`);
              } else {
                Alert.alert('Partial Success', `${successCount} of ${selectedIds.length} atom(s) restored`);
              }
            }
          }
        ]
      );
    } else {
      if (selectedNotes.size === 0 || !user?.id) return;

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
                Alert.alert('Success', `${successCount} note(s) restored successfully`);
              } else {
                Alert.alert('Partial Success', `${successCount} of ${selectedIds.length} note(s) restored`);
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
                Alert.alert('Success', `${successCount} atom(s) permanently deleted`);
              } else {
                Alert.alert('Partial Success', `${successCount} of ${selectedIds.length} atom(s) deleted`);
              }
            }
          }
        ]
      );
    } else {
      if (selectedNotes.size === 0 || !user?.id) return;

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
                Alert.alert('Success', `${successCount} note(s) permanently deleted`);
              } else {
                Alert.alert('Partial Success', `${successCount} of ${selectedIds.length} note(s) deleted`);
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
      Alert.alert('Success', `${activeTab === 'atoms' ? 'Atoms' : 'Notes'} trash emptied successfully`);
      setSelectedAtoms(new Set());
      setSelectedNotes(new Set());
      setIsSelectMode(false);
    } else {
      Alert.alert('Error', 'Failed to empty trash');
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
      isSelected={selectedAtoms.has(item.id)}
      isSelectMode={isSelectMode}
      onSelect={() => handleSelectAtom(item.id)}
      onRestore={() => restoreAtom(item.id)}
      onPermanentDelete={() => permanentlyDeleteAtom(item.id)}
    />
  );

  const renderNoteItem = ({ item }: { item: TrashNoteResponse }) => (
    <TrashNoteCard
      note={item}
      isSelected={selectedNotes.has(item.noteId)}
      isSelectMode={isSelectMode}
      onSelect={() => handleSelectNote(item.noteId)}
      onRestore={() => handleRestoreNote(item.noteId)}
      onPermanentDelete={() => handlePermanentDeleteNote(item.noteId)}
    />
  );

  const handleRestoreNote = async (noteId: string) => {
    const success = await restoreNoteFromHook(noteId);
    if (success) {
      Alert.alert('Success', 'Note restored successfully');
    }
  };

  const handlePermanentDeleteNote = async (noteId: string) => {
    Alert.alert(
      'Permanent Delete',
      'Are you sure you want to permanently delete this note? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Forever',
          style: 'destructive',
          onPress: async () => {
            const success = await permanentlyDeleteNoteFromHook(noteId);
            if (success) {
              Alert.alert('Success', 'Note permanently deleted');
            }
          }
        }
      ]
    );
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

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: borderColor }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
          >
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </TouchableOpacity>
          <ThemedText style={[styles.headerTitle, { color: textColor }]}>
            Trash ({activeTab === 'atoms' ? trashAtoms.length : trashNotes.length})
          </ThemedText>
        </View>

        <View style={styles.headerRight}>
          {((activeTab === 'atoms' && trashAtoms.length > 0) || (activeTab === 'notes' && trashNotes.length > 0)) && (
            <>
              <TouchableOpacity
                style={styles.headerButton}
                onPress={toggleSelectMode}
              >
                <ThemedText style={[styles.headerButtonText, { color: primaryColor }]}>
                  {isSelectMode ? 'Cancel' : 'Select'}
                </ThemedText>
              </TouchableOpacity>

              {!isSelectMode && (
                <TouchableOpacity
                  style={styles.headerButton}
                  onPress={handleEmptyTrash}
                >
                  <ThemedText style={[styles.headerButtonText, { color: dangerColor }]}>
                    Empty
                  </ThemedText>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </View>

      {/* Tab Switcher */}
      <View style={[styles.tabContainer, { backgroundColor, borderBottomColor: borderColor }]}>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'atoms' && { backgroundColor: primaryColor + '20' }
          ]}
          onPress={() => setActiveTab('atoms')}
        >
          <Ionicons 
            name="cube-outline" 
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

      {/* Content List */}
      <FlatList
        data={activeTab === 'atoms' ? trashAtoms : trashNotes}
        renderItem={activeTab === 'atoms' ? renderAtomItem : renderNoteItem}
        keyExtractor={(item) => activeTab === 'atoms' ? item.id : item.noteId}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl
            refreshing={activeTab === 'atoms' ? atomsLoading : notesLoading}
            onRefresh={handleRefresh}
            tintColor={primaryColor}
          />
        }
        ListEmptyComponent={renderEmptyState}
        showsVerticalScrollIndicator={false}
      />

      {/* Empty Trash Confirmation Modal */}
      <EmptyTrashModal
        visible={showEmptyTrashModal}
        atomCount={activeTab === 'atoms' ? trashAtoms.length : trashNotes.length}
        onConfirm={confirmEmptyTrash}
        onCancel={() => setShowEmptyTrashModal(false)}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 8,
  },
  headerButtonText: {
    fontSize: 16,
    fontWeight: '500',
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