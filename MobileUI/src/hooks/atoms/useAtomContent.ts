import { useState, useEffect, useRef } from 'react';
import { TextInput, Animated } from 'react-native';

export function useAtomContent() {
  // State for atom content
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [selectionStart, setSelectionStart] = useState(0);
  const [selectionEnd, setSelectionEnd] = useState(0);

  // State for atom metadata
  const [tags, setTags] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState(3.0);
  const [importance, setImportance] = useState(3.0);
  const [sourceNoteId, setSourceNoteId] = useState<string | null>(null);

  // State for UI
  const [hasContent, setHasContent] = useState(false);
  const [contentChanged, setContentChanged] = useState(false);
  const [isContentFocused, setIsContentFocused] = useState(false);
  const [isTitleFocused, setIsTitleFocused] = useState(false);

  // Refs
  const contentInputRef = useRef<TextInput | null>(null);
  const titleInputRef = useRef<TextInput | null>(null);
  const contentLabelAnimation = useRef(new Animated.Value(content ? 1 : 0)).current;
  const titleLabelAnimation = useRef(new Animated.Value(title ? 1 : 0)).current;

  // Calculate word count and content state
  useEffect(() => {
    const words = content.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);

    const hasContentNow = title.trim().length > 0 || content.trim().length > 0;
    setHasContent(hasContentNow);

    // Update content label animation
    if (content.trim().length > 0) {
      contentLabelAnimation.setValue(1);
    } else if (!isContentFocused) {
      contentLabelAnimation.setValue(0);
    }

    // Update title label animation
    if (title.trim().length > 0) {
      titleLabelAnimation.setValue(1);
    } else if (!isTitleFocused) {
      titleLabelAnimation.setValue(0);
    }
  }, [content, title, isContentFocused, isTitleFocused, contentLabelAnimation, titleLabelAnimation]);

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

  // Handle title focus
  const handleTitleFocus = () => {
    setIsTitleFocused(true);
    Animated.timing(titleLabelAnimation, {
      toValue: 1,
      duration: 200,
      useNativeDriver: false,
    }).start();
  };

  // Handle title blur
  const handleTitleBlur = () => {
    setIsTitleFocused(false);
    if (!title) {
      Animated.timing(titleLabelAnimation, {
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
    setTags([]);
    setDifficulty(3.0);
    setImportance(3.0);
    setSourceNoteId(null);
    setContentChanged(false);
  };

  // Duplicate atom
  const duplicateAtom = () => {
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

  // Enhanced setters that automatically mark content as changed
  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
    // Only mark as changed if there's actual content
    if (newTitle.trim().length > 0 || content.trim().length > 0) {
      setContentChanged(true);
    }
  };

  const handleContentChange = (newContent: string) => {
    setContent(newContent);
    // Only mark as changed if there's actual content
    if (newContent.trim().length > 0 || title.trim().length > 0) {
      setContentChanged(true);
    }
  };

  const handleTagsChange = (newTags: string[]) => {
    setTags(newTags);
    // Only mark as changed if there's actual content
    if (title.trim().length > 0 || content.trim().length > 0) {
      setContentChanged(true);
    }
  };

  const handleDifficultyChange = (newDifficulty: number) => {
    setDifficulty(newDifficulty);
    // Only mark as changed if there's actual content
    if (title.trim().length > 0 || content.trim().length > 0) {
      setContentChanged(true);
    }
  };

  const handleImportanceChange = (newImportance: number) => {
    setImportance(newImportance);
    // Only mark as changed if there's actual content
    if (title.trim().length > 0 || content.trim().length > 0) {
      setContentChanged(true);
    }
  };

  const handleSourceNoteChange = (newSourceNoteId: string | null) => {
    setSourceNoteId(newSourceNoteId);
    // Only mark as changed if there's actual content
    if (title.trim().length > 0 || content.trim().length > 0) {
      setContentChanged(true);
    }
  };

  // Tag management helpers
  const addTag = (tag: string) => {
    if (tag.trim() && !tags.includes(tag.trim())) {
      handleTagsChange([...tags, tag.trim()]);
    }
  };

  const removeTag = (tagToRemove: string) => {
    handleTagsChange(tags.filter(tag => tag !== tagToRemove));
  };

  return {
    // State
    title,
    content,
    wordCount,
    selectionStart,
    selectionEnd,
    tags,
    difficulty,
    importance,
    sourceNoteId,
    hasContent,
    contentChanged,
    isContentFocused,
    isTitleFocused,
    contentInputRef,
    titleInputRef,
    contentLabelAnimation,
    titleLabelAnimation,

    // Actions
    setTitle: handleTitleChange,
    setContent: handleContentChange,
    setTags: handleTagsChange,
    setDifficulty: handleDifficultyChange,
    setImportance: handleImportanceChange,
    setSourceNoteId: handleSourceNoteChange,
    handleSelectionChange,
    handleContentFocus,
    handleContentBlur,
    handleTitleFocus,
    handleTitleBlur,
    clearAllContent,
    duplicateAtom,
    markContentChanged,
    markContentSaved,
    addTag,
    removeTag,
  };
}
