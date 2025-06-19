import React from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet
} from 'react-native';
import { currentColors } from '@/src/constants';

interface NoteEditorProps {
  content: string;
  onContentChange: (text: string) => void;
  wordCount: number;
}

export function NoteEditor({ content, onContentChange, wordCount }: NoteEditorProps) {
  return (
    <View style={styles.textEditorContainer}>
      <TextInput
        style={styles.textEditor}
        placeholder="Start writing your notes here... ✨"
        placeholderTextColor={currentColors.muted}
        value={content}
        onChangeText={onContentChange}
        multiline
        textAlignVertical="top"
        autoCapitalize="sentences"
      />

      {/* Subtle Character Counter */}
      <Text style={styles.characterCounter}>
        {wordCount} words
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  textEditorContainer: {
    flex: 1,
    backgroundColor: currentColors.card,
    borderRadius: 12,
    padding: 16,
    minHeight: 200,
  },
  textEditor: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    color: currentColors.foreground,
    textAlignVertical: 'top',
  },
  characterCounter: {
    fontSize: 12,
    color: currentColors.muted,
    textAlign: 'right',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
  },
});
