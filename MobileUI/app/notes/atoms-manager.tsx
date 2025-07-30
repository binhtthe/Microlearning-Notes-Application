import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Components
import { CompactAtomCard } from '@/src/components/notes/CompactAtomCard';
import { EnhancedAtomCard } from '@/src/components/notes/EnhancedAtomCard';
import { ConfirmationModal } from '@/src/components/shared/ConfirmationModal';
import { useThemeColor } from '@/src/hooks';

// Services
import { UIAtom, atomService } from '@/src/services/api/atomService';
import { notesService } from '@/src/services/api/notesService';

// Hooks
import { useAuth } from '@/src/context/AuthContext';
import { useToastContext } from '@/src/contexts/ToastContext';

export default function AtomsManagerScreen() {
  // Get atoms data from route params (passed from create note screen)
  const params = useLocalSearchParams();
  const { user } = useAuth();
  const { success, error: showError } = useToastContext();
  const insets = useSafeAreaInsets();
  const [extractedAtoms, setExtractedAtoms] = useState<UIAtom[]>([]);
  const [editingAtomId, setEditingAtomId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isAllSaved, setIsAllSaved] = useState(false);
  const [isLoadingExistingAtoms, setIsLoadingExistingAtoms] = useState(false);
  const [showManualCreator, setShowManualCreator] = useState(false);
  const [showUnsavedChangesModal, setShowUnsavedChangesModal] = useState(false);
  const [manualAtomForm, setManualAtomForm] = useState({
    title: '',
    content: '',
    tags: [] as string[],
    tagInput: '',
    importanceScore: 3,
    difficultyScore: 3,
  });

  // Theme colors - call hooks at component level
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const tabIconDefaultColor = useThemeColor({}, 'tabIconDefault');
  const tintColor = useThemeColor({}, 'tint');

  // Parse atoms from params and load existing atoms if in edit mode
  useEffect(() => {
    const loadAtoms = async () => {
      const noteId = params.noteId as string;
      const isEditMode = params.isEditMode === 'true';
      
      // First, try to parse atoms from params
      if (params.atoms && typeof params.atoms === 'string') {
        try {
          const atoms = JSON.parse(params.atoms);
          setExtractedAtoms(atoms);
          
          // If atoms were passed and we're not in edit mode, we're done
          if (atoms.length > 0 && !isEditMode) {
            return;
          }
        } catch (error) {
          console.error('Error parsing atoms:', error);
        }
      }
      
      // If we're in edit mode and have a noteId, try to load existing atoms
      if (isEditMode && noteId) {
        setIsLoadingExistingAtoms(true);
        try {
          console.log('🔍 Loading existing atoms for note:', noteId);
          const response = await notesService.getAtomsByNoteId(noteId);
          
          if (response.data?.success && response.data.data) {
            const uiAtoms = atomService.transformAtomsForUI(response.data.data);
            console.log('✅ Loaded existing atoms:', uiAtoms.length);
            setExtractedAtoms(uiAtoms);
            setIsAllSaved(true); // Existing atoms are already saved
          } else {
            console.log('📝 No existing atoms found for note');
            // If no atoms found, keep the atoms from params (could be empty array)
          }
        } catch (error) {
          console.error('❌ Error loading existing atoms:', error);
        } finally {
          setIsLoadingExistingAtoms(false);
        }
      }
    };
    
    loadAtoms();
  }, [params.atoms, params.noteId, params.isEditMode]);

  const handleBack = () => {
    if (editingAtomId) {
      setShowUnsavedChangesModal(true);
    } else {
      router.back();
    }
  };

  const handleDiscardChanges = () => {
    setEditingAtomId(null);
    setShowUnsavedChangesModal(false);
    router.back();
  };

  const handleCancelDiscard = () => {
    setShowUnsavedChangesModal(false);
  };

  const handleEditAtom = (atomId: string, updatedAtom: { title: string; content: string; tags: string[]; importanceScore?: number; difficultyScore?: number }) => {
    setExtractedAtoms(prev =>
      prev.map(atom =>
        atom.atomId === atomId
          ? { ...atom, ...updatedAtom }
          : atom
      )
    );
    setEditingAtomId(null);
  };

  const handleDeleteAtom = (atomId: string) => {
    setExtractedAtoms(prev => prev.filter(atom => atom.atomId !== atomId));
    if (editingAtomId === atomId) {
      setEditingAtomId(null);
    }
  };

  const handleAddManualAtom = () => {
    if (!manualAtomForm.title.trim() || !manualAtomForm.content.trim()) {
      showError('Please enter both title and content for the atom.');
      return;
    }

    const newAtom: UIAtom = {
      atomId: `manual-atom-${Date.now()}`,
      title: manualAtomForm.title.trim(),
      content: manualAtomForm.content.trim(),
      tags: manualAtomForm.tags,
      type: 'manual',
      importanceScore: manualAtomForm.importanceScore,
      difficultyScore: manualAtomForm.difficultyScore,
      isArchived: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setExtractedAtoms(prev => [...prev, newAtom]);
    
    // Reset form
    setManualAtomForm({
      title: '',
      content: '',
      tags: [],
      tagInput: '',
      importanceScore: 3,
      difficultyScore: 3,
    });
    setShowManualCreator(false);
  };

  const handleAddTag = () => {
    const tag = manualAtomForm.tagInput.trim();
    if (tag && !manualAtomForm.tags.includes(tag)) {
      setManualAtomForm(prev => ({
        ...prev,
        tags: [...prev.tags, tag],
        tagInput: ''
      }));
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setManualAtomForm(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };

  const handleToggleAtomEdit = (atomId: string) => {
    if (editingAtomId === atomId) {
      setEditingAtomId(null);
    } else {
      setEditingAtomId(atomId);
    }
  };

  const handleSaveAllAtoms = async () => {
    if (extractedAtoms.length === 0) {
      showError('There are no atoms to save.');
      return;
    }

    if (!user?.userid) {
      showError('User authentication required to save atoms.');
      return;
    }

    setIsSaving(true);
    try {
      console.log('Saving atoms:', {
        atomCount: extractedAtoms.length,
        userId: user.userid,
        noteId: params.noteId
      });

      const saveResult = await atomService.saveExtractedAtoms(
        extractedAtoms,
        user.userid,
        typeof params.noteId === 'string' ? params.noteId : undefined
      );

      if (saveResult) {
        setIsAllSaved(true);
        success(`${extractedAtoms.length} atoms have been saved successfully.`);
        setTimeout(() => router.back(), 1500);
      } else {
        showError('Some atoms could not be saved. Please try again.');
      }
    } catch (error) {
      console.error('Error saving atoms:', error);
      showError('Failed to save atoms. Please check your connection and try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const renderHeader = () => (
    <View style={[styles.header, { backgroundColor, paddingTop: insets.top + 8 }]}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={handleBack}
      >
        <Ionicons name="chevron-back" size={24} color={textColor} />
      </TouchableOpacity>

      <View style={styles.headerCenter}>
        <Text style={[styles.headerTitle, { color: textColor }]}>
          Manage Atoms
        </Text>
        <Text style={[styles.headerSubtitle, { color: tabIconDefaultColor }]}>
          {extractedAtoms.length} atoms total
        </Text>
      </View>

      <View style={styles.headerAction}>
        {extractedAtoms.length > 0 && (
          <TouchableOpacity
            style={[
              styles.saveAllButton,
              { backgroundColor: tintColor },
              (isSaving || isAllSaved) && styles.saveAllButtonDisabled
            ]}
            onPress={handleSaveAllAtoms}
            disabled={isSaving || isAllSaved}
          >
            {isSaving ? (
              <Ionicons name="sync" size={18} color="white" />
            ) : isAllSaved ? (
              <Ionicons name="checkmark-circle" size={18} color="white" />
            ) : (
              <Ionicons name="cloud-upload" size={18} color="white" />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="book-outline" size={64} color={tabIconDefaultColor} />
      <Text style={[styles.emptyTitle, { color: textColor }]}>
        No Atoms Found
      </Text>
      <Text style={[styles.emptySubtitle, { color: tabIconDefaultColor }]}>
        No atoms were extracted from your note content.
      </Text>
      <TouchableOpacity
        style={[styles.emptyButton, { backgroundColor: tintColor }]}
        onPress={() => router.back()}
      >
        <Text style={styles.emptyButtonText}>Go Back</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      <StatusBar style="auto" />
      
      {renderHeader()}

      <ScrollView
        style={styles.atomsList}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.atomsListContent}
      >
        {/* Loading State for Existing Atoms */}
        {isLoadingExistingAtoms && (
          <View style={[styles.emptyContainer, { minHeight: 200 }]}>
            <ActivityIndicator size="large" color={tintColor} />
            <Text style={[styles.emptyTitle, { color: textColor, marginTop: 16 }]}>
              Loading Atoms...
            </Text>
            <Text style={[styles.emptySubtitle, { color: tabIconDefaultColor }]}>
              Fetching existing atoms for this note
            </Text>
          </View>
        )}
        
        {/* Atoms List */}
        {!isLoadingExistingAtoms && extractedAtoms.length > 0 && (
          <View style={styles.atomsSection}>
            {/* Section Header */}
            <View style={styles.sectionHeader}>
              <Ionicons name="book-outline" size={20} color={tintColor} />
              <Text style={[styles.sectionTitle, { color: textColor }]}>All Atoms ({extractedAtoms.length})</Text>
            </View>

            {/* Atoms */}
            {extractedAtoms.map((atom) => (
              <EnhancedAtomCard
                key={atom.atomId}
                atom={atom}
                onEdit={handleEditAtom}
                onDelete={handleDeleteAtom}
                onCreateLink={(atomId) => console.log('Create link for atom:', atomId)}
                onAddToCollection={(atomId) => console.log('Add to collection:', atomId)}
                isEditing={editingAtomId === atom.atomId}
                onToggleEdit={() => handleToggleAtomEdit(atom.atomId)}
              />
            ))}
          </View>
        )}

        {/* Manual Atom Creator */}
        {!isLoadingExistingAtoms && (
          <>
        {!showManualCreator ? (
          <TouchableOpacity
            style={[styles.addManualButton, { backgroundColor: tintColor + '15', borderColor: tintColor + '40' }]}
            onPress={() => setShowManualCreator(true)}
          >
            <Ionicons name="add-circle-outline" size={20} color={tintColor} />
            <Text style={[styles.addManualButtonText, { color: tintColor }]}>
              Create Manual Atom
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={[styles.manualCreatorCard, { backgroundColor: backgroundColor, borderColor: tabIconDefaultColor + '30' }]}>
            {/* Title Input */}
            <TextInput
              style={[styles.titleInput, { color: textColor, borderColor: backgroundColor === '#000000' ? '#38383A' : '#E5E5E7' }]}
              value={manualAtomForm.title}
              onChangeText={(text) => setManualAtomForm(prev => ({ ...prev, title: text }))}
              placeholder="Atom title..."
              placeholderTextColor={tabIconDefaultColor}
              maxLength={100}
            />
            
            {/* Content Input */}
            <TextInput
              style={[styles.contentInput, { color: textColor, borderColor: backgroundColor === '#000000' ? '#38383A' : '#E5E5E7' }]}
              value={manualAtomForm.content}
              onChangeText={(text) => setManualAtomForm(prev => ({ ...prev, content: text }))}
              placeholder="Atom content..."
              placeholderTextColor={tabIconDefaultColor}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              maxLength={1000}
            />
            
            {/* Tags Section */}
            <View style={styles.tagsSection}>
              <View style={styles.tagsContainer}>
                {/* Existing Tags */}
                {manualAtomForm.tags.map((tag, index) => (
                  <View key={index} style={styles.editableTag}>
                    <View style={styles.tagContent}>
                      <Ionicons name="pricetag-outline" size={10} color="#6b7280" style={styles.tagIcon} />
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleRemoveTag(tag)}
                      style={styles.removeTagButton}
                    >
                      <Ionicons name="close" size={8} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                ))}

                {/* Add New Tag Interface */}
                <View style={styles.addTagContainer}>
                  <TextInput
                    style={[styles.addTagInput, { borderColor: backgroundColor === '#000000' ? '#38383A' : '#E5E5E7' }]}
                    value={manualAtomForm.tagInput}
                    onChangeText={(text) => setManualAtomForm(prev => ({ ...prev, tagInput: text }))}
                    onSubmitEditing={handleAddTag}
                    placeholder="Add tag..."
                    placeholderTextColor={tabIconDefaultColor}
                    maxLength={20}
                  />
                  <TouchableOpacity
                    onPress={handleAddTag}
                    disabled={!manualAtomForm.tagInput.trim() || manualAtomForm.tags.map(t => t.toLowerCase()).includes(manualAtomForm.tagInput.trim().toLowerCase())}
                    style={[
                      styles.addTagButton,
                      { backgroundColor: '#3b82f6' },
                      (!manualAtomForm.tagInput.trim() || manualAtomForm.tags.map(t => t.toLowerCase()).includes(manualAtomForm.tagInput.trim().toLowerCase())) && styles.addTagButtonDisabled
                    ]}
                  >
                    <Ionicons name="add" size={12} color="white" />
                  </TouchableOpacity>
                </View>
                
                {manualAtomForm.tags.length === 0 && (
                  <Text style={[styles.noTagsText, { color: tabIconDefaultColor }]}>No tags yet. Add some!</Text>
                )}
              </View>
            </View>
            
            {/* Assessment Scores Section */}
            <View style={[styles.assessmentSection, { backgroundColor: tabIconDefaultColor + '08', borderColor: tabIconDefaultColor + '20' }]}>
              {/* Header */}
              <View style={styles.assessmentHeader}>
                <Text style={[styles.assessmentTitle, { color: textColor }]}>Assessment Scores</Text>
              </View>
              
              {/* Importance Section */}
              <View style={styles.scoreSection}>
                <View style={styles.scoreHeader}>
                  <View style={styles.scoreLabel}>
                    <Ionicons name="star" size={14} color="#F59E0B" />
                    <Text style={[styles.scoreLabelText, { color: textColor }]}>Importance</Text>
                  </View>
                  <Text style={[styles.scoreValue, { color: textColor }]}>{manualAtomForm.importanceScore.toFixed(1)}/5.0</Text>
                </View>
                <Slider
                  style={styles.slider}
                  minimumValue={1.0}
                  maximumValue={5.0}
                  step={0.1}
                  value={manualAtomForm.importanceScore}
                  onValueChange={(value) => setManualAtomForm(prev => ({ ...prev, importanceScore: value }))}
                  minimumTrackTintColor="#F59E0B"
                  maximumTrackTintColor={tabIconDefaultColor + '30'}
                  thumbTintColor="#F59E0B"
                />
              </View>
              
              {/* Difficulty Section */}
              <View style={styles.scoreSection}>
                <View style={styles.scoreHeader}>
                  <View style={styles.scoreLabel}>
                    <MaterialCommunityIcons name="bug" size={14} color="#8B5CF6" />
                    <Text style={[styles.scoreLabelText, { color: textColor }]}>Difficulty</Text>
                  </View>
                  <Text style={[styles.scoreValue, { color: textColor }]}>{manualAtomForm.difficultyScore.toFixed(1)}/5.0</Text>
                </View>
                <Slider
                  style={styles.slider}
                  minimumValue={1.0}
                  maximumValue={5.0}
                  step={0.1}
                  value={manualAtomForm.difficultyScore}
                  onValueChange={(value) => setManualAtomForm(prev => ({ ...prev, difficultyScore: value }))}
                  minimumTrackTintColor="#8B5CF6"
                  maximumTrackTintColor={tabIconDefaultColor + '30'}
                  thumbTintColor="#8B5CF6"
                />
              </View>
            </View>
            
            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[styles.iconButton, { backgroundColor: '#ef444410' }]}
                onPress={() => setShowManualCreator(false)}
              >
                <Ionicons name="close" size={16} color="#ef4444" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.iconButton, { backgroundColor: '#10b98110' }]}
                onPress={handleAddManualAtom}
                disabled={!manualAtomForm.title.trim() || !manualAtomForm.content.trim()}
              >
                <Ionicons name="add" size={16} color="#10b981" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        
        {/* Empty State */}
        {extractedAtoms.length === 0 && !showManualCreator && (
          <View style={styles.emptyContainer}>
            <Ionicons name="book-outline" size={64} color={tabIconDefaultColor} />
            <Text style={[styles.emptyTitle, { color: textColor }]}>
              No Atoms Yet
            </Text>
            <Text style={[styles.emptySubtitle, { color: tabIconDefaultColor }]}>
              Create manual atoms or extract them from content
            </Text>
          </View>
        )}
          </>
        )}
      </ScrollView>

      {/* Unsaved Changes Confirmation Modal */}
      <ConfirmationModal
        visible={showUnsavedChangesModal}
        title="Unsaved Changes"
        message="You have unsaved changes. Do you want to discard them?"
        confirmText="Discard"
        cancelText="Cancel"
        confirmColor="#ef4444"
        onConfirm={handleDiscardChanges}
        onCancel={handleCancelDiscard}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5E7',
  },
  backButton: {
    padding: 4,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  headerSubtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  headerAction: {
    minWidth: 80,
    alignItems: 'flex-end',
  },
  headerActionText: {
    fontSize: 16,
    fontWeight: '600',
  },
  atomsList: {
    flex: 1,
  },
  atomsListContent: {
    padding: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
  },
  emptyButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  saveAllButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveAllButtonDisabled: {
    opacity: 0.6,
  },
  addManualButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'solid',
    marginBottom: 16,
    gap: 8,
  },
  addManualButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  manualCreatorCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  titleInput: {
    fontSize: 16,
    fontWeight: '600',
    padding: 12,
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 8,
  },
  contentInput: {
    fontSize: 14,
    padding: 12,
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 8,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  tagsSection: {
    marginBottom: 12,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  editableTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingLeft: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tagIcon: {
    marginRight: 4,
  },
  tagText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  removeTagButton: {
    marginLeft: 4,
    padding: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  addTagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addTagInput: {
    fontSize: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 6,
    minWidth: 80,
    maxWidth: 120,
  },
  addTagButton: {
    marginLeft: 4,
    padding: 4,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTagButtonDisabled: {
    opacity: 0.5,
  },
  noTagsText: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  assessmentSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  assessmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  assessmentTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  assessmentSubtitle: {
    fontSize: 12,
    fontWeight: '500',
  },
  scoreSection: {
    marginBottom: 12,
  },
  scoreHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  scoreLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scoreLabelText: {
    fontSize: 14,
    fontWeight: '500',
  },
  scoreValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  slider: {
    width: '100%',
    height: 40,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  iconButton: {
    padding: 8,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  atomsSection: {
    marginTop: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
});
