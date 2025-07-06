import React from 'react';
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
  const cardBackground = useThemeColor({}, 'cardBackground');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const borderColor = useThemeColor({}, 'border');
  const primaryColor = '#7c3aed';
  const dangerColor = '#dc2626';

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

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { 
          backgroundColor: cardBackground, 
          borderColor: borderColor,
          opacity: isSelected ? 0.7 : 1,
        },
        isSelected && { borderColor: primaryColor, borderWidth: 2 }
      ]}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      <View style={styles.cardContent}>
        {/* Selection indicator */}
        {isSelectMode && (
          <View style={styles.selectionIndicator}>
            <Ionicons
              name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={isSelected ? primaryColor : mutedColor}
            />
          </View>
        )}

        {/* Note content */}
        <View style={[styles.noteContent, isSelectMode && { marginLeft: 12 }]}>
          <View style={styles.noteHeader}>
            <ThemedText style={[styles.noteTitle, { color: textColor }]} numberOfLines={2}>
              {note.title || 'Untitled Note'}
            </ThemedText>
          </View>

          <ThemedText style={[styles.notePreview, { color: mutedColor }]} numberOfLines={3}>
            {note.content || 'No content'}
          </ThemedText>

          <View style={styles.noteFooter}>
            <View style={styles.dateContainer}>
              <Ionicons name="calendar-outline" size={14} color={mutedColor} />
              <ThemedText style={[styles.dateText, { color: mutedColor }]}>
                Created: {formatDate(note.createdAt)}
              </ThemedText>
            </View>
            <View style={styles.dateContainer}>
              <Ionicons name="trash-outline" size={14} color={dangerColor} />
              <ThemedText style={[styles.dateText, { color: dangerColor }]}>
                Deleted: {formatDate(note.deletedAt)}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* Action buttons */}
        {!isSelectMode && (
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: primaryColor }]}
              onPress={handleRestore}
            >
              <Ionicons name="refresh" size={16} color="white" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: dangerColor, marginTop: 8 }]}
              onPress={handlePermanentDelete}
            >
              <Ionicons name="trash" size={16} color="white" />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardContent: {
    flexDirection: 'row',
    padding: 16,
    alignItems: 'flex-start',
  },
  selectionIndicator: {
    marginRight: 12,
    marginTop: 2,
  },
  noteContent: {
    flex: 1,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  notePreview: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  noteFooter: {
    gap: 4,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 12,
  },
  actionButtons: {
    marginLeft: 12,
    alignItems: 'center',
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});