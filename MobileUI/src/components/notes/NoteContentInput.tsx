import React, { useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  Animated,
} from 'react-native';
import { Input } from '@/src/components/shared/ui';
import { useThemeColor } from '@/src/hooks';
import { currentColors } from '@/src/constants';

interface NoteContentInputProps {
  title: string;
  content: string;
  wordCount: number;
  isContentFocused: boolean;
  onTitleChange: (text: string) => void;
  onContentChange: (text: string) => void;
  onSelectionChange: (event: any) => void;
  onContentFocus: () => void;
  onContentBlur: () => void;
  contentInputRef?: React.RefObject<TextInput | null>;
}

export function NoteContentInput({
  title,
  content,
  wordCount,
  isContentFocused,
  onTitleChange,
  onContentChange,
  onSelectionChange,
  onContentFocus,
  onContentBlur,
  contentInputRef,
}: NoteContentInputProps) {
  const contentLabelAnimation = useRef(new Animated.Value(content ? 1 : 0)).current;

  // Update content label animation
  useEffect(() => {
    const hasContentNow = content.trim().length > 0;
    if (hasContentNow || isContentFocused) {
      Animated.timing(contentLabelAnimation, {
        toValue: 1,
        duration: 200,
        useNativeDriver: false,
      }).start();
    } else {
      Animated.timing(contentLabelAnimation, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }
  }, [content, isContentFocused, contentLabelAnimation]);

  return (
    <View style={styles.formContainer}>
      <Input
        label="Title"
        placeholder="Enter note title"
        value={title}
        onChangeText={onTitleChange}
        style={styles.titleInput}
        maxLength={200}
      />

      <View style={styles.contentInputContainer}>
        <View style={[
          styles.contentInputWrapper,
          {
            borderColor: isContentFocused ? currentColors.primary : currentColors.border,
            backgroundColor: currentColors.card,
          },
          isContentFocused && styles.contentInputFocused
        ]}>
          <Animated.Text style={{
            position: 'absolute',
            left: 16,
            top: contentLabelAnimation.interpolate({
              inputRange: [0, 1],
              outputRange: [20, -8],
            }),
            fontSize: contentLabelAnimation.interpolate({
              inputRange: [0, 1],
              outputRange: [16, 12],
            }),
            color: isContentFocused ? currentColors.primary : currentColors.muted,
            backgroundColor: currentColors.background,
            paddingHorizontal: 4,
            zIndex: 1,
          }}>
            Content
          </Animated.Text>
          <TextInput
            ref={contentInputRef}
            style={[styles.contentTextInput, {
              color: useThemeColor({}, 'text'),
            }]}
            placeholder=""
            placeholderTextColor="transparent"
            value={content}
            onChangeText={onContentChange}
            onSelectionChange={onSelectionChange}
            onFocus={onContentFocus}
            onBlur={onContentBlur}
            multiline
            textAlignVertical="top"
            autoCapitalize="sentences"
            autoCorrect={true}
            spellCheck={true}
          />
        </View>
      </View>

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
  titleInput: {
    marginBottom: 16,
  },
  contentInputContainer: {
    marginBottom: 16,
  },
  contentInputWrapper: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1.5,
    borderRadius: 12,
    minHeight: 200,
  },
  contentInputFocused: {
    borderWidth: 2,
  },
  contentTextInput: {
    flex: 1,
    minHeight: 200,
    fontSize: 16,
    lineHeight: 24,
    padding: 16,
    paddingTop: 20,
    textAlignVertical: 'top',
  },
  wordCount: {
    fontSize: 12,
    textAlign: 'right',
    marginTop: 8,
    opacity: 0.6,
  },
});
