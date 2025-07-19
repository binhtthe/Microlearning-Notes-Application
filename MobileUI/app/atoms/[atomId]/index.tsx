import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, TouchableOpacity, Dimensions, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { atomService, UIAtom } from '@/src/services/api/atomService';
import { notesService, Note } from '@/src/services/api/notesService';
import { Ionicons } from '@expo/vector-icons';
import { currentColors, Shadows } from '@/src/constants';
import { useAtomSourceNote } from '@/src/hooks/atoms/useAtomSourceNote';

export default function AtomDetailPage() {
  const { atomId } = useLocalSearchParams<{ atomId: string }>();
  const [atom, setAtom] = useState<UIAtom | null>(null);
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const insets = useSafeAreaInsets();

  // Get source note title
  const { noteTitle: sourceNoteTitle, isLoading: isLoadingNote } = useAtomSourceNote(atom?.noteId);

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

  // Get the most recent activity time
  const getLatestActivityTime = (createdAt: string, updatedAt: string) => {
    const createdDate = new Date(createdAt);
    const updatedDate = new Date(updatedAt);
    
    if (updatedDate > createdDate) {
      return { time: updatedAt, isUpdate: true };
    }
    return { time: createdAt, isUpdate: false };
  };

  // Convert 1-5 scale to percentage
  const convertScoreToPercentage = (score: number) => {
    // Ensure score is between 1 and 5
    const normalizedScore = Math.max(1, Math.min(5, score));
    // Convert to percentage (1->0%, 5->100%)
    return Math.round(((normalizedScore - 1) / 4) * 100);
  };

  useEffect(() => {
    const fetchAtom = async () => {
      if (!atomId) {
        setError('Atom ID is missing.');
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const response = await atomService.getAtomById(atomId);
        if (response.error) {
          setError(response.error.message);
          setAtom(null);
        } else if (!response.data) {
          setError('Atom not found.');
          setAtom(null);
        } else {
          setAtom(response.data);
          
          // Fetch note title if atom has noteId
          if (response.data.noteId) {
            try {
              const noteResponse = await notesService.getNoteById(response.data.noteId);
              if (noteResponse.data?.data) {
                const note = noteResponse.data.data as Note;
                setNoteTitle(note.title);
              }
            } catch (error) {
              console.error('Failed to fetch note title:', error);
              setNoteTitle('Untitled Note');
            }
          }
        }
      } catch (e) {
        setError('Failed to load atom.');
        setAtom(null);
      } finally {
        setIsLoading(false);
      }
    };
    fetchAtom();
  }, [atomId]);

  // Handle archive/unarchive atom
  const handleArchiveAtom = async () => {
    if (!atom || !atomId) return;
    
    try {
      setIsArchiving(true);
      const willArchive = !atom.isArchived;
      
      const response = await atomService.archiveAtom(atomId, willArchive);
      
      if (response.error) {
        Alert.alert("Error", response.error.message);
        return;
      }
      
      // Update local state
      setAtom(prev => prev ? { ...prev, isArchived: willArchive } : null);
      
      Alert.alert(
        "Success", 
        `Atom ${willArchive ? 'archived' : 'unarchived'} successfully`
      );
      
    } catch (error) {
      console.error('Error archiving atom:', error);
      Alert.alert("Error", "An unexpected error occurred. Please try again.");
    } finally {
      setIsArchiving(false);
    }
  };

  // Handle delete atom
  const handleDeleteAtom = async () => {
    if (!atom || !atomId) return;
    
    Alert.alert(
      "Delete Atom",
      `Are you sure you want to delete this atom? It will be moved to trash.`,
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
              
              const response = await atomService.deleteAtom(atomId);
              
              if (response.error) {
                Alert.alert("Error", response.error.message);
                return;
              }
              
              Alert.alert(
                "Atom Deleted", 
                "The atom has been moved to trash.",
                [
                  {
                    text: "OK",
                    onPress: () => router.back()
                  }
                ]
              );
              
            } catch (error) {
              console.error('Error deleting atom:', error);
              Alert.alert("Error", "An unexpected error occurred. Please try again.");
            } finally {
              setIsDeleting(false);
            }
          }
        }
      ]
    );
  };

  if (isLoading) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={24} color={currentColors.text} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Atom Details</ThemedText>
          <View style={styles.headerRight} />
        </View>
        
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={currentColors.primary} />
          <ThemedText style={styles.loadingText}>Loading atom...</ThemedText>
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
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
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

  if (!atom) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={24} color={currentColors.text} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Not Found</ThemedText>
          <View style={styles.headerRight} />
        </View>
        
        <View style={styles.centered}>
          <View style={styles.notFoundIconContainer}>
            <Ionicons name="cube-outline" size={64} color={currentColors.muted} />
          </View>
          <ThemedText style={styles.notFoundTitle}>Atom not found</ThemedText>
          <ThemedText style={styles.notFoundMessage}>This atom does not exist or has been deleted.</ThemedText>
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
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={24} color={currentColors.text} />
        </TouchableOpacity>
        <ThemedText style={styles.headerTitle}>Atom Details</ThemedText>
        <View style={styles.headerRight} />
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Title and Status */}
        <View style={styles.atomHeader}>
          <ThemedText style={styles.atomTitle}>{atom.title}</ThemedText>
          <View style={styles.atomMetaRow}>
            <ThemedText style={styles.atomDateText}>
              {getLatestActivityTime(atom.createdAt, atom.updatedAt).isUpdate 
                ? `Updated ${formatDate(atom.updatedAt)}`
                : `Created ${formatDate(atom.createdAt)}`
              }
            </ThemedText>
            <View style={styles.statsContainer}>
              {/* <View style={styles.statItem}>
                <Ionicons name="cube" size={14} color={currentColors.muted} />
                <ThemedText style={styles.statText}>{atom.type}</ThemedText>
              </View> */}
              {atom.isArchived && (
                <View style={styles.archivedBadge}>
                  <Ionicons name="archive" size={12} color={currentColors.warning} />
                  <ThemedText style={styles.archivedText}>Archived</ThemedText>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Tags */}
        {atom.tags && atom.tags.length > 0 && (
          <View style={styles.tagsSection}>
            <View style={styles.tagsContainer}>
              {atom.tags.map((tag, index) => (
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
            onPress={() => router.push(`/atoms/${atomId}/edit`)}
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
            onPress={handleArchiveAtom}
            disabled={isArchiving || isDeleting}
          >
            {isArchiving ? (
              <ActivityIndicator size={16} color={currentColors.warning} />
            ) : (
              <Ionicons 
                name={atom.isArchived ? "archive-outline" : "archive"} 
                size={18} 
                color={currentColors.warning} 
              />
            )}
            <ThemedText style={[styles.actionButtonText, { color: currentColors.warning }]}>
              {isArchiving ? 'Loading...' : (atom.isArchived ? 'Unarchive' : 'Archive')}
            </ThemedText>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[
              styles.actionButton, 
              styles.deleteButton,
              (isArchiving || isDeleting) && styles.disabledButton
            ]}
            onPress={handleDeleteAtom}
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
          <ThemedText style={styles.atomContent}>{atom.content}</ThemedText>
        </ThemedView>

        {/* Additional Information */}
        <ThemedView style={styles.statsSection}>
          <View style={styles.statRow}>
            <View style={styles.statBox}>
              <Ionicons name="star" size={20} color={currentColors.warning} />
              <ThemedText style={styles.statLabel}>Importance</ThemedText>
              <ThemedText style={styles.statValue}>
                {atom.importanceScore.toFixed(1)}/5.0
              </ThemedText>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { 
                  width: `${convertScoreToPercentage(atom.importanceScore)}%`,
                  backgroundColor: currentColors.warning
                }]} />
              </View>
            </View>
            <View style={styles.statBox}>
              <Ionicons name="bug" size={20} color={currentColors.error} />
              <ThemedText style={styles.statLabel}>Difficulty</ThemedText>
              <ThemedText style={styles.statValue}>
                {atom.difficultyScore.toFixed(1)}/5.0
              </ThemedText>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { 
                  width: `${convertScoreToPercentage(atom.difficultyScore)}%`,
                  backgroundColor: currentColors.error
                }]} />
              </View>
            </View>
          </View>
        </ThemedView>

        {/* Source Note */}
        <View style={styles.sourceSection}>
          <ThemedText style={styles.sourceLabel}>Source Note</ThemedText>
          {atom.noteId && atom.noteTitle && atom.noteTitle !== 'No Source Note' ? (
            <TouchableOpacity 
              style={styles.sourceNoteButton}
              onPress={() => router.push(`/notes/${atom.noteId}`)}
            >
              <Ionicons name="document-text" size={16} color={currentColors.primary} />
              <ThemedText style={styles.sourceNoteText}>
                {atom.noteTitle}
              </ThemedText>
              <Ionicons name="chevron-forward" size={16} color={currentColors.primary} />
            </TouchableOpacity>
          ) : (
            <View style={[styles.sourceNoteButton, styles.disabledSourceNote]}>
              <Ionicons name="document-text" size={16} color={currentColors.muted} />
              <ThemedText style={[styles.sourceNoteText, styles.disabledSourceNoteText]}>
                No Source Note
              </ThemedText>
            </View>
          )}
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: currentColors.card,
  },
  backButton: {
    padding: 4,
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

  // Atom Header
  atomHeader: {
    marginBottom: 20,
  },
  atomTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    lineHeight: 28,
    marginBottom: 8,
  },
  atomMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  atomDateText: {
    fontSize: 14,
    opacity: 0.6,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 13,
    opacity: 0.7,
    fontWeight: '500',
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
  atomContent: {
    fontSize: 16,
    lineHeight: 24,
    opacity: 0.85,
  },

  // Stats Section
  statsSection: {
    marginBottom: 20,
  },
  statRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: currentColors.card,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    ...Shadows.sm,
  },
  statLabel: {
    fontSize: 14,
    opacity: 0.7,
    marginTop: 8,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
  },
  progressBar: {
    width: '100%',
    height: 4,
    backgroundColor: `${currentColors.border}40`,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },

  // Source Section
  sourceSection: {
    marginBottom: 20,
  },
  sourceLabel: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
  },
  sourceNoteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${currentColors.primary}08`,
    borderWidth: 1,
    borderColor: `${currentColors.primary}30`,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  sourceNoteText: {
    flex: 1,
    fontSize: 14,
    color: currentColors.primary,
    fontWeight: '500',
  },
  disabledSourceNote: {
    backgroundColor: `${currentColors.muted}08`,
    borderColor: `${currentColors.muted}30`,
  },
  disabledSourceNoteText: {
    color: currentColors.muted,
  },
}); 