import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, RefreshControl, Alert, ActivityIndicator, Modal, TextInput, Keyboard, Pressable, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons, FontAwesome5, Feather } from '@expo/vector-icons';
import { router, Link } from 'expo-router';
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { EnhancedChatModalWrapper } from '@/src/components/ai-chat';
import { currentColors, Shadows } from '@/src/constants';
import { notesService, Note, Atom } from '@/src/services/api/notesService';
import { atomService, UIAtom } from '@/src/services/api/atomService';
import { useAuth } from '@/src/context/AuthContext';
import { AtomCard } from '@/src/components/notes/AtomCard';
import { useToastContext } from '@/src/contexts/ToastContext';
import { ArchiveConfirmationModal } from '@/src/components/modals/ArchiveConfirmationModal';
import { useTranslation } from '@/src/hooks/useTranslation';

interface NoteWithAtoms extends Note {
  atoms: Atom[];
}

// Custom Delete Confirmation Modal Component
const DeleteConfirmationModal = ({
  visible,
  noteTitle,
  onConfirm,
  onCancel,
  isLoading
}: {
  visible: boolean;
  noteTitle: string;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading: boolean;
}) => {
  const { t } = useTranslation();
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header with Icon */}
          <View style={styles.modalHeader}>
            <View style={styles.modalIconContainer}>
              <Ionicons name="warning" size={32} color={currentColors.error} />
            </View>
            <ThemedText style={styles.modalTitle}>{t('button.delete')}</ThemedText>
          </View>

          {/* Content */}
          <View style={styles.modalContent}>
            <ThemedText style={styles.modalDescription}>
              Are you sure you want to delete this note?
            </ThemedText>
            
            <View style={styles.notePreviewContainer}>
              <ThemedText style={styles.notePreviewTitle}>"{noteTitle}"</ThemedText>
            </View>
            
            <View style={styles.warningContainer}>
              <Ionicons name="alert-circle-outline" size={16} color={currentColors.warning} />
              <ThemedText style={styles.warningText}>
                This action cannot be undone. All content and associated atoms will be permanently deleted.
              </ThemedText>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.modalActions}>
            <TouchableOpacity 
              style={[styles.modalButton, styles.cancelButton, isLoading && styles.disabledButton]} 
              onPress={onCancel}
              disabled={isLoading}
            >
              <ThemedText style={styles.cancelButtonText}>{t('button.cancel')}</ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.modalButton, styles.deleteButton, isLoading && styles.disabledButton]} 
              onPress={onConfirm}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={currentColors.card} />
              ) : (
                <>
                  <Ionicons name="trash" size={16} color={currentColors.card} style={{ marginRight: 8 }} />
                  <ThemedText style={styles.deleteButtonText}>{t('button.delete')}</ThemedText>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// Custom Archive Note Modal Component
const ArchiveNoteModal = ({ 
  visible, 
  noteId, 
  noteTitle,
  onConfirm, 
  onCancel, 
  isLoading 
}: { 
  visible: boolean; 
  noteId: string;
  noteTitle: string;
  onConfirm: (selectedAtomIds: string[]) => void; 
  onCancel: () => void; 
  isLoading: boolean; 
}) => {
  const [selectedAtoms, setSelectedAtoms] = useState<string[]>([]);
  const [loadingAtoms, setLoadingAtoms] = useState(false);
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [selectionMode, setSelectionMode] = useState<'all' | 'none' | 'custom'>('all');

  // Load atoms when modal opens, reset when closed
  useEffect(() => {
    if (visible && noteId) {
      loadAtoms();
    } else if (!visible) {
      // Reset state when modal closes
      setAtoms([]);
      setSelectedAtoms([]);
      setLoadingAtoms(false);
      setSelectionMode('all');
    }
  }, [visible, noteId]);

  const loadAtoms = async () => {
    try {
      setLoadingAtoms(true);
      console.log('🔄 [ARCHIVE MODAL] Loading atoms for noteId:', noteId);

      const response = await notesService.getAtomsByNoteId(noteId);

      if (response.error) {
        console.error('❌ [ARCHIVE MODAL] Failed to load atoms:', response.error);
        setAtoms([]);
        return;
      }

      // Parse the backend response format (now returns camelCase JSON)
      let fetchedAtoms: Atom[] = [];

      if (response.data) {
        const responseData = response.data as any;

        // Backend returns: { data: { atoms: [], totalCount: n } }
        if (responseData.data && responseData.data.atoms && Array.isArray(responseData.data.atoms)) {
          fetchedAtoms = responseData.data.atoms;
          console.log('✅ [ARCHIVE MODAL] Found atoms in camelCase format:', fetchedAtoms.length, 'atoms');
        } else {
          console.log('⚠️ [ARCHIVE MODAL] Unexpected response structure:', responseData);
          setAtoms([]);
          return;
        }

        setAtoms(fetchedAtoms);
        // Initialize selected atoms to all non-archived atoms
        const nonArchivedAtoms = fetchedAtoms.filter(atom => atom && !atom.isArchived);
        const atomIds = nonArchivedAtoms.map(atom => atom.atomId).filter(id => id);
        setSelectedAtoms(atomIds);
        setSelectionMode('all');

        console.log('🎯 [ARCHIVE MODAL] Loaded', fetchedAtoms.length, 'atoms, selected', atomIds.length, 'non-archived atoms');

      } else {
        console.log('⚠️ [ARCHIVE MODAL] No data in response');
        setAtoms([]);
      }
    } catch (error) {
      console.error('💥 [ARCHIVE MODAL] Error loading atoms:', error);
      setAtoms([]);
    } finally {
      setLoadingAtoms(false);
    }
  };

  const handleSelectionModeChange = (mode: 'all' | 'none' | 'custom') => {
    setSelectionMode(mode);
    if (mode === 'all') {
      const validAtomIds = atoms.filter(atom => atom?.atomId).map(atom => atom.atomId);
      setSelectedAtoms(validAtomIds);
    } else if (mode === 'none') {
      setSelectedAtoms([]);
    }
    // For 'custom', keep current selection
  };

  const handleAtomSelect = (atomId: string) => {
    setSelectedAtoms(prev => {
      const newSelected = prev.includes(atomId)
        ? prev.filter(id => id !== atomId)
        : [...prev, atomId];
      
      // Update selection mode based on selection
      if (newSelected.length === 0) {
        setSelectionMode('none');
      } else if (newSelected.length === atoms.length) {
        setSelectionMode('all');
      } else {
        setSelectionMode('custom');
      }
      
      return newSelected;
    });
  };

  const handleConfirm = () => {
    onConfirm(selectedAtoms);
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.newArchiveModalOverlay}>
        <View style={styles.newArchiveModalContainer}>
          {/* Header with Icon */}
          <View style={styles.newArchiveModalHeader}>
            <View style={styles.archiveIconContainer}>
              <Ionicons name="archive" size={24} color="#FF8C00" />
            </View>
            <ThemedText style={styles.newArchiveModalTitle}>Archive Note</ThemedText>
            <TouchableOpacity onPress={onCancel} style={styles.newCloseButton}>
              <Ionicons name="close" size={24} color={currentColors.text} />
            </TouchableOpacity>
          </View>

          {/* Description */}
          <View style={styles.archiveDescriptionContainer}>
            <ThemedText style={styles.archiveDescriptionText}>
              Archiving note "{noteTitle}". Choose which atoms to archive with this note:
            </ThemedText>
          </View>

          {/* Info Banner */}
          <View style={styles.infoBanner}>
            <Ionicons name="information-circle-outline" size={16} color="#6B7280" />
            <ThemedText style={styles.infoBannerText}>
              You can select all atoms, none, or choose individually
            </ThemedText>
          </View>

          {/* Selection Mode Buttons */}
          <View style={styles.selectionModeContainer}>
            <TouchableOpacity
              style={[
                styles.archiveSelectionModeButton,
                selectionMode === 'all' && styles.archiveSelectionModeButtonActive
              ]}
              onPress={() => handleSelectionModeChange('all')}
            >
              <Ionicons 
                name="checkmark-done" 
                size={16} 
                color={selectionMode === 'all' ? '#FFFFFF' : '#FF8C00'} 
              />
              <ThemedText style={[
                styles.archiveSelectionModeText,
                selectionMode === 'all' && styles.selectionModeTextActive
              ]}>All</ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.archiveSelectionModeButton,
                selectionMode === 'none' && styles.archiveSelectionModeButtonActive
              ]}
              onPress={() => handleSelectionModeChange('none')}
            >
              <Ionicons 
                name="close" 
                size={16} 
                color={selectionMode === 'none' ? '#FFFFFF' : '#FF8C00'} 
              />
              <ThemedText style={[
                styles.archiveSelectionModeText,
                selectionMode === 'none' && styles.selectionModeTextActive
              ]}>None</ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.archiveSelectionModeButton,
                selectionMode === 'custom' && styles.archiveSelectionModeButtonActive
              ]}
              onPress={() => handleSelectionModeChange('custom')}
            >
              <Ionicons 
                name="options" 
                size={16} 
                color={selectionMode === 'custom' ? '#FFFFFF' : '#FF8C00'} 
              />
              <ThemedText style={[
                styles.archiveSelectionModeText,
                selectionMode === 'custom' && styles.selectionModeTextActive
              ]}>Toggle</ThemedText>
            </TouchableOpacity>
          </View>

          {/* Content */}
          <View style={styles.newArchiveModalContent}>
            {loadingAtoms ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color="#FF8C00" />
                <ThemedText style={styles.loadingText}>Loading atoms...</ThemedText>
              </View>
            ) : atoms.length === 0 ? (
              <View style={styles.noAtomsFoundContainer}>
                <Ionicons name="book-outline" size={48} color="#9CA3AF" />
                <ThemedText style={styles.noAtomsFoundTitle}>No atoms found for this note</ThemedText>
                <ThemedText style={styles.noAtomsFoundSubtitle}>Only the note will be archived</ThemedText>
              </View>
            ) : (
              <>
                {/* Atoms List */}
                <ScrollView 
                  style={styles.newAtomsScrollContainer} 
                  showsVerticalScrollIndicator={true}
                  contentContainerStyle={styles.atomsScrollContent}
                >
                  {atoms.map((atom, index) => (
                    <TouchableOpacity
                      key={atom.atomId || index}
                      style={[
                        styles.newAtomOptionRow,
                        selectedAtoms.includes(atom.atomId) && styles.newAtomOptionRowSelected
                      ]}
                      onPress={() => handleAtomSelect(atom.atomId)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.newCheckboxContainer}>
                        <Ionicons
                          name={selectedAtoms.includes(atom.atomId) ? "checkbox" : "square-outline"}
                          size={20}
                          color={selectedAtoms.includes(atom.atomId) ? '#FF8C00' : '#9CA3AF'}
                        />
                      </View>
                      <ThemedText style={[
                        styles.newAtomOptionTitle,
                        selectedAtoms.includes(atom.atomId) && styles.newAtomOptionTitleSelected
                      ]}>
                        {atom.title || `Atom ${index + 1}`}
                      </ThemedText>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}
          </View>
          
          {/* Selection Summary - Moved outside content */}
          {!loadingAtoms && atoms.length > 0 && (
            <View style={styles.selectionSummaryContainer}>
              <ThemedText style={styles.selectionSummaryText}>
                {selectedAtoms.length} of {atoms.length} atoms selected
              </ThemedText>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.newArchiveModalActions}>
            <TouchableOpacity 
              style={styles.newCancelButton} 
              onPress={onCancel}
              disabled={isLoading}
            >
              <ThemedText style={styles.newCancelButtonText}>Cancel</ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.newArchiveButton, isLoading && styles.disabledButton]}
              onPress={handleConfirm}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="archive" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
                  <ThemedText style={styles.newArchiveButtonText}>Archive</ThemedText>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// Custom Delete Note Modal Component
const DeleteNoteModal = ({ 
  visible, 
  noteId, 
  noteTitle,
  onConfirm, 
  onCancel, 
  isLoading 
}: { 
  visible: boolean; 
  noteId: string;
  noteTitle: string;
  onConfirm: (selectedAtomIds: string[]) => void; 
  onCancel: () => void; 
  isLoading: boolean; 
}) => {
  const [selectedAtoms, setSelectedAtoms] = useState<string[]>([]);
  const [loadingAtoms, setLoadingAtoms] = useState(false);
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [selectionMode, setSelectionMode] = useState<'all' | 'none' | 'custom'>('all');

  // Load atoms when modal opens, reset when closed
  useEffect(() => {
    if (visible && noteId) {
      loadAtoms();
    } else if (!visible) {
      // Reset state when modal closes
      setAtoms([]);
      setSelectedAtoms([]);
      setLoadingAtoms(false);
      setSelectionMode('all');
    }
  }, [visible, noteId]);

  const loadAtoms = async () => {
    try {
      setLoadingAtoms(true);
      console.log('🔄 [DELETE MODAL] Loading atoms for noteId:', noteId);

      const response = await notesService.getAtomsByNoteId(noteId);

      if (response.error) {
        console.error('❌ [DELETE MODAL] Failed to load atoms:', response.error);
        setAtoms([]);
        return;
      }

      // Parse the backend response format (now returns camelCase JSON)
      let fetchedAtoms: Atom[] = [];

      if (response.data) {
        const responseData = response.data as any;

        // Backend returns: { data: { atoms: [], totalCount: n } }
        if (responseData.data && responseData.data.atoms && Array.isArray(responseData.data.atoms)) {
          fetchedAtoms = responseData.data.atoms;
          console.log('✅ [DELETE MODAL] Found atoms in camelCase format:', fetchedAtoms.length, 'atoms');
        } else {
          console.log('⚠️ [DELETE MODAL] Unexpected response structure:', responseData);
          setAtoms([]);
          return;
        }

        setAtoms(fetchedAtoms);
        // Initialize selected atoms to all atoms (since we're deleting)
        const atomIds = fetchedAtoms.map(atom => atom.atomId).filter(id => id);
        setSelectedAtoms(atomIds);
        setSelectionMode('all');

        console.log('🎯 [DELETE MODAL] Loaded', fetchedAtoms.length, 'atoms, selected', atomIds.length, 'atoms');

      } else {
        console.log('⚠️ [DELETE MODAL] No data in response');
        setAtoms([]);
      }
    } catch (error) {
      console.error('💥 [DELETE MODAL] Error loading atoms:', error);
      setAtoms([]);
    } finally {
      setLoadingAtoms(false);
    }
  };

  const handleSelectionModeChange = (mode: 'all' | 'none' | 'custom') => {
    setSelectionMode(mode);
    if (mode === 'all') {
      const validAtomIds = atoms.filter(atom => atom?.atomId).map(atom => atom.atomId);
      setSelectedAtoms(validAtomIds);
    } else if (mode === 'none') {
      setSelectedAtoms([]);
    }
    // For 'custom', keep current selection
  };

  const handleAtomSelect = (atomId: string) => {
    setSelectedAtoms(prev => {
      const newSelected = prev.includes(atomId)
        ? prev.filter(id => id !== atomId)
        : [...prev, atomId];
      
      // Update selection mode based on selection
      if (newSelected.length === 0) {
        setSelectionMode('none');
      } else if (newSelected.length === atoms.length) {
        setSelectionMode('all');
      } else {
        setSelectionMode('custom');
      }
      
      return newSelected;
    });
  };

  const handleConfirm = () => {
    onConfirm(selectedAtoms);
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.newDeleteModalOverlay}>
        <View style={styles.newDeleteModalContainer}>
          {/* Header with Icon */}
          <View style={styles.newDeleteModalHeader}>
            <View style={styles.deleteIconContainer}>
              <Ionicons name="trash" size={24} color="#DC2626" />
            </View>
            <ThemedText style={styles.newDeleteModalTitle}>Move to Bin</ThemedText>
            <TouchableOpacity onPress={onCancel} style={styles.newCloseButton}>
              <Ionicons name="close" size={24} color={currentColors.text} />
            </TouchableOpacity>
          </View>

          {/* Description */}
          <View style={styles.deleteDescriptionContainer}>
            <ThemedText style={styles.deleteDescriptionText}>
            Moving note "{noteTitle}". Choose which atoms to move with this note:
            </ThemedText>
          </View>

          {/* Warning Banner */}
          <View style={styles.warningBanner}>
            <Ionicons name="warning" size={16} color="#DC2626" />
            <ThemedText style={styles.warningBannerText}>
            You can restore items from bin later
            </ThemedText>
          </View>

          {/* Selection Mode Buttons */}
          <View style={styles.selectionModeContainer}>
            <TouchableOpacity
              style={[
                styles.deleteSelectionModeButton,
                selectionMode === 'all' && styles.deleteSelectionModeButtonActive
              ]}
              onPress={() => handleSelectionModeChange('all')}
            >
              <Ionicons 
                name="checkmark-done" 
                size={16} 
                color={selectionMode === 'all' ? '#FFFFFF' : '#DC2626'} 
              />
              <ThemedText style={[
                styles.deleteSelectionModeText,
                selectionMode === 'all' && styles.selectionModeTextActive
              ]}>All</ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.deleteSelectionModeButton,
                selectionMode === 'none' && styles.deleteSelectionModeButtonActive
              ]}
              onPress={() => handleSelectionModeChange('none')}
            >
              <Ionicons 
                name="close" 
                size={16} 
                color={selectionMode === 'none' ? '#FFFFFF' : '#DC2626'} 
              />
              <ThemedText style={[
                styles.deleteSelectionModeText,
                selectionMode === 'none' && styles.selectionModeTextActive
              ]}>None</ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.deleteSelectionModeButton,
                selectionMode === 'custom' && styles.deleteSelectionModeButtonActive
              ]}
              onPress={() => handleSelectionModeChange('custom')}
            >
              <Ionicons 
                name="options" 
                size={16} 
                color={selectionMode === 'custom' ? '#FFFFFF' : '#DC2626'} 
              />
              <ThemedText style={[
                styles.deleteSelectionModeText,
                selectionMode === 'custom' && styles.selectionModeTextActive
              ]}>Toggle</ThemedText>
            </TouchableOpacity>
          </View>

          {/* Content */}
          <View style={styles.newDeleteModalContent}>
            {loadingAtoms ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color="#DC2626" />
                <ThemedText style={styles.loadingText}>Loading atoms...</ThemedText>
              </View>
            ) : atoms.length === 0 ? (
              <View style={styles.noAtomsFoundContainer}>
                <Ionicons name="book-outline" size={48} color="#9CA3AF" />
                <ThemedText style={styles.noAtomsFoundTitle}>No atoms found for this note</ThemedText>
                <ThemedText style={styles.noAtomsFoundSubtitle}>Only the note will be moved</ThemedText>
              </View>
            ) : (
              <>
                {/* Atoms List */}
                <ScrollView 
                  style={styles.newAtomsScrollContainer} 
                  showsVerticalScrollIndicator={true}
                  contentContainerStyle={styles.atomsScrollContent}
                >
                  {atoms.map((atom, index) => (
                    <TouchableOpacity
                      key={atom.atomId || index}
                      style={[
                        styles.newAtomOptionRow,
                        selectedAtoms.includes(atom.atomId) && styles.newAtomOptionRowSelected
                      ]}
                      onPress={() => handleAtomSelect(atom.atomId)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.newCheckboxContainer}>
                        <Ionicons
                          name={selectedAtoms.includes(atom.atomId) ? "checkbox" : "square-outline"}
                          size={20}
                          color={selectedAtoms.includes(atom.atomId) ? '#DC2626' : '#9CA3AF'}
                        />
                      </View>
                      <ThemedText style={[
                        styles.newAtomOptionTitle,
                        selectedAtoms.includes(atom.atomId) && styles.newAtomOptionTitleSelected
                      ]}>
                        {atom.title || `Atom ${index + 1}`}
                      </ThemedText>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}
          </View>
          
          {/* Selection Summary - Moved outside content */}
          {!loadingAtoms && atoms.length > 0 && (
            <View style={styles.selectionSummaryContainer}>
              <ThemedText style={styles.selectionSummaryText}>
                {selectedAtoms.length} of {atoms.length} atoms selected
              </ThemedText>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.newDeleteModalActions}>
            <TouchableOpacity 
              style={styles.newCancelButton} 
              onPress={onCancel}
              disabled={isLoading}
            >
              <ThemedText style={styles.newCancelButtonText}>Cancel</ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.newDeleteButton, isLoading && styles.disabledButton]}
              onPress={handleConfirm}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="trash" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
                  <ThemedText style={styles.newDeleteButtonText}>Move</ThemedText>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// Empty state component
const EmptyState = ({ onCreateNote, onRefresh, userId }: { onCreateNote: () => void, onRefresh: () => Promise<void>, userId?: string }) => {
  
  // Sample note templates
  const sampleNotes = [
    {
      title: "Getting Started with MicroNotes",
      content: "Welcome to MicroNotes! This app helps you create and organize your knowledge in small, digestible pieces called 'atoms'.\n\n- Create notes on any topic\n- Break them down into atomic concepts\n- Review them regularly to build long-term memory",
      tags: ["tutorial", "getting-started"]
    },
    {
      title: "How to Create Effective Notes",
      content: "Tips for creating effective notes:\n\n1. Keep each note focused on a single concept\n2. Use clear, concise language\n3. Add examples to illustrate points\n4. Link related concepts together\n5. Review regularly using spaced repetition",
      tags: ["tips", "note-taking"]
    }
  ];
  
  // Function to create a sample note
  const createSampleNote = async (template: typeof sampleNotes[0]) => {
    try {
      const { title, content, tags } = template;

      // Call the API to create a new note
      const response = await notesService.createNote({
        title,
        content,
        format: "markdown",
        tags,
        userId: userId || 'anonymous' // Include userId from props
      });
      
      if (response.error) {
        Alert.alert("Error", "Failed to create sample note. Please try again.");
        console.error("Failed to create sample note:", response.error);
        return;
      }
      
      // Refresh the notes list
      onRefresh();
      
      Alert.alert("Success", `Created sample note: ${title}`);
    } catch (error) {
      console.error("Error creating sample note:", error);
      Alert.alert("Error", "Something went wrong. Please try again.");
    }
  };
  
  return (
    <View style={styles.emptyStateContainer}>
      <Ionicons name="document-text-outline" size={80} color={currentColors.primary} style={styles.emptyStateIcon} />
      <ThemedText style={styles.emptyStateTitle}>No Notes Yet</ThemedText>
      <ThemedText style={styles.emptyStateDescription}>
        Create your first note to start building your knowledge base.
      </ThemedText>
      
      <TouchableOpacity style={[styles.emptyStateButton, { backgroundColor: currentColors.primary }]} onPress={onCreateNote}>
        <ThemedText style={styles.emptyStateButtonText}>Create Note</ThemedText>
      </TouchableOpacity>
      
      <ThemedText style={styles.sampleNotesTitle}>Or try a sample note:</ThemedText>
      
      <View style={styles.sampleNotesContainer}>
        {sampleNotes.map((note, index) => (
          <TouchableOpacity
            key={index}
            style={[styles.sampleNoteCard, { borderColor: currentColors.border }]}
            onPress={() => createSampleNote(note)}
          >
            <ThemedText style={styles.sampleNoteTitle}>{note.title}</ThemedText>
            <ThemedText style={styles.sampleNotePreview} numberOfLines={2}>
              {note.content.substring(0, 60)}...
            </ThemedText>
            <View style={styles.sampleNoteTags}>
              {note.tags.map((tag, tagIndex) => (
                <View key={tagIndex} style={[styles.sampleNoteTag, { backgroundColor: currentColors.card }]}>
                  <ThemedText style={styles.sampleNoteTagText}>#{tag}</ThemedText>
                </View>
              ))}
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

// Type definitions
const TABS = {
  NOTES: 'notes' as const,
  ATOMS: 'atoms' as const,
};
type TabType = 'notes' | 'atoms';

// Helper function to check tab type
const isNotesTab = (tab: TabType): tab is 'notes' => tab === TABS.NOTES;
const isAtomsTab = (tab: TabType): tab is 'atoms' => tab === TABS.ATOMS;

// Score indicator component that fills a single icon in parts
const ScoreIndicator = ({ 
  score, 
  icon, 
  filledColor, 
  emptyColor = currentColors.muted + '40'
}: { 
  score: number, 
  icon: 'bug' | 'star',
  filledColor: string,
  emptyColor?: string
}) => {
  const iconSize = 16;
  const fillPercentage = (score / 5) * 100;
  const displayScore = Number(score.toFixed(1));

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {/* Icon with fill effect */}
      <View style={{ position: 'relative', width: iconSize, height: iconSize }}>
        {/* Empty icon background */}
        {icon === 'bug' ? (
          <MaterialCommunityIcons
            name="bug-outline"
            size={iconSize}
            color={emptyColor}
            style={{ position: 'absolute' }}
          />
        ) : (
          <Ionicons
            name={`${icon}-outline`}
            size={iconSize}
            color={emptyColor}
            style={{ position: 'absolute' }}
          />
        )}
        {/* Filled icon overlay */}
        <View style={{
          position: 'absolute',
          width: `${fillPercentage}%`,
          height: '100%',
          overflow: 'hidden'
        }}>
          {icon === 'bug' ? (
            <MaterialCommunityIcons
              name="bug"
              size={iconSize}
              color={filledColor}
              style={{ position: 'absolute' }}
            />
          ) : (
            <Ionicons
              name={icon}
              size={iconSize}
              color={filledColor}
              style={{ position: 'absolute' }}
            />
          )}
        </View>
      </View>
      
      {/* Score text with one decimal place */}
      <Text style={[styles.scoreText, { color: currentColors.muted + '99' }]}>
        {displayScore}/5
      </Text>
    </View>
  );
};

// Fix atom service response types
interface AtomServiceResponse {
  success: boolean;
  message?: string;
  data?: any;
}

// Confirm Delete Atom Modal
const ConfirmDeleteAtomModal = ({
  visible,
  atomTitle,
  onConfirm,
  onCancel,
  isLoading
}: {
  visible: boolean;
  atomTitle: string;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading: boolean;
}) => {
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header with Icon */}
          <View style={styles.modalHeader}>
            <View style={styles.modalIconContainer}>
              <Ionicons name="warning" size={32} color={currentColors.error} />
            </View>
            <ThemedText style={styles.modalTitle}>Move to Bin</ThemedText>
          </View>

          {/* Content */}
          <View style={styles.modalContent}>
            <ThemedText style={styles.modalDescription}>
              Are you sure you want to move this atom to the bin?
            </ThemedText>
            <View style={styles.notePreviewContainer}>
              <ThemedText style={styles.notePreviewTitle}>
                "{atomTitle}"
              </ThemedText>
            </View>
            <View style={styles.warningContainer}>
              <Ionicons name="alert-circle-outline" size={16} color={currentColors.warning} />
              <ThemedText style={styles.warningText}>
                You can restore this atom from the bin later. It will not be permanently deleted until you empty the bin.
              </ThemedText>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.modalButton, styles.cancelButton, isLoading && styles.disabledButton]}
              onPress={onCancel}
              disabled={isLoading}
            >
              <ThemedText style={styles.cancelButtonText}>Cancel</ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalButton, styles.deleteButton, isLoading && styles.disabledButton]}
              onPress={onConfirm}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={currentColors.card} />
              ) : (
                <>
                  <Ionicons name="trash" size={16} color={currentColors.card} style={{ marginRight: 8 }} />
                  <ThemedText style={styles.deleteButtonText}>Move to Bin</ThemedText>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default function NotesScreen() {
  const insets = useSafeAreaInsets();
  const { getToken, user, isAuthenticated, isLoading: authLoading, refreshToken } = useAuth();
  const toast = useToastContext();
  const { t } = useTranslation();

  // Tab state
  const [activeTab, setActiveTab] = useState<TabType>(TABS.NOTES);

  // State management
  const [notes, setNotes] = useState<NoteWithAtoms[]>([]);
  const [atoms, setAtoms] = useState<UIAtom[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [atomsLoading, setAtomsLoading] = useState(false);
  const [atomsError, setAtomsError] = useState<string | null>(null);

  // Search state
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Note[]>([]);
  const [atomSearchResults, setAtomSearchResults] = useState<UIAtom[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Level color system for tab switcher - Purple theme
  const getLevelBackgroundColor = (tabName: TabType) => {
    if (isNotesTab(tabName)) {
      return `${currentColors.primary}15`; // Light purple - Level 3 style
    }
    if (isAtomsTab(tabName)) {
      return `${currentColors.secondary}15`; // Light secondary purple - Level 3 style
    }
    return `${currentColors.muted}15`;
  };

  const getLevelActiveColor = (tabName: TabType) => {
    if (isNotesTab(tabName)) {
      return currentColors.primary; // Purple - Level 3 style
    }
    if (isAtomsTab(tabName)) {
      return currentColors.secondary; // Secondary purple - Level 3 style
    }
    return currentColors.primary;
  };

  const [deleteConfirmationModalVisible, setDeleteConfirmationModalVisible] = useState(false);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [selectedNoteTitle, setSelectedNoteTitle] = useState<string>("");
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Archive modal state
  const [archiveModalVisible, setArchiveModalVisible] = useState(false);
  const [archiveNoteId, setArchiveNoteId] = useState<string | null>(null);
  const [archiveNoteTitle, setArchiveNoteTitle] = useState<string>("");
  const [isArchiving, setIsArchiving] = useState(false);

  // Delete modal state (new)
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null);
  const [deleteNoteTitle, setDeleteNoteTitle] = useState<string>("");
  const [isDeletingWithAtoms, setIsDeletingWithAtoms] = useState(false);

  // Add options modal state
  const [addOptionsModalVisible, setAddOptionsModalVisible] = useState(false);

  // AI Chat state
  const [isChatVisible, setIsChatVisible] = useState(false);

  // Archive confirmation modal state
  const [archiveConfirmationVisible, setArchiveConfirmationVisible] = useState(false);
  const [atomToArchive, setAtomToArchive] = useState<{ id: string; title: string } | null>(null);

  // Helper function to strip HTML tags from content
  const stripHtmlTags = (html: string): string => {
    if (!html) return '';
    // Remove HTML tags using regex
    return html.replace(/<[^>]*>/g, '').trim();
  };

  // Format date to relative time
  const formatDate = (dateString: string | null | undefined) => {
    try {
      // Handle null, undefined, or empty string
      if (!dateString) {
        console.log('🔍 [DEBUG] formatDate received null/undefined/empty:', dateString);
        return 'Unknown date';
      }

      console.log('🔍 [MOBILE DEBUG] formatDate input:', dateString, typeof dateString);

      // Normalize the date string to handle microseconds
      let normalizedDateString = dateString;

      // Check if it has microseconds (more than 3 digits after decimal in seconds)
      const microsecondMatch = dateString.match(/(\.\d{7,})/);
      if (microsecondMatch) {
        // Truncate to milliseconds (3 digits)
        normalizedDateString = dateString.replace(/(\.\d{3})\d+/, '$1');
        console.log('🔍 [MOBILE DEBUG] Normalized date string:', normalizedDateString);
      }

      const date = new Date(normalizedDateString);

      // Check if date is invalid
      if (isNaN(date.getTime())) {
        console.log('🔍 [DEBUG] formatDate received invalid date:', dateString);
        return 'Unknown date';
      }

      const now = new Date();

      console.log('🔍 [MOBILE DEBUG] Parsed date:', date);
      console.log('🔍 [MOBILE DEBUG] Current time:', now);
      console.log('🔍 [MOBILE DEBUG] Date timestamp:', date.getTime());
      console.log('🔍 [MOBILE DEBUG] Now timestamp:', now.getTime());

      const diffInMs = now.getTime() - date.getTime();
      const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
      const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
      const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
      const diffInWeeks = Math.floor(diffInDays / 7);
      const diffInMonths = Math.floor(diffInDays / 30);

      console.log('🔍 [MOBILE DEBUG] Diff (ms):', diffInMs);
      console.log('🔍 [MOBILE DEBUG] Diff (minutes):', diffInMinutes);
      console.log('🔍 [MOBILE DEBUG] Diff (hours):', diffInHours);
      console.log('🔍 [MOBILE DEBUG] Diff (days):', diffInDays);

      if (diffInMinutes < 1) return 'Just now';
      if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
      if (diffInHours < 24) return `${diffInHours}h ago`;
      if (diffInDays === 0) return 'Today';
      if (diffInDays === 1) return 'Yesterday';
      if (diffInDays < 7) return `${diffInDays} days ago`;
      if (diffInWeeks === 1) return '1 week ago';
      if (diffInWeeks < 4) return `${diffInWeeks} weeks ago`;
      if (diffInMonths === 1) return '1 month ago';
      if (diffInMonths < 12) return `${diffInMonths} months ago`;
      return `${Math.floor(diffInMonths / 12)} years ago`;
    } catch (error) {
      console.error('Error formatting date:', error, 'Input:', dateString);
      return 'Unknown date';
    }
  };


  // Fetch notes with comprehensive debugging
  const fetchNotes = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('📝 [NOTES PAGE] Starting to fetch notes...');
      console.log('🔍 [NOTES PAGE] Auth state:', { isAuthenticated, authLoading, hasUser: !!user });
      
      // Check authentication status first
      if (!isAuthenticated) {
        console.error('❌ [NOTES PAGE] User not authenticated');
        setError('Please log in to view your notes');
        setNotes([]);
        return;
      }
      
      // Get user data from AuthContext first
      if (!user) {
        console.error('❌ [NOTES PAGE] User data not available from AuthContext');
        setError('User data not available');
        setNotes([]);
        return;
      }
      
      console.log('🔓 [NOTES PAGE] User data from AuthContext:', user);
      
      // Extract user ID from AuthContext
      let userId = user.userid;
      
      console.log('🆔 [NOTES PAGE] Using user ID from AuthContext:', userId);
      
      if (!userId) {
        console.log('⚠️ [NOTES PAGE] No user ID available from AuthContext');
        setError('User ID not available');
        setNotes([]);
        return;
      }
      

      
      // Get and decode the JWT token
      const token = await getToken();
      if (!token) {
        console.error('❌ [NOTES PAGE] No authentication token found');
        console.error('❌ [NOTES PAGE] User authentication status:', !!user);
        
        // Try to refresh token before giving up
        console.log('🔄 [NOTES PAGE] Attempting to refresh token...');
        const refreshSuccess = await refreshToken();
        
        if (refreshSuccess) {
          console.log('✅ [NOTES PAGE] Token refreshed successfully, retrying fetch...');
          // Retry the entire function
          setTimeout(() => fetchNotes(), 100);
          return;
        } else {
          console.log('🚨 [NOTES PAGE] Token refresh failed - user will be logged out by AuthContext');
          setError('Session expired. Please log in again.');
          setNotes([]);
          return;
        }
      }
      
      console.log('🔐 [NOTES PAGE] Token obtained, length:', token.length);
      
      // Try to get notes with atoms using the new endpoint
      console.log('📡 [NOTES PAGE] Calling API to get notes with atoms...');
      let notesWithAtoms: NoteWithAtoms[] = [];
      let notesResponse;
      
      try {
        // Get notes from backend using the getUserNotes endpoint with atoms
        notesResponse = await notesService.getNotesByUserWithAtoms(true, userId, false);
        
        console.log('📊 [NOTES PAGE] API Response:', {
          status: notesResponse.status,
          hasData: !!notesResponse.data,
          success: notesResponse.data?.success,
          error: notesResponse.error?.message
        });
        
        // IMPROVED ERROR HANDLING: Check for error or unsuccessful response
        if (notesResponse.error || !notesResponse.data?.success || !notesResponse.data?.data) {
          console.log('⚠️ [NOTES PAGE] API returned unsuccessful response or missing data');
          console.log('🔍 [NOTES PAGE] Response details:', notesResponse);
          
          // Check if it's an authentication error
          if (notesResponse.status === 401) {
            console.log('🔐 [NOTES PAGE] Authentication error, attempting token refresh...');
            const refreshSuccess = await refreshToken();
            if (refreshSuccess) {
              console.log('✅ [NOTES PAGE] Token refreshed, retrying fetch...');
              setTimeout(() => fetchNotes(), 100);
              return;
            } else {
              setError('Authentication failed. Please log in again.');
              setNotes([]);
              return;
            }
          }
          
          // Instead of throwing an error, continue with empty notes array
          setNotes([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }
        
        // Extract notes directly from the response (not paginated)
        console.log('📝 [NOTES PAGE] Received notes with atoms directly');
        notesWithAtoms = notesResponse.data.data || [];
        
        console.log(`📊 [NOTES PAGE] Retrieved ${notesWithAtoms.length} notes (includeArchived=false)`);
        
        // If no notes found, show empty state
        if (notesWithAtoms.length === 0) {
          console.log('ℹ️ [NOTES PAGE] No notes found for user ID:', userId);
          setNotes([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }
        
        setNotes(notesWithAtoms);
        console.log('✅ [NOTES PAGE] Successfully loaded', notesWithAtoms.length, 'notes');

        // Debug: Log the first note's date fields to check format
        if (notesWithAtoms.length > 0) {
          const firstNote = notesWithAtoms[0];
          console.log('🔍 [DEBUG] First note raw data:', JSON.stringify(firstNote, null, 2));
          console.log('🔍 [DEBUG] First note date fields:', {
            noteId: firstNote.noteId,
            title: firstNote.title,
            createdAt: firstNote.createdAt,
            updatedAt: firstNote.updatedAt,
            createdAtType: typeof firstNote.createdAt,
            updatedAtType: typeof firstNote.updatedAt,
            hasUpdatedAt: 'updatedAt' in firstNote,
            updatedAtValue: firstNote.updatedAt
          });

          // Test the formatDate function with this note's data
          console.log('🔍 [DEBUG] Testing formatDate function:');
          console.log('  - formatDate(createdAt):', formatDate(firstNote.createdAt));
          console.log('  - formatDate(updatedAt):', formatDate(firstNote.updatedAt));
          console.log('  - formatDate(updatedAt || createdAt):', formatDate(firstNote.updatedAt || firstNote.createdAt));
        }
        
      } catch (error) {
        console.error('❌ [NOTES PAGE] Error fetching notes with atoms:', error);
        
        // Check if it's an authentication error
        if (error instanceof Error && error.message.includes('401')) {
          console.log('🔐 [NOTES PAGE] Authentication error in catch, attempting token refresh...');
          const refreshSuccess = await refreshToken();
          if (refreshSuccess) {
            console.log('✅ [NOTES PAGE] Token refreshed, retrying fetch...');
            setTimeout(() => fetchNotes(), 100);
            return;
          }
        }
        
        // Instead of throwing an error, continue with empty notes array
        setNotes([]);
      }
      
    } catch (error) {
      console.error('❌ [NOTES PAGE] Error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setError(errorMessage);
      
      // Even on error, set notes to empty array to show empty state
      setNotes([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Initial load - wait for auth to complete and user to be available
  useEffect(() => {
    if (!authLoading && isAuthenticated && user && user.userid) {
      // Add a small delay to ensure SecureStore is ready
      const timer = setTimeout(() => {
        if (activeTab === 'notes') {
          fetchNotes();
        } else {
          fetchAtoms();
        }
      }, 100);
      
      return () => clearTimeout(timer);
    } else if (!authLoading && !isAuthenticated) {
      console.log('❌ [NOTES PAGE] User not authenticated');
      setError('Please log in to view your notes');
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, user, activeTab]);

  // Handle tab change
  const handleTabChange = (tab: TabType) => {
    console.log(`[TAB SWITCH] Switching from ${activeTab} to ${tab}`);
    console.log(`[TAB SWITCH] Search mode: ${isSearchMode}, Query: "${searchQuery}"`);
    
    setActiveTab(tab);
    setError(null);
    setAtomsError(null);
    
    // Handle search when switching tabs
    if (isSearchMode && searchQuery.trim()) {
      console.log(`[TAB SWITCH] Auto-searching "${searchQuery}" for ${tab} tab`);
      // If we have an active search query, clear old results and search for the new tab
      setSearchResults([]);
      setAtomSearchResults([]);
      
      // Automatically search for the new tab after a brief delay to allow tab switch to complete
      setTimeout(() => {
        performSearch(searchQuery);
      }, 100);
    } else if (isSearchMode) {
      console.log('[TAB SWITCH] In search mode but no query, clearing results');
      // If in search mode but no query, just clear results
      setSearchResults([]);
      setAtomSearchResults([]);
    }
  };

  // Handle refresh
  const handleRefresh = () => {
    setRefreshing(true);
    if (activeTab === 'notes') {
      fetchNotes();
    } else {
      fetchAtoms();
    }
  };

  // Fetch atoms function
  const fetchAtoms = async () => {
    if (!isAuthenticated || !user) {
      console.log('🔒 [NOTES PAGE] User not authenticated, skipping atom fetch');
      setAtomsError('Please log in to view your atoms');
      setAtomsLoading(false);
      return;
    }

    try {
      setAtomsLoading(true);
      setAtomsError(null);
      console.log('📚 [NOTES PAGE] Fetching atoms for user:', user.userid);
      console.log('📚 [NOTES PAGE] User object:', user);
      
      const userAtoms = await atomService.getAtomsByUser(user.userid);
      
      console.log('✅ [NOTES PAGE] Successfully fetched atoms:', userAtoms.length);
      console.log('📊 [NOTES PAGE] Atoms data:', userAtoms);
      
      setAtoms(userAtoms);
      
      if (userAtoms.length === 0) {
        console.log('📭 [NOTES PAGE] No atoms found for user');
      }
    } catch (error) {
      console.error('❌ [NOTES PAGE] Exception in fetchAtoms:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setAtomsError(`Failed to load atoms: ${errorMessage}`);
      setAtoms([]);
    } finally {
      setAtomsLoading(false);
      setRefreshing(false);
    }
  };

  // Handle add note
  const handleAddNote = () => {
    console.log('📝 [NOTES] Navigating to create note');
    router.push('/notes/create');
  };

  // Handle add atom
  const handleAddAtom = () => {
    console.log('⚛️ [ATOMS] Navigating to create atom');
    router.push('/atoms/create');
  };

  // Handle FAB press - show options modal
  const handleFabPress = () => {
    setAddOptionsModalVisible(true);
  };

  // Handle option selection
  const handleOptionSelect = (option: 'note' | 'atom') => {
    setAddOptionsModalVisible(false);
    if (option === 'note') {
      handleAddNote();
    } else {
      handleAddAtom();
    }
  };

  // Fix the atom handlers
  const handleArchiveAtom = async (atomId: string, shouldArchive: boolean) => {
    try {
      const response = await atomService.archiveAtom(atomId, shouldArchive);
      if (!response || response.error || response.data?.success === false) {
        toast.error(`Failed to ${shouldArchive ? 'archive' : 'unarchive'} atom. ${response.data?.message || response.error?.message || ''}`);
        return;
      }

      if (shouldArchive) {
        // Remove archived atom from the current list view
        setAtoms(prevAtoms => prevAtoms.filter(atom => atom.atomId !== atomId));
        toast.success('Atom archived successfully');
      } else {
        // Update atom status for unarchive (keep in list)
        setAtoms(prevAtoms => prevAtoms.map(atom =>
          atom.atomId === atomId
            ? { ...atom, isArchived: false }
            : atom
        ));
        toast.success('Atom unarchived successfully');
      }
    } catch (error) {
      console.error('Error archiving atom:', error);
      toast.error('An error occurred while archiving atom');
    }
  };

  // Show confirmation dialog for archive action
  const showArchiveConfirmation = (atomId: string, isCurrentlyArchived: boolean) => {
    const atom = atoms.find(a => a.atomId === atomId);
    const atomTitle = atom?.title || 'this atom';

    if (isCurrentlyArchived) {
      // Direct unarchive without confirmation
      handleArchiveAtom(atomId, false);
    } else {
      // Show custom confirmation modal for archive
      setAtomToArchive({ id: atomId, title: atomTitle });
      setArchiveConfirmationVisible(true);
    }
  };

  // Handle archive confirmation
  const handleArchiveConfirmation = () => {
    if (atomToArchive) {
      setArchiveConfirmationVisible(false);
      handleArchiveAtom(atomToArchive.id, true);
      setAtomToArchive(null);
    }
  };

  // Handle archive cancellation
  const handleArchiveCancellation = () => {
    setArchiveConfirmationVisible(false);
    setAtomToArchive(null);
  };

  const handleDeleteAtom = async (atomId: string) => {
    try {
      if (!user?.userid) {
        toast.error('User ID is required to delete atom');
        return;
      }
      const success = await atomService.softDeleteAtom(atomId, user.userid);
      if (!success) {
        toast.error('Failed to move atom to trash.');
        return;
      }
      setAtoms(prevAtoms => prevAtoms.filter(atom => atom.atomId !== atomId));
      toast.success('Atom moved to trash successfully');
    } catch (error) {
      console.error('Error moving atom to trash:', error);
      toast.error('An error occurred while moving atom to trash');
    }
  };

  // Handle note press
  const handleNotePress = (noteId: string) => {
    console.log('📝 [NOTES] Navigating to note:', noteId);
    console.log('📝 [NOTES] Router available:', !!router);
    try {
      router.push(`/notes/${noteId}`);
    } catch (error) {
      console.error('❌ [NOTES] Navigation error:', error);
      // Fallback to navigate
      router.navigate(`/notes/${noteId}` as any);
    }
  };

  // Handle edit note
  const handleEditNote = (noteId: string) => {
    router.push(`/notes/${noteId}/edit`);
  };

  // Handle archive/unarchive note
  const handleArchiveNote = async (noteId: string, archive: boolean) => {
    if (archive) {
      // Show archive modal for archiving
      setArchiveNoteId(noteId);
      setArchiveNoteTitle(notes.find(n => n.noteId === noteId)?.title || "");
      setArchiveModalVisible(true);
    } else {
      // Direct unarchive without modal
      await performArchiveOperation(noteId, false, []);
    }
  };

  // Perform the actual archive operation (note + selected atoms)
  const performArchiveOperation = async (noteId: string, archive: boolean, selectedAtomIds: string[]) => {
    try {
      setIsArchiving(true);
      console.log(`📦 [NOTES PAGE] ${archive ? 'Archiving' : 'Unarchiving'} note:`, noteId);
      console.log(`📦 [NOTES PAGE] Selected atoms:`, selectedAtomIds);
      
      // First, archive/unarchive the note
      const noteResponse = await notesService.archiveNote(noteId, archive);
      
      if (noteResponse.error) {
        console.error(`❌ [NOTES PAGE] Failed to ${archive ? 'archive' : 'unarchive'} note:`, noteResponse.error.message);
        
        let errorMessage = `Failed to ${archive ? 'archive' : 'unarchive'} note. Please try again.`;
        
        if (noteResponse.status === 400) {
          errorMessage = "Invalid note ID. Please try again.";
        } else if (noteResponse.status === 404) {
          errorMessage = "Note not found. It may have been already deleted or moved.";
        } else if (noteResponse.status === 401) {
          errorMessage = "Please log in again to manage notes.";
        } else if (noteResponse.status === 500) {
          errorMessage = "Server error. Please try again later.";
        }
        
        toast.error(errorMessage);
        return;
      }
      
      // Then, archive/unarchive selected atoms if any
      if (selectedAtomIds.length > 0) {
        console.log(`📦 [NOTES PAGE] Archiving ${selectedAtomIds.length} atoms...`);
        
        // Call batch archive atoms API
        const atomsResponse = await notesService.batchArchiveAtoms(selectedAtomIds, archive);
        
        if (atomsResponse.error) {
          console.error(`❌ [NOTES PAGE] Failed to archive atoms:`, atomsResponse.error.message);
          toast.warning("Note archived successfully, but some atoms could not be archived. Please try again.");
          return;
        }
        
        console.log(`✅ [NOTES PAGE] Successfully archived ${selectedAtomIds.length} atoms`);
      }
      
      // Validate successful response format  
      const isSuccess = noteResponse.data?.success;
      if (!noteResponse.data || !isSuccess) {
        console.error('❌ [NOTES PAGE] API returned unsuccessful response for note archive operation');
        toast.error(noteResponse.data?.message || `Failed to ${archive ? 'archive' : 'unarchive'} note. Please try again.`);
        return;
      }
      
      console.log('✅ [NOTES PAGE] Note archive operation completed successfully');
      console.log('📊 [NOTES PAGE] Archive response:', noteResponse.data);
      
      // Refresh the notes list to reflect the changes
      await fetchNotes();
      
      // Show success message
      const successMessage = archive 
        ? `Note and ${selectedAtomIds.length} atoms archived successfully`
        : `Note unarchived successfully`;
      
      toast.success(successMessage);
      console.log(`✅ [NOTES PAGE] ${archive ? 'Archive' : 'Unarchive'} operation completed successfully`);
      
    } catch (error) {
      console.error(`💥 [NOTES PAGE] Unexpected error ${archive ? 'archiving' : 'unarchiving'} note:`, error);
      toast.error("An unexpected error occurred. Please try again later.");
      // Refresh notes list to ensure UI is in sync
      fetchNotes();
    } finally {
      setIsArchiving(false);
    }
  };

  // Handle archive modal confirm
  const handleArchiveModalConfirm = async (selectedAtomIds: string[]) => {
    if (archiveNoteId) {
      await performArchiveOperation(archiveNoteId, true, selectedAtomIds);
      setArchiveModalVisible(false);
      setArchiveNoteId(null);
      setArchiveNoteTitle("");
    }
  };

  // Handle archive modal cancel
  const handleArchiveModalCancel = () => {
    setArchiveModalVisible(false);
    setArchiveNoteId(null);
    setArchiveNoteTitle("");
  };

  // Handle delete note
  const handleDeleteNote = (noteId: string, noteTitle: string) => {
    setDeleteNoteId(noteId);
    setDeleteNoteTitle(noteTitle);
    setDeleteModalVisible(true);
  };

  // Handle confirm delete
  const handleConfirmDelete = async () => {
    if (selectedNoteId) {
      try {
        setIsDeleting(true);
        console.log('🗑️ [NOTES PAGE] Deleting note:', selectedNoteId);
        
        const response = await notesService.deleteNote(selectedNoteId);
        
        // Enhanced error handling based on DeleteNoteHandler.cs responses
        if (response.error) {
          console.error('❌ [NOTES PAGE] Failed to delete note:', response.error.message);
          
          // Provide specific error messages based on backend handler responses
          let errorMessage = "Failed to delete note. Please try again.";
          
          if (response.status === 400) {
            errorMessage = "Invalid note ID. Please try again.";
          } else if (response.status === 404) {
            errorMessage = "Note not found. It may have been already deleted.";
          } else if (response.status === 401) {
            errorMessage = "Please log in again to delete notes.";
          } else if (response.status === 403) {
            errorMessage = "You don't have permission to delete this note.";
          } else if (response.status >= 500) {
            errorMessage = "Server error. Please try again later.";
          }
          
          toast.error(errorMessage);
          return;
        }
        
        // Validate successful response format
        if (!response.data || !response.data.success) {
          console.error('❌ [NOTES PAGE] API returned unsuccessful response for note deletion');
          toast.error(response.data?.message || "Failed to delete note. Please try again.");
          return;
        }
        
        console.log('✅ [NOTES PAGE] Note deleted successfully');
        
        // Close the modal
        setDeleteConfirmationModalVisible(false);
        setSelectedNoteId(null);
        setSelectedNoteTitle("");
        
        // Refresh the notes list to reflect the deletion
        await fetchNotes();
        
        // Show success message with the backend handler's message
        toast.success(response.data.message || "Note deleted successfully");
        
      } catch (error) {
        console.error('💥 [NOTES PAGE] Unexpected error deleting note:', error);
        toast.error("An unexpected error occurred. Please try again later.");
        // Refresh notes list to ensure UI is in sync
        fetchNotes();
      } finally {
        setIsDeleting(false);
      }
    }
  };

  // Handle cancel delete
  const handleCancelDelete = () => {
    setSelectedNoteId(null);
    setSelectedNoteTitle("");
    setDeleteConfirmationModalVisible(false);
  };

  // Perform the actual delete operation (note + selected atoms)
  const performDeleteOperation = async (noteId: string, selectedAtomIds: string[]) => {
    try {
      setIsDeletingWithAtoms(true);
      console.log(`🗑️ [NOTES PAGE] Moving note to trash:`, noteId);
      console.log(`🗑️ [NOTES PAGE] Selected atoms:`, selectedAtomIds);
      if (!user?.userid) {
        toast.error("User ID is required");
        return;
      }
      // Call soft delete API
      const response = await notesService.softDeleteNote({
        noteId,
        userId: user.userid,
        deleteAtoms: selectedAtomIds.length > 0,
        atomIds: selectedAtomIds
      });
      if (response.error) {
        console.error(`❌ [NOTES PAGE] Failed to move note to trash:`, response.error.message);
        let errorMessage = "Failed to move note to trash. Please try again.";
        const status = (response.error as any)?.status;
        if (status === 400) {
          errorMessage = "Invalid request. Please try again.";
        } else if (status === 404) {
          errorMessage = "Note not found. It may have been already moved.";
        } else if (status === 401) {
          errorMessage = "Please log in again to manage notes.";
        } else if (status === 500) {
          errorMessage = "Server error. Please try again later.";
        }
        toast.error(errorMessage);
        return;
      }
      // Validate successful response format  
      const hasData = (obj: any): obj is { data: any } => obj && typeof obj === 'object' && 'data' in obj;
      const isApiResponse = (obj: any): obj is { success: boolean; message?: string } => !!obj && typeof obj === 'object' && 'success' in obj;
      if (!hasData(response) || !response.data || !isApiResponse(response.data) || !response.data.success) {
        console.error('❌ [NOTES PAGE] API returned unsuccessful response for note move operation');
        toast.error((hasData(response) && isApiResponse(response.data) && response.data.message) ? response.data.message : `Failed to move note to trash. Please try again.`);
        return;
      }
      console.log('✅ [NOTES PAGE] Note move operation completed successfully');
      console.log('📊 [NOTES PAGE] Move response:', response.data);
      // Refresh the notes list to reflect the changes
      await fetchNotes();
      // Show success message
      const successMessage = selectedAtomIds.length > 0
        ? `Note and ${selectedAtomIds.length} atoms moved to trash successfully`
        : `Note moved to trash successfully`;
      toast.success(successMessage);
      console.log(`✅ [NOTES PAGE] Move operation completed successfully`);
    } catch (error) {
      console.error(`💥 [NOTES PAGE] Unexpected error moving note to trash:`, error);
      toast.error("An unexpected error occurred. Please try again later.");
      // Refresh notes list to ensure UI is in sync
      fetchNotes();
    } finally {
      setIsDeletingWithAtoms(false);
    }
  };

  // Handle delete modal confirm
  const handleDeleteModalConfirm = async (selectedAtomIds: string[]) => {
    if (deleteNoteId) {
      await performDeleteOperation(deleteNoteId, selectedAtomIds);
      setDeleteModalVisible(false);
      setDeleteNoteId(null);
      setDeleteNoteTitle("");
    }
  };

  // Handle delete modal cancel
  const handleDeleteModalCancel = () => {
    setDeleteModalVisible(false);
    setDeleteNoteId(null);
    setDeleteNoteTitle("");
  };

  // Search functionality
  const handleSearchToggle = () => {
    setIsSearchMode(!isSearchMode);
    if (isSearchMode) {
      // Exiting search mode
      setSearchQuery('');
      setSearchResults([]);
      setAtomSearchResults([]);
      setSearchError(null);
      Keyboard.dismiss();
    }
  };

  // Fix search options interface
  interface SearchOptions {
    page: number;
    pageSize: number;
    includeArchived: boolean;
    userId?: string;
  }

  // Fix the search method
  const performSearch = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      setAtomSearchResults([]);
      setSearchError(null);
      return;
    }

    try {
      setIsSearching(true);
      setSearchError(null);

      console.log(`[SEARCH] Performing ${activeTab} search with query:`, query);

      if (activeTab === 'notes') {
        // Search notes
        const response = await notesService.searchNotes(query, {
          page: 1,
          pageSize: 50, // Get more results for search
          includeArchived: false,
          searchType: 'basic',
          userId: user?.userid
        });

        if (response.error) {
          console.error('[SEARCH] Notes search error:', response.error.message);
          setSearchError('Search failed. Please try again.');
          setSearchResults([]);
          return;
        }

        if (!response.data || !response.data.success) {
          console.error('[SEARCH] Notes API returned unsuccessful response');
          setSearchError(response.data?.message || 'Search failed. Please try again.');
          setSearchResults([]);
          return;
        }

        const results = response.data.data?.notes || [];
        console.log('[SEARCH] Notes search completed successfully, found', results.length, 'results');
        setSearchResults(results);
        setAtomSearchResults([]); // Clear atoms when searching notes

      } else if (activeTab === 'atoms') {
        // Search atoms
        console.log('[SEARCH] Calling atomService.searchAtoms with userId:', user?.userid);
        const searchOptions: SearchOptions = {
          page: 1,
          pageSize: 50,
          includeArchived: false,
          userId: user?.userid
        };

        const response = await atomService.searchAtoms(query, searchOptions);

        console.log('[SEARCH] Atoms search response:', response);

        if (response.error) {
          console.error('[SEARCH] Atoms search error:', response.error);
          setSearchError('Search failed. Please try again.');
          setAtomSearchResults([]);
          return;
        }

        if (!response.success || !response.atoms) {
          console.error('[SEARCH] Atoms API returned unsuccessful response:', response);
          setSearchError('Search failed. Please try again.');
          setAtomSearchResults([]);
          return;
        }

        const results = response.atoms || [];
        console.log('[SEARCH] Atoms search completed successfully, found', results.length, 'results');
        setAtomSearchResults(results);
        setSearchResults([]); // Clear notes when searching atoms
      }

    } catch (error) {
      console.error('[SEARCH] Search exception:', error);
      setSearchError('An error occurred while searching. Please try again.');
      setSearchResults([]);
      setAtomSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Debounced search using useEffect
  useEffect(() => {
    if (!isSearchMode) {
      return;
    }

    if (!searchQuery.trim()) {
      setSearchResults([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    const timeoutId = setTimeout(() => {
      performSearch(searchQuery);
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, isSearchMode]);

  const handleSearchInputChange = (text: string) => {
    setSearchQuery(text);
  };

  // In NotesScreen component:
  // Add state for atom delete modal
  const [deleteAtomModalVisible, setDeleteAtomModalVisible] = useState(false);
  const [selectedAtomId, setSelectedAtomId] = useState<string | null>(null);
  const [selectedAtomTitle, setSelectedAtomTitle] = useState<string>("");
  const [isDeletingAtom, setIsDeletingAtom] = useState(false);

  // Update handleDeleteAtom to show confirm modal
  const showDeleteAtomModal = (atomId: string, atomTitle: string) => {
    setSelectedAtomId(atomId);
    setSelectedAtomTitle(atomTitle);
    setDeleteAtomModalVisible(true);
  };

  const handleConfirmDeleteAtom = async () => {
    if (!selectedAtomId) return;
    setIsDeletingAtom(true);
    await handleDeleteAtom(selectedAtomId);
    setIsDeletingAtom(false);
    setDeleteAtomModalVisible(false);
    setSelectedAtomId(null);
    setSelectedAtomTitle("");
  };

  const handleCancelDeleteAtom = () => {
    setDeleteAtomModalVisible(false);
    setSelectedAtomId(null);
    setSelectedAtomTitle("");
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        {!isSearchMode ? (
          <>
            <TouchableOpacity style={styles.backButton}>
              <Ionicons name="chevron-back" size={24} color={currentColors.text} />
            </TouchableOpacity>
            <ThemedText type="title" style={styles.headerTitle}>{t('nav.notes')}</ThemedText>
            <TouchableOpacity style={styles.searchButton} onPress={handleSearchToggle}>
              <Ionicons name="search" size={24} color={currentColors.text} />
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity style={styles.backButton} onPress={handleSearchToggle}>
              <Ionicons name="arrow-back" size={24} color={currentColors.text} />
            </TouchableOpacity>
            <TextInput
              style={styles.searchInput}
              placeholder={activeTab === 'notes' ? "Search notes..." : "Search atoms..."}
              placeholderTextColor={currentColors.text + '60'}
              value={searchQuery}
              onChangeText={handleSearchInputChange}
              autoFocus={true}
              returnKeyType="search"
              onSubmitEditing={() => performSearch(searchQuery)}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity 
                style={styles.clearButton} 
                onPress={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setAtomSearchResults([]);
                  setSearchError(null);
                }}
              >
                <Ionicons name="close" size={20} color={currentColors.text} />
              </TouchableOpacity>
            )}
          </>
        )}
      </View>

      {/* Tab Switcher */}
      <View style={[styles.tabContainer, { backgroundColor: currentColors.background, borderBottomColor: currentColors.border }]}>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'notes' && { backgroundColor: currentColors.primary + '20' }
          ]}
          onPress={() => handleTabChange('notes')}
        >
          <Ionicons 
            name="document-text-outline" 
            size={20} 
            color={activeTab === 'notes' ? currentColors.primary : currentColors.muted} 
          />
          <ThemedText style={[
            styles.tabButtonText,
            { color: activeTab === 'notes' ? currentColors.primary : currentColors.muted }
          ]}>
            Notes ({notes.length})
          </ThemedText>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'atoms' && { backgroundColor: currentColors.primary + '20' }
          ]}
          onPress={() => handleTabChange('atoms')}
        >
          <Ionicons 
            name="book-outline" 
            size={20} 
            color={activeTab === 'atoms' ? currentColors.primary : currentColors.muted} 
          />
          <ThemedText style={[
            styles.tabButtonText,
            { color: activeTab === 'atoms' ? currentColors.primary : currentColors.muted }
          ]}>
            Atoms ({atoms.length})
          </ThemedText>
        </TouchableOpacity>
      </View>

      {(loading || atomsLoading) ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={currentColors.primary} />
          <ThemedText style={styles.loadingText}>Loading {activeTab}...</ThemedText>
        </View>
      ) : (error || atomsError) ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={currentColors.error} />
          <ThemedText style={styles.errorText}>{error || atomsError}</ThemedText>
          <TouchableOpacity style={styles.retryButton} onPress={activeTab === 'notes' ? fetchNotes : fetchAtoms}>
            <ThemedText style={styles.retryButtonText}>Retry</ThemedText>
          </TouchableOpacity>
        </View>
      ) : (activeTab === 'notes' && notes.length === 0) ? (
        <EmptyState onCreateNote={handleAddNote} onRefresh={fetchNotes} userId={user?.userid} />
      ) : (activeTab === 'atoms' && atoms.length === 0) ? (
        <View style={styles.emptyStateContainer}>
          <Ionicons name="book-outline" size={64} color={currentColors.muted} />
          <ThemedText style={styles.emptyStateTitle}>No Atoms Yet</ThemedText>
          <ThemedText style={styles.emptyStateDescription}>
            {atomsError ? 'Failed to load atoms from database. Please check console logs.' : 'Create some notes and extract atoms to see them here'}
          </ThemedText>
          {atomsError && (
            <TouchableOpacity style={styles.retryButton} onPress={fetchAtoms}>
              <ThemedText style={styles.retryButtonText}>Retry Loading</ThemedText>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[currentColors.primary]} />
          }
        >
          {activeTab === 'notes' ? (
            /* Notes Content */
            <>
              {/* Search state indicators when in search mode - only show when we have search activity */}
              {isSearchMode && searchQuery.trim() && (
                <>
              {isSearching && (
                <View style={styles.searchLoadingContainer}>
                  <ActivityIndicator size="small" color={currentColors.primary} />
                  <ThemedText style={styles.searchLoadingText}>Searching...</ThemedText>
                </View>
              )}
              
              {searchError && (
                <View style={styles.searchErrorContainer}>
                  <Ionicons name="alert-circle-outline" size={32} color={currentColors.error} />
                  <ThemedText style={styles.searchErrorText}>{searchError}</ThemedText>
                </View>
              )}
              
              {(() => {
                const noResults = (isNotesTab(activeTab) && searchResults.length === 0) || 
                                (isAtomsTab(activeTab) && atomSearchResults.length === 0);
                const hasResults = (isNotesTab(activeTab) && searchResults.length > 0) || 
                                 (isAtomsTab(activeTab) && atomSearchResults.length > 0);
                
                if (noResults && !isSearching && !searchError) {
                  return (
                    <View style={styles.searchNoResultsContainer}>
                      <Ionicons name={isNotesTab(activeTab) ? "document-text-outline" : "cube-outline"} size={48} color={currentColors.text + '40'} />
                      <ThemedText style={styles.searchNoResultsTitle}>No Results Found</ThemedText>
                      <ThemedText style={styles.searchNoResultsDescription}>
                        No {activeTab} match "{searchQuery}". Try different keywords.
                      </ThemedText>
                    </View>
                  );
                }
                
                if (hasResults && !isSearching && !searchError) {
                  return (
                    <View style={styles.searchResultsHeader}>
                      <ThemedText style={styles.searchResultsCount}>
                        {isNotesTab(activeTab)
                          ? `${searchResults.length} result${searchResults.length !== 1 ? 's' : ''} for "${searchQuery}"`
                          : `${atomSearchResults.length} result${atomSearchResults.length !== 1 ? 's' : ''} for "${searchQuery}"`
                        }
                      </ThemedText>
                    </View>
                  );
                }
                
                return null;
              })()}
                </>
              )}
              
              {/* Notes List - hide when user starts typing in search mode */}
              {isNotesTab(activeTab) && (() => {
                // If in search mode and user has typed something, only show search results (or empty if no results)
                if (isSearchMode && searchQuery.trim()) {
                  return searchResults; // This will be empty array until search completes
                }
                // If not in search mode or search box is empty, show all notes
                return notes;
              })().map((note) => (
                <Link
                  key={note.noteId}
                  href={`/notes/${note.noteId}` as any}
                  asChild
                >
                  <TouchableOpacity
                onPress={() => {
                  console.log('📝 [NOTES] Note pressed:', note.noteId, note.title);
                }}
                activeOpacity={0.7}
              >
              <ThemedView style={isSearchMode && searchQuery.trim() && searchResults.length > 0 ? styles.searchResultCard : styles.noteCard}>
                <View style={styles.noteTitleRow}>
                  <ThemedText type="defaultSemiBold" style={styles.noteTitle}>
                    {note.title}
                  </ThemedText>
                  {note.isArchived && (
                    <View style={styles.archivedBadge}>
                      <ThemedText style={styles.archivedText}>Archived</ThemedText>
                    </View>
                  )}
                </View>
                
                <ThemedText style={styles.notePreview} numberOfLines={2}>
                  {stripHtmlTags(note.content).substring(0, 100)}...
                </ThemedText>
                
                {/* Tags section */}
                {note.tags && note.tags.length > 0 && (
                  <View style={styles.tagsContainer}>
                    {note.tags.slice(0, 2).map((tag, index) => (
                      <View 
                        key={index}
                        style={[styles.tag, { backgroundColor: `${currentColors.muted}15` }]}
                      >
                        <ThemedText style={[styles.tagText, { color: currentColors.muted }]}>{tag.toUpperCase()}</ThemedText>
                      </View>
                    ))}
                    {note.tags.length > 2 && (
                      <ThemedText style={[styles.moreTagsText, { color: currentColors.muted }]}>
                        +{note.tags.length - 2}
                      </ThemedText>
                    )}
                  </View>
                )}
                
                <View style={styles.noteFooter}>
                  <View style={styles.footerLeft}>
                    <ThemedText style={styles.noteDate}>
                      {(() => {
                        // Handle case where updatedAt field might not exist in response
                        const dateToUse = note.updatedAt || note.createdAt;
                        console.log('🔍 [DEBUG] Note date selection:', {
                          noteId: note.noteId,
                          updatedAt: note.updatedAt,
                          createdAt: note.createdAt,
                          dateToUse: dateToUse
                        });
                        console.log('🔍 [DEBUG] About to call formatDate with:', dateToUse);
                        const result = formatDate(dateToUse);
                        console.log('🔍 [DEBUG] formatDate result:', result);
                        return result;
                      })()}
                    </ThemedText>
                  </View>
                  
                  <View style={styles.actionButtons}>
                    {/* Edit button */}
                    <TouchableOpacity 
                      style={styles.actionButton}
                      onPress={(e) => {
                        e.stopPropagation();
                        handleEditNote(note.noteId);
                      }}
                    >
                      <Ionicons name="pencil" size={16} color={currentColors.primary} />
                    </TouchableOpacity>
                    
                    {/* Statistics button */}
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={(e) => {
                        e.stopPropagation();
                        router.push(`/notes/${note.noteId}/statistics`);
                      }}
                    >
                      <Ionicons name="stats-chart-outline" size={16} color="#10b981" />
                    </TouchableOpacity>

                    {/* Archive/Unarchive button */}
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={(e) => {
                        e.stopPropagation();
                        handleArchiveNote(note.noteId, !note.isArchived);
                      }}
                    >
                      <Ionicons
                        name={note.isArchived ? "archive-outline" : "archive"}
                        size={16}
                        color={currentColors.warning}
                      />
                    </TouchableOpacity>
                    
                    {/* Delete button */}
                    <TouchableOpacity 
                      style={styles.actionButton}
                      onPress={(e) => {
                        e.stopPropagation();
                        handleDeleteNote(note.noteId, note.title);
                      }}
                    >
                      <Ionicons name="trash" size={16} color={currentColors.error} />
                    </TouchableOpacity>
                  </View>
                </View>
                
                {/* Stats footer */}
                <View style={styles.statsFooter}>
                  <View style={styles.statItem}>
                    <Ionicons name="document-text-outline" size={12} color={currentColors.text} style={{ opacity: 0.6 }} />
                    <ThemedText style={styles.statText}>{note.wordCount} words</ThemedText>
                  </View>
                  <View style={styles.statItem}>
                    <Ionicons name="book-outline" size={12} color={currentColors.text} style={{ opacity: 0.6 }} />
                    <ThemedText style={styles.statText}>{note.atomCount} atoms</ThemedText>
                  </View>
                </View>
              </ThemedView>
                  </TouchableOpacity>
                </Link>
              ))}
            </>
          ) : (
            /* Atoms Content - List style like Notes */
            <>
              {(() => {
                // If in search mode and user has typed something, only show search results (or empty if no results)
                if (isSearchMode && searchQuery.trim()) {
                  return atomSearchResults; // This will be empty array until search completes
                }
                // If not in search mode or search box is empty, show all atoms
                return atoms;
              })().map((atom) => (
                <TouchableOpacity
                  key={atom.atomId}
                  onPress={() => {
                    console.log('📚 [ATOMS] Atom pressed:', atom.atomId, atom.title);
                    router.push(`/atoms/${atom.atomId}`);
                  }}
                  activeOpacity={0.7}
                >
                  <ThemedView style={styles.noteCard}>
                    <View style={styles.noteTitleRow}>
                      <ThemedText type="defaultSemiBold" style={styles.noteTitle}>
                        {atom.title}
                      </ThemedText>
                      <View style={styles.badgesContainer}>
                        {/* Type badge */}
                        <View style={styles.typeBadge}>
                          <ThemedText style={styles.typeText}>{atom.type}</ThemedText>
                        </View>
                        {/* Archived badge */}
                        {atom.isArchived && (
                          <View style={styles.archivedBadge}>
                            <ThemedText style={styles.archivedText}>Archived</ThemedText>
                          </View>
                        )}
                      </View>
                    </View>
                    
                    <ThemedText style={styles.notePreview} numberOfLines={2}>
                      {stripHtmlTags(atom.content).substring(0, 100)}...
                    </ThemedText>
                    
                    {/* Tags section */}
                    {atom.tags && atom.tags.length > 0 && (
                      <View style={styles.tagsContainer}>
                        {atom.tags.slice(0, 2).map((tag, index) => (
                          <View 
                            key={index}
                            style={[styles.tag, { backgroundColor: '#F5F5F5' }]}
                          >
                            <ThemedText style={[styles.tagText, { color: '#666' }]}>{tag.toUpperCase()}</ThemedText>
                          </View>
                        ))}
                        {atom.tags.length > 2 && (
                          <ThemedText style={[styles.moreTagsText, { color: currentColors.muted }]}>
                            +{atom.tags.length - 2}
                          </ThemedText>
                        )}
                      </View>
                    )}
                    
                    {/* Source note section */}
                    {atom.noteId && (
                      <ThemedText style={styles.sourceNoteText}>
                        Source: {atom.noteTitle || 'Untitled Note'}
                      </ThemedText>
                    )}
                    

                    <View style={styles.noteFooter}>
                      <View style={styles.scoresContainer}>
                        {/* Difficulty Indicator - Shield icon with fill */}
                        <View style={styles.scoreItem}>
                          <ScoreIndicator
                            score={atom.difficultyScore}
                            icon="bug"
                            filledColor={currentColors.primary}
                          />
                        </View>

                        {/* Importance Indicator - Star icon with fill */}
                                                  <View style={styles.scoreItem}>
                            <ScoreIndicator
                              score={atom.importanceScore}
                              icon="star"
                              filledColor="#F59E0B"
                            />
                          </View>
                      </View>
                      
                      <View style={styles.actionButtons}>
                        {/* Edit button */}
                        <TouchableOpacity 
                          style={styles.actionButton}
                          onPress={(e) => {
                            e.stopPropagation();
                            router.push(`/atoms/${atom.atomId}/edit`);
                          }}
                        >
                          <Ionicons name="pencil" size={16} color={currentColors.primary} />
                        </TouchableOpacity>
                        
                        {/* Archive/Unarchive button */}
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={(e) => {
                            e.stopPropagation();
                            showArchiveConfirmation(atom.atomId, atom.isArchived || false);
                          }}
                        >
                          <Ionicons 
                            name={atom.isArchived ? "archive-outline" : "archive"} 
                            size={16} 
                            color={currentColors.warning} 
                          />
                        </TouchableOpacity>
                        
                        {/* Delete button */}
                        <TouchableOpacity 
                          style={styles.actionButton}
                          onPress={(e) => {
                            e.stopPropagation();
                            showDeleteAtomModal(atom.atomId, atom.title);
                          }}
                        >
                          <Ionicons name="trash" size={16} color={currentColors.error} />
                        </TouchableOpacity>
                      </View>
                    </View>
                    
                    {/* Stats footer */}
                    <View style={styles.statsFooter}>
                      <View style={styles.statItem}>
                        <ThemedText style={styles.statText}>
                          {atom.content.split(' ').length} words
                        </ThemedText>
                      </View>
                      
                      <View style={styles.statItem}>
                        <ThemedText style={styles.statText}>
                          Level {atom.reviewLevel || atom.level || 1}
                        </ThemedText>
                      </View>
                    </View>
                  </ThemedView>
                </TouchableOpacity>
              ))}
            </>
          )}
        </ScrollView>
      )}


      {/* Fixed Floating Action Button */}
      <TouchableOpacity
        style={[styles.fixedFAB, { backgroundColor: currentColors.primary }]}
        onPress={handleFabPress}
        activeOpacity={0.8}
      >
        <Feather name="plus" size={28} color="white" />
      </TouchableOpacity>

      {/* Delete Confirmation Modal */}
      <DeleteNoteModal
        visible={deleteModalVisible}
        noteId={deleteNoteId || ""}
        noteTitle={deleteNoteTitle}
        onConfirm={handleDeleteModalConfirm}
        onCancel={handleDeleteModalCancel}
        isLoading={isDeletingWithAtoms}
      />

      {/* Archive Note Modal */}
      <ArchiveNoteModal
        visible={archiveModalVisible}
        noteId={archiveNoteId || ""}
        noteTitle={archiveNoteTitle}
        onConfirm={handleArchiveModalConfirm}
        onCancel={handleArchiveModalCancel}
        isLoading={isArchiving}
      />

      {/* Add Options Modal */}
      <Modal
        visible={addOptionsModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setAddOptionsModalVisible(false)}
      >
        <Pressable 
          style={styles.addModalOverlay}
          onPress={() => setAddOptionsModalVisible(false)}
        >
          <View style={styles.addModalContainer}>
            <TouchableOpacity
              style={styles.addOption}
              onPress={() => handleOptionSelect('note')}
              activeOpacity={0.7}
            >
              <Ionicons name="document-text-outline" size={28} color={currentColors.primary} />
              <View style={styles.addOptionContent}>
                <ThemedText style={styles.addOptionTitle}>Add Note</ThemedText>
                <ThemedText style={styles.addOptionDescription}>Create a new note</ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={20} color={currentColors.muted} />
            </TouchableOpacity>
            
            <View style={[styles.addOptionSeparator, { backgroundColor: currentColors.border }]} />
            
            <TouchableOpacity
              style={styles.addOption}
              onPress={() => handleOptionSelect('atom')}
              activeOpacity={0.7}
            >
              <Ionicons name="book-outline" size={28} color={currentColors.secondary} />
              <View style={styles.addOptionContent}>
                <ThemedText style={styles.addOptionTitle}>Add Atom</ThemedText>
                <ThemedText style={styles.addOptionDescription}>Create a new knowledge atom</ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={20} color={currentColors.muted} />
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* AI Chat Modal */}
      <EnhancedChatModalWrapper
        visible={isChatVisible}
        onClose={() => setIsChatVisible(false)}
      />

      <ConfirmDeleteAtomModal
        visible={deleteAtomModalVisible}
        atomTitle={selectedAtomTitle}
        onConfirm={handleConfirmDeleteAtom}
        onCancel={handleCancelDeleteAtom}
        isLoading={isDeletingAtom}
      />

      {/* Archive Confirmation Modal */}
      <ArchiveConfirmationModal
        visible={archiveConfirmationVisible}
        atomTitle={atomToArchive?.title || ''}
        onConfirm={handleArchiveConfirmation}
        onCancel={handleArchiveCancellation}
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
  searchButton: {
    padding: 8,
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
  activeTabButtonText: {
    color: currentColors.card,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  difficultyText: {
    fontSize: 10,
    fontWeight: '600',
  },
  badgesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyStateDescription: {
    fontSize: 14,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyStateIcon: {
    marginBottom: 20,
    opacity: 0.7,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    marginTop: 10,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: currentColors.primary,
  },
  retryButtonText: {
    color: currentColors.card,
    fontWeight: 'bold',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 80, // Extra space for FAB
  },
  noteCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    ...Shadows.md,
  },
  noteTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 16,
    flex: 1,
    marginRight: 8,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionButton: {
    padding: 8,
    borderRadius: 6,
    backgroundColor: `${currentColors.muted}10`,
  },
  notePreview: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
  },
  atomsSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  atomsCount: {
    fontSize: 12,
    marginLeft: 4,
    opacity: 0.8,
    fontWeight: '600',
  },
  noteFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  footerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noteDate: {
    fontSize: 12,
    opacity: 0.5,
  },
  tagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tagsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 2,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
  },
  moreTagsText: {
    fontSize: 10,
    fontWeight: '500',
  },
  statsFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
    paddingTop: 8,
    marginTop: 8,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    fontSize: 11,
    marginLeft: 4,
    opacity: 0.6,
  },
  emptyStateButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyStateButtonText: {
    color: currentColors.card,
    fontWeight: 'bold',
    fontSize: 16,
  },
  archivedBadge: {
    backgroundColor: `${currentColors.secondary}20`,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 8,
  },
  archivedText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: currentColors.secondary,
    opacity: 0.8,
  },
  sampleNotesTitle: {
    marginTop: 30,
    marginBottom: 10,
    fontSize: 16,
    opacity: 0.8,
  },
  sampleNotesContainer: {
    width: '100%',
    paddingHorizontal: 20,
  },
  sampleNoteCard: {
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 10,
  },
  sampleNoteTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 5,
  },
  sampleNotePreview: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 10,
  },
  sampleNoteTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  sampleNoteTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 4,
  },
  sampleNoteTagText: {
    fontSize: 12,
    opacity: 0.7,
  },
  fab: {
    position: 'absolute',
    bottom: 90, // Above tab bar
    right: 20,
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fabEmoji: {
    fontSize: 32,
    textAlign: 'center',
  },
  addModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  addModalContainer: {
    backgroundColor: currentColors.card,
    borderRadius: 16,
    padding: 0,
    width: '90%',
    maxWidth: 400,
    ...Shadows.lg,
  },
  addOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    gap: 16,
    minHeight: 60, // Ensure minimum touch target size
  },
  addOptionContent: {
    flex: 1,
  },
  addOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  addOptionDescription: {
    fontSize: 14,
    color: currentColors.muted,
  },
  addOptionSeparator: {
    height: 1,
    marginHorizontal: 16,
  },
  fixedFAB: {
    position: 'absolute',
    bottom: 100, // Same as AI button
    right: 20,   // Same as AI button
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8, // Android shadow
    shadowColor: '#000', // iOS shadow
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    zIndex: 1000,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: currentColors.card,
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
    padding: 24,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  modalIconContainer: {
    backgroundColor: `${currentColors.error}15`,
    borderRadius: 20,
    padding: 8,
    marginRight: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: currentColors.error,
  },
  modalContent: {
    alignItems: 'center',
    marginBottom: 24,
  },
  modalDescription: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 22,
    color: currentColors.text,
  },
  notePreviewContainer: {
    backgroundColor: `${currentColors.primary}10`,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: `${currentColors.primary}20`,
    width: '100%',
  },
  notePreviewTitle: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    color: currentColors.primary,
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: `${currentColors.warning}10`,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: `${currentColors.warning}20`,
  },
  warningText: {
    fontSize: 14,
    marginLeft: 8,
    lineHeight: 18,
    color: currentColors.warning,
    flex: 1,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  cancelButton: {
    backgroundColor: currentColors.border,
  },
  deleteButton: {
    backgroundColor: currentColors.error,
  },
  cancelButtonText: {
    color: currentColors.text,
    fontWeight: '600',
    fontSize: 16,
  },
  deleteButtonText: {
    color: currentColors.card,
    fontWeight: '600',
    fontSize: 16,
  },
  disabledButton: {
    opacity: 0.5,
  },
  selectAllContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: `${currentColors.primary}10`,
    borderRadius: 8,
    marginBottom: 12,
  },
  selectAllText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
    color: currentColors.primary,
  },
  atomsList: {
    maxHeight: 400,
    marginBottom: 16,
  },
  atomItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderWidth: 1,
    borderColor: currentColors.border,
    borderRadius: 12,
    marginBottom: 10,
    backgroundColor: currentColors.card,
    minHeight: 100,
    shadowColor: currentColors.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  atomContent: {
    flex: 1,
    marginLeft: 16,
    justifyContent: 'center',
    paddingVertical: 4,
  },
  atomTitle: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
    color: currentColors.text,
    flexWrap: 'wrap',
  },
  selectionInfo: {
    fontSize: 12,
    opacity: 0.6,
    textAlign: 'center',
    marginTop: 8,
  },
  archiveButton: {
    backgroundColor: currentColors.warning,
  },
  archiveButtonText: {
    color: currentColors.card,
    fontWeight: 'bold',
    fontSize: 16,
  },

  simpleSelectionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
  },
  simpleSelectButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: currentColors.primary,
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  simpleSelectButtonActive: {
    backgroundColor: currentColors.primary,
  },
  simpleSelectText: {
    fontSize: 14,
    color: currentColors.primary,
    fontWeight: '600',
  },
  simpleSelectTextActive: {
    color: currentColors.card,
  },
  noAtomsContainer: {
    alignItems: 'center',
    padding: 20,
    backgroundColor: `${currentColors.muted}10`,
    borderRadius: 8,
    marginBottom: 16,
  },
  noAtomsText: {
    fontSize: 14,
    marginTop: 8,
    color: currentColors.muted,
    textAlign: 'center',
  },
  atomItemSelected: {
    backgroundColor: `${currentColors.primary}18`,
    borderColor: currentColors.primary,
    borderWidth: 2,
    shadowColor: currentColors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
    transform: [{ scale: 1.02 }],
  },
  atomArchivedBadge: {
    backgroundColor: `${currentColors.secondary}20`,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  atomArchivedText: {
    fontSize: 10,
    color: currentColors.secondary,
    fontWeight: '600',
  },
  // New styles for enhanced atom selection interface
  atomSelectionActions: {
    marginBottom: 16,
    padding: 16,
    backgroundColor: `${currentColors.primary}05`,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: `${currentColors.primary}20`,
  },
  selectionInstructionText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    color: currentColors.text,
    textAlign: 'center',
  },
  selectionActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: currentColors.primary,
    backgroundColor: 'transparent',
    marginBottom: 8,
  },
  selectionActionButtonActive: {
    backgroundColor: currentColors.primary,
  },
  selectionActionText: {
    fontSize: 14,
    color: currentColors.primary,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  selectionActionTextActive: {
    color: currentColors.card,
  },
  customSelectionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: `${currentColors.muted}10`,
  },
  // New redesigned popup styles
  selectionSummary: {
    backgroundColor: `${currentColors.primary}08`,
    padding: 16,
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: `${currentColors.primary}20`,
  },
  atomsFoundText: {
    fontSize: 16,
    fontWeight: '700',
    color: currentColors.text,
    textAlign: 'center',
    marginBottom: 4,
  },
  selectionStatusText: {
    fontSize: 14,
    color: currentColors.primary,
    textAlign: 'center',
    fontWeight: '600',
  },
  quickSelectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 12,
  },
  quickSelectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  selectAllButton: {
    backgroundColor: currentColors.primary,
  },
  selectNoneButton: {
    backgroundColor: currentColors.muted,
  },
  quickSelectText: {
    color: currentColors.card,
    fontWeight: '600',
    fontSize: 14,
  },
  atomsListContainer: {
    flex: 1,
  },
  atomsListHeader: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
    marginBottom: 12,
  },
  simpleAtomItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: currentColors.card,
    borderWidth: 1,
    borderColor: currentColors.border,
    shadowColor: currentColors.text,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  simpleAtomItemSelected: {
    backgroundColor: `${currentColors.primary}12`,
    borderColor: currentColors.primary,
    borderWidth: 2,
  },
  atomCheckbox: {
    marginRight: 12,
    width: 32,
    alignItems: 'center',
  },
  simpleAtomContent: {
    flex: 1,
  },
  simpleAtomTitle: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
    color: currentColors.text,
    marginBottom: 2,
  },
  atomIndex: {
    fontSize: 12,
    color: currentColors.muted,
    fontWeight: '500',
  },
  selectedAtomTitle: {
    color: currentColors.primary,
  },
  // Simple list styles matching the image
  simpleAtomsList: {
    maxHeight: 300,
    marginTop: 8,
  },
  atomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: `${currentColors.border}40`,
  },
  checkboxIcon: {
    marginRight: 16,
  },
  atomRowTitle: {
    fontSize: 16,
    lineHeight: 22,
    color: currentColors.text,
    flex: 1,
  },
  
  // New Archive Modal Styles
  archiveModalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 20,
  },
  archiveModalContainer: {
    backgroundColor: currentColors.card,
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
    height: '70%', // Fixed height thay vì maxHeight
    padding: 24,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.lg,
  },
  archiveModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  archiveModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: currentColors.text,
  },
  closeButton: {
    padding: 4,
    borderRadius: 20,
    backgroundColor: `${currentColors.muted}15`,
  },
  archiveModalContent: {
    flex: 1,
    marginBottom: 24,
  },
  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  checkboxContainer: {
    width: 32,
    alignItems: 'center',
    marginRight: 16,
  },
  atomOptionTitle: {
    fontSize: 16,
    color: currentColors.text,
    flex: 1,
  },
  atomsScrollContainer: {
    maxHeight: 200, // Fixed height thay vì flex
    minHeight: 100,
  },
  atomOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 8,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  archiveModalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  archiveModalButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archiveCancelButton: {
    backgroundColor: currentColors.border,
  },
  archiveConfirmButton: {
    backgroundColor: currentColors.primary,
  },
  archiveCancelButtonText: {
    color: currentColors.text,
    fontWeight: '600',
    fontSize: 16,
  },
  archiveConfirmButtonText: {
    color: currentColors.card,
    fontWeight: '600',
    fontSize: 16,
  },
  
  // New Beautiful Archive Modal Styles
  newArchiveModalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 20,
  },
  newArchiveModalContainer: {
    backgroundColor: currentColors.card,
    borderRadius: 20,
    width: '100%',
    maxWidth: 450, // Tăng width giống archive
    height: '80%', // Tăng height giống archive
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 25,
  },
  newArchiveModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20, // Giảm từ 24
    paddingTop: 20, // Giảm từ 24
    paddingBottom: 12, // Giảm từ 16
  },
  archiveIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF4E6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  newArchiveModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FF8C00',
    flex: 1,
  },
  newCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: `${currentColors.muted}15`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  archiveDescriptionContainer: {
    paddingHorizontal: 20, // Giảm từ 24
    marginBottom: 12, // Giảm từ 16
  },
  archiveDescriptionText: {
    fontSize: 15,
    lineHeight: 22,
    color: currentColors.text,
    textAlign: 'center',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    marginHorizontal: 20,
    marginBottom: 12, // Giảm từ 16
    padding: 8, // Giảm từ 10
    borderRadius: 8,
    borderLeftWidth: 3, // Giảm từ 4
    borderLeftColor: '#FF8C00',
  },
  infoBannerText: {
    fontSize: 13,
    color: '#6B7280',
    marginLeft: 8,
    flex: 1,
  },
  selectionModeContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12, // Giảm từ 16
    gap: 6, // Giảm từ 8
  },
  archiveSelectionModeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FF8C00', // Orange for archive
    backgroundColor: 'transparent',
    gap: 4,
  },
  archiveSelectionModeButtonActive: {
    backgroundColor: '#FF8C00', // Orange for archive
    borderColor: '#FF8C00',
  },
  archiveSelectionModeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FF8C00', // Orange for archive
  },
  selectionModeTextActive: {
    color: '#FFFFFF',
  },
  newArchiveModalContent: {
    flex: 1,
    marginHorizontal: 20, // Giảm margin
    marginBottom: 16, // Giảm margin bottom
  },
  noAtomsFoundContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  noAtomsFoundTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  noAtomsFoundSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  newAtomsScrollContainer: {
    flex: 1,
    minHeight: 250, // Tăng chiều cao tối thiểu
  },
  atomsScrollContent: {
    paddingBottom: 8,
  },
  newAtomOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 8,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  newAtomOptionRowSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E7EB',
    borderWidth: 1,
  },
  newCheckboxContainer: {
    marginRight: 12,
  },
  newAtomOptionTitle: {
    fontSize: 14,
    color: '#374151',
    flex: 1,
    fontWeight: '400',
  },
  newAtomOptionTitleSelected: {
    color: '#1F2937',
    fontWeight: '500',
  },
  selectionSummaryContainer: {
    paddingVertical: 8, // Giảm từ 12
    paddingHorizontal: 12, // Giảm từ 16
    backgroundColor: '#F3F4F6',
    borderRadius: 6, // Giảm từ 8
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginHorizontal: 20,
    marginBottom: 12, // Giảm từ 16
  },
  selectionSummaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    textAlign: 'center',
  },
  newArchiveModalActions: {
    flexDirection: 'row',
    gap: 10, // Giảm từ 12
    paddingHorizontal: 20, // Giảm từ 24
    paddingBottom: 20, // Giảm từ 24
    // Loại bỏ paddingTop vì đã có margin từ summary
  },
  newCancelButton: {
    flex: 1,
    paddingVertical: 14, // Giảm từ 16
    borderRadius: 10, // Giảm từ 12
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newCancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  newArchiveButton: {
    flex: 1,
    paddingVertical: 14, // Giảm từ 16
    borderRadius: 10, // Giảm từ 12
    backgroundColor: '#FF8C00',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowColor: '#FF8C00',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  newArchiveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  newDeleteModalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 20,
  },
  newDeleteModalContainer: {
    backgroundColor: currentColors.card,
    borderRadius: 20,
    width: '100%',
    maxWidth: 450, // Tăng width giống archive
    height: '80%', // Tăng height giống archive
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 25,
  },
  newDeleteModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20, // Giảm từ 24
    paddingTop: 20, // Giảm từ 24
    paddingBottom: 12, // Giảm từ 16
  },
  deleteIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: `${currentColors.error}15`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  newDeleteModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: currentColors.error,
    flex: 1,
  },
  deleteDescriptionContainer: {
    paddingHorizontal: 20, // Giảm từ 24
    marginBottom: 12, // Giảm từ 16
  },
  deleteDescriptionText: {
    fontSize: 15,
    lineHeight: 22,
    color: currentColors.text,
    textAlign: 'center',
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    marginHorizontal: 20,
    marginBottom: 12, // Giảm từ 16
    padding: 8, // Giảm từ 10
    borderRadius: 8,
    borderLeftWidth: 3, // Giảm từ 4
    borderLeftColor: '#DC2626',
  },
  warningBannerText: {
    flex: 1,
    fontSize: 12,
    marginLeft: 8,
    color: '#9CA3AF',
  },
  newDeleteModalContent: {
    flex: 1,
    marginHorizontal: 20, // Giảm margin
    marginBottom: 16, // Giảm margin bottom
  },
  newDeleteModalActions: {
    flexDirection: 'row',
    gap: 10, // Giảm từ 12
    paddingHorizontal: 20, // Giảm từ 24
    paddingBottom: 20, // Giảm từ 24
    // Loại bỏ paddingTop vì đã có margin từ summary
  },
  newDeleteButton: {
    flex: 1,
    paddingVertical: 14, // Giảm từ 16
    borderRadius: 10, // Giảm từ 12
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  newDeleteButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Search styles
  searchInput: {
    flex: 1,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: `${currentColors.card}`,
    borderWidth: 1,
    borderColor: currentColors.border,
    fontSize: 16,
    color: currentColors.text,
    marginHorizontal: 8,
  },
  clearButton: {
    padding: 8,
    borderRadius: 16,
    backgroundColor: `${currentColors.muted}20`,
  },
  searchContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  searchLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    marginBottom: 16,
  },
  searchLoadingText: {
    marginLeft: 8,
    fontSize: 14,
    color: currentColors.text,
  },
  searchErrorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  searchErrorText: {
    marginTop: 12,
    fontSize: 16,
    textAlign: 'center',
    color: currentColors.error,
  },
  searchEmptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  searchEmptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  searchEmptyDescription: {
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.7,
    lineHeight: 20,
  },
  searchNoResultsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  searchNoResultsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  searchNoResultsDescription: {
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.7,
    lineHeight: 20,
  },
  searchResultsContainer: {
    flex: 1,
  },
  searchResultsContent: {
    paddingVertical: 8,
  },
  searchResultsHeader: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginBottom: 16,
  },
  searchResultsCount: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.text,
    opacity: 0.8,
  },
  searchResultCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    ...Shadows.sm,
  },
  searchResultTitle: {
    fontSize: 16,
    marginBottom: 8,
  },
  searchResultPreview: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
    lineHeight: 20,
  },
  searchResultTags: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  searchResultTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 2,
  },
  searchResultTagText: {
    fontSize: 10,
    fontWeight: '600',
  },
  searchResultMoreTags: {
    fontSize: 10,
    fontWeight: '500',
  },
  searchResultFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
    paddingTop: 8,
    marginTop: 8,
  },
  searchResultDate: {
    fontSize: 11,
    opacity: 0.6,
  },
  searchResultStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchResultStat: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchResultStatText: {
    fontSize: 10,
    marginLeft: 3,
    opacity: 0.6,
  },

  // Score Indicators Styles (matching web frontend)
  scoreIndicatorsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
    gap: 16,
  },
  scoreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scoreText: {
    fontSize: 12,
    color: currentColors.muted + '99',
  },
  typeBadge: {
    backgroundColor: `${currentColors.primary}15`,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginLeft: 'auto', // Push to right
  },
  typeText: {
    fontSize: 11,
    fontWeight: '600',
    color: currentColors.primary,
    textTransform: 'capitalize',
  },
  scoresContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  sourceNoteText: {
    fontSize: 12,
    color: currentColors.muted,
    marginTop: 4,
    marginBottom: 8,
    fontStyle: 'italic',
  },
  deleteSelectionModeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DC2626',
    backgroundColor: 'transparent',
    marginHorizontal: 4,
    gap: 6,
  },
  deleteSelectionModeButtonActive: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  deleteSelectionModeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#DC2626',
  },
});