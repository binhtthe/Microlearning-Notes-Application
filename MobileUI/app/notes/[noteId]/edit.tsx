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

// Components
import {
  CreateNoteHeader,
  NoteContentInput,
  FormattingBottomToolbar,
  MoreActionsModal,
} from '@/src/components/notes';

// Hooks
import { useThemeColor } from '@/src/hooks';
import {
  useNoteContent,
  useNoteAutoSave,
  useAtomExtraction,
  useFormattingActions,
} from '@/src/hooks/notes';
import { notesService, Note } from '@/src/services/api/notesService';

export default function EditNoteScreen() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const [note, setNote] = useState<Note | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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
  } = noteContent;

  // Auto-save hook with enhanced features
  const { savedNoteId, saveStatus } = useNoteAutoSave({
    title,
    content,
    hasContent,
    contentChanged,
    onContentSaved: markContentSaved,
    existingNoteId: noteId, // Pass the existing noteId for updates
  });

  // Atom extraction hook
  const atomExtraction = useAtomExtraction({
    content,
    savedNoteId: noteId, // Use the existing noteId
    onContentChanged: () => markContentSaved(),
  });

  // Formatting actions hook
  const formattingActions = useFormattingActions({
    content,
    selectionStart,
    selectionEnd,
    onContentChange: setContent,
  });

  // UI state
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Load note data
  useEffect(() => {
    const loadNote = async () => {
      if (!noteId) {
        Alert.alert('Error', 'Note ID is required');
        router.back();
        return;
      }
      
      setIsLoading(true);
      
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
        
        setNote(noteData);
        setTitle(noteData.title);
        setContent(noteData.content);
        
      } catch (error) {
        console.error('💥 [EDIT NOTE] Unexpected error loading note:', error);
        Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
        router.back();
      } finally {
        setIsLoading(false);
      }
    };
    
    loadNote();
  }, [noteId]);

  // Handle content changes to reset atoms when needed
  useEffect(() => {
    if (hasContent && (atomExtraction.isAllSaved || atomExtraction.hasExtractedCurrentContent)) {
      atomExtraction.resetAtomsForContentChange();
    } else if (!hasContent) {
      atomExtraction.clearAllAtoms();
    }
  }, [content, hasContent]);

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

  // Handle view atoms (when atoms already exist)
  const handleViewAtoms = () => {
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
    if (contentChanged) {
      Alert.alert(
        'Discard Changes',
        'Are you sure you want to discard your changes?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: () => router.back() }
        ]
      );
    } else {
      router.back();
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: useThemeColor({}, 'background') }]}>
        <ActivityIndicator size="large" color={useThemeColor({}, 'tint')} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: useThemeColor({}, 'background') }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <StatusBar style="auto" />

      {/* Header */}
      <CreateNoteHeader
        hasContent={hasContent}
        hasExtractedCurrentContent={atomExtraction.hasExtractedCurrentContent}
        isExtracting={atomExtraction.isExtracting}
        extractedAtomsCount={atomExtraction.extractedAtoms.length}
        saveStatus={saveStatus}
        onExtractAtoms={handleExtractAtoms}
        onViewAtoms={handleViewAtoms}
        onShowMoreMenu={() => setShowMoreMenu(true)}
        onBack={handleBack}
      />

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
          onTitleChange={setTitle}
          onContentChange={setContent}
          onContentFocus={handleContentFocus}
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