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

interface EnhancedRestoreModalProps {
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
      <View style={styles.atomItemContent}>
        <View style={styles.atomHeader}>
          <Text style={styles.atomTitle} numberOfLines={2}>
            {atom.title || 'Untitled Atom'}
          </Text>
          <View style={styles.checkbox}>
            {isSelected && (
              <Ionicons name="checkmark" size={16} color={currentColors.card} />
            )}
          </View>
        </View>
        
        {atom.content && (
          <Text style={styles.atomContent} numberOfLines={3}>
            {atom.content}
          </Text>
        )}
        
        <View style={styles.atomMeta}>
          {atom.tags && atom.tags.length > 0 && (
            <View style={styles.tagsContainer}>
              {atom.tags.slice(0, 2).map((tag, index) => (
                <View key={index} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
              {atom.tags.length > 2 && (
                <Text style={styles.moreTagsText}>+{atom.tags.length - 2}</Text>
              )}
            </View>
          )}
          
          <Text style={styles.atomDate}>
            Deleted: {atom.deletedAt ? new Date(atom.deletedAt).toLocaleDateString() : 'Unknown'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export const EnhancedRestoreModal: React.FC<EnhancedRestoreModalProps> = ({
  visible,
  noteId,
  noteTitle,
  onConfirm,
  onCancel,
  isLoading = false,
}) => {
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
      console.log('🔄 [ENHANCED RESTORE MODAL] Loading trashed atoms for noteId:', noteId);

      const atoms = await atomService.getTrashedAtomsByNoteId(noteId);
      
      console.log('✅ [ENHANCED RESTORE MODAL] Found trashed atoms:', atoms.length);
      setTrashedAtoms(atoms);
      
      // Initially select all trashed atoms
      const atomIds = atoms.map(atom => atom.atomId);
      setSelectedAtomIds(atomIds);
      setSelectionMode('all');
      
    } catch (error) {
      console.error('💥 [ENHANCED RESTORE MODAL] Error loading trashed atoms:', error);
      setTrashedAtoms([]);
      Alert.alert('Error', 'Failed to load atoms in trash for this note');
    } finally {
      setLoadingAtoms(false);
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

  const handleSelectAll = () => {
    if (selectionMode === 'all') {
      setSelectedAtomIds([]);
      setSelectionMode('none');
    } else {
      const allAtomIds = trashedAtoms.map(atom => atom.atomId);
      setSelectedAtomIds(allAtomIds);
      setSelectionMode('all');
    }
  };

  const handleConfirm = () => {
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
              <Ionicons name="refresh" size={24} color={currentColors.success} />
            </View>
            <Text style={styles.modalTitle}>Restore from Trash</Text>
            <TouchableOpacity onPress={onCancel} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={currentColors.text} />
            </TouchableOpacity>
          </View>

          {/* Note Info */}
          <View style={styles.noteInfo}>
            <Text style={styles.noteTitle} numberOfLines={2}>
              "{noteTitle}"
            </Text>
            <Text style={styles.infoText}>
              Select which atoms should be restored along with this note. You can choose to restore all, some, or none of the atoms.
            </Text>
          </View>

          {/* Selection Controls */}
          {trashedAtoms.length > 0 && (
            <View style={styles.selectionControls}>
              <Text style={styles.sectionTitle}>
                Atoms in Trash ({trashedAtoms.length})
              </Text>
              <TouchableOpacity onPress={handleSelectAll} style={styles.selectAllButton}>
                <Text style={[styles.selectAllText, {
                  color: selectionMode === 'all' ? currentColors.success : currentColors.primary
                }]}>
                  {selectionMode === 'all' ? 'Deselect All' : 'Select All'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Content */}
          <View style={styles.modalContent}>
            {loadingAtoms ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={currentColors.success} />
                <Text style={styles.loadingText}>Loading atoms...</Text>
              </View>
            ) : trashedAtoms.length === 0 ? (
              <View style={styles.noAtomsContainer}>
                <Ionicons name="checkmark-circle" size={48} color={currentColors.success} />
                <Text style={styles.noAtomsTitle}>No Atoms in Trash</Text>
                <Text style={styles.noAtomsSubtitle}>
                  This note has no atoms currently in trash. Only the note will be restored.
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
                {selectedAtomIds.length} of {trashedAtoms.length} atoms selected for restoration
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
              style={[styles.restoreButton, isLoading && styles.disabledButton]} 
              onPress={handleConfirm}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={currentColors.card} />
              ) : (
                <>
                  <Ionicons name="refresh" size={16} color={currentColors.card} style={{ marginRight: 8 }} />
                  <Text style={styles.restoreButtonText}>Restore</Text>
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
    backgroundColor: `${currentColors.success}15`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: currentColors.success,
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
    backgroundColor: `${currentColors.success}08`,
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 12,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: currentColors.success,
    lineHeight: 20,
  },
  selectionControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
  },
  selectAllButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  selectAllText: {
    fontSize: 14,
    fontWeight: '500',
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
    backgroundColor: currentColors.background,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  atomItemSelected: {
    borderColor: currentColors.success,
    backgroundColor: `${currentColors.success}08`,
  },
  atomItemContent: {
    padding: 16,
  },
  atomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  atomTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
    flex: 1,
    marginRight: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: currentColors.success,
    backgroundColor: currentColors.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
  atomContent: {
    fontSize: 14,
    color: currentColors.muted,
    lineHeight: 20,
    marginBottom: 12,
  },
  atomMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tagsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  tag: {
    backgroundColor: `${currentColors.primary}15`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 6,
  },
  tagText: {
    fontSize: 12,
    color: currentColors.primary,
    fontWeight: '500',
  },
  moreTagsText: {
    fontSize: 12,
    color: currentColors.muted,
    fontStyle: 'italic',
  },
  atomDate: {
    fontSize: 12,
    color: currentColors.muted,
  },
  summary: {
    backgroundColor: `${currentColors.success}08`,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginHorizontal: 20,
    borderRadius: 8,
    marginBottom: 16,
  },
  summaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.success,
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
  restoreButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: currentColors.success,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  restoreButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.card,
  },
  disabledButton: {
    opacity: 0.6,
  },
});
