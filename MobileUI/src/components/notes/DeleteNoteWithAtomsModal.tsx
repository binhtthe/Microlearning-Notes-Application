import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { notesService, Atom } from '@/src/services/api/notesService';

interface DeleteNoteWithAtomsModalProps {
  visible: boolean;
  noteId: string;
  noteTitle: string;
  onCancel: () => void;
  onConfirm: (selectedAtomIds: string[]) => void;
}

export function DeleteNoteWithAtomsModal({
  visible,
  noteId,
  noteTitle,
  onCancel,
  onConfirm,
}: DeleteNoteWithAtomsModalProps) {
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [selectedAtomIds, setSelectedAtomIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectAll, setSelectAll] = useState(false);

  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({ light: '#E5E5E7', dark: '#38383A' }, 'border');

  useEffect(() => {
    if (visible && noteId) {
      fetchAtoms();
    }
  }, [visible, noteId]);

  const fetchAtoms = async () => {
    setLoading(true);
    setError(null);
    try {
      console.log('🔍 Fetching atoms for note:', noteId);
      const response = await notesService.getAtomsByNoteId(noteId);
      
      if (response.error) {
        setError('Failed to load atoms');
        console.error('Error fetching atoms:', response.error.message);
        return;
      }

      if (!response.data?.success || !response.data.data) {
        setError('No atoms found');
        console.log('No atoms data in response');
        setAtoms([]);
        return;
      }

      // Filter out already deleted atoms
      const activeAtoms = response.data.data.filter((atom: Atom) => !atom.isArchived);
      console.log(`📝 Found ${activeAtoms.length} active atoms out of ${response.data.data.length} total`);
      
      setAtoms(activeAtoms);
      setSelectedAtomIds([]);
      setSelectAll(false);
    } catch (err) {
      setError('Failed to fetch atoms');
      console.error('Exception fetching atoms:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedAtomIds([]);
      setSelectAll(false);
    } else {
      setSelectedAtomIds(atoms.map(atom => atom.atomId));
      setSelectAll(true);
    }
  };

  const handleAtomToggle = (atomId: string) => {
    if (selectedAtomIds.includes(atomId)) {
      const newSelected = selectedAtomIds.filter(id => id !== atomId);
      setSelectedAtomIds(newSelected);
      setSelectAll(false);
    } else {
      const newSelected = [...selectedAtomIds, atomId];
      setSelectedAtomIds(newSelected);
      if (newSelected.length === atoms.length) {
        setSelectAll(true);
      }
    }
  };

  const handleConfirm = () => {
    onConfirm(selectedAtomIds);
  };

  const handleCancel = () => {
    setSelectedAtomIds([]);
    setSelectAll(false);
    setError(null);
    onCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleCancel}
    >
      <View style={styles.overlay}>
        <View style={[styles.modal, { backgroundColor: cardColor, borderColor }]}>
          {/* Header */}
          <View style={styles.header}>
            <Ionicons name="trash" size={24} color="#ef4444" />
            <Text style={[styles.title, { color: textColor }]}>Delete Note</Text>
          </View>

          {/* Note Title */}
          <Text style={[styles.noteTitle, { color: textColor }]} numberOfLines={2}>
            "{noteTitle}"
          </Text>

          {/* Content */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={tintColor} />
              <Text style={[styles.loadingText, { color: mutedColor }]}>
                Loading atoms...
              </Text>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle" size={32} color="#ef4444" />
              <Text style={[styles.errorText, { color: '#ef4444' }]}>{error}</Text>
            </View>
          ) : atoms.length === 0 ? (
            <View style={styles.noAtomsContainer}>
              <Ionicons name="cube-outline" size={32} color={mutedColor} />
              <Text style={[styles.noAtomsText, { color: mutedColor }]}>
                This note has no atoms to delete.
              </Text>
            </View>
          ) : (
            <>
              {/* Instructions */}
              <Text style={[styles.instructions, { color: mutedColor }]}>
                Select atoms you want to delete with this note:
              </Text>

              {/* Select All/None Buttons */}
              <View style={styles.selectButtons}>
                <TouchableOpacity
                  style={[
                    styles.selectButton,
                    { backgroundColor: selectAll ? '#ef4444' : 'transparent', borderColor: '#ef4444' }
                  ]}
                  onPress={handleSelectAll}
                >
                  <Ionicons 
                    name="checkmark-circle" 
                    size={16} 
                    color={selectAll ? 'white' : '#ef4444'} 
                  />
                  <Text style={[styles.selectButtonText, { color: selectAll ? 'white' : '#ef4444' }]}>
                    ALL
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[
                    styles.selectButton,
                    { 
                      backgroundColor: selectedAtomIds.length === 0 ? '#f3f4f6' : 'transparent', 
                      borderColor: '#6b7280' 
                    }
                  ]}
                  onPress={() => {
                    setSelectedAtomIds([]);
                    setSelectAll(false);
                  }}
                >
                  <Ionicons 
                    name="close-circle" 
                    size={16} 
                    color={selectedAtomIds.length === 0 ? '#374151' : '#6b7280'} 
                  />
                  <Text style={[
                    styles.selectButtonText, 
                    { color: selectedAtomIds.length === 0 ? '#374151' : '#6b7280' }
                  ]}>
                    NONE
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Atoms List */}
              <ScrollView style={styles.atomsList} showsVerticalScrollIndicator={false}>
                {atoms.map((atom) => (
                  <TouchableOpacity
                    key={atom.atomId}
                    style={[
                      styles.atomItem,
                      { 
                        backgroundColor: backgroundColor,
                        borderColor: selectedAtomIds.includes(atom.atomId) ? tintColor : borderColor
                      }
                    ]}
                    onPress={() => handleAtomToggle(atom.atomId)}
                  >
                    <View style={styles.checkbox}>
                      <Ionicons
                        name={selectedAtomIds.includes(atom.atomId) ? "checkbox" : "checkbox-outline"}
                        size={20}
                        color={selectedAtomIds.includes(atom.atomId) ? tintColor : mutedColor}
                      />
                    </View>
                    
                    <View style={styles.atomContent}>
                      <Text style={[styles.atomTitle, { color: textColor }]} numberOfLines={2}>
                        {atom.title}
                      </Text>
                      <Text style={[styles.atomPreview, { color: mutedColor }]} numberOfLines={1}>
                        {atom.content}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Selection Count */}
              <Text style={[styles.selectionCount, { color: mutedColor }]}>
                {selectedAtomIds.length} of {atoms.length} atoms selected
              </Text>
            </>
          )}

          {/* Action Buttons */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.confirmButton, { backgroundColor: '#ef4444' }]}
              onPress={handleConfirm}
              disabled={loading}
            >
              <Ionicons name="trash" size={16} color="white" />
              <Text style={styles.confirmButtonText}>Move to Recycle Bin</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.cancelButton, { backgroundColor: mutedColor + '20', borderColor }]}
              onPress={handleCancel}
              disabled={loading}
            >
              <Text style={[styles.cancelButtonText, { color: textColor }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modal: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  noteTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 8,
  },
  loadingContainer: {
    alignItems: 'center',
    padding: 32,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  errorContainer: {
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    marginTop: 12,
    fontSize: 14,
    textAlign: 'center',
  },
  noAtomsContainer: {
    alignItems: 'center',
    padding: 32,
  },
  noAtomsText: {
    marginTop: 12,
    fontSize: 14,
    textAlign: 'center',
  },
  instructions: {
    fontSize: 14,
    marginBottom: 16,
    textAlign: 'center',
  },
  selectButtons: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  selectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  selectButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  atomsList: {
    maxHeight: 200,
    marginBottom: 12,
  },
  atomItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  checkbox: {
    marginRight: 12,
  },
  atomContent: {
    flex: 1,
  },
  atomTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  atomPreview: {
    fontSize: 12,
  },
  selectionCount: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 16,
    fontWeight: '500',
  },
  actions: {
    gap: 8,
  },
  confirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 8,
  },
  confirmButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelButton: {
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});