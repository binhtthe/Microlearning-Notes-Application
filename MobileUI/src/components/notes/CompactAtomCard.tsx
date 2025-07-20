import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  Animated,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors } from '@/src/constants';
import { UIAtom } from '@/src/services/api/atomService';

interface CompactAtomCardProps {
  atom: UIAtom;
  onEdit?: (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => void;
  onDelete?: (atomId: string) => void;
  isEditing?: boolean;
  onToggleEdit?: () => void;
}

export function CompactAtomCard({
  atom,
  onEdit,
  onDelete,
  isEditing = false,
  onToggleEdit
}: CompactAtomCardProps) {
  const [editTitle, setEditTitle] = useState(atom.title);
  const [editContent, setEditContent] = useState(atom.content);
  const [editTags, setEditTags] = useState(atom.tags.join(', '));
  const [expanded, setExpanded] = useState(false);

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

    onEdit?.(atom.id, updatedAtom);
    onToggleEdit?.();
  };

  const handleCancel = () => {
    setEditTitle(atom.title);
    setEditContent(atom.content);
    setEditTags(atom.tags.join(', '));
    onToggleEdit?.();
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Atom',
      'Are you sure you want to delete this atom?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete?.(atom.id) }
      ]
    );
  };

  const getImportanceColor = (score: number) => {
    if (score >= 0.8) return '#f59e0b'; // amber for high importance
    if (score >= 0.6) return '#3b82f6'; // blue for medium importance
    return '#6b7280'; // gray for low importance
  };

  const getDifficultyColor = (score: number) => {
    if (score >= 0.8) return '#ef4444'; // red for high difficulty
    if (score >= 0.6) return '#f59e0b'; // amber for medium difficulty
    return '#10b981'; // green for low difficulty
  };

  const truncateText = (text: string, maxLength: number) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  return (
    <View style={[styles.container, { backgroundColor: currentColors.card }]}>
      {/* Header with badges and scores */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.badgesRow}>
            <View style={[styles.typeBadge, { backgroundColor: currentColors.primary + '20' }]}>
              <Text style={[styles.typeText, { color: currentColors.primary }]}>
                {atom.type}
              </Text>
            </View>

            <View style={styles.scores}>
              <View style={styles.scoreItem}>
                <Ionicons name="star" size={12} color={getImportanceColor(atom.importanceScore)} />
                <Text style={[styles.scoreText, { color: getImportanceColor(atom.importanceScore) }]}>
                  {Math.round(atom.importanceScore * 5)}/5
                </Text>
              </View>

              <View style={styles.scoreItem}>
                <MaterialCommunityIcons name="bug" size={12} color={getDifficultyColor(atom.difficultyScore)} />
                <Text style={[styles.scoreText, { color: getDifficultyColor(atom.difficultyScore) }]}>
                  {Math.round(atom.difficultyScore * 5)}/5
                </Text>
              </View>
            </View>
          </View>
        </View>
        
        <View style={styles.headerActions}>
          {isEditing ? (
            <>
              <TouchableOpacity onPress={handleSave} style={styles.actionButton}>
                <Ionicons name="checkmark" size={16} color={currentColors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleCancel} style={styles.actionButton}>
                <Ionicons name="close" size={16} color={currentColors.muted} />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity onPress={() => setExpanded(!expanded)} style={styles.actionButton}>
                <Ionicons 
                  name={expanded ? "chevron-up" : "chevron-down"} 
                  size={16} 
                  color={currentColors.muted} 
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={onToggleEdit} style={styles.actionButton}>
                <Ionicons name="create-outline" size={16} color={currentColors.muted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDelete} style={styles.actionButton}>
                <Ionicons name="trash-outline" size={16} color={currentColors.error || '#ef4444'} />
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
              numberOfLines={3}
            />

          </>
        ) : (
          <>
            <Text style={[styles.title, { color: currentColors.foreground }]}>
              {expanded ? atom.title : truncateText(atom.title, 50)}
            </Text>
            <Text style={[styles.description, { color: currentColors.muted }]}>
              {expanded ? atom.content : truncateText(atom.content, 80)}
            </Text>
            
            {/* Tags - show when expanded or if editing */}
            {(expanded || isEditing) && (
              <View style={styles.tagsContainer}>
                {isEditing ? (
                  <TextInput
                    style={[styles.editTags, { color: currentColors.foreground }]}
                    value={editTags}
                    onChangeText={setEditTags}
                    placeholder="Tags (comma separated)"
                    placeholderTextColor={currentColors.muted}
                  />
                ) : (
                  <>
                    {atom.tags.slice(0, 4).map((tag, index) => (
                      <View key={index} style={[styles.tag, { backgroundColor: '#3b82f6' + '20' }]}>
                        <Text style={[styles.tagText, { color: '#3b82f6' }]}>
                          {tag}
                        </Text>
                      </View>
                    ))}
                    {atom.tags.length > 4 && (
                      <Text style={[styles.moreTagsText, { color: currentColors.muted }]}>
                        +{atom.tags.length - 4} more
                      </Text>
                    )}
                    {atom.tags.length === 0 && (
                      <Text style={[styles.noTagsText, { color: currentColors.muted }]}>
                        No tags
                      </Text>
                    )}
                  </>
                )}
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  headerLeft: {
    flex: 1,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  scores: {
    flexDirection: 'row',
    gap: 8,
  },
  scoreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  scoreText: {
    fontSize: 10,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 4,
  },
  actionButton: {
    padding: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  content: {
    marginBottom: 4,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
    lineHeight: 18,
  },
  description: {
    fontSize: 12,
    lineHeight: 16,
  },
  editTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
    padding: 8,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  editContent: {
    fontSize: 12,
    marginBottom: 6,
    padding: 8,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.05)',
    minHeight: 60,
    textAlignVertical: 'top',
  },
  editTags: {
    fontSize: 12,
    padding: 8,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
    gap: 4,
  },
  tag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '500',
  },
  moreTagsText: {
    fontSize: 10,
    fontStyle: 'italic',
  },
  noTagsText: {
    fontSize: 10,
    fontStyle: 'italic',
  },
});
