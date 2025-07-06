import React, { useState, useEffect } from 'react';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

// Components
import { Button, Input } from '@/src/components/shared/ui';

// Hooks and services
import { useThemeColor } from '@/src/hooks';
import { notesService, Note } from '@/src/services/api/notesService';

export default function EditNoteScreen() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const [note, setNote] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errors, setErrors] = useState<{
    title?: string;
    content?: string;
  }>({});
  
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  
  // Load note data
  useEffect(() => {
    const loadNote = async () => {
      if (!noteId) {
        Alert.alert('Error', 'Note ID is required');
        router.back();
        return;
      }
      
      setIsLoading(true);
      
      try {
        console.log('📝 [EDIT NOTE] Loading note for editing:', noteId);
        
        const response = await notesService.getNoteById(noteId);
        
        if (response.error) {
          console.error('❌ [EDIT NOTE] Failed to load note:', response.error.message);
          
          let errorMessage = "Failed to load note. Please try again.";
          
          if (response.status === 404) {
            errorMessage = "Note not found. It may have been deleted.";
          } else if (response.status === 401) {
            errorMessage = "Please log in again to edit notes.";
          } else if (response.status === 403) {
            errorMessage = "You don't have permission to edit this note.";
          }
          
          Alert.alert('Error', errorMessage);
          router.back();
          return;
        }
        
        // Validate successful response format
        if (!response.data || !response.data.success || !response.data.data) {
          console.error('❌ [EDIT NOTE] API returned unsuccessful response for note loading');
          Alert.alert('Error', response.data?.message || 'Failed to load note. Please try again.');
          router.back();
          return;
        }
        
        const noteData = response.data.data;
        console.log('✅ [EDIT NOTE] Note loaded successfully:', noteData.title);
        
        setNote(noteData);
        setTitle(noteData.title);
        setContent(noteData.content);
        setTags(noteData.tags.join(', '));
        
      } catch (error) {
        console.error('💥 [EDIT NOTE] Unexpected error loading note:', error);
        Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
        router.back();
      } finally {
        setIsLoading(false);
      }
    };
    
    loadNote();
  }, [noteId]);
  
  // Validate form inputs
  const validateForm = () => {
    const newErrors: {title?: string; content?: string} = {};
    let isValid = true;
    
    // Title validation
    if (!title.trim()) {
      newErrors.title = 'Title is required';
      isValid = false;
    } else if (title.trim().length > 200) {
      newErrors.title = 'Title must be 200 characters or less';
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
  
  // Check if there are unsaved changes
  const hasUnsavedChanges = () => {
    if (!note) return false;
    
    const originalTags = note.tags.join(', ');
    return (
      title.trim() !== note.title ||
      content.trim() !== note.content ||
      tags.trim() !== originalTags
    );
  };
  
  // Handle note update
  const handleUpdateNote = async () => {
    if (!validateForm()) return;
    if (!noteId) return;
    
    setIsSaving(true);
    
    try {
      console.log('💾 [EDIT NOTE] Updating note:', noteId);
      
      const updateData = {
        noteId: noteId,
        title: title.trim(),
        content: content.trim(),
        tags: tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0),
        format: note?.format || 'markdown', // Keep existing format or default to markdown
      };
      
      console.log('📊 [EDIT NOTE] Update data:', {
        noteId: updateData.noteId,
        titleLength: updateData.title.length,
        contentLength: updateData.content.length,
        tagsCount: updateData.tags.length
      });
      
      const response = await notesService.updateNote(updateData);
      
      if (response.error) {
        console.error('❌ [EDIT NOTE] Failed to update note:', response.error.message);
        
        let errorMessage = "Failed to update note. Please try again.";
        
        if (response.status === 400) {
          errorMessage = "Invalid note data. Please check your inputs and try again.";
        } else if (response.status === 404) {
          errorMessage = "Note not found. It may have been deleted.";
        } else if (response.status === 401) {
          errorMessage = "Please log in again to edit notes.";
        } else if (response.status === 403) {
          errorMessage = "You don't have permission to edit this note.";
        } else if (response.status >= 500) {
          errorMessage = "Server error. Please try again later.";
        }
        
        Alert.alert('Error', errorMessage);
        return;
      }
      
      // Validate successful response format
      if (!response.data || !response.data.success) {
        console.error('❌ [EDIT NOTE] API returned unsuccessful response for note update');
        Alert.alert('Error', response.data?.message || 'Failed to update note. Please try again.');
        return;
      }
      
      console.log('✅ [EDIT NOTE] Note updated successfully');
      
      Alert.alert(
        'Success',
        'Note updated successfully!',
        [
          {
            text: 'OK',
            onPress: () => {
              // Navigate back to note details or notes list
              router.back();
            }
          }
        ]
      );
      
    } catch (error) {
      console.error('💥 [EDIT NOTE] Unexpected error updating note:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
    } finally {
      setIsSaving(false);
    }
  };
  
  // Handle note deletion
  const handleDeleteNote = async () => {
    if (!noteId) return;
    
    Alert.alert(
      'Delete Note',
      'Are you sure you want to delete this note? It will be moved to trash.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            
            try {
              console.log('🗑️ [EDIT NOTE] Deleting note:', noteId);
              
              const success = await notesService.softDeleteNote(noteId, note?.userId || '');
              
              if (success) {
                console.log('✅ [EDIT NOTE] Note deleted successfully');
                Alert.alert(
                  'Note Deleted',
                  'The note has been moved to trash.',
                  [
                    {
                      text: 'OK',
                      onPress: () => {
                        router.back();
                      }
                    }
                  ]
                );
              } else {
                Alert.alert('Error', 'Failed to delete note. Please try again.');
              }
            } catch (error) {
              console.error('💥 [EDIT NOTE] Unexpected error deleting note:', error);
              Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
            } finally {
              setIsDeleting(false);
            }
          }
        }
      ]
    );
  };
  
  // Navigate back with confirmation if there are unsaved changes
  const handleBack = () => {
    if (hasUnsavedChanges()) {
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
  
  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor }]}>
        <ActivityIndicator size="large" color={tintColor} />
        <Text style={[styles.loadingText, { color: textColor }]}>
          Loading note...
        </Text>
      </View>
    );
  }
  
  if (!note) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor }]}>
        <Text style={[styles.errorText, { color: textColor }]}>
          Note not found
        </Text>
      </View>
    );
  }
  
  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <StatusBar style="auto" />
      
      {/* Header */}
      <View style={styles.headerContainer}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={handleBack}
        >
          <Ionicons name="arrow-back" size={24} color={textColor} />
        </TouchableOpacity>
        
        <View style={styles.headerActions}>
          <TouchableOpacity 
            style={styles.deleteButton}
            onPress={handleDeleteNote}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color="#dc2626" />
            ) : (
              <Ionicons name="trash-outline" size={24} color="#dc2626" />
            )}
          </TouchableOpacity>
        </View>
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
            maxLength={200}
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
          
          <Button
            title="Save"
            onPress={handleUpdateNote}
            isLoading={isSaving}
            disabled={!hasUnsavedChanges()}
            style={styles.saveButton}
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
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 60, // Account for status bar
  },
  backButton: {
    padding: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deleteButton: {
    padding: 8,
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
    marginBottom: 24,
  },
  saveButton: {
    marginTop: 8,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
  },
});