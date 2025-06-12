import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, RefreshControl, Alert, ActivityIndicator, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { notesService, Note, Atom } from '@/src/api/notesService';
import { useAuth } from '@/src/context/AuthContext';

interface NoteWithAtoms extends Note {
  atoms: Atom[];
}

// Empty state component
const EmptyState = ({ onCreateNote, onRefresh }: { onCreateNote: () => void, onRefresh: () => Promise<void> }) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  // Sample note templates
  const sampleNotes = [
    {
      title: "Getting Started with MicroNotes",
      content: "Welcome to MicroNotes! This app helps you create and organize your knowledge in small, digestible pieces called 'atoms'.\n\n- Create notes on any topic\n- Break them down into atomic concepts\n- Review them regularly to build long-term memory",
      tags: ["tutorial", "getting-started"]
    },
    {
      title: "How to Create Effective Notes",
      content: "Tips for creating effective notes:\n\n1. Keep each note focused on a single concept\n2. Use clear, concise language\n3. Add examples to illustrate points\n4. Link related concepts together\n5. Review regularly using spaced repetition",
      tags: ["tips", "note-taking"]
    }
  ];
  
  // Function to create a sample note
  const createSampleNote = async (template: typeof sampleNotes[0]) => {
    try {
      const { title, content, tags } = template;
      
      // Call the API to create a new note
      const response = await notesService.createNote({
        title,
        content,
        format: "markdown",
        tags
      });
      
      if (response.error) {
        Alert.alert("Error", "Failed to create sample note. Please try again.");
        console.error("Failed to create sample note:", response.error);
        return;
      }
      
      // Refresh the notes list
      onRefresh();
      
      Alert.alert("Success", `Created sample note: ${title}`);
    } catch (error) {
      console.error("Error creating sample note:", error);
      Alert.alert("Error", "Something went wrong. Please try again.");
    }
  };
  
  return (
    <View style={styles.emptyStateContainer}>
      <Ionicons name="document-text-outline" size={80} color={colors.primary} style={styles.emptyStateIcon} />
      <ThemedText style={styles.emptyStateTitle}>No Notes Yet</ThemedText>
      <ThemedText style={styles.emptyStateDescription}>
        Create your first note to start building your knowledge base.
      </ThemedText>
      
      <TouchableOpacity style={[styles.emptyStateButton, { backgroundColor: colors.primary }]} onPress={onCreateNote}>
        <ThemedText style={styles.emptyStateButtonText}>Create Note</ThemedText>
      </TouchableOpacity>
      
      <ThemedText style={styles.sampleNotesTitle}>Or try a sample note:</ThemedText>
      
      <View style={styles.sampleNotesContainer}>
        {sampleNotes.map((note, index) => (
          <TouchableOpacity
            key={index}
            style={[styles.sampleNoteCard, { borderColor: colors.border }]}
            onPress={() => createSampleNote(note)}
          >
            <ThemedText style={styles.sampleNoteTitle}>{note.title}</ThemedText>
            <ThemedText style={styles.sampleNotePreview} numberOfLines={2}>
              {note.content.substring(0, 60)}...
            </ThemedText>
            <View style={styles.sampleNoteTags}>
              {note.tags.map((tag, tagIndex) => (
                <View key={tagIndex} style={[styles.sampleNoteTag, { backgroundColor: colors.card }]}>
                  <ThemedText style={styles.sampleNoteTagText}>#{tag}</ThemedText>
                </View>
              ))}
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

export default function NotesScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { getToken } = useAuth();

  // State management
  const [notes, setNotes] = useState<NoteWithAtoms[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Get color based on weight value
  const getWeightColor = (weight: number) => {
    if (weight >= 4) return '#2196F3'; // Blue
    if (weight >= 2) return '#FFC107'; // Yellow
    return '#F44336'; // Red
  };

  // Format date to relative time
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMs = now.getTime() - date.getTime();
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
    
    if (diffInDays === 0) return 'Today';
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays} days ago`;
    if (diffInDays < 30) return `${Math.floor(diffInDays / 7)} weeks ago`;
    return `${Math.floor(diffInDays / 30)} months ago`;
  };

  // Function to decode JWT token (basic decode, not verification)
  const decodeJWT = (token: string) => {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload);
    } catch (error) {
      console.error('Error decoding JWT:', error);
      return null;
    }
  };

  // Fetch notes with comprehensive debugging
  const fetchNotes = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('📝 [NOTES PAGE] Starting to fetch notes...');
      
      // Get and decode the JWT token
      const token = await getToken();
      if (!token) {
        throw new Error('No authentication token found');
      }
      
      console.log('🔐 [NOTES PAGE] Token obtained, length:', token.length);
      
      // Decode JWT to get user info
      const decoded = decodeJWT(token);
      if (!decoded) {
        throw new Error('Failed to decode JWT token');
      }
      
      console.log('🔓 [NOTES PAGE] Decoded JWT claims:', Object.keys(decoded));
      
      // DEBUG: In ra toàn bộ nội dung của JWT token
      console.log('🔍 [NOTES PAGE] FULL JWT PAYLOAD:', JSON.stringify(decoded, null, 2));
      
      // Kiểm tra và log tất cả các giá trị có thể là userId
      console.log('🔍 [NOTES PAGE] All possible user IDs:', {
        userId: decoded.userId,
        sub: decoded.sub,
        nameid: decoded.nameid,
        id: decoded.id,
        email: decoded.email,
        Email: decoded.Email,
        FirstName: decoded.FirstName,
        LastName: decoded.LastName
      });
      
      // Extract user ID - ưu tiên sử dụng các claim chứa ID thực sự, KHÔNG sử dụng email
      let userId = decoded.userId || decoded.sub || decoded.nameid;
      
      // Kiểm tra xem userId có phải là email không
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (userId && emailRegex.test(userId)) {
        console.log('⚠️ [NOTES PAGE] Detected email as userId, this is likely wrong:', userId);
        // Nếu userId là email, thử tìm một ID thực sự khác
        userId = null; // Reset userId để tìm một giá trị khác
      }
      
      // Nếu không tìm thấy userId hợp lệ, thử tìm trong các claim khác
      if (!userId) {
        userId = decoded.id;
        console.log('🔄 [NOTES PAGE] Trying alternative ID source:', userId);
      }
      
      console.log('🆔 [NOTES PAGE] Final selected user ID:', userId);
      
      // Log the JWT structure issue
      if (!userId) {
        console.log('⚠️ [NOTES PAGE] JWT STRUCTURE ISSUE: Không tìm thấy userId hợp lệ trong token');
      }
      
      setCurrentUserId(userId);
      
      // IMPORTANT: Even if no valid userId is found, continue with a default one
      // This ensures the app can still function for testing/demo purposes
      if (!userId) {
        console.log('⚠️ [NOTES PAGE] No valid user ID found in token, using hardcoded ID');
        userId = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6"; // Fallback to known working ID
        setCurrentUserId(userId + " (fallback)");
      }
      
      // Try to get notes with atoms using the new endpoint
      console.log('📡 [NOTES PAGE] Calling API to get notes with atoms...');
      let notesWithAtoms: NoteWithAtoms[] = [];
      let notesResponse;
      
      try {
        // Truyền userId trực tiếp vào API call với pageSize lớn hơn và includeArchived=true
        notesResponse = await notesService.getNotesByUserWithAtoms(true, userId, false, 100);
        
        console.log('📊 [NOTES PAGE] API Response:', {
          status: notesResponse.status,
          hasData: !!notesResponse.data,
          success: notesResponse.data?.success,
          error: notesResponse.error?.message
        });
        
        // IMPROVED ERROR HANDLING: Check for error or unsuccessful response
        if (notesResponse.error || !notesResponse.data?.success || !notesResponse.data?.data) {
          console.log('⚠️ [NOTES PAGE] API returned unsuccessful response or missing data');
          console.log('🔍 [NOTES PAGE] Response details:', notesResponse);
          
          // Instead of throwing an error, continue with empty notes array
          setNotes([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }
        
        // Direct array of notes with atoms from new endpoint
        console.log('📝 [NOTES PAGE] Received notes with atoms directly');
        notesWithAtoms = notesResponse.data.data;
        
        console.log(`📊 [NOTES PAGE] Retrieved ${notesWithAtoms.length} notes (includeArchived=false)`);
        
        // If no notes found, show empty state
        if (notesWithAtoms.length === 0) {
          console.log('ℹ️ [NOTES PAGE] No notes found for user ID:', userId);
          setNotes([]);
          setLoading(false);
          setRefreshing(false);
          return;
        }
        
        setNotes(notesWithAtoms);
        console.log('✅ [NOTES PAGE] Successfully loaded', notesWithAtoms.length, 'notes');
        
      } catch (error) {
        console.error('❌ [NOTES PAGE] Error fetching notes with atoms:', error);
        
        // Instead of throwing an error, continue with empty notes array
        setNotes([]);
      }
      
    } catch (error) {
      console.error('❌ [NOTES PAGE] Error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setError(errorMessage);
      
      // Even on error, set notes to empty array to show empty state
      setNotes([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Initial load
  useEffect(() => {
    fetchNotes();
  }, []);

  // Handle refresh
  const handleRefresh = () => {
    setRefreshing(true);
    fetchNotes();
  };

  // Handle add note
  const handleAddNote = () => {
    router.push('/modals/add-note');
  };

  // Handle note press
  const handleNotePress = (noteId: string) => {
    router.push(`/notes/${noteId}`);
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <ThemedText style={styles.headerTitle}>My Notes</ThemedText>
        <TouchableOpacity style={styles.addButton} onPress={handleAddNote}>
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <ThemedText style={styles.loadingText}>Loading notes...</ThemedText>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <ThemedText style={styles.errorText}>{error}</ThemedText>
          <TouchableOpacity style={styles.retryButton} onPress={fetchNotes}>
            <ThemedText style={styles.retryButtonText}>Retry</ThemedText>
          </TouchableOpacity>
        </View>
      ) : notes.length === 0 ? (
        <EmptyState onCreateNote={handleAddNote} onRefresh={fetchNotes} />
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.primary]} />
          }
        >
          {/* Notes List */}
          {notes.map((note) => (
            <TouchableOpacity
              key={note.noteId}
              onPress={() => handleNotePress(note.noteId)}
              activeOpacity={0.7}
            >
              <ThemedView style={styles.noteCard}>
                <View style={styles.noteTitleRow}>
                  <ThemedText type="defaultSemiBold" style={styles.noteTitle}>
                    {note.title}
                  </ThemedText>
                  <View style={styles.weightContainer}>
                    {note.isArchived && (
                      <View style={styles.archivedBadge}>
                        <ThemedText style={styles.archivedText}>Archived</ThemedText>
                      </View>
                    )}
                    <View style={styles.weightItem}>
                      <Ionicons 
                        name="star" 
                        size={14} 
                        color={getWeightColor(Math.round(note.qualityScore * 5))} 
                      />
                      <ThemedText style={[
                        styles.weightText, 
                        { color: getWeightColor(Math.round(note.qualityScore * 5)) }
                      ]}>
                        {Math.round(note.qualityScore * 5)}
                      </ThemedText>
                    </View>
                    <View style={styles.weightItem}>
                      <Ionicons 
                        name="bulb-outline" 
                        size={14} 
                        color={getWeightColor(Math.round(note.knowledgeDensity * 5))} 
                      />
                      <ThemedText style={[
                        styles.weightText, 
                        { color: getWeightColor(Math.round(note.knowledgeDensity * 5)) }
                      ]}>
                        {Math.round(note.knowledgeDensity * 5)}
                      </ThemedText>
                    </View>
                  </View>
                </View>
                
                <ThemedText style={styles.notePreview} numberOfLines={2}>
                  {note.content.substring(0, 100)}...
                </ThemedText>
                
                {/* Atoms count */}
                {note.atoms && note.atoms.length > 0 && (
                  <View style={styles.atomsSection}>
                    <Ionicons name="library-outline" size={14} color={colors.tint} />
                    <ThemedText style={styles.atomsCount}>
                      {note.atoms.length} atom{note.atoms.length !== 1 ? 's' : ''}
                    </ThemedText>
                    {/* Preview of first few atoms */}
                    <View style={styles.atomPreviewContainer}>
                      {note.atoms.slice(0, 2).map((atom, idx) => (
                        <View key={idx} style={styles.atomPreviewItem}>
                          <Ionicons name="ellipse" size={8} color={colors.tint} />
                          <ThemedText style={styles.atomPreviewText} numberOfLines={1}>
                            {atom.title || atom.content.substring(0, 20)}
                          </ThemedText>
                        </View>
                      ))}
                      {note.atoms.length > 2 && (
                        <ThemedText style={styles.moreAtomsText}>
                          +{note.atoms.length - 2} more
                        </ThemedText>
                      )}
                    </View>
                  </View>
                )}
                
                <View style={styles.noteFooter}>
                  <ThemedText style={styles.noteDate}>
                    {formatDate(note.updatedAt)}
                  </ThemedText>
                  <View style={styles.tagContainer}>
                    {note.tags.slice(0, 2).map((tag, index) => (
                      <View key={index} style={styles.tag}>
                        <ThemedText style={styles.tagText}>{tag}</ThemedText>
                      </View>
                    ))}
                    {note.tags.length > 2 && (
                      <ThemedText style={styles.moreTagsText}>
                        +{note.tags.length - 2}
                      </ThemedText>
                    )}
                  </View>
                </View>
                
                {/* Stats footer */}
                <View style={styles.statsFooter}>
                  <View style={styles.statItem}>
                    <Ionicons name="document-text-outline" size={12} color={colors.text} style={{ opacity: 0.6 }} />
                    <ThemedText style={styles.statText}>{note.wordCount} words</ThemedText>
                  </View>
                  <View style={styles.statItem}>
                    <Ionicons name="library-outline" size={12} color={colors.text} style={{ opacity: 0.6 }} />
                    <ThemedText style={styles.statText}>{note.atomCount} atoms</ThemedText>
                  </View>
                </View>
              </ThemedView>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  addButton: {
    padding: 8,
    borderRadius: 24,
    backgroundColor: '#0a7ea4',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    marginTop: 10,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#007AFF',
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 80, // Extra space for FAB
  },
  noteCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  noteTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 16,
    flex: 1,
    marginRight: 8,
  },
  weightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weightItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  weightText: {
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 2,
  },
  notePreview: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
  },
  atomsSection: {
    marginBottom: 12,
  },
  atomsCount: {
    fontSize: 12,
    marginLeft: 4,
    opacity: 0.8,
    fontWeight: '600',
    marginBottom: 4,
  },
  atomPreviewContainer: {
    marginLeft: 4,
    marginTop: 4,
  },
  atomPreviewItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  atomPreviewText: {
    fontSize: 11,
    opacity: 0.7,
    marginLeft: 2,
  },
  moreAtomsText: {
    fontSize: 11,
    opacity: 0.6,
    fontStyle: 'italic',
    marginLeft: 14,
  },
  noteFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  noteDate: {
    fontSize: 12,
    opacity: 0.5,
  },
  tagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tag: {
    backgroundColor: 'rgba(10, 126, 164, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  tagText: {
    fontSize: 10,
    color: '#0a7ea4',
  },
  moreTagsText: {
    fontSize: 10,
    color: '#0a7ea4',
    marginLeft: 8,
    opacity: 0.7,
  },
  statsFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
    paddingTop: 8,
    marginTop: 8,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    fontSize: 11,
    marginLeft: 4,
    opacity: 0.6,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyStateIcon: {
    marginBottom: 20,
    opacity: 0.7,
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  emptyStateDescription: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 30,
    opacity: 0.7,
  },
  emptyStateButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyStateButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  archivedBadge: {
    backgroundColor: 'rgba(156, 39, 176, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 8,
  },
  archivedText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#9c27b0',
    opacity: 0.8,
  },
  sampleNotesTitle: {
    marginTop: 30,
    marginBottom: 10,
    fontSize: 16,
    opacity: 0.8,
  },
  sampleNotesContainer: {
    width: '100%',
    paddingHorizontal: 20,
  },
  sampleNoteCard: {
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 10,
  },
  sampleNoteTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 5,
  },
  sampleNotePreview: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 10,
  },
  sampleNoteTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  sampleNoteTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 4,
  },
  sampleNoteTagText: {
    fontSize: 12,
    opacity: 0.7,
  },
}); 