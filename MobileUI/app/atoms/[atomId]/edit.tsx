import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  View,
  ActivityIndicator,
  Text,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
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

// Services
import { atomService } from '@/src/services/api/atomService';

export default function EditAtomScreen() {
  const { atomId } = useLocalSearchParams<{ atomId: string }>();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Safe area insets
  const insets = useSafeAreaInsets();

  // Theme colors - must be called at top level
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  const errorColor = useThemeColor({}, 'error');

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
    initializeContent,
  } = atomContent;

  // Auto-save hook with enhanced features - modified for edit mode
  // Only enable auto-save after initial data is loaded to prevent false triggers
  const { saveStatus } = useAtomAutoSave({
    title,
    content,
    tags,
    difficulty,
    importance,
    sourceNoteId,
    hasContent,
    contentChanged,
    onContentSaved: markContentSaved,
    existingAtomId: typeof atomId === 'string' ? atomId : undefined, // Pass the existing atom ID for updates
    isInitialized, // Pass initialization flag to prevent auto-save during data loading
  });



  // Formatting actions hook
  const formattingActions = useFormattingActions({
    content,
    selectionStart: 0,
    selectionEnd: 0,
    onContentChange: setContent,
  });

  // Load existing atom data when component mounts
  useEffect(() => {
    const loadAtomData = async () => {
      if (!atomId) {
        setLoadError('No atom ID provided');
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setLoadError(null);

        const response = await atomService.getAtomById(atomId);
        
        if (response.error || !response.data) {
          setLoadError(response.error?.message || 'Failed to load atom');
          return;
        }

        const atom = response.data;

        // Pre-populate form fields with existing data without triggering auto-save
        initializeContent({
          title: atom.title || '',
          content: atom.content || '',
          tags: atom.tags || [],
          difficulty: atom.difficultyScore || 3.0,
          importance: atom.importanceScore || 3.0,
          sourceNoteId: atom.noteId || null,
        });

        // Mark as initialized after a short delay to ensure all state updates are complete
        setTimeout(() => {
          setIsInitialized(true);
        }, 100);

      } catch (error) {
        console.error('Error loading atom:', error);
        setLoadError(error instanceof Error ? error.message : 'Unknown error occurred');
      } finally {
        setIsLoading(false);
      }
    };

    loadAtomData();
  }, [atomId]); // Only depend on atomId, setter functions should be stable

  // Handle duplicate atom
  const handleDuplicateAtom = () => {
    duplicateAtom();
  };

  // Handle clear all content
  const handleClearAll = () => {
    clearAllContent();
  };

  // Handle back navigation
  const handleBack = () => {
    router.back();
  };

  // Show loading state
  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered, { 
        backgroundColor, 
        paddingTop: insets.top,
        paddingHorizontal: insets.left > 0 ? insets.left : 0,
        paddingRight: insets.right > 0 ? insets.right : 0,
        paddingBottom: insets.bottom > 0 ? insets.bottom : 0,
      }]}>
        <ActivityIndicator size="large" color={tintColor} />
        <Text style={[styles.loadingText, { color: textColor }]}>
          Loading atom...
        </Text>
      </View>
    );
  }

  // Show error state
  if (loadError) {
    return (
      <View style={[styles.container, styles.centered, { 
        backgroundColor, 
        paddingTop: insets.top,
        paddingHorizontal: insets.left > 0 ? insets.left : 0,
        paddingRight: insets.right > 0 ? insets.right : 0,
        paddingBottom: insets.bottom > 0 ? insets.bottom : 0,
      }]}>
        <Text style={[styles.errorText, { color: errorColor }]}>
          Error: {loadError}
        </Text>
        <Text
          style={[styles.retryText, { color: tintColor }]}
          onPress={() => router.back()}
        >
          Go Back
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { 
      backgroundColor, 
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
        isEditMode={true}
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
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '500',
  },
  errorText: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryText: {
    fontSize: 16,
    fontWeight: '600',
    textDecorationLine: 'underline',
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
