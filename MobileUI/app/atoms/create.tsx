import React, { useState } from 'react';
import {
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Components
import {
  CreateAtomHeader,
  AtomContentInput,
  AtomMetadataSidebar,
  AtomFormattingToolbar,
} from '@/src/components/atoms';
import { MoreActionsModal } from '@/src/components/notes';

// Hooks
import { useThemeColor } from '@/src/hooks';
import { useAtomContent, useAtomAutoSave } from '@/src/hooks/atoms';
import { useFormattingActions } from '@/src/hooks/notes';

export default function CreateAtomScreen() {
  // Use custom hooks for business logic
  const atomContent = useAtomContent();
  const {
    title,
    content,
    wordCount,
    tags,
    difficulty,
    importance,
    sourceNoteId,
    hasContent,
    contentChanged,
    setTitle,
    setContent,
    setTags,
    setDifficulty,
    setImportance,
    setSourceNoteId,
    handleContentFocus,
    handleContentBlur,
    clearAllContent,
    duplicateAtom,
    markContentSaved,
  } = atomContent;

  // Auto-save hook with enhanced features
  const { savedAtomId, saveStatus } = useAtomAutoSave({
    title,
    content,
    tags,
    difficulty,
    importance,
    sourceNoteId,
    hasContent,
    contentChanged,
    onContentSaved: markContentSaved,
  });

  // Formatting actions hook
  const formattingActions = useFormattingActions({
    content,
    selectionStart: 0,
    selectionEnd: 0,
    onContentChange: setContent,
  });

  // UI state
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showMetadataSidebar, setShowMetadataSidebar] = useState(false);

  // Safe area insets
  const insets = useSafeAreaInsets();

  // Handle more actions
  const handleDuplicateAtom = () => {
    duplicateAtom();
    Alert.alert('Atom Duplicated', 'A copy has been created.');
  };

  const handleClearAll = () => {
    clearAllContent();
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
    <View style={[styles.container, { 
      backgroundColor: useThemeColor({}, 'background'), 
      paddingTop: insets.top,
      paddingHorizontal: insets.left > 0 ? insets.left : 0,
      paddingRight: insets.right > 0 ? insets.right : 0,
      paddingBottom: insets.bottom > 0 ? insets.bottom : 0,
    }]}>
      {/* Custom Header */}
      <CreateAtomHeader
        hasContent={hasContent}
        saveStatus={saveStatus}
        onShowMoreMenu={() => setShowMoreMenu(true)}
        onBack={handleBack}
      />

      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
      >
        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={true}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.contentContainer}>
            {/* Title and Content Input */}
            <AtomContentInput
              title={title}
              content={content}
              wordCount={wordCount}
              onTitleChange={setTitle}
              onContentChange={setContent}
              onContentFocus={handleContentFocus}
              onContentBlur={handleContentBlur}
            />

            {/* Metadata Sidebar */}
            <AtomMetadataSidebar
              tags={tags}
              onTagsChange={setTags}
              difficulty={difficulty}
              onDifficultyChange={setDifficulty}
              importance={importance}
              onImportanceChange={setImportance}
              sourceNoteId={sourceNoteId}
              onSourceNoteChange={setSourceNoteId}
            />
          </View>
        </ScrollView>

        {/* Bottom Toolbar */}
        <AtomFormattingToolbar
          isRecording={formattingActions.isRecording}
          showFormattingToolbar={formattingActions.showFormattingToolbar}
          isFormattingActive={false}
          onFormatting={formattingActions.handleFormatting}
          onToggleRecording={formattingActions.toggleRecording}
          onToggleFormattingToolbar={formattingActions.toggleFormattingToolbar}
          onImageUpload={(uri) => {
            // Handle image upload logic here
            console.log('Image uploaded:', uri);
          }}
        />
      </KeyboardAvoidingView>

      {/* More Actions Modal */}
      <MoreActionsModal
        visible={showMoreMenu}
        title={title}
        content={content}
        wordCount={wordCount}
        onClose={() => setShowMoreMenu(false)}
        onDuplicateNote={handleDuplicateAtom}
        onClearAll={handleClearAll}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    flexGrow: 1,
    paddingBottom: 50, // Increased padding to ensure Source Note is fully visible
  },
});