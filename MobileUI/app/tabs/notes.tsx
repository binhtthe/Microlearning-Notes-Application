import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { notesService, Note, Atom } from '@/src/api/notesService';

interface NoteWithAtoms extends Note {
  atoms: Atom[];
}

export default function NotesScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  // State management
  const [notes, setNotes] = useState<NoteWithAtoms[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMorePages, setHasMorePages] = useState(true);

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

  // Fetch notes with atoms
  const fetchNotes = async (page: number = 1, append: boolean = false) => {
    try {
      const response = await notesService.getAllNotes(page, 20, false);
      
      if (response.data?.success && response.data.data) {
        const notesData = response.data.data.notes;
        
        // Fetch atoms for each note
        const notesWithAtoms = await Promise.all(
          notesData.map(async (note) => {
            try {
              const atomsResponse = await notesService.getAtomsByNoteId(note.noteId);
              return {
                ...note,
                atoms: atomsResponse.data?.success ? atomsResponse.data.data : []
              };
            } catch (error) {
              console.warn(`Failed to fetch atoms for note ${note.noteId}:`, error);
              return {
                ...note,
                atoms: []
              };
            }
          })
        );

        if (append) {
          setNotes(prevNotes => [...prevNotes, ...notesWithAtoms]);
        } else {
          setNotes(notesWithAtoms);
        }
        
        setHasMorePages(response.data.data.page < response.data.data.totalPages);
        setCurrentPage(response.data.data.page);
      }
    } catch (error) {
      console.error('Error fetching notes:', error);
      Alert.alert('Error', 'Failed to load notes. Please try again.');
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
    setCurrentPage(1);
    fetchNotes(1, false);
  };

  // Handle add note
  const handleAddNote = () => {
    router.push('/modals/add-note');
  };

  // Handle note press
  const handleNotePress = (noteId: string) => {
    router.push(`/notes/${noteId}`);
  };

  if (loading && notes.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <ThemedText>Loading notes...</ThemedText>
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
          <ThemedText style={styles.emptyStateText}>No notes yet</ThemedText>
          <ThemedText style={styles.emptyStateSubtext}>
            Tap the + button to create your first note
          </ThemedText>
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
              {note.atoms.length > 0 && (
                <View style={styles.atomsSection}>
                  <Ionicons name="library-outline" size={14} color={colors.tint} />
                  <ThemedText style={styles.atomsCount}>
                    {note.atoms.length} atom{note.atoms.length !== 1 ? 's' : ''}
                  </ThemedText>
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
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  atomsCount: {
    fontSize: 12,
    marginLeft: 4,
    opacity: 0.8,
    fontStyle: 'italic',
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
}); 