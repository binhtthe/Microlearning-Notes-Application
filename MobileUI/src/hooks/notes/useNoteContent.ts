import { useState, useEffect, useRef } from 'react';
import { TextInput, Animated } from 'react-native';

export function useNoteContent() {
  // State for note content
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [selectionStart, setSelectionStart] = useState(0);
  const [selectionEnd, setSelectionEnd] = useState(0);

  // State for UI
  const [hasContent, setHasContent] = useState(false);
  const [contentChanged, setContentChanged] = useState(false);
  const [isContentFocused, setIsContentFocused] = useState(false);

  // Refs
  const contentInputRef = useRef<TextInput | null>(null);
  const contentLabelAnimation = useRef(new Animated.Value(content ? 1 : 0)).current;

  // Calculate word count and content state
  useEffect(() => {
    const words = content.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);

    const hasContentNow = content.trim().length > 0;
    setHasContent(hasContentNow);

    // Update content label animation
    if (hasContentNow) {
      contentLabelAnimation.setValue(1);
    } else if (!isContentFocused) {
      contentLabelAnimation.setValue(0);
    }
  }, [content, isContentFocused, contentLabelAnimation]);

  // Handle text selection change
  const handleSelectionChange = (event: any) => {
    setSelectionStart(event.nativeEvent.selection.start);
    setSelectionEnd(event.nativeEvent.selection.end);
  };

  // Handle content focus
  const handleContentFocus = () => {
    setIsContentFocused(true);
    Animated.timing(contentLabelAnimation, {
      toValue: 1,
      duration: 200,
      useNativeDriver: false,
    }).start();
  };

  // Handle content blur
  const handleContentBlur = () => {
    setIsContentFocused(false);
    if (!content) {
      Animated.timing(contentLabelAnimation, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }
  };

  // Clear all content
  const clearAllContent = () => {
    setTitle('');
    setContent('');
    setContentChanged(false);
  };

  // Duplicate note
  const duplicateNote = () => {
    setTitle(title + ' (Copy)');
    setContentChanged(true);
  };

  // Mark content as changed
  const markContentChanged = () => {
    setContentChanged(true);
  };

  // Mark content as saved
  const markContentSaved = () => {
    setContentChanged(false);
  };

  // Initialize content without marking as changed
  const initializeContent = (newTitle: string, newContent: string) => {
    setTitle(newTitle);
    setContent(newContent);
    setContentChanged(false);
  };

  // Enhanced setters that automatically mark content as changed
  const handleTitleChange = (newTitle: string) => {
    if (newTitle !== title) {
      setTitle(newTitle);
      setContentChanged(true);
    }
  };

  const handleContentChange = (newContent: string) => {
    if (newContent !== content) {
      setContent(newContent);
      setContentChanged(true);
    }
  };

  return {
    // State
    title,
    content,
    wordCount,
    selectionStart,
    selectionEnd,
    hasContent,
    contentChanged,
    isContentFocused,
    contentInputRef,
    contentLabelAnimation,

    // Actions
    setTitle: handleTitleChange,
    setContent: handleContentChange,
    initializeContent,
    handleSelectionChange,
    handleContentFocus,
    handleContentBlur,
    clearAllContent,
    duplicateNote,
    markContentChanged,
    markContentSaved,
  };
}
