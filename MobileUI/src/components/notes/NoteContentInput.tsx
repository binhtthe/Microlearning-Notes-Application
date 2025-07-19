import React from 'react';
import {
  View,
  StyleSheet,
  Text,
} from 'react-native';
import { Input } from '@/src/components/shared/ui';
import { useThemeColor } from '@/src/hooks';

interface NoteContentInputProps {
  title: string;
  content: string;
  wordCount: number;
  onTitleChange: (text: string) => void;
  onContentChange: (text: string) => void;
  onTitleFocus?: () => void;
  onContentFocus: () => void;
  onContentBlur: () => void;
}

export function NoteContentInput({
  title,
  content,
  wordCount,
  onTitleChange,
  onContentChange,
  onTitleFocus,
  onContentFocus,
  onContentBlur,
}: NoteContentInputProps) {
  return (
    <View style={styles.formContainer}>
      <Input
        label="Title"
        value={title}
        onChangeText={onTitleChange}
        onFocus={onTitleFocus}
        containerStyle={styles.titleInputContainer}
        maxLength={200}
      />

      <Input
        label="Content"
        value={content}
        onChangeText={onContentChange}
        onFocus={onContentFocus}
        onBlur={onContentBlur}
        multiline
        numberOfLines={20}
        containerStyle={styles.contentInputContainer}
        style={styles.contentInput}
      />

      {/* Word count display */}
      <Text style={[styles.wordCount, { color: useThemeColor({}, 'tabIconDefault') }]}>
        {wordCount} words
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  formContainer: {
    padding: 16,
  },
  titleInputContainer: {
    marginBottom: 16,
  },
  contentInputContainer: {
    marginBottom: 16,
    minHeight: 300, // Make content area much larger
  },
  contentInput: {
    minHeight: 280, // Large height for content input
  },
  wordCount: {
    fontSize: 12,
    textAlign: 'right',
    marginTop: 8,
    opacity: 0.6,
  },
});
