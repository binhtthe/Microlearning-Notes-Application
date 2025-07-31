import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Services
import { atomService, UIAtom } from '@/src/services/api/atomService';
import { currentColors } from '@/src/constants';
import { useToastContext } from '@/src/contexts/ToastContext';

interface EnhancedPermanentDeleteModalProps {
  visible: boolean;
  noteId: string;
  noteTitle: string;
  onConfirm: (selectedAtomIds: string[]) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

interface AtomItemProps {
  atom: UIAtom;
  isSelected: boolean;
  onToggle: (atomId: string) => void;
}

const AtomItem: React.FC<AtomItemProps> = ({ atom, isSelected, onToggle }) => {
  return (
    <TouchableOpacity
      style={[styles.atomItem, isSelected && styles.atomItemSelected]}
      onPress={() => onToggle(atom.atomId)}
      activeOpacity={0.7}
    >
      <View style={styles.checkboxContainer}>
        <Ionicons
          name={isSelected ? "checkbox" : "square-outline"}
          size={20}
          color={isSelected ? currentColors.error : '#9CA3AF'}
        />
      </View>
      <Text style={[styles.atomTitle, isSelected && styles.atomTitleSelected]} numberOfLines={2}>
        {atom.title || 'Untitled Atom'}
      </Text>
    </TouchableOpacity>
  );
};

export const EnhancedPermanentDeleteModal: React.FC<EnhancedPermanentDeleteModalProps> = ({
  visible,
  noteId,
  noteTitle,
  onConfirm,
  onCancel,
  isLoading = false,
}) => {
  const toast = useToastContext();
  const [trashedAtoms, setTrashedAtoms] = useState<UIAtom[]>([]);
  const [selectedAtomIds, setSelectedAtomIds] = useState<string[]>([]);
  const [loadingAtoms, setLoadingAtoms] = useState(false);
  const [selectionMode, setSelectionMode] = useState<'all' | 'none' | 'custom'>('all');

  // Load trashed atoms when modal opens
  useEffect(() => {
    if (visible && noteId) {
      loadTrashedAtoms();
    } else if (!visible) {
      // Reset state when modal closes
      setTrashedAtoms([]);
      setSelectedAtomIds([]);
      setLoadingAtoms(false);
      setSelectionMode('all');
    }
  }, [visible, noteId]);

  const loadTrashedAtoms = async () => {
    try {
      setLoadingAtoms(true);
      console.log('🔄 [ENHANCED DELETE MODAL] Loading trashed atoms for noteId:', noteId);

      const atoms = await atomService.getTrashedAtomsByNoteId(noteId);
      
      console.log('✅ [ENHANCED DELETE MODAL] Found trashed atoms:', atoms.length);
      console.log('✅ [ENHANCED DELETE MODAL] Atom details:', atoms.map(a => ({ id: a.atomId, title: a.title, isDeleted: a.isDeleted })));
      setTrashedAtoms(atoms);

      // Initially select all trashed atoms
      const atomIds = atoms.map(atom => atom.atomId);
      console.log('✅ [ENHANCED DELETE MODAL] Selected atom IDs:', atomIds);
      setSelectedAtomIds(atomIds);
      setSelectionMode('all');
      
    } catch (error) {
      console.error('💥 [ENHANCED DELETE MODAL] Error loading trashed atoms:', error);
      setTrashedAtoms([]);
      Alert.alert('Error', 'Failed to load atoms in trash for this note');
    } finally {
      setLoadingAtoms(false);
    }
  };

  const handleSelectionModeChange = (mode: 'all' | 'none' | 'toggle') => {
    if (mode === 'all') {
      const allAtomIds = trashedAtoms.map(atom => atom.atomId);
      setSelectedAtomIds(allAtomIds);
      setSelectionMode('all');
    } else if (mode === 'none') {
      setSelectedAtomIds([]);
      setSelectionMode('none');
    } else if (mode === 'toggle') {
      // Invert current selection
      const allAtomIds = trashedAtoms.map(atom => atom.atomId);
      const newSelected = allAtomIds.filter(id => !selectedAtomIds.includes(id));
      setSelectedAtomIds(newSelected);

      // Update selection mode based on new selection
      if (newSelected.length === 0) {
        setSelectionMode('none');
      } else if (newSelected.length === trashedAtoms.length) {
        setSelectionMode('all');
      } else {
        setSelectionMode('custom');
      }
    }
  };

  const handleAtomToggle = (atomId: string) => {
    const newSelected = selectedAtomIds.includes(atomId)
      ? selectedAtomIds.filter(id => id !== atomId)
      : [...selectedAtomIds, atomId];

    setSelectedAtomIds(newSelected);

    // Update selection mode
    if (newSelected.length === 0) {
      setSelectionMode('none');
    } else if (newSelected.length === trashedAtoms.length) {
      setSelectionMode('all');
    } else {
      setSelectionMode('custom');
    }
  };

  const handleConfirm = () => {
    console.log('🗑️ [ENHANCED DELETE MODAL] Confirming deletion with selected atoms:', selectedAtomIds);
    console.log('🗑️ [ENHANCED DELETE MODAL] Available trashed atoms:', trashedAtoms.map(a => a.atomId));
    console.log('🗑️ [ENHANCED DELETE MODAL] Selected atoms details:', selectedAtomIds.map(id => {
      const atom = trashedAtoms.find(a => a.atomId === id);
      return { id, found: !!atom, title: atom?.title, isDeleted: atom?.isDeleted };
    }));
    onConfirm(selectedAtomIds);
  };

  const renderAtomItem = ({ item }: { item: UIAtom }) => (
    <AtomItem
      atom={item}
      isSelected={selectedAtomIds.includes(item.atomId)}
      onToggle={handleAtomToggle}
    />
  );

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.iconContainer}>
              <Ionicons name="warning" size={24} color={currentColors.error} />
            </View>
            <Text style={styles.modalTitle}>Permanent Delete</Text>
            <TouchableOpacity onPress={onCancel} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={currentColors.text} />
            </TouchableOpacity>
          </View>

