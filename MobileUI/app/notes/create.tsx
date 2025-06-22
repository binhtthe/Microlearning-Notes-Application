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
  AtomsModal,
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
import type { AutoSaveStatus } from '@/src/hooks/notes/useNoteAutoSave';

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
    isContentFocused,
    contentInputRef,
    setTitle,
    setContent,
    handleSelectionChange,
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
    contentInputRef,
    onContentChange: setContent,
  });

  // UI state
  const [activeTab, setActiveTab] = useState<'create' | 'atoms'>('create');
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Handle content changes to reset atoms when needed
  useEffect(() => {
    if (hasContent && (atomExtraction.isAllSaved || atomExtraction.hasExtractedCurrentContent)) {
      atomExtraction.resetAtomsForContentChange();
    } else if (!hasContent) {
      atomExtraction.clearAllAtoms();
    }
  }, [content, hasContent]);
  // Handle extract atoms and switch to atoms tab
  const handleExtractAtoms = async () => {
    await atomExtraction.handleExtractAtoms();
    if (atomExtraction.extractedAtoms.length > 0) {
      setActiveTab('atoms');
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
        saveStatus={saveStatus}
        onExtractAtoms={handleExtractAtoms}
        onShowMoreMenu={() => setShowMoreMenu(true)}
        onBack={handleBack}
      />



      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <NoteContentInput
          title={title}
          content={content}
          wordCount={wordCount}
          isContentFocused={isContentFocused}
          onTitleChange={setTitle}
          onContentChange={setContent}
          onSelectionChange={handleSelectionChange}
          onContentFocus={handleContentFocus}
          onContentBlur={handleContentBlur}
          contentInputRef={contentInputRef}
        />
      </ScrollView>

      {/* Bottom Toolbar */}
      <FormattingBottomToolbar
        hasContent={hasContent}
        hasExtractedCurrentContent={atomExtraction.hasExtractedCurrentContent}
        extractedAtomsCount={atomExtraction.extractedAtoms.length}
        activeTab={activeTab}
        isRecording={formattingActions.isRecording}
        showFormattingToolbar={formattingActions.showFormattingToolbar}
        isFormattingActive={formattingActions.isFormattingActive}
        onFormatting={formattingActions.handleFormatting}
        onExtractAtoms={handleExtractAtoms}
        onToggleAtomView={() => setActiveTab(activeTab === 'atoms' ? 'create' : 'atoms')}
        onToggleRecording={formattingActions.toggleRecording}
        onToggleFormattingToolbar={formattingActions.toggleFormattingToolbar}
      />

      {/* Atoms Modal */}
      <AtomsModal
        visible={activeTab === 'atoms' && atomExtraction.extractedAtoms.length > 0}
        extractedAtoms={atomExtraction.extractedAtoms}
        editingAtomId={atomExtraction.editingAtomId}
        isSaving={atomExtraction.isSaving}
        isAllSaved={atomExtraction.isAllSaved}
        onClose={() => setActiveTab('create')}
        onEditAtom={atomExtraction.handleEditAtom}
        onDeleteAtom={atomExtraction.handleDeleteAtom}
        onToggleAtomEdit={atomExtraction.handleToggleAtomEdit}
        onSaveAllAtoms={atomExtraction.handleSaveAllAtoms}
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
