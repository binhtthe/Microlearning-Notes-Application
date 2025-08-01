import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Components
import {
  CreateNoteHeader,
  NoteContentInput,
  FormattingBottomToolbar,
  MoreActionsModal,
} from '@/src/components/notes';
import { ConfirmationModal } from '@/src/components/shared/ConfirmationModal';

// Hooks
import { useThemeColor } from '@/src/hooks';
import {
  useNoteContent,
  useNoteAutoSave,
  useAtomExtraction,
  useFormattingActions,
} from '@/src/hooks/notes';
import { useToastContext } from '@/src/contexts/ToastContext';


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

  // Toast context for success messages
  const { success } = useToastContext();

  // State for confirmation modal
  const [showDiscardConfirmation, setShowDiscardConfirmation] = useState(false);

  // Safe area insets
  const insets = useSafeAreaInsets();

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
    success('Note duplicated successfully! A copy has been created.');
  };

  const handleClearAll = () => {
    clearAllContent();
    atomExtraction.clearAllAtoms();
    success('Content cleared successfully! All content has been removed.');
  };
  // Handle back navigation
  const handleBack = () => {
    if (title.trim() || content.trim()) {
      setShowDiscardConfirmation(true);
    } else {
      router.back();
    }
  };

  // Handle discard confirmation
  const handleDiscardConfirm = () => {
    setShowDiscardConfirmation(false);
    router.back();
  };

  const handleDiscardCancel = () => {
    setShowDiscardConfirmation(false);
  };

  // Handle mindmap generation (placeholder for future implementation)
  const handleGenerateMindmap = () => {
    // TODO: Implement mindmap generation logic
    console.log('Generate mindmap clicked');
  };



  return (
    <KeyboardAvoidingView
      style={[styles.container, { 
        backgroundColor: useThemeColor({}, 'background'), 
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
      <CreateNoteHeader
        hasContent={hasContent}
        hasExtractedCurrentContent={atomExtraction.hasExtractedCurrentContent}
        isExtracting={atomExtraction.isExtracting}
        extractedAtomsCount={atomExtraction.extractedAtoms.length}
        saveStatus={saveStatus}
        onExtractAtoms={handleExtractAtoms}
        onViewAtoms={handleViewAtoms}
        onGenerateMindmap={handleGenerateMindmap}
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

      {/* Discard Changes Confirmation Modal */}
      <ConfirmationModal
        visible={showDiscardConfirmation}
        title="Discard Changes"
        message="Are you sure you want to discard your changes? This action cannot be undone."
        confirmText="DISCARD"
        cancelText="CANCEL"
        confirmColor="#ef4444"
        onConfirm={handleDiscardConfirm}
        onCancel={handleDiscardCancel}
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
