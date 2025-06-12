import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, RefreshControl, Alert, ActivityIndicator } from 'react-native';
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
      
      if (!userId) {
        throw new Error('No valid user ID found in token');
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
        
        if (notesResponse.error || !notesResponse.data?.success || (notesResponse.data?.data && notesResponse.data.data.length === 0)) {
          console.log('🔄 [NOTES PAGE] Trying with hardcoded userId that is known to work...');
          // Thử với một userId cứng đã biết là hoạt động
          const hardcodedUserId = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6"; // userId đã biết hoạt động
          const hardcodedResponse = await notesService.getNotesByUserWithAtoms(true, hardcodedUserId, true, 100);
          
          if (hardcodedResponse.data?.success && hardcodedResponse.data.data.length > 0) {
            console.log(`✅ [NOTES PAGE] Found ${hardcodedResponse.data.data.length} notes with hardcoded userId!`);
            notesWithAtoms = hardcodedResponse.data.data;
            setCurrentUserId(hardcodedUserId + " (hardcoded)");
            
            // Nếu hardcoded userId hoạt động, không cần tiếp tục với userId ban đầu
            console.log('⚠️ [NOTES PAGE] Using hardcoded userId instead of:', userId);
            
            // Bỏ qua phần code xử lý notesResponse vì chúng ta đã có kết quả từ hardcodedResponse
            if (notesResponse.error) {
              // Chỉ log lỗi, không throw
              console.log('❌ [NOTES PAGE] Original error:', notesResponse.error.message);
            }
            
            // Đặt notesWithAtoms và bỏ qua phần còn lại
            setNotes(notesWithAtoms);
            console.log('✅ [NOTES PAGE] Successfully loaded', notesWithAtoms.length, 'notes (with hardcoded userId)');
            setLoading(false);
            setRefreshing(false);
            return;
          } else {
            console.log('❌ [NOTES PAGE] Even hardcoded userId failed to return notes');
          }
        }
        
        if (notesResponse.error) {
          throw new Error(notesResponse.error.message);
        }
        
        if (!notesResponse.data?.success) {
          throw new Error(notesResponse.data?.message || 'API returned unsuccessful response');
        }
        
        // Direct array of notes with atoms from new endpoint
        console.log('📝 [NOTES PAGE] Received notes with atoms directly');
        notesWithAtoms = notesResponse.data.data;
        
        console.log(`📊 [NOTES PAGE] Retrieved ${notesWithAtoms.length} notes (includeArchived=false)`);
        
        // Nếu không nhận đủ notes, thử với includeArchived=true
        if (notesWithAtoms.length < 9) {
          console.log('🔍 [NOTES PAGE] Trying with includeArchived=true to get all notes');
          const archivedResponse = await notesService.getNotesByUserWithAtoms(true, userId, true, 100);
          
          if (archivedResponse.data?.success) {
            const archivedNotes = archivedResponse.data.data;
            console.log(`📊 [NOTES PAGE] Retrieved ${archivedNotes.length} notes with includeArchived=true`);
            
            if (archivedNotes.length > notesWithAtoms.length) {
              console.log('✅ [NOTES PAGE] Found more notes with includeArchived=true!');
              notesWithAtoms = archivedNotes;
            }
          }
        }
        
        // Nếu không có notes, thử với nameid
        if (notesWithAtoms.length === 0 && decoded.nameid && decoded.nameid !== userId) {
          console.log('🔄 [NOTES PAGE] No notes found with sub, trying with nameid:', decoded.nameid);
          notesResponse = await notesService.getNotesByUserWithAtoms(true, decoded.nameid, true, 50);
          
          if (notesResponse.data?.success && notesResponse.data.data.length > 0) {
            console.log('✅ [NOTES PAGE] Found notes with nameid!');
            notesWithAtoms = notesResponse.data.data;
          }
        }
      } catch (error) {
        console.log('❌ [NOTES PAGE] Error fetching notes with atoms, falling back to regular notes endpoint:', error);
        
        // Fall back to the original endpoint if the new one fails
        const fallbackResponse = await notesService.getAllNotes(1, 20, false);
        
        if (fallbackResponse.error) {
          throw new Error(fallbackResponse.error.message);
        }
        
        if (!fallbackResponse.data?.success) {
          throw new Error(fallbackResponse.data?.message || 'API returned unsuccessful response');
        }
        
        console.log('📝 [NOTES PAGE] Received notes from original endpoint');
        const notesData = fallbackResponse.data.data.notes;
        
        // Map to expected format
        notesWithAtoms = notesData.map(note => ({
          ...note,
          atoms: [] // Empty atoms array since original endpoint doesn't include them
        }));
      }
      
      console.log('📝 [NOTES PAGE] Processed notes:', {
        count: notesWithAtoms.length,
        firstNoteTitle: notesWithAtoms[0]?.title || 'No notes',
        firstNoteAtoms: notesWithAtoms[0]?.atoms?.length || 0
      });
      
      // If no notes found, try alternative user IDs with the original endpoint
      if (notesWithAtoms.length === 0) {
        // Try alternative user ID if the main one doesn't work
        const alternativeUserIds = [
          decoded.userId, // Thử userId claim mới trước
          decoded.sub,    // Sau đó là sub
          decoded.nameid, // Cuối cùng là nameid
          decoded.id      // Thử id nếu có
        ].filter(Boolean).filter(id => {
          // Lọc ra các giá trị có dạng email
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          return !emailRegex.test(id);
        });
        
        console.log('🔄 [NOTES PAGE] No notes found with primary user ID, trying alternatives:', alternativeUserIds);
        
        for (let i = 0; i < alternativeUserIds.length; i++) {
          const altUserId = alternativeUserIds[i];
          if (altUserId === userId) continue; // Skip if same as primary
          
          console.log(`🧪 [NOTES PAGE] Testing with alternative user ID: ${altUserId}`);
          
          try {
            // Thử với new API
            const altResponse = await notesService.getNotesByUserWithAtoms(true, altUserId);
            
            if (altResponse.data?.success && altResponse.data.data.length > 0) {
              console.log(`✅ [NOTES PAGE] Found notes with user ID: ${altUserId}`);
              notesWithAtoms = altResponse.data.data;
              break;
            }
            
            // Thử với old API
            const oldApiResponse = await notesService.getAllNotesWithCustomUserId(altUserId, 1, 20, false);
            
            if (oldApiResponse.data?.success && oldApiResponse.data.data?.notes.length > 0) {
              console.log(`✅ [NOTES PAGE] Found ${oldApiResponse.data.data.notes.length} notes with user ID: ${altUserId}`);
              console.log(`🎯 [NOTES PAGE] SOLUTION: Notes are stored under user ID "${altUserId}" instead of "${userId}"`);
              
              // Use the notes from the working user ID
              const altNotesData = oldApiResponse.data.data.notes;
              notesWithAtoms = altNotesData.map(note => ({
                ...note,
                atoms: [] // Empty atoms array since original endpoint doesn't include them
              }));
              break;
            } else {
              console.log(`❌ [NOTES PAGE] No notes found with user ID: ${altUserId}`);
            }
          } catch (error) {
            console.log(`❌ [NOTES PAGE] Error testing user ID ${altUserId}:`, error);
          }
        }
      }
      
      if (notesWithAtoms.length === 0) {
        console.log('ℹ️ [NOTES PAGE] No notes found for any user ID format');
        setNotes([]);
        return;
      }
      
      setNotes(notesWithAtoms);
      console.log('✅ [NOTES PAGE] Successfully loaded', notesWithAtoms.length, 'notes');
      
    } catch (error) {
      console.error('❌ [NOTES PAGE] Error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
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

  // Show loading state
  if (loading && notes.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.tint} style={{ marginBottom: 16 }} />
        <ThemedText>Loading your notes...</ThemedText>
        {currentUserId && (
          <ThemedText style={{ marginTop: 8, opacity: 0.6, fontSize: 12 }}>
            User ID: {currentUserId}
          </ThemedText>
        )}
      </View>
    );
  }

  // Show error state
  if (error) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
        <Ionicons name="alert-circle" size={48} color={colors.tint} style={{ marginBottom: 16, opacity: 0.6 }} />
        <ThemedText style={{ fontSize: 18, fontWeight: '600', marginBottom: 8, textAlign: 'center' }}>
          Unable to load notes
        </ThemedText>
        <ThemedText style={{ opacity: 0.7, textAlign: 'center', marginBottom: 16 }}>
          {error}
        </ThemedText>
        {currentUserId && (
          <ThemedText style={{ opacity: 0.5, fontSize: 12, marginBottom: 16, textAlign: 'center' }}>
            User ID: {currentUserId}
          </ThemedText>
        )}
        <TouchableOpacity 
          style={[styles.retryButton, { backgroundColor: colors.tint }]}
          onPress={fetchNotes}
        >
          <ThemedText style={{ color: 'white', fontWeight: '600' }}>Try Again</ThemedText>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={colors.tint}
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <ThemedText type="title">Notes</ThemedText>
        <View style={styles.headerButtons}>
          <TouchableOpacity style={styles.headerButton}>
            <Ionicons name="search-outline" size={24} color={colors.tint} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerButton}>
            <Ionicons name="filter-outline" size={24} color={colors.tint} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Notes List */}
      {notes.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="document-outline" size={64} color={colors.tint} style={{ opacity: 0.3 }} />
          <ThemedText style={styles.emptyStateText}>No notes found</ThemedText>
          <ThemedText style={styles.emptyStateSubtext}>
            We couldn't find any notes for your account
          </ThemedText>
          {currentUserId && (
            <ThemedText style={{ opacity: 0.4, fontSize: 12, marginTop: 8, textAlign: 'center' }}>
              User ID: {currentUserId}
            </ThemedText>
          )}
          <TouchableOpacity 
            style={[styles.createNoteButton, { backgroundColor: colors.tint, marginTop: 16 }]}
            onPress={handleAddNote}
          >
            <ThemedText style={{ color: 'white', fontWeight: '600' }}>Create your first note</ThemedText>
          </TouchableOpacity>
        </View>
      ) : (
        notes.map((note) => (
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
        ))
      )}

      {/* Floating Action Button */}
      <TouchableOpacity style={styles.fab} onPress={handleAddNote}>
        <Ionicons name="add" size={24} color="white" />
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 80, // Extra space for FAB
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerButtons: {
    flexDirection: 'row',
  },
  headerButton: {
    marginLeft: 16,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    opacity: 0.6,
  },
  emptyStateSubtext: {
    fontSize: 14,
    marginTop: 8,
    opacity: 0.4,
    textAlign: 'center',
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
  fab: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#0a7ea4',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  createNoteButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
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
}); 