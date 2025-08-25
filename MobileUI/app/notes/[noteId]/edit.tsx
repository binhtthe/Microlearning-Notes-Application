import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Components
import {
  EditNoteHeader,
  NoteContentInput,
  FormattingBottomToolbar,
  MoreActionsModal,
} from '@/src/components/notes';
import { MindmapModal } from '@/src/components/modals/MindmapModal';

// Hooks
import { useThemeColor } from '@/src/hooks';
import {
  useNoteContent,
  useNoteAutoSave,
  useAtomExtraction,
  useFormattingActions,
} from '@/src/hooks/notes';
import { notesService } from '@/src/services/api/notesService';
import { useToastContext } from '@/src/contexts/ToastContext';

export default function EditNoteScreen() {
  // Get route params first
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const backgroundColor = useThemeColor({}, 'background');
  const tintColor = useThemeColor({}, 'tint');

  // Safe area insets
  const insets = useSafeAreaInsets();

  // Toast context for success messages
  const { success, error } = useToastContext();

  // Initialize all hooks before any conditional logic
  const [isLoading, setIsLoading] = useState(true);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showMindmapModal, setShowMindmapModal] = useState(false);

  // Use custom hooks for business logic
  const noteContent = useNoteContent();
  const {
    title,
    content,
    wordCount,
    selectionStart,
    selectionEnd,
    hasContent,
    contentChanged,
    setTitle,
    setContent,
    handleContentFocus,
    handleContentBlur,
    clearAllContent,
    duplicateNote,
    markContentSaved,
    initializeContent,
  } = noteContent;

  // Enhanced handlers that trigger editing state
  const handleTitleFocus = () => {
    atomExtraction.handleUserStartedEditing();
  };

  const handleContentFocusWithEdit = () => {
    atomExtraction.handleUserStartedEditing();
    handleContentFocus(); // Call original focus handler
  };

  // Enhanced change handlers that trigger editing state when content actually changes
  const handleTitleChangeWithEdit = (newTitle: string) => {
    setTitle(newTitle);
    atomExtraction.handleUserStartedEditing();
  };

  const handleContentChangeWithEdit = (newContent: string) => {
    setContent(newContent);
    atomExtraction.handleUserStartedEditing();
  };

  // Auto-save hook with enhanced features - pass existing noteId for updates
  const autoSave = useNoteAutoSave({
    title,
    content,
    hasContent,
    contentChanged,
    existingNoteId: noteId, // Pass existing noteId so auto-save knows to update
    onContentSaved: markContentSaved,
  });

  // Atom extraction hook
  console.log('🔍 [EDIT PAGE] Initializing atom extraction hook with noteId:', noteId);
  const atomExtraction = useAtomExtraction({
    content,
    savedNoteId: noteId,
    onContentChanged: () => markContentSaved(),
  });

  // Debug: Log noteId changes
  useEffect(() => {
    console.log('🔍 [EDIT PAGE] noteId changed:', noteId);
  }, [noteId]);

  // Debug: Log atom extraction state changes
  useEffect(() => {
    console.log('🔍 [EDIT PAGE] Atom extraction state changed:', {
      extractedAtomsLength: atomExtraction.extractedAtoms.length,
      hasLoadedExistingAtoms: atomExtraction.hasLoadedExistingAtoms,
      hasExtractedCurrentContent: atomExtraction.hasExtractedCurrentContent,
      isExtracting: atomExtraction.isExtracting,
      isLoadingExistingAtoms: atomExtraction.isLoadingExistingAtoms,
    });
  }, [
    atomExtraction.extractedAtoms.length,
    atomExtraction.hasLoadedExistingAtoms,
    atomExtraction.hasExtractedCurrentContent,
    atomExtraction.isExtracting,
    atomExtraction.isLoadingExistingAtoms,
  ]);



  // Formatting actions hook
  const formattingActions = useFormattingActions({
    content,
    selectionStart,
    selectionEnd,
    onContentChange: setContent,
  });

  // Load note data
  useEffect(() => {
    const loadNote = async () => {
      if (!noteId) {
        Alert.alert('Error', 'Note ID is required');
        router.back();
        return;
      }
      
      try {
        console.log('📝 [EDIT NOTE] Loading note for editing:', noteId);
        
        const response = await notesService.getNoteById(noteId);
        
        if (response.error) {
          console.error('❌ [EDIT NOTE] Failed to load note:', response.error.message);
          
          let errorMessage = "Failed to load note. Please try again.";
          
          if (response.status === 404) {
            errorMessage = "Note not found. It may have been deleted.";
          } else if (response.status === 401) {
            errorMessage = "Please log in again to edit notes.";
          } else if (response.status === 403) {
            errorMessage = "You don't have permission to edit this note.";
          }
          
          Alert.alert('Error', errorMessage);
          router.back();
          return;
        }
        
        if (!response.data || !response.data.success || !response.data.data) {
          console.error('❌ [EDIT NOTE] API returned unsuccessful response for note loading');
          Alert.alert('Error', response.data?.message || 'Failed to load note. Please try again.');
          router.back();
          return;
        }
        
        const noteData = response.data.data;
        console.log('✅ [EDIT NOTE] Note loaded successfully:', noteData.title);
        
        // Initialize note content without marking as changed
        initializeContent(noteData.title, noteData.content);
        console.log('🔍 [EDIT PAGE] Note loaded, noteId available for atom loading:', noteId);

      } catch (error) {
        console.error('💥 [EDIT NOTE] Unexpected error loading note:', error);
        Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
        router.back();
      } finally {
        setIsLoading(false);
      }
    };
    
    loadNote();
  }, [noteId, initializeContent]);

  // Handle content changes - let the hook handle the logic naturally
  // No need for useEffect to avoid infinite loops

  // Handle extract atoms and navigate to atoms manager
  const handleExtractAtoms = async () => {
    await atomExtraction.handleExtractAtoms();
    if (atomExtraction.extractedAtoms.length > 0) {
      router.push({
        pathname: '/notes/atoms-manager',
        params: {
          atoms: JSON.stringify(atomExtraction.extractedAtoms),
          noteId: noteId || '',
        }
      });
    }
  };

  // Handle view atoms - for edit mode, always navigate to atoms manager
  // The atoms manager will handle loading existing atoms from the noteId
  const handleViewAtoms = () => {
    router.push({
      pathname: '/notes/atoms-manager',
      params: {
        atoms: JSON.stringify(atomExtraction.extractedAtoms),
        noteId: noteId || '',
        isEditMode: 'true', // Flag to indicate this is from edit mode
      }
    });
  };



  // Handle more actions
  const handleDuplicateNote = () => {
    duplicateNote();
    Alert.alert('Note Duplicated', 'A copy has been created.');
  };

  const handleClearAll = () => {
    Alert.alert(
      'Clear All Content',
      'Are you sure you want to clear all content? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            clearAllContent();
            atomExtraction.clearAllAtoms();
            Alert.alert('Content Cleared', 'All content has been cleared.');
          }
        }
      ]
    );
  };

  // Handle back navigation
  const handleBack = () => {
    router.back();
  };

  // Handle mindmap generation
  const handleGenerateMindmap = () => {
    console.log('🧠 [EditNote] Mindmap button pressed!');

    if (!noteId) {
      console.error('❌ [EditNote] No noteId available');
      error('Note ID is required to generate mindmap.');
      return;
    }

    console.log('🧠 [EditNote] Opening mindmap modal for noteId:', noteId);
    console.log('🧠 [EditNote] Current showMindmapModal state:', showMindmapModal);
    setShowMindmapModal(true);
    console.log('🧠 [EditNote] Set showMindmapModal to true');
  };

  // Handle mindmap modal close
  const handleMindmapModalClose = () => {
    console.log('🧠 [EditNote] Closing mindmap modal');
    setShowMindmapModal(false);
  };

  // Handle mindmap generation success
  const handleMindmapSuccess = () => {
    success('Mindmap generated successfully!');
  };

  // Render loading state
  if (isLoading) {
    return (
      <View style={[styles.container, { 
        backgroundColor, 
        paddingTop: insets.top,
        paddingHorizontal: insets.left > 0 ? insets.left : 0,
        paddingRight: insets.right > 0 ? insets.right : 0,
        paddingBottom: insets.bottom > 0 ? insets.bottom : 0,
      }]}>
        <ActivityIndicator size="large" color={tintColor} />
      </View>
    );
  }

  // Main render
  return (
    <KeyboardAvoidingView
      style={[styles.container, { 
        backgroundColor, 
        paddingTop: insets.top,
        paddingHorizontal: insets.left > 0 ? insets.left : 0,
        paddingRight: insets.right > 0 ? insets.right : 0,
        paddingBottom: insets.bottom > 0 ? insets.bottom : 0,
      }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <StatusBar style="auto" />

      {/* Header */}
      {(() => {
        const headerProps = {
          title: "Edit Note",
          hasContent,
          hasExtractedCurrentContent: atomExtraction.hasExtractedCurrentContent,
          isExtracting: atomExtraction.isExtracting || atomExtraction.isLoadingExistingAtoms,
          extractedAtomsCount: atomExtraction.extractedAtoms.length,
          hasLoadedExistingAtoms: atomExtraction.hasLoadedExistingAtoms,
          saveStatus: autoSave.saveStatus,
        };
        console.log('🔍 [EDIT PAGE] Header props:', headerProps);
        return (
          <EditNoteHeader
            {...headerProps}
            onExtractAtoms={handleExtractAtoms}
            onViewAtoms={handleViewAtoms}
            onGenerateMindmap={handleGenerateMindmap}
            onShowMoreMenu={() => setShowMoreMenu(true)}
            onBack={handleBack}
          />
        );
      })()}



      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <NoteContentInput
          title={title}
          content={content}
          wordCount={wordCount}
          onTitleChange={handleTitleChangeWithEdit}
          onContentChange={handleContentChangeWithEdit}
          onTitleFocus={handleTitleFocus}
          onContentFocus={handleContentFocusWithEdit}
          onContentBlur={handleContentBlur}
        />
      </ScrollView>

      {/* Bottom Toolbar */}
      <FormattingBottomToolbar
        isRecording={formattingActions.isRecording}
        showFormattingToolbar={formattingActions.showFormattingToolbar}
        isFormattingActive={formattingActions.isFormattingActive}
        onFormatting={formattingActions.handleFormatting}
        onToggleRecording={formattingActions.toggleRecording}
        onToggleFormattingToolbar={formattingActions.toggleFormattingToolbar}
      />

      {/* More Actions Modal */}
      <MoreActionsModal
        visible={showMoreMenu}
        title={title}
        content={content}
        wordCount={wordCount}
        onClose={() => setShowMoreMenu(false)}
        onDuplicateNote={handleDuplicateNote}
        onClearAll={handleClearAll}
      />

      {/* Mindmap Modal */}
      {noteId && (
        <MindmapModal
          visible={showMindmapModal}
          noteId={noteId}
          noteTitle={title || 'Edit Note'}
          noteContent={content}
          mode="create"
          onClose={handleMindmapModalClose}
          onSuccess={handleMindmapSuccess}
        />
      )}

    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});