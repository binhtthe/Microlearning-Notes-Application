import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Text,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme, useThemeColor } from '@/src/hooks';
import { notesService, Note } from '@/src/services/api/notesService';
import { useMindmap } from '@/src/hooks/useMindmap';
import * as mindmapService from '@/src/services/api/mindmapService';
import { MindmapModal } from '@/src/components/modals/MindmapModal';
import { useToastContext } from '@/src/contexts/ToastContext';
import { MindmapNode } from '@/src/types/mindmap';

const { width } = Dimensions.get('window');

// Interface for note with mindmap status
interface NoteWithMindmap extends Note {
  hasMindmap: boolean;
  mindmapNodes: MindmapNode[];
  isLoadingMindmap: boolean;
}

// NoteCard component props
interface NoteCardProps {
  note: NoteWithMindmap;
  onGenerateMindmap: (note: NoteWithMindmap) => void;
  onMindmapTap: (note: NoteWithMindmap) => void;
  textColor: string;
  cardBackground: string;
  borderColor: string;
  tintColor: string;
}

// Individual note card component
function NoteCard({
  note,
  onGenerateMindmap,
  onMindmapTap,
  textColor,
  cardBackground,
  borderColor,
  tintColor,
}: NoteCardProps) {
  // Render mindmap thumbnail for notes with mindmaps
  const renderMindmapThumbnail = () => {
    if (!note.hasMindmap || note.mindmapNodes.length === 0) {
      return null;
    }

    // Simple tree visualization for thumbnail
    const rootNodes = note.mindmapNodes.filter(node => !node.parentNodeId);
    const getChildren = (parentId: string) =>
      note.mindmapNodes.filter(node => node.parentNodeId === parentId);

    return (
      <View style={styles.mindmapThumbnail}>
        {rootNodes.slice(0, 1).map(rootNode => {
          const children = getChildren(rootNode.nodeId);
          return (
            <View key={rootNode.nodeId} style={styles.thumbnailContainer}>
              {/* Root node */}
              <View style={[styles.thumbnailNode, styles.thumbnailRootNode]}>
                <Text style={styles.thumbnailNodeText} numberOfLines={1}>
                  {rootNode.title}
                </Text>
              </View>

              {/* Children nodes */}
              {children.slice(0, 3).map((child, index) => (
                <View
                  key={child.nodeId}
                  style={[
                    styles.thumbnailNode,
                    styles.thumbnailChildNode,
                    { top: 30 + (index * 25), left: 10 + (index * 15) }
                  ]}
                >
                  <Text style={styles.thumbnailChildText} numberOfLines={1}>
                    {child.title}
                  </Text>
                </View>
              ))}

              {/* Show more indicator */}
              {children.length > 3 && (
                <View style={[styles.thumbnailNode, styles.thumbnailMoreNode]}>
                  <Text style={styles.thumbnailMoreText}>
                    +{children.length - 3}
                  </Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <View style={[styles.noteCard, { backgroundColor: cardBackground, borderColor }]}>
      {/* Note Title */}
      <Text style={[styles.noteTitle, { color: textColor }]} numberOfLines={2}>
        {note.title}
      </Text>

      {/* Mindmap Area */}
      <View style={styles.mindmapArea}>
        {note.isLoadingMindmap ? (
          // Loading state
          <View style={styles.mindmapLoading}>
            <ActivityIndicator size="large" color={tintColor} />
            <Text style={[styles.loadingText, { color: textColor }]}>
              Generating mindmap...
            </Text>
          </View>
        ) : note.hasMindmap ? (
          // Has mindmap - show thumbnail with tap to expand
          <TouchableOpacity
            style={styles.mindmapThumbnailContainer}
            onPress={() => onMindmapTap(note)}
            activeOpacity={0.7}
          >
            {renderMindmapThumbnail()}
            <View style={styles.expandIndicator}>
              <Ionicons name="expand-outline" size={20} color={tintColor} />
              <Text style={[styles.expandText, { color: tintColor }]}>
                Tap to expand
              </Text>
            </View>
          </TouchableOpacity>
        ) : (
          // No mindmap - show generate button
          <TouchableOpacity
            style={[styles.generateButton, { borderColor }]}
            onPress={() => onGenerateMindmap(note)}
            activeOpacity={0.7}
          >
            <Ionicons name="git-network-outline" size={32} color={tintColor} />
            <Text style={[styles.generateButtonText, { color: tintColor }]}>
              Generate Mindmap
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Note Stats */}
      <View style={styles.noteStats}>
        <View style={styles.statItem}>
          <Ionicons name="document-text-outline" size={16} color={textColor} />
          <Text style={[styles.statText, { color: textColor }]}>
            {note.wordCount} words
          </Text>
        </View>
        <View style={styles.statItem}>
          <Ionicons name="library-outline" size={16} color={textColor} />
          <Text style={[styles.statText, { color: textColor }]}>
            {note.atomCount} atoms
          </Text>
        </View>
        {note.hasMindmap && (
          <View style={styles.statItem}>
            <Ionicons name="git-network-outline" size={16} color={tintColor} />
            <Text style={[styles.statText, { color: tintColor }]}>
              {note.mindmapNodes.length} nodes
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

export default function MindmapGalleryScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  const cardBackground = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');

  // Toast context for notifications
  const { success, error, warning } = useToastContext();

  // State management
  const [notes, setNotes] = useState<NoteWithMindmap[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedNote, setSelectedNote] = useState<NoteWithMindmap | null>(null);
  const [showMindmapModal, setShowMindmapModal] = useState(false);

  // Mindmap hook for generation
  const mindmapHook = useMindmap();

  // Fetch all notes and check for existing mindmaps
  const fetchNotesWithMindmaps = useCallback(async () => {
    try {
      console.log('🔍 [MindmapGallery] Fetching notes with mindmaps...');

      // Fetch all notes
      const response = await notesService.getAllNotes(1, 100, false); // Get first 100 notes
      const allNotes = response.data.notes;

      console.log('📚 [MindmapGallery] Fetched', allNotes.length, 'notes');

      // Check each note for existing mindmaps
      const notesWithMindmapStatus = await Promise.all(
        allNotes.map(async (note): Promise<NoteWithMindmap> => {
          try {
            const mindmapNodes = await mindmapService.fetchMindmapNodes(note.noteId);
            return {
              ...note,
              hasMindmap: mindmapNodes.length > 0,
              mindmapNodes,
              isLoadingMindmap: false,
            };
          } catch (error) {
            console.warn('⚠️ [MindmapGallery] Failed to fetch mindmap for note', note.noteId, error);
            return {
              ...note,
              hasMindmap: false,
              mindmapNodes: [],
              isLoadingMindmap: false,
            };
          }
        })
      );

      console.log('✅ [MindmapGallery] Processed', notesWithMindmapStatus.length, 'notes with mindmap status');
      setNotes(notesWithMindmapStatus);

    } catch (err) {
      console.error('❌ [MindmapGallery] Error fetching notes:', err);
      error('Failed to load notes. Please try again.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [error]);

  // Handle refresh
  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    fetchNotesWithMindmaps();
  }, [fetchNotesWithMindmaps]);

  // Generate mindmap for a note
  const handleGenerateMindmap = useCallback(async (note: NoteWithMindmap) => {
    try {
      console.log('🧠 [MindmapGallery] Generating mindmap for note:', note.noteId);

      // Update note state to show loading
      setNotes(prev => prev.map(n =>
        n.noteId === note.noteId
          ? { ...n, isLoadingMindmap: true }
          : n
      ));

      // Generate mindmap using the hook
      await mindmapHook.generateMindmap(note.noteId);

      // Refresh the specific note's mindmap status
      try {
        const mindmapNodes = await mindmapService.fetchMindmapNodes(note.noteId);
        setNotes(prev => prev.map(n =>
          n.noteId === note.noteId
            ? {
                ...n,
                hasMindmap: mindmapNodes.length > 0,
                mindmapNodes,
                isLoadingMindmap: false
              }
            : n
        ));

        if (mindmapNodes.length > 0) {
          success('Mindmap generated successfully!');
        }
      } catch (fetchError) {
        console.warn('⚠️ [MindmapGallery] Failed to fetch updated mindmap:', fetchError);
        setNotes(prev => prev.map(n =>
          n.noteId === note.noteId
            ? { ...n, isLoadingMindmap: false }
            : n
        ));
      }

    } catch (err) {
      console.error('❌ [MindmapGallery] Error generating mindmap:', err);
      error('Failed to generate mindmap. Please try again.');

      // Reset loading state
      setNotes(prev => prev.map(n =>
        n.noteId === note.noteId
          ? { ...n, isLoadingMindmap: false }
          : n
      ));
    }
  }, [mindmapHook, success, error]);

  // Handle mindmap card tap (expand existing mindmap)
  const handleMindmapTap = useCallback((note: NoteWithMindmap) => {
    if (note.hasMindmap && note.mindmapNodes.length > 0) {
      console.log('👆 [MindmapGallery] Opening mindmap modal for note:', note.noteId);
      setSelectedNote(note);
      setShowMindmapModal(true);
    }
  }, []);

  // Load data on component mount and focus
  useEffect(() => {
    fetchNotesWithMindmaps();
  }, [fetchNotesWithMindmaps]);

  // Refresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      fetchNotesWithMindmaps();
    }, [fetchNotesWithMindmaps])
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Custom Header */}
      <View style={styles.headerContainer}>
        <View style={styles.headerSpacer} />
        <View style={styles.titleContainer}>
          <Text style={[styles.headerTitle, { color: textColor }]}>
            Mindmap Gallery
          </Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={handleRefresh}
            disabled={isRefreshing}
          >
            {isRefreshing ? (
              <ActivityIndicator size="small" color={tintColor} />
            ) : (
              <Ionicons name="refresh-outline" size={24} color={tintColor} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={tintColor} />
          <Text style={[styles.loadingText, { color: textColor }]}>
            Loading your notes...
          </Text>
        </View>
      ) : notes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="document-outline" size={64} color={colors.tabIconDefault} />
          <Text style={[styles.emptyTitle, { color: textColor }]}>
            No Notes Found
          </Text>
          <Text style={[styles.emptySubtitle, { color: colors.tabIconDefault }]}>
            Create some notes to see their mindmaps here
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={tintColor}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {notes.map((note) => (
            <NoteCard
              key={note.noteId}
              note={note}
              onGenerateMindmap={handleGenerateMindmap}
              onMindmapTap={handleMindmapTap}
              textColor={textColor}
              cardBackground={cardBackground}
              borderColor={borderColor}
              tintColor={tintColor}
            />
          ))}
        </ScrollView>
      )}

      {/* Mindmap Modal */}
      {selectedNote && (
        <MindmapModal
          visible={showMindmapModal}
          noteId={selectedNote.noteId}
          noteTitle={selectedNote.title}
          noteContent={selectedNote.content}
          mode="view"
          onClose={() => {
            setShowMindmapModal(false);
            setSelectedNote(null);
          }}
          onSuccess={() => {
            success('Mindmap updated successfully!');
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  // Header styles (matching EditNoteHeader)
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  headerSpacer: {
    width: 40, // Balance for actions
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  headerButton: {
    padding: 4,
  },
  // Loading and empty states
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    textAlign: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 22,
  },
  // Scroll view styles
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  // Note card styles
  noteCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  noteTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    lineHeight: 24,
  },
  mindmapArea: {
    minHeight: 120,
    marginBottom: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  // Loading state in mindmap area
  mindmapLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 120,
  },
  // Generate button styles
  generateButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 120,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
  },
  generateButtonText: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '600',
  },
  // Mindmap thumbnail styles
  mindmapThumbnailContainer: {
    flex: 1,
    position: 'relative',
  },
  mindmapThumbnail: {
    flex: 1,
    minHeight: 120,
    padding: 12,
  },
  thumbnailContainer: {
    position: 'relative',
    height: 100,
  },
  thumbnailNode: {
    position: 'absolute',
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    borderRadius: 8,
    padding: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 122, 255, 0.3)',
  },
  thumbnailRootNode: {
    top: 0,
    left: 0,
    backgroundColor: 'rgba(0, 122, 255, 0.2)',
    borderColor: '#007AFF',
  },
  thumbnailChildNode: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
  },
  thumbnailMoreNode: {
    top: 75,
    right: 0,
    backgroundColor: 'rgba(0, 122, 255, 0.15)',
  },
  thumbnailNodeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
    maxWidth: 80,
  },
  thumbnailChildText: {
    fontSize: 10,
    color: '#007AFF',
    maxWidth: 60,
  },
  thumbnailMoreText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#007AFF',
  },
  expandIndicator: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  expandText: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '500',
  },
  // Note stats styles
  noteStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  statText: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '500',
  },
});