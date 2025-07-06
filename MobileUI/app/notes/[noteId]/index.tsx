import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, TouchableOpacity, Dimensions, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { notesService, Note } from '@/src/services/api/notesService';
import { Ionicons } from '@expo/vector-icons';
import { currentColors, Shadows } from '@/src/constants';

export default function NoteDetailPage() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const [note, setNote] = useState<Note | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const insets = useSafeAreaInsets();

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

  // Handle archive/unarchive note
  const handleArchiveNote = async () => {
    if (!note || !noteId) return;
    
    try {
      setIsArchiving(true);
      const willArchive = !note.isArchived;
      
      const response = await notesService.archiveNote(noteId, willArchive);
      
      if (response.error) {
        Alert.alert("Error", `Failed to ${willArchive ? 'archive' : 'unarchive'} note. Please try again.`);
        return;
      }
      
      // Update local state
      setNote(prev => prev ? { ...prev, isArchived: willArchive } : null);
      
      Alert.alert(
        "Success", 
        `Note ${willArchive ? 'archived' : 'unarchived'} successfully`
      );
      
    } catch (error) {
      console.error('Error archiving note:', error);
      Alert.alert("Error", "An unexpected error occurred. Please try again.");
    } finally {
      setIsArchiving(false);
    }
  };

  // Handle delete note
  const handleDeleteNote = async () => {
    if (!note || !noteId) return;
    
    Alert.alert(
      "Delete Note",
      `Are you sure you want to delete "${note.title}"? It will be moved to trash.`,
      [
        {
          text: "Cancel",
          style: "cancel"
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setIsDeleting(true);
              
              const success = await notesService.softDeleteNote(noteId, note.userId);
              
              if (!success) {
                Alert.alert("Error", "Failed to delete note. Please try again.");
                return;
              }
              
              Alert.alert(
                "Note Deleted", 
                "The note has been moved to trash.",
                [
                  {
                    text: "OK",
                    onPress: () => router.back()
                  }
                ]
              );
              
            } catch (error) {
              console.error('Error deleting note:', error);
              Alert.alert("Error", "An unexpected error occurred. Please try again.");
            } finally {
              setIsDeleting(false);
            }
          }
        }
      ]
    );
  };

  useEffect(() => {
    const fetchNote = async () => {
      if (!noteId) {
        setError('Note ID is missing.');
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const response = await notesService.getNoteById(noteId);
        if (response.error || !response.data?.success || !response.data.data) {
          setError(response.data?.message || 'Note not found.');
          setNote(null);
        } else {
          setNote(response.data.data);
        }
      } catch (e) {
        setError('Failed to load note.');
        setNote(null);
      } finally {
        setIsLoading(false);
      }
    };
    fetchNote();
  }, [noteId]);

  if (isLoading) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={24} color={currentColors.text} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Note Details</ThemedText>
          <View style={styles.headerRight} />
        </View>
        
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={currentColors.primary} />
          <ThemedText style={styles.loadingText}>Loading note...</ThemedText>
        </View>
      </ThemedView>
    );
  }

  if (error) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={24} color={currentColors.text} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Error</ThemedText>
          <View style={styles.headerRight} />
        </View>
        
        <View style={styles.centered}>
          <View style={styles.errorIconContainer}>
            <Ionicons name="alert-circle-outline" size={64} color={currentColors.error} />
          </View>
          <ThemedText style={styles.errorTitle}>Oops! Something went wrong</ThemedText>
          <ThemedText style={styles.errorMessage}>{error}</ThemedText>
          <TouchableOpacity 
            style={styles.retryButton}
            onPress={() => router.back()}
          >
            <ThemedText style={styles.retryButtonText}>Go Back</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  if (!note) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={24} color={currentColors.text} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Not Found</ThemedText>
          <View style={styles.headerRight} />
        </View>
        
        <View style={styles.centered}>
          <View style={styles.notFoundIconContainer}>
            <Ionicons name="document-outline" size={64} color={currentColors.muted} />
          </View>
          <ThemedText style={styles.notFoundTitle}>Note not found</ThemedText>
          <ThemedText style={styles.notFoundMessage}>This note does not exist or has been deleted.</ThemedText>
          <TouchableOpacity 
            style={styles.retryButton}
            onPress={() => router.back()}
          >
            <ThemedText style={styles.retryButtonText}>Go Back</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={24} color={currentColors.text} />
        </TouchableOpacity>
        <ThemedText style={styles.headerTitle}>Note Details</ThemedText>
        <View style={styles.headerRight} />
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Title and Status */}
        <View style={styles.noteHeader}>
          <ThemedText style={styles.noteTitle}>{note.title}</ThemedText>
          <View style={styles.noteMetaRow}>
            <ThemedText style={styles.noteDateText}>
              Updated {formatDate(note.updatedAt)}
            </ThemedText>
            {note.isArchived && (
              <View style={styles.archivedBadge}>
                <Ionicons name="archive" size={12} color={currentColors.warning} />
                <ThemedText style={styles.archivedText}>Archived</ThemedText>
              </View>
            )}
          </View>
        </View>

        {/* Tags */}
        {note.tags && note.tags.length > 0 && (
          <View style={styles.tagsSection}>
            <View style={styles.tagsContainer}>
              {note.tags.map((tag, index) => (
                <View key={index} style={styles.tag}>
                  <ThemedText style={styles.tagText}>#{tag}</ThemedText>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionButtonsSection}>
          <TouchableOpacity 
            style={[styles.actionButton, styles.editButton]}
            onPress={() => router.push(`/notes/${noteId}/edit`)}
          >
            <Ionicons name="pencil" size={18} color={currentColors.primary} />
            <ThemedText style={[styles.actionButtonText, { color: currentColors.primary }]}>Edit</ThemedText>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[
              styles.actionButton, 
              styles.archiveButton,
              (isArchiving || isDeleting) && styles.disabledButton
            ]}
            onPress={handleArchiveNote}
            disabled={isArchiving || isDeleting}
          >
            {isArchiving ? (
              <ActivityIndicator size={16} color={currentColors.warning} />
            ) : (
              <Ionicons 
                name={note.isArchived ? "archive-outline" : "archive"} 
                size={18} 
                color={currentColors.warning} 
              />
            )}
            <ThemedText style={[styles.actionButtonText, { color: currentColors.warning }]}>
              {isArchiving ? 'Loading...' : (note.isArchived ? 'Unarchive' : 'Archive')}
            </ThemedText>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[
              styles.actionButton, 
              styles.deleteButton,
              (isArchiving || isDeleting) && styles.disabledButton
            ]}
            onPress={handleDeleteNote}
            disabled={isArchiving || isDeleting}
          >
            {isDeleting ? (
              <ActivityIndicator size={16} color={currentColors.error} />
            ) : (
              <Ionicons name="trash" size={18} color={currentColors.error} />
            )}
            <ThemedText style={[styles.actionButtonText, { color: currentColors.error }]}>
              {isDeleting ? 'Deleting...' : 'Delete'}
            </ThemedText>
          </TouchableOpacity>
        </View>

        {/* Content */}
        <ThemedView style={styles.contentSection}>
          <ThemedText style={styles.noteContent}>{note.content}</ThemedText>
        </ThemedView>

        {/* Quick Stats */}
        <View style={styles.quickStatsSection}>
          <View style={styles.quickStatItem}>
            <Ionicons name="book-outline" size={16} color={currentColors.muted} />
            <ThemedText style={styles.quickStatText}>{note.atomCount} atoms</ThemedText>
          </View>
          <View style={styles.quickStatItem}>
            <Ionicons name="text" size={16} color={currentColors.muted} />
            <ThemedText style={styles.quickStatText}>{note.wordCount} words</ThemedText>
          </View>
          <View style={styles.quickStatItem}>
            <Ionicons name="star" size={16} color={currentColors.muted} />
            <ThemedText style={styles.quickStatText}>
              Quality: {note.qualityScore?.toFixed(1) || 'N/A'}
            </ThemedText>
          </View>
          <View style={styles.quickStatItem}>
            <Ionicons name="analytics" size={16} color={currentColors.muted} />
            <ThemedText style={styles.quickStatText}>
              Density: {note.knowledgeDensity?.toFixed(1) || 'N/A'}
            </ThemedText>
          </View>
        </View>

        {/* Creation Info */}
        <View style={styles.infoSection}>
          <ThemedText style={styles.infoText}>
            Created {formatDate(note.createdAt)}
          </ThemedText>
        </View>
      </ScrollView>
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
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  backButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: `${currentColors.muted}10`,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 16,
  },
  headerRight: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    opacity: 0.7,
  },
  
  // Error States
  errorIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: `${currentColors.error}10`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 16,
    opacity: 0.7,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  notFoundIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: `${currentColors.muted}10`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  notFoundTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  notFoundMessage: {
    fontSize: 16,
    opacity: 0.7,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: currentColors.primary,
    borderRadius: 12,
    ...Shadows.sm,
  },
  retryButtonText: {
    color: currentColors.card,
    fontWeight: '600',
    fontSize: 16,
  },

  // Note Header
  noteHeader: {
    marginBottom: 20,
  },
  noteTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    lineHeight: 28,
    marginBottom: 8,
  },
  noteMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  noteDateText: {
    fontSize: 14,
    opacity: 0.6,
  },
  archivedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${currentColors.warning}15`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  archivedText: {
    fontSize: 11,
    fontWeight: '600',
    color: currentColors.warning,
    marginLeft: 4,
  },

  // Tags Section
  tagsSection: {
    marginBottom: 20,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: `${currentColors.primary}15`,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: `${currentColors.primary}25`,
  },
  tagText: {
    fontSize: 13,
    fontWeight: '500',
    color: currentColors.primary,
  },

  // Action Buttons
  actionButtonsSection: {
    flexDirection: 'row',
    marginBottom: 24,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: currentColors.border,
    backgroundColor: currentColors.card,
    gap: 6,
  },
  editButton: {
    borderColor: `${currentColors.primary}30`,
    backgroundColor: `${currentColors.primary}08`,
  },
  archiveButton: {
    borderColor: `${currentColors.warning}30`,
    backgroundColor: `${currentColors.warning}08`,
  },
  deleteButton: {
    borderColor: `${currentColors.error}30`,
    backgroundColor: `${currentColors.error}08`,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.text,
  },
  disabledButton: {
    opacity: 0.5,
  },

  // Content Section
  contentSection: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    ...Shadows.sm,
  },
  noteContent: {
    fontSize: 16,
    lineHeight: 24,
    opacity: 0.85,
  },

  // Quick Stats
  quickStatsSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 12,
  },
  quickStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${currentColors.muted}08`,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
    minWidth: '48%',
  },
  quickStatText: {
    fontSize: 13,
    opacity: 0.7,
    fontWeight: '500',
  },

  // Info Section
  infoSection: {
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: `${currentColors.border}30`,
  },
  infoText: {
    fontSize: 13,
    opacity: 0.5,
    textAlign: 'center',
    fontStyle: 'italic',
  },
}); 