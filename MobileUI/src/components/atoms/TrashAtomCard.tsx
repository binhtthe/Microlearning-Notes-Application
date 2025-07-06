import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Components
import { ThemedView, ThemedText } from '@/src/components/shared/common';

// Hooks
import { useThemeColor } from '@/src/hooks';

// Types
import { UIAtom } from '@/src/services/api/atomService';

interface TrashAtomCardProps {
  atom: UIAtom;
  isSelected: boolean;
  isSelectMode: boolean;
  onSelect: () => void;
  onRestore: () => void;
  onPermanentDelete: () => void;
}

export function TrashAtomCard({
  atom,
  isSelected,
  isSelectMode,
  onSelect,
  onRestore,
  onPermanentDelete,
}: TrashAtomCardProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const borderColor = useThemeColor({}, 'border');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = '#7c3aed';
  const dangerColor = '#dc2626';
  const successColor = '#16a34a';

  // Format deletion date
  const formatDeletedDate = (deletedAt?: string) => {
    if (!deletedAt) return 'Unknown';
    
    const date = new Date(deletedAt);
    const now = new Date();
    const diffInDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffInDays === 0) return 'Today';
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays} days ago`;
    
    return date.toLocaleDateString();
  };

  // Get difficulty color based on score
  const getDifficultyColor = (score: number) => {
    if (score <= 0.3) return '#16a34a'; // Easy - Green
    if (score <= 0.7) return '#eab308'; // Medium - Yellow  
    return '#dc2626'; // Hard - Red
  };

  // Get importance color based on score
  const getImportanceColor = (score: number) => {
    if (score <= 0.3) return '#6b7280'; // Low - Gray
    if (score <= 0.7) return '#f59e0b'; // Medium - Orange
    return '#dc2626'; // High - Red
  };

  const handleRestore = () => {
    Alert.alert(
      'Restore Atom',
      `Are you sure you want to restore "${atom.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', onPress: onRestore }
      ]
    );
  };

  const handlePermanentDelete = () => {
    Alert.alert(
      'Permanent Delete',
      `Are you sure you want to permanently delete "${atom.title}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete Forever', 
          style: 'destructive',
          onPress: onPermanentDelete 
        }
      ]
    );
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor,
          borderColor: isSelected ? primaryColor : borderColor,
          borderWidth: isSelected ? 2 : StyleSheet.hairlineWidth,
        }
      ]}
      onPress={isSelectMode ? onSelect : undefined}
      activeOpacity={isSelectMode ? 0.7 : 1}
    >
      {/* Selection Checkbox */}
      {isSelectMode && (
        <View style={styles.selectionContainer}>
          <View
            style={[
              styles.checkbox,
              {
                backgroundColor: isSelected ? primaryColor : 'transparent',
                borderColor: isSelected ? primaryColor : borderColor,
              }
            ]}
          >
            {isSelected && (
              <Ionicons name="checkmark" size={16} color="white" />
            )}
          </View>
        </View>
      )}

      {/* Main Content */}
      <View style={styles.contentContainer}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleContainer}>
            <ThemedText 
              style={[styles.title, { color: textColor }]}
              numberOfLines={2}
            >
              {atom.title}
            </ThemedText>
            
            {/* Deleted indicator */}
            <View style={styles.deletedIndicator}>
              <Ionicons name="trash-outline" size={14} color={dangerColor} />
              <Text style={[styles.deletedText, { color: dangerColor }]}>
                Deleted {formatDeletedDate(atom.deletedAt)}
              </Text>
            </View>
          </View>

          {/* Action buttons (when not in select mode) */}
          {!isSelectMode && (
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: successColor }]}
                onPress={handleRestore}
              >
                <Ionicons name="refresh" size={16} color="white" />
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: dangerColor, marginLeft: 8 }]}
                onPress={handlePermanentDelete}
              >
                <Ionicons name="trash" size={16} color="white" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Content Preview */}
        <ThemedText
          style={[styles.content, { color: mutedColor }]}
          numberOfLines={3}
        >
          {atom.content}
        </ThemedText>

        {/* Metadata */}
        <View style={styles.metadata}>
          {/* Tags */}
          {atom.tags && atom.tags.length > 0 && (
            <View style={styles.tagsContainer}>
              {atom.tags.slice(0, 3).map((tag, index) => (
                <View
                  key={index}
                  style={[styles.tag, { backgroundColor: `${primaryColor}20`, borderColor: `${primaryColor}40` }]}
                >
                  <Text style={[styles.tagText, { color: primaryColor }]}>
                    {tag}
                  </Text>
                </View>
              ))}
              {atom.tags.length > 3 && (
                <Text style={[styles.moreTagsText, { color: mutedColor }]}>
                  +{atom.tags.length - 3}
                </Text>
              )}
            </View>
          )}

          {/* Difficulty and Importance */}
          <View style={styles.scoresContainer}>
            <View style={styles.scoreItem}>
              <Text style={[styles.scoreLabel, { color: mutedColor }]}>Difficulty</Text>
              <View 
                style={[
                  styles.scoreDot, 
                  { backgroundColor: getDifficultyColor(atom.difficultyScore) }
                ]} 
              />
            </View>
            
            <View style={styles.scoreItem}>
              <Text style={[styles.scoreLabel, { color: mutedColor }]}>Importance</Text>
              <View 
                style={[
                  styles.scoreDot, 
                  { backgroundColor: getImportanceColor(atom.importanceScore) }
                ]} 
              />
            </View>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    marginBottom: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    flexDirection: 'row',
  },
  selectionContainer: {
    marginRight: 12,
    justifyContent: 'flex-start',
    paddingTop: 4,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  titleContainer: {
    flex: 1,
    marginRight: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
    marginBottom: 4,
  },
  deletedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  deletedText: {
    fontSize: 12,
    marginLeft: 4,
    fontWeight: '500',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  metadata: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tagsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    marginRight: 6,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
  },
  moreTagsText: {
    fontSize: 12,
    fontWeight: '500',
  },
  scoresContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scoreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12,
  },
  scoreLabel: {
    fontSize: 11,
    marginRight: 4,
  },
  scoreDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});