import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';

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


export default function CreateNoteScreen() {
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
  });

  // Atom extraction hook
  const atomExtraction = useAtomExtraction({
    content,
    savedNoteId,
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
      // Navigate to dedicated atoms manager screen
      router.push({
        pathname: '/notes/atoms-manager',
        params: {
          atoms: JSON.stringify(atomExtraction.extractedAtoms),
          noteId: savedNoteId || '',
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
          noteId: savedNoteId || '',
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
    clearAllContent();
    atomExtraction.clearAllAtoms();
    Alert.alert('Content Cleared', 'All content has been cleared.');
  };
  // Handle back navigation
  const handleBack = () => {
    if (title.trim() || content.trim()) {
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
