import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { UIAtom } from '@/src/services/api/atomService';
import { Shadows } from '@/src/constants';
import { useToastContext } from '@/src/contexts/ToastContext';

interface EnhancedAtomCardProps {
  atom: UIAtom;
  onEdit?: (atomId: string, updatedAtom: { title: string; content: string; tags: string[]; importanceScore?: number; difficultyScore?: number }) => void;
  onDelete?: (atomId: string) => void;
  onCreateLink?: (atomId: string) => void;
  onAddToCollection?: (atomId: string) => void;
  isEditing?: boolean;
  onToggleEdit?: () => void;
  isLinkMode?: boolean;
}

export function EnhancedAtomCard({
  atom,
  onEdit,
  onDelete,
  onCreateLink,
  onAddToCollection,
  isEditing = false,
  onToggleEdit,
  isLinkMode = false
}: EnhancedAtomCardProps) {
  const [editTitle, setEditTitle] = useState(atom.title);
  const [editContent, setEditContent] = useState(atom.content);
  const [editTags, setEditTags] = useState([...atom.tags]);
  const [newTag, setNewTag] = useState('');
  const [editImportanceScore, setEditImportanceScore] = useState(atom.importanceScore || 3);
  const [editDifficultyScore, setEditDifficultyScore] = useState(atom.difficultyScore || 3);

  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({ light: '#E5E5E7', dark: '#38383A' }, 'border');

  // Toast functions
  const { error: showError } = useToastContext();

  // Score indicator component
  const ScoreIndicator = ({ score, type }: { score: number; type: 'importance' | 'difficulty' }) => {
    const iconName = type === 'importance' ? 'star' : 'bug';
    const iconOutlineName = type === 'importance' ? 'star-outline' : 'bug-outline';
    const iconColor = type === 'importance' ? '#F59E0B' : '#8B5CF6';
    const fillPercentage = (score / 5) * 100;

    return (
      <View style={styles.scoreIndicator}>
        <View style={styles.iconWithFill}>
          {type === 'importance' ? (
            <Ionicons name={iconOutlineName} size={16} color={mutedColor} />
          ) : (
            <MaterialCommunityIcons name={iconOutlineName} size={16} color={mutedColor} />
          )}
          <View style={[styles.iconFillOverlay, { width: `${fillPercentage}%` }]}>
            {type === 'importance' ? (
              <Ionicons name={iconName} size={16} color={iconColor} />
            ) : (
              <MaterialCommunityIcons name={iconName} size={16} color={iconColor} />
            )}
          </View>
        </View>
        <Text style={[styles.scoreText, { color: textColor }]}>
          {score}/5
        </Text>
      </View>
    );
  };

  // Helper function to get star color based on importance (0-1 scale to 1-5 scale)
  const getStarColor = (importance: number): string => {
    const score = importance * 5; // Convert to 1-5 scale
    const intensity = importance; // 0-1 scale
    
    if (score >= 4) return '#f59e0b'; // High importance - amber
    if (score >= 3) return '#eab308'; // Medium-high - yellow
    if (score >= 2) return '#84cc16'; // Medium - lime
    return '#6b7280'; // Low importance - gray
  };

  // Helper function to get difficulty color based on difficulty (0-1 scale to 1-5 scale)
  const getDifficultyColor = (difficulty: number): string => {
    const score = difficulty * 5; // Convert to 1-5 scale
    
    if (score >= 4) return '#8b5cf6'; // High difficulty - purple
    if (score >= 3) return '#a855f7'; // Medium-high - purple
    if (score >= 2) return '#c084fc'; // Medium - light purple
    return '#d1d5db'; // Low difficulty - light gray
  };

  const handleSave = () => {
    if (!editTitle.trim()) {
      showError('Title is required');
      return;
    }

    if (!editContent.trim()) {
      showError('Content is required');
      return;
    }

    const updatedAtom = {
      title: editTitle.trim(),
      content: editContent.trim(),
      tags: editTags,
      importanceScore: editImportanceScore,
      difficultyScore: editDifficultyScore
    };

    onEdit?.(atom.atomId, updatedAtom);
    onToggleEdit?.();
  };

  const handleCancel = () => {
    setEditTitle(atom.title);
    setEditContent(atom.content);
    setEditTags([...atom.tags]);
    setNewTag('');
    setEditImportanceScore(atom.importanceScore || 3);
    setEditDifficultyScore(atom.difficultyScore || 3);
    onToggleEdit?.();
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Atom',
      'Are you sure you want to delete this atom?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete?.(atom.atomId) }
      ]
    );
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setEditTags(editTags.filter(tag => tag !== tagToRemove));
  };

  const handleAddTag = () => {
    const trimmedTag = newTag.trim().toLowerCase();
    if (trimmedTag && !editTags.map(t => t.toLowerCase()).includes(trimmedTag)) {
      setEditTags([...editTags, newTag.trim()]);
      setNewTag('');
    }
  };

  const handleTagSubmit = () => {
    if (newTag.trim()) {
      handleAddTag();
    }
  };

  return (
    <View style={[
      styles.container,
      {
        backgroundColor: cardColor,
      },
      isLinkMode && {
        borderWidth: 2,
        borderColor: primaryColor,
      },
      isEditing && {
        borderWidth: 2,
        borderColor: primaryColor + '40',
      }
    ]}>
      {/* Main Content */}
      <View style={styles.content}>
        {isEditing ? (
          <>
            <TextInput
              style={[styles.editTitle, { color: textColor, borderColor }]}
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="Atom title..."
              placeholderTextColor={mutedColor}
            />
            <TextInput
              style={[styles.editContent, { color: textColor, borderColor }]}
              value={editContent}
              onChangeText={setEditContent}
              placeholder="Atom content..."
              placeholderTextColor={mutedColor}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </>
        ) : (
          <>
            <Text style={[styles.title, { color: textColor }]}>
              {atom.title}
            </Text>
            <Text style={[styles.description, { color: textColor }]}>
              {atom.content}
            </Text>
          </>
        )}
      </View>

      {/* Tags Section */}
      <View style={styles.tagsSection}>
        <View style={styles.tagsContainer}>
          {isEditing ? (
            /* Edit Mode: Interactive tags with remove functionality */
            <>
              {editTags.map((tag, index) => (
                <View key={index} style={styles.editableTag}>
                  <View style={styles.tagContent}>
                    <Ionicons name="pricetag-outline" size={10} color="#6b7280" style={styles.tagIcon} />
                    <Text style={styles.tagText}>{tag}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleRemoveTag(tag)}
                    style={styles.removeTagButton}
                  >
                    <Ionicons name="close" size={8} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ))}
              
              {/* Add New Tag Interface */}
              <View style={styles.addTagContainer}>
                <TextInput
                  style={[styles.addTagInput, { borderColor }]}
                  value={newTag}
                  onChangeText={setNewTag}
                  onSubmitEditing={handleTagSubmit}
                  placeholder="Add tag..."
                  placeholderTextColor={mutedColor}
                  maxLength={20}
                />
                <TouchableOpacity
                  onPress={handleAddTag}
                  disabled={!newTag.trim() || editTags.map(t => t.toLowerCase()).includes(newTag.trim().toLowerCase())}
                  style={[
                    styles.addTagButton,
                    { backgroundColor: '#3b82f6' },
                    (!newTag.trim() || editTags.map(t => t.toLowerCase()).includes(newTag.trim().toLowerCase())) && styles.addTagButtonDisabled
                  ]}
                >
                  <Ionicons name="add" size={12} color="white" />
                </TouchableOpacity>
              </View>
              
              {editTags.length === 0 && (
                <Text style={[styles.noTagsText, { color: mutedColor }]}>No tags yet. Add some!</Text>
              )}
            </>
          ) : (
            /* View Mode: Read-only tags */
            <>
              {atom.tags.length > 0 ? (
                atom.tags.map((tag, index) => (
                  <View key={index} style={styles.tag}>
                    <Ionicons name="pricetag-outline" size={10} color="#6b7280" style={styles.tagIcon} />
                    <Text style={styles.tagText}>{tag}</Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.noTagsText, { color: mutedColor }]}>No tags</Text>
              )}
            </>
          )}
        </View>
      </View>

      {/* Scores Section */}
      {isEditing ? (
        <View style={[styles.scoresEditingSection, { backgroundColor: mutedColor + '08', borderColor: mutedColor + '20' }]}>
          {/* Header */}
          <View style={styles.assessmentHeader}>
            <Text style={[styles.scoresTitle, { color: textColor }]}>Assessment Scores</Text>
            <Text style={[styles.assessmentSubtitle, { color: mutedColor }]}>AI-generated • Editable</Text>
          </View>
          
          {/* Difficulty Section */}
          <View style={styles.scoreSection}>
            <View style={styles.scoreHeader}>
              <View style={styles.scoreLabel}>
                <MaterialCommunityIcons name="bug" size={14} color="#8B5CF6" />
                <Text style={[styles.scoreLabelText, { color: textColor }]}>Difficulty</Text>
              </View>
              <Text style={[styles.scoreValue, { color: textColor }]}>{editDifficultyScore.toFixed(1)}/5.0</Text>
            </View>
            <Slider
              style={styles.slider}
              minimumValue={1.0}
              maximumValue={5.0}
              step={0.1}
              value={editDifficultyScore}
              onValueChange={(value) => setEditDifficultyScore(value)}
              minimumTrackTintColor="#8B5CF6"
              maximumTrackTintColor={mutedColor + '30'}
              thumbTintColor="#8B5CF6"
            />
          </View>
          
          {/* Importance Section */}
          <View style={styles.scoreSection}>
            <View style={styles.scoreHeader}>
              <View style={styles.scoreLabel}>
                <Ionicons name="star" size={14} color="#F59E0B" />
                <Text style={[styles.scoreLabelText, { color: textColor }]}>Importance</Text>
              </View>
              <Text style={[styles.scoreValue, { color: textColor }]}>{editImportanceScore.toFixed(1)}/5.0</Text>
            </View>
            <Slider
              style={styles.slider}
              minimumValue={1.0}
              maximumValue={5.0}
              step={0.1}
              value={editImportanceScore}
              onValueChange={(value) => setEditImportanceScore(value)}
              minimumTrackTintColor="#F59E0B"
              maximumTrackTintColor={mutedColor + '30'}
              thumbTintColor="#F59E0B"
            />
          </View>
        </View>
      ) : (
        /* View Mode: Show score indicators and action buttons on same line */
        <View style={styles.bottomSection}>
          <View style={styles.scoresContainer}>
            <ScoreIndicator score={atom.difficultyScore || 3} type="difficulty" />
            <ScoreIndicator score={atom.importanceScore || 3} type="importance" />
          </View>

          {/* Action Buttons */}
          <View style={styles.actions}>
            <TouchableOpacity
              onPress={onToggleEdit}
              style={[styles.actionButton, styles.editButton]}
              activeOpacity={0.6}
            >
              <Ionicons name="create" size={14} color="#3b82f6" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleDelete}
              style={[styles.actionButton, styles.deleteButton]}
              activeOpacity={0.6}
            >
              <Ionicons name="trash" size={14} color="#ef4444" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Edit Mode Action Buttons - Only visible when editing */}
      {isEditing && (
        <View style={styles.editActionsSection}>
          <View style={styles.spacer} />
          <View style={styles.actions}>
            <TouchableOpacity
              onPress={handleSave}
              style={[styles.actionButton, styles.saveButton]}
              activeOpacity={0.6}
            >
              <Ionicons name="checkmark" size={14} color="#10b981" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleCancel}
              style={[styles.actionButton, styles.cancelButton]}
              activeOpacity={0.6}
            >
              <Ionicons name="close" size={14} color="#ef4444" />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    ...Shadows.md,
  },
  content: {
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    lineHeight: 22,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  editTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  editContent: {
    fontSize: 14,
    marginBottom: 8,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  tagsSection: {
    marginBottom: 12,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  editableTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingLeft: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tagIcon: {
    marginRight: 4,
  },
  tagText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  removeTagButton: {
    marginLeft: 4,
    padding: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  addTagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addTagInput: {
    fontSize: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 6,
    minWidth: 80,
    maxWidth: 120,
  },
  addTagButton: {
    marginLeft: 4,
    padding: 4,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTagButtonDisabled: {
    opacity: 0.5,
  },
  noTagsText: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  bottomSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scores: {
    flexDirection: 'row',
    alignItems: 'center',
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
  actions: {
    flexDirection: 'row',
    gap: 4,
  },
  actionButton: {
    padding: 8,
    borderRadius: 6,
    backgroundColor: 'transparent',
  },
  editButton: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
  },
  deleteButton: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  saveButton: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  cancelButton: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  // Score Indicator Styles (from notes.tsx)
  scoresContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  scoreIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconWithFill: {
    position: 'relative',
    width: 16,
    height: 16,
  },
  iconFillOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: '100%',
    overflow: 'hidden',
  },
  // Score Editing Styles
  scoresEditingSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  assessmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  scoresTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  assessmentSubtitle: {
    fontSize: 12,
    fontWeight: '500',
  },
  scoreSection: {
    marginBottom: 12,
  },
  scoreHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  scoreLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scoreLabelText: {
    fontSize: 14,
    fontWeight: '500',
  },
  scoreValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  slider: {
    width: '100%',
    height: 40,
  },
  spacer: {
    flex: 1,
  },
  editActionsSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
});