import React, { useState } from 'react';
import {
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Components
import { ThemedText, ThemedView } from '@/src/components/shared/common';

// Hooks and Services
import { useThemeColor } from '@/src/hooks';
import { useAuth } from '@/src/context/AuthContext';
import { currentColors } from '@/src/constants';

export default function CreateAtomScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  
  // State
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [importanceScore, setImportanceScore] = useState(3);
  const [difficultyScore, setDifficultyScore] = useState(3);
  const [isSaving, setIsSaving] = useState(false);

  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');

  // Add tag
  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  // Remove tag
  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  // Save atom (placeholder - will implement with API)
  const handleSaveAtom = async () => {
    if (!title.trim() || !content.trim()) {
      Alert.alert('Error', 'Please enter both title and content for the atom.');
      return;
    }

    if (!user?.userid) {
      Alert.alert('Error', 'User not authenticated.');
      return;
    }

    setIsSaving(true);
    try {
      // TODO: Implement API call to create atom
      console.log('Creating atom:', {
        title: title.trim(),
        content: content.trim(),
        tags,
        importanceScore,
        difficultyScore,
        userId: user.userid,
      });

      // For now, just show success and navigate back
      Alert.alert('Success', 'Atom created successfully!', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      console.error('Error creating atom:', error);
      Alert.alert('Error', 'Failed to create atom. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // Render score selector
  const renderScoreSelector = (label: string, value: number, onChange: (value: number) => void) => (
    <View style={styles.scoreSection}>
      <ThemedText style={styles.scoreLabel}>{label}: {value}/5</ThemedText>
      <View style={styles.scoreButtons}>
        {[1, 2, 3, 4, 5].map((score) => (
          <TouchableOpacity
            key={score}
            style={[
              styles.scoreButton,
              { backgroundColor: score <= value ? currentColors.primary : currentColors.muted + '30' }
            ]}
            onPress={() => onChange(score)}
          >
            <ThemedText style={[
              styles.scoreButtonText,
              { color: score <= value ? currentColors.card : currentColors.text }
            ]}>
              {score}
            </ThemedText>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      <StatusBar style="auto" />
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={textColor} />
        </TouchableOpacity>
        
        <ThemedText style={styles.headerTitle}>Create Atom</ThemedText>
        
        <TouchableOpacity 
          style={[styles.saveButton, { opacity: isSaving ? 0.6 : 1 }]}
          onPress={handleSaveAtom}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={currentColors.primary} />
          ) : (
            <Ionicons name="checkmark" size={24} color={currentColors.primary} />
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView 
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          {/* Title Input */}
          <View style={styles.inputSection}>
            <ThemedText style={styles.inputLabel}>Title</ThemedText>
            <TextInput
              style={[styles.titleInput, { color: textColor, borderColor: currentColors.border }]}
              value={title}
              onChangeText={setTitle}
              placeholder="Enter atom title..."
              placeholderTextColor={currentColors.muted}
              maxLength={100}
            />
          </View>

          {/* Content Input */}
          <View style={styles.inputSection}>
            <ThemedText style={styles.inputLabel}>Content</ThemedText>
            <TextInput
              style={[styles.contentInput, { color: textColor, borderColor: currentColors.border }]}
              value={content}
              onChangeText={setContent}
              placeholder="Enter atom content..."
              placeholderTextColor={currentColors.muted}
              multiline
              textAlignVertical="top"
              maxLength={1000}
            />
          </View>

          {/* Tags Section */}
          <View style={styles.inputSection}>
            <ThemedText style={styles.inputLabel}>Tags</ThemedText>
            
            {/* Tag Input */}
            <View style={styles.tagInputContainer}>
              <TextInput
                style={[styles.tagInput, { color: textColor, borderColor: currentColors.border }]}
                value={tagInput}
                onChangeText={setTagInput}
                placeholder="Add tag..."
                placeholderTextColor={currentColors.muted}
                onSubmitEditing={handleAddTag}
                returnKeyType="done"
              />
              <TouchableOpacity style={styles.addTagButton} onPress={handleAddTag}>
                <Ionicons name="add" size={20} color={currentColors.primary} />
              </TouchableOpacity>
            </View>

            {/* Tags Display */}
            {tags.length > 0 && (
              <View style={styles.tagsContainer}>
                {tags.map((tag, index) => (
                  <View key={index} style={[styles.tag, { backgroundColor: currentColors.primary + '20' }]}>
                    <ThemedText style={[styles.tagText, { color: currentColors.primary }]}>
                      {tag}
                    </ThemedText>
                    <TouchableOpacity onPress={() => handleRemoveTag(tag)}>
                      <Ionicons name="close" size={16} color={currentColors.primary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Scores Section */}
          <View style={styles.scoresContainer}>
            {renderScoreSelector('Importance', importanceScore, setImportanceScore)}
            {renderScoreSelector('Difficulty', difficultyScore, setDifficultyScore)}
          </View>

          {/* Bottom Padding */}
          <View style={{ height: 100 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },
  saveButton: {
    padding: 8,
  },
  content: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 20,
  },
  inputSection: {
    marginTop: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  titleInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: currentColors.card,
  },
  contentInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 120,
    backgroundColor: currentColors.card,
  },
  tagInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tagInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: currentColors.card,
  },
  addTagButton: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: currentColors.primary + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  tagText: {
    fontSize: 14,
    fontWeight: '500',
  },
  scoresContainer: {
    marginTop: 24,
    gap: 20,
  },
  scoreSection: {
    gap: 8,
  },
  scoreLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  scoreButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  scoreButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});