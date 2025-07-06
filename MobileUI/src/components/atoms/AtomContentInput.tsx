import React from 'react';
import {
  View,
  StyleSheet,
  Text,
} from 'react-native';
import { Input } from '@/src/components/shared/ui';
import { useThemeColor } from '@/src/hooks';

interface AtomContentInputProps {
  title: string;
  content: string;
  wordCount: number;
  onTitleChange: (title: string) => void;
  onContentChange: (content: string) => void;
  onContentFocus: () => void;
  onContentBlur: () => void;
}

export function AtomContentInput({
  title,
  content,
  wordCount,
  onTitleChange,
  onContentChange,
  onContentFocus,
  onContentBlur,
}: AtomContentInputProps) {
  const mutedColor = useThemeColor({}, 'tabIconDefault');

  return (
    <View style={styles.formContainer}>
      <Input
        label="Title"
        value={title}
        onChangeText={onTitleChange}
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

      {/* Word Count */}
      <View style={styles.wordCountContainer}>
        <Text style={[styles.wordCount, { color: mutedColor }]}>
          {wordCount} words
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  formContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  titleInputContainer: {
    marginBottom: 16,
  },
  contentInputContainer: {
    marginBottom: 16,
  },
  contentInput: {
    minHeight: 200,
    textAlignVertical: 'top',
  },
  wordCountContainer: {
    alignItems: 'flex-end',
    marginTop: 8,
  },
  wordCount: {
    fontSize: 12,
    fontWeight: '500',
  },
});
