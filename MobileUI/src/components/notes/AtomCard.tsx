import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { currentColors } from '@/src/constants';
import { UIAtom } from '@/src/services/api/atomService';

interface AtomCardProps {
  atom: UIAtom;
  onEdit?: (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => void;
  onDelete?: (atomId: string) => void;
  onSoftDelete?: (atomId: string) => void;
  onArchive?: (atomId: string, shouldArchive: boolean) => void;
  onSave?: () => void;
  isEditing?: boolean;
  onToggleEdit?: () => void;
}

export function AtomCard({
  atom,
  onEdit,
  onDelete,
  onSoftDelete,
  onArchive,
  onSave,
  isEditing = false,
  onToggleEdit
}: AtomCardProps) {
  const [editTitle, setEditTitle] = useState(atom.title);
  const [editContent, setEditContent] = useState(atom.content);
  const [editTags, setEditTags] = useState(atom.tags.join(', '));

  const handlePress = () => {
    if (!isEditing) {
      router.push(`/atoms/${atom.atomId}`);
    }
  };

  const handleSave = () => {
    if (!editTitle.trim()) {
      Alert.alert('Error', 'Title is required');
      return;
    }

    if (!editContent.trim()) {
      Alert.alert('Error', 'Content is required');
      return;
    }

    const updatedAtom = {
      title: editTitle.trim(),
      content: editContent.trim(),
      tags: editTags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0)
    };

    onEdit?.(atom.atomId, updatedAtom);
    onToggleEdit?.();
  };

  const handleCancel = () => {
    setEditTitle(atom.title);
    setEditContent(atom.content);
    setEditTags(atom.tags.join(', '));
    onToggleEdit?.();
  };

  const handleArchive = () => {
    const isCurrentlyArchived = atom.isArchived;

    if (isCurrentlyArchived) {
      // Direct unarchive without confirmation
      onArchive?.(atom.atomId, false);
    } else {
      // Show confirmation for archive with improved message
      Alert.alert(
        'Archive Atom',
        `Archive "${atom.title}"? You can find it in your archived items later.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Archive',
            onPress: () => onArchive?.(atom.atomId, true),
            style: 'default'
          }
        ]
      );
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Atom',
      'Choose how you want to delete this atom:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Move to Trash',
          onPress: () => {
            Alert.alert(
              'Move to Trash',
              'Move this atom to trash? You can restore it later.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Move to Trash', onPress: () => onSoftDelete?.(atom.atomId) }
              ]
            );
          }
        },
        {
          text: 'Delete Forever',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Delete Forever',
              'Permanently delete this atom? This action cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete Forever', style: 'destructive', onPress: () => onDelete?.(atom.atomId) }
              ]
            );
          }
        }
      ]
    );
  };

  const getImportanceColor = (score: number) => {
    if (score >= 0.8) return '#ef4444'; // red
    if (score >= 0.6) return '#f59e0b'; // amber
    return '#10b981'; // green
  };

  const getDifficultyColor = (score: number) => {
    if (score >= 0.8) return '#ef4444'; // red
    if (score >= 0.6) return '#f59e0b'; // amber
    return '#10b981'; // green
  };

  return (
    <TouchableOpacity 
      style={[styles.container, { backgroundColor: currentColors.card }]}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.typeBadge, { backgroundColor: currentColors.primary + '20' }]}>
            <Text style={[styles.typeText, { color: currentColors.primary }]}>
              {atom.type}
            </Text>
          </View>
          
          <View style={styles.scores}>
            <View style={styles.scoreItem}>
              <Ionicons name="star" size={12} color={getImportanceColor(atom.importanceScore)} />
              <Text style={[styles.scoreText, { color: getImportanceColor(atom.importanceScore) }]}>
                {Math.round(atom.importanceScore * 100)}%
              </Text>
            </View>
            
            <View style={styles.scoreItem}>
              <MaterialCommunityIcons name="bug" size={12} color={getDifficultyColor(atom.difficultyScore)} />
              <Text style={[styles.scoreText, { color: getDifficultyColor(atom.difficultyScore) }]}>
                {Math.round(atom.difficultyScore * 100)}%
              </Text>
            </View>
          </View>
        </View>
        
        <View style={styles.headerActions}>
          {isEditing ? (
            <>
              <TouchableOpacity onPress={handleSave} style={styles.actionButton}>
                <Ionicons name="checkmark" size={18} color={currentColors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleCancel} style={styles.actionButton}>
                <Ionicons name="close" size={18} color={currentColors.muted} />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity onPress={onToggleEdit} style={styles.actionButton}>
                <Ionicons name="create-outline" size={18} color={currentColors.muted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleArchive} style={styles.actionButton}>
                <Ionicons
                  name={atom.isArchived ? "archive-outline" : "archive"}
                  size={18}
                  color={atom.isArchived ? currentColors.warning : currentColors.muted}
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDelete} style={styles.actionButton}>
                <Ionicons name="trash-outline" size={18} color={currentColors.error || '#ef4444'} />
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {isEditing ? (
          <>
            <TextInput
              style={[styles.editTitle, { color: currentColors.foreground }]}
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="Atom title"
              placeholderTextColor={currentColors.muted}
            />
            <TextInput
              style={[styles.editContent, { color: currentColors.foreground }]}
              value={editContent}
              onChangeText={setEditContent}
              placeholder="Atom content"
              placeholderTextColor={currentColors.muted}
              multiline
              numberOfLines={4}
            />
            <TextInput
              style={[styles.editTags, { color: currentColors.foreground }]}
              value={editTags}
              onChangeText={setEditTags}
              placeholder="Tags (comma separated)"
              placeholderTextColor={currentColors.muted}
            />
          </>
        ) : (
          <>
            <Text style={[styles.title, { color: currentColors.foreground }]}>
              {atom.title}
            </Text>
            <Text style={[styles.description, { color: currentColors.muted }]}>
              {atom.content}
            </Text>
            {/* Source Note */}
            {atom.noteId && atom.noteTitle && atom.noteTitle !== 'No Source Note' ? (
              <TouchableOpacity 
                style={styles.sourceNoteButton}
                onPress={() => router.push(`/notes/${atom.noteId}`)}
              >
                <Ionicons name="document-text" size={14} color={currentColors.primary} />
                <Text style={[styles.sourceNoteText, { color: currentColors.primary }]}>
                  {atom.noteTitle}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={[styles.sourceNoteButton, styles.disabledSourceNote]}>
                <Ionicons name="document-text" size={14} color={currentColors.muted} />
                <Text style={[styles.sourceNoteText, { color: currentColors.muted }]}>
                  No Source Note
                </Text>
              </View>
            )}
          </>
        )}
      </View>

      {/* Tags */}
      {!isEditing && atom.tags.length > 0 && (
        <View style={styles.tagsContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {atom.tags.map((tag, index) => (
              <View key={index} style={[styles.tag, { backgroundColor: currentColors.primary + '20' }]}>
                <Text style={[styles.tagText, { color: currentColors.primary }]}>
                  {tag}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headerLeft: {
    flex: 1,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  typeText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  scores: {
    flexDirection: 'row',
    gap: 12,
  },
  scoreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scoreText: {
    fontSize: 12,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  content: {
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
    lineHeight: 22,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
  },
  editTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  editContent: {
    fontSize: 14,
    marginBottom: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  editTags: {
    fontSize: 14,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  tagsContainer: {
    marginTop: 8,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 6,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
  },
  sourceNoteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingVertical: 4,
  },
  sourceNoteText: {
    fontSize: 12,
    fontWeight: '500',
  },
  disabledSourceNote: {
    opacity: 0.5,
  },
}); 