          {/* Note Info */}
          <View style={styles.noteInfo}>
            <Text style={styles.noteTitle} numberOfLines={2}>
              "{noteTitle}"
            </Text>
            <Text style={styles.warningText}>
              This action cannot be undone.
            </Text>
          </View>

          {/* Selection Controls */}
          {trashedAtoms.length > 0 && (
            <>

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
                    color={selectionMode === 'all' ? '#FFFFFF' : currentColors.error}
                  />
                  <Text style={[
                    styles.deleteSelectionModeText,
                    selectionMode === 'all' && styles.selectionModeTextActive
                  ]}>All</Text>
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
                    color={selectionMode === 'none' ? '#FFFFFF' : currentColors.error}
                  />
                  <Text style={[
                    styles.deleteSelectionModeText,
                    selectionMode === 'none' && styles.selectionModeTextActive
                  ]}>None</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.deleteSelectionModeButton,
                    selectionMode === 'custom' && styles.deleteSelectionModeButtonActive
                  ]}
                  onPress={() => handleSelectionModeChange('toggle')}
                >
                  <Ionicons
                    name="options"
                    size={16}
                    color={selectionMode === 'custom' ? '#FFFFFF' : currentColors.error}
                  />
                  <Text style={[
                    styles.deleteSelectionModeText,
                    selectionMode === 'custom' && styles.selectionModeTextActive
                  ]}>Toggle</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* Content */}
          <View style={styles.modalContent}>
            {loadingAtoms ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={currentColors.error} />
                <Text style={styles.loadingText}>Loading atoms...</Text>
              </View>
            ) : trashedAtoms.length === 0 ? (
              <View style={styles.noAtomsContainer}>
                <Ionicons name="checkmark-circle" size={48} color={currentColors.success} />
                <Text style={styles.noAtomsTitle}>No Atoms in Trash</Text>
                <Text style={styles.noAtomsSubtitle}>
                  This note has no atoms currently in trash. Only the note will be permanently deleted.
                </Text>
              </View>
            ) : (
              <FlatList
                data={trashedAtoms}
                renderItem={renderAtomItem}
                keyExtractor={(item) => item.atomId}
                showsVerticalScrollIndicator={false}
                style={styles.atomsList}
              />
            )}
          </View>

          {/* Summary */}
          {trashedAtoms.length > 0 && (
            <View style={styles.summary}>
              <Text style={styles.summaryText}>
                {selectedAtomIds.length} of {trashedAtoms.length} atoms selected for permanent deletion
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.modalActions}>
            <TouchableOpacity 
              style={styles.cancelButton} 
              onPress={onCancel}
              disabled={isLoading}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.deleteButton, isLoading && styles.disabledButton]} 
              onPress={handleConfirm}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={currentColors.card} />
              ) : (
                <>
                  <Ionicons name="trash" size={16} color={currentColors.card} style={{ marginRight: 8 }} />
                  <Text style={styles.deleteButtonText}>Delete Forever</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: currentColors.card,
    borderRadius: 20,
    width: '100%',
    maxWidth: 450,
    height: '80%',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 25,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: `${currentColors.error}15`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: currentColors.error,
    flex: 1,
  },
  closeButton: {
    padding: 4,
    borderRadius: 20,
    backgroundColor: `${currentColors.muted}15`,
  },
  noteInfo: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: `${currentColors.error}08`,
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 12,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  warningText: {
    fontSize: 14,
    color: currentColors.error,
    lineHeight: 20,
    textAlign: 'center',
  },
  selectionControls: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
  },
  selectionModeContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12,
    gap: 6,
  },
  deleteSelectionModeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: currentColors.error,
    backgroundColor: 'transparent',
    gap: 4,
  },
  deleteSelectionModeButtonActive: {
    backgroundColor: currentColors.error,
    borderColor: currentColors.error,
  },
  deleteSelectionModeText: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.error,
  },
  selectionModeTextActive: {
    color: '#FFFFFF',
  },
  modalContent: {
    flex: 1,
    marginHorizontal: 20,
    marginBottom: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: currentColors.muted,
  },
  noAtomsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  noAtomsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: currentColors.text,
    marginTop: 16,
    marginBottom: 8,
  },
  noAtomsSubtitle: {
    fontSize: 14,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 20,
  },
  atomsList: {
    flex: 1,
  },
  atomItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 8,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  atomItemSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E7EB',
    borderWidth: 1,
  },
  checkboxContainer: {
    marginRight: 12,
  },
  atomTitle: {
    fontSize: 14,
    color: '#374151',
    flex: 1,
    fontWeight: '400',
  },
  atomTitleSelected: {
    color: '#1F2937',
    fontWeight: '500',
  },
  summary: {
    backgroundColor: `${currentColors.error}08`,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginHorizontal: 20,
    borderRadius: 8,
    marginBottom: 16,
  },
  summaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.error,
    textAlign: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: currentColors.background,
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
  },
  deleteButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: currentColors.error,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.card,
  },
  disabledButton: {
    opacity: 0.6,
  },
});
