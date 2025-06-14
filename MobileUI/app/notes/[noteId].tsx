import React, { useState, useEffect } from 'react';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  ScrollView,
  Alert,
  ActivityIndicator
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

// Components
import { Button } from '@/components/ui/Button';

// Hooks and services
import { useThemeColor } from '@/src/hooks/useThemeColor';
import { api } from '@/src/api';
import { notesService } from '@/src/api/notesService';

interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  format: string;
  sourceType: string;
}

export default function NoteDetailsScreen() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const [note, setNote] = useState<Note | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  
  // Load note data
  useEffect(() => {
    const loadNote = async () => {
      if (!noteId) return;
      
      setIsLoading(true);
      
      try {
        const response = await api.get(`/notes/${noteId}`);
        
        if (response.error) {
          Alert.alert('Error', 'Failed to load note. Please try again.');
          router.back();
        } else if (response.data && typeof response.data === 'object') {
          // Ensure the response data matches the Note interface
          const noteData: Note = {
            id: (response.data as any).noteId || (response.data as any).id || noteId,
            title: (response.data as any).title || '',
            content: (response.data as any).content || '',
            tags: (response.data as any).tags || [],
            createdAt: (response.data as any).createdAt || new Date().toISOString(),
            updatedAt: (response.data as any).updatedAt || new Date().toISOString(),
            format: (response.data as any).format || 'plain',
            sourceType: (response.data as any).sourceType || 'manual'
          };
          setNote(noteData);
        }
      } catch (error) {
        Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
        console.error('Load note error:', error);
        router.back();
      } finally {
        setIsLoading(false);
      }
    };
    
    loadNote();
  }, [noteId]);
  
  // Handle edit note
  const handleEditNote = () => {
    router.push(`/notes/edit/${noteId}`);
  };
  
  // Handle delete note
  const handleDeleteNote = () => {
    Alert.alert(
      'Delete Note',
      'Are you sure you want to delete this note? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive', 
          onPress: async () => {
            try {
              console.log('🗑️ [NOTE DETAILS] Deleting note:', noteId);
              
              const response = await notesService.deleteNote(noteId);
              
              // Enhanced error handling based on DeleteNoteHandler.cs responses
              if (response.error) {
                console.error('❌ [NOTE DETAILS] Failed to delete note:', response.error.message);
                
                // Provide specific error messages based on backend handler responses
                let errorMessage = "Failed to delete note. Please try again.";
                
                if (response.status === 400) {
                  errorMessage = "Invalid note ID. Please try again.";
                } else if (response.status === 404) {
                  errorMessage = "Note not found. It may have been already deleted.";
                } else if (response.status === 401) {
                  errorMessage = "Please log in again to delete notes.";
                } else if (response.status === 403) {
                  errorMessage = "You don't have permission to delete this note.";
                } else if (response.status >= 500) {
                  errorMessage = "Server error. Please try again later.";
                }
                
                Alert.alert('Error', errorMessage);
                return;
              }
              
              // Validate successful response format
              if (!response.data || !response.data.success) {
                console.error('❌ [NOTE DETAILS] API returned unsuccessful response for note deletion');
                Alert.alert('Error', response.data?.message || 'Failed to delete note. Please try again.');
                return;
              }
              
              console.log('✅ [NOTE DETAILS] Note deleted successfully');
              
              // Show success message with the backend handler's message
              Alert.alert(
                'Success', 
                response.data.message || 'Note deleted successfully.',
                [
                  {
                    text: 'OK',
                    onPress: () => {
                      // Navigate back to notes list
                      router.back();
                    }
                  }
                ]
              );
              
            } catch (error) {
              console.error('💥 [NOTE DETAILS] Unexpected error deleting note:', error);
              Alert.alert(
                'Error', 
                'An unexpected error occurred. Please try again later.',
                [
                  {
                    text: 'OK',
                    onPress: () => {
                      // Stay on the current screen
                      console.log('💥 [NOTE DETAILS] Delete operation failed');
                    }
                  }
                ]
              );
            }
          }
        }
      ]
    );
  };
  
  // Handle extract atoms
  const handleExtractAtoms = () => {
    Alert.alert('Coming Soon', 'Atom extraction feature will be available soon!');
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
    <View style={[styles.container, { backgroundColor }]}>
      <StatusBar style="auto" />
      
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color={textColor} />
        </TouchableOpacity>
        
        <View style={styles.headerActions}>
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={handleEditNote}
          >
            <Ionicons name="create-outline" size={24} color={tintColor} />
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={handleDeleteNote}
          >
            <Ionicons name="trash-outline" size={24} color="#ff4444" />
          </TouchableOpacity>
        </View>
      </View>
      
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.noteContainer}>
          <Text style={[styles.title, { color: textColor }]}>
            {note.title}
          </Text>
          
          <View style={styles.metadata}>
            <Text style={[styles.metadataText, { color: textColor }]}>
              Created: {new Date(note.createdAt).toLocaleDateString()}
            </Text>
            <Text style={[styles.metadataText, { color: textColor }]}>
              Updated: {new Date(note.updatedAt).toLocaleDateString()}
            </Text>
          </View>
          
          {note.tags && note.tags.length > 0 && (
            <View style={styles.tagsContainer}>
              {note.tags.map((tag, index) => (
                <View key={index} style={[styles.tag, { backgroundColor: tintColor }]}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          )}
          
          <Text style={[styles.contentText, { color: textColor }]}>
            {note.content}
          </Text>
        </View>
      </ScrollView>
      
      <View style={styles.footer}>
        <Button
          title="Extract Atoms"
          onPress={handleExtractAtoms}
          variant="outline"
          leftIcon={<Ionicons name="analytics-outline" size={20} color={tintColor} />}
          style={styles.extractButton}
        />
      </View>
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
  headerActions: {
    flexDirection: 'row',
  },
  actionButton: {
    padding: 8,
    marginLeft: 8,
  },
  content: {
    flex: 1,
  },
  noteContainer: {
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  metadata: {
    marginBottom: 16,
  },
  metadataText: {
    fontSize: 12,
    opacity: 0.7,
    marginBottom: 4,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
    marginBottom: 8,
  },
  tagText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  contentText: {
    fontSize: 16,
    lineHeight: 24,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  extractButton: {
    width: '100%',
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
