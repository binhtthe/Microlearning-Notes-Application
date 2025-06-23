import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AtomCard } from './AtomCard';
import { useThemeColor } from '@/src/hooks';
import { UIAtom } from '@/src/services/api/atomService';

interface AtomsModalProps {
  visible: boolean;
  extractedAtoms: UIAtom[];
  editingAtomId: string | null;
  isSaving: boolean;
  isAllSaved: boolean;
  onClose: () => void;
  onEditAtom: (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => void;
  onDeleteAtom: (atomId: string) => void;
  onToggleAtomEdit: (atomId: string) => void;
  onSaveAllAtoms: () => void;
}

export function AtomsModal({
  visible,
  extractedAtoms,
  editingAtomId,
  isSaving,
  isAllSaved,
  onClose,
  onEditAtom,
  onDeleteAtom,
  onToggleAtomEdit,
  onSaveAllAtoms,
}: AtomsModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: useThemeColor({}, 'text') }]}>
              Extracted Atoms ({extractedAtoms.length})
            </Text>
            <TouchableOpacity
              onPress={onClose}
              style={styles.modalCloseButton}
            >
              <Ionicons name="close" size={24} color={useThemeColor({}, 'text')} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody}>
            {extractedAtoms.map((atom) => (
              <AtomCard
                key={atom.id}
                atom={atom}
                onEdit={onEditAtom}
                onDelete={onDeleteAtom}
                isEditing={editingAtomId === atom.id}
                onToggleEdit={() => onToggleAtomEdit(atom.id)}
              />
            ))}
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[
                styles.saveAllButton,
                (isSaving || isAllSaved) && styles.saveAllButtonDisabled
              ]}
              onPress={onSaveAllAtoms}
              disabled={isSaving || isAllSaved}
            >
              <Text style={[styles.saveAllButtonText, { color: useThemeColor({}, 'background') }]}>
                {isSaving ? "Saving..." : isAllSaved ? "All Saved!" : `Save All (${extractedAtoms.length})`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5E7',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalBody: {
    flex: 1,
    padding: 16,
  },
  modalFooter: {
    padding: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E5E7',
  },
  saveAllButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  saveAllButtonDisabled: {
    opacity: 0.5,
  },
  saveAllButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
});
