import React, { useState } from 'react';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform,
  ScrollView,
  Alert
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

// Components
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

// Hooks and services
import { useThemeColor } from '@/src/hooks/useThemeColor';
import { api } from '@/src/api';

export default function CreateNoteScreen() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{
    title?: string;
    content?: string;
  }>({});
  
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  
  // Validate form inputs
  const validateForm = () => {
    const newErrors: {title?: string; content?: string} = {};
    let isValid = true;
    
    // Title validation
    if (!title.trim()) {
      newErrors.title = 'Title is required';
      isValid = false;
    }
    
    // Content validation
    if (!content.trim()) {
      newErrors.content = 'Content is required';
      isValid = false;
    }
    
    setErrors(newErrors);
    return isValid;
  };
  
  // Handle note creation
  const handleCreateNote = async () => {
    if (!validateForm()) return;
    
    setIsLoading(true);
    
    try {
      const noteData = {
        title: title.trim(),
        content: content.trim(),
        tags: tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0),
        format: 'markdown', // Default format
        sourceType: 'manual',
      };
      
      const response = await api.post('/notes', noteData);
      
      if (response.error) {
        Alert.alert('Error', response.error.message || 'Failed to create note. Please try again.');
      } else {
        Alert.alert(
          'Success',
          'Note created successfully!',
          [
            {
              text: 'OK',
              onPress: () => router.back()
            }
          ]
        );
      }
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
      console.error('Create note error:', error);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Navigate back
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
      style={[styles.container, { backgroundColor }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <StatusBar style="auto" />
      
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={handleBack}
        >
          <Ionicons name="close" size={24} color={textColor} />
        </TouchableOpacity>
        
        <Text style={[styles.headerTitle, { color: textColor }]}>
          Create Note
        </Text>
        
        <Button
          title="Save"
          onPress={handleCreateNote}
          isLoading={isLoading}
          size="small"
          style={styles.saveButton}
        />
      </View>
      
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.formContainer}>
          <Input
            label="Title"
            placeholder="Enter note title"
            value={title}
            onChangeText={setTitle}
            error={errors.title}
            style={styles.titleInput}
          />
          
          <Input
            label="Content"
            placeholder="Write your note content here..."
            value={content}
            onChangeText={setContent}
            multiline
            numberOfLines={10}
            error={errors.content}
            style={styles.contentInput}
          />
          
          <Input
            label="Tags (optional)"
            placeholder="Enter tags separated by commas"
            value={tags}
            onChangeText={setTags}
            style={styles.tagsInput}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 16,
  },
  saveButton: {
    paddingHorizontal: 16,
  },
  content: {
    flex: 1,
  },
  formContainer: {
    padding: 16,
  },
  titleInput: {
    marginBottom: 16,
  },
  contentInput: {
    marginBottom: 16,
    minHeight: 200,
  },
  tagsInput: {
    marginBottom: 16,
  },
});
