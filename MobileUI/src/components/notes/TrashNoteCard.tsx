import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Components
import { ThemedText } from '@/src/components/shared/common';

// Hooks
import { useThemeColor } from '@/src/hooks';

// Services
import { TrashNoteResponse } from '@/src/services/api/notesService';
import { currentColors } from '@/src/constants';

interface TrashNoteCardProps {
  note: TrashNoteResponse;
  isSelected: boolean;
  isSelectMode: boolean;
  onSelect: () => void;
  onRestore: () => void;
  onPermanentDelete: () => void;
}

export function TrashNoteCard({
  note,
  isSelected,
  isSelectMode,
  onSelect,
  onRestore,
  onPermanentDelete,
}: TrashNoteCardProps) {
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const borderColor = useThemeColor({}, 'border');
  const primaryColor = '#7c3aed';
  const dangerColor = '#dc2626';

  const [pressedBtn, setPressedBtn] = useState<'restore' | 'delete' | null>(null);

  const handlePress = () => {
    if (isSelectMode) {
      onSelect();
    }
  };

  const handleRestore = () => {
    Alert.alert(
      'Restore Note',
      'Are you sure you want to restore this note?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', onPress: onRestore }
      ]
    );
  };

  const handlePermanentDelete = () => {
    Alert.alert(
      'Permanent Delete',
      'Are you sure you want to permanently delete this note? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete Forever', style: 'destructive', onPress: onPermanentDelete }
      ]
    );
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'Invalid date';
    }
  };

  const getWordCount = (content: string, wordCount?: number) => {
    if (typeof wordCount === 'number' && wordCount > 0) return wordCount;
    if (typeof content === 'string') {
      return content.trim().split(/\s+/).filter(Boolean).length;
    }
    return 0;
  };

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: cardBackground, borderColor: isSelected ? primaryColor : borderColor, borderWidth: isSelected ? 2 : StyleSheet.hairlineWidth },
        isSelected && { opacity: 0.7 },
      ]}
      onPress={handlePress}
      activeOpacity={0.8}
    >
      <View style={styles.noteTitleRow}>
        <ThemedText style={styles.noteTitle} numberOfLines={2}>
          {note.title || 'Untitled Note'}
        </ThemedText>
        {/* Action buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: `${currentColors.muted}10`, borderWidth: 1, borderColor: currentColors.border }, pressedBtn === 'restore' && { transform: [{ scale: 0.92 }] }]}
            activeOpacity={0.7}
            onPressIn={() => setPressedBtn('restore')}
            onPressOut={() => setPressedBtn(null)}
            onPress={handleRestore}
          >
            <Ionicons name="refresh" size={16} color={primaryColor} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: `${currentColors.muted}10`, borderWidth: 1, borderColor: currentColors.border, marginLeft: 8 }, pressedBtn === 'delete' && { transform: [{ scale: 0.92 }] }]}
            activeOpacity={0.7}
            onPressIn={() => setPressedBtn('delete')}
            onPressOut={() => setPressedBtn(null)}
            onPress={handlePermanentDelete}
          >
            <Ionicons name="trash" size={16} color={dangerColor} />
          </TouchableOpacity>
        </View>
      </View>
      <ThemedText style={styles.notePreview} numberOfLines={3}>
        {note.content || 'No content'}
      </ThemedText>
      {/* Deleted date */}
      <View style={styles.deletedDateRow}>
        <Ionicons name="trash-outline" size={13} color={dangerColor} style={{ opacity: 0.7, marginRight: 4 }} />
        <ThemedText style={[styles.deletedDateText, { color: dangerColor }]}>Deleted: {formatDate(note.deletedAt)}</ThemedText>
      </View>
      {/* Tags section */}
      {note.tags && note.tags.length > 0 && (
        <View style={styles.tagsContainer}>
          {note.tags.slice(0, 2).map((tag, index) => (
            <View key={index} style={[styles.tag, { backgroundColor: `${primaryColor}15` }]}> 
              <ThemedText style={[styles.tagText, { color: primaryColor }]}>{tag.toUpperCase()}</ThemedText>
            </View>
          ))}
          {note.tags.length > 2 && (
            <ThemedText style={[styles.moreTagsText, { color: mutedColor }]}>+{note.tags.length - 2}</ThemedText>
          )}
        </View>
      )}
      {/* Divider */}
      <View style={styles.divider} />
      {/* Stats footer */}
      <View style={styles.statsFooterRow}>
        <View style={styles.statItemRow}>
          <Ionicons name="document-text-outline" size={14} color={textColor} style={{ opacity: 0.6, marginRight: 4 }} />
          <ThemedText style={styles.statTextRow}>
            {getWordCount(note.content, note.wordCount)} words
          </ThemedText>
        </View>
        {'atomCount' in note && typeof (note as any).atomCount === 'number' ? (
          <View style={styles.statItemRow}>
            <Ionicons name="book-outline" size={14} color={textColor} style={{ opacity: 0.6, marginRight: 4 }} />
            <ThemedText style={styles.statTextRow}>
              {(note as any).atomCount} atoms
            </ThemedText>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  noteTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  notePreview: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
  },
  tagsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 2,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
  },
  moreTagsText: {
    fontSize: 10,
    fontWeight: '500',
  },
  statsFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    opacity: 0.6,
  },
  statItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statTextRow: {
    fontSize: 11,
    marginLeft: 2,
    opacity: 0.7,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1.5,
    backgroundColor: currentColors.border,
    opacity: 0.5,
    marginTop: 10,
    marginBottom: 0,
  },
  deletedDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 0,
    opacity: 0.7,
  },
  deletedDateText: {
    fontSize: 12,
    marginLeft: 2,
  },
});