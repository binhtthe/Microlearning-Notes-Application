import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { useThemeColor } from '@/src/hooks';
import { notesService } from '@/src/services/api/notesService';
import { useAuth } from '@/src/context/AuthContext';

interface Note {
  noteId: string;
  title: string;
  createdAt: string;
}

interface AtomMetadataSidebarProps {
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  difficulty: number;
  onDifficultyChange: (difficulty: number) => void;
  importance: number;
  onImportanceChange: (importance: number) => void;
  sourceNoteId: string | null;
  onSourceNoteChange: (noteId: string | null) => void;
}

export function AtomMetadataSidebar({
  tags,
  onTagsChange,
  difficulty,
  onDifficultyChange,
  importance,
  onImportanceChange,
  sourceNoteId,
  onSourceNoteChange,
}: AtomMetadataSidebarProps) {
  const [newTag, setNewTag] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState(true);
  const [showNotesModal, setShowNotesModal] = useState(false);

  // Theme colors
  const textColor = useThemeColor({}, 'text');
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const mutedColor = useThemeColor({}, 'tabIconDefault');

  // Get user information from auth context
  const { user } = useAuth();

  // Fetch user's notes for source selection
  useEffect(() => {
    const fetchNotes = async () => {
      try {
        setIsLoadingNotes(true);
        
        if (!user?.userid) {
          setNotes([]);
          return;
        }

        const response = await notesService.getNotesByUser(user.userid);
        
        if (response.data?.success && response.data.data) {
          const transformedNotes: Note[] = response.data.data.map((note: any) => ({
            noteId: note.noteId,
            title: note.title,
            createdAt: note.createdAt
          }));
          setNotes(transformedNotes);
        } else {
          setNotes([]);
        }
      } catch (error) {
        console.error("Failed to fetch notes:", error);
        setNotes([]);
      } finally {
        setIsLoadingNotes(false);
      }
    };

    fetchNotes();
  }, [user]);

  const handleAddTag = () => {
    if (newTag.trim() && !tags.includes(newTag.trim())) {
      onTagsChange([...tags, newTag.trim()]);
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onTagsChange(tags.filter(tag => tag !== tagToRemove));
  };

  const handleKeyPress = (event: any) => {
    if (event.nativeEvent.key === 'Enter') {
      handleAddTag();
    }
  };

  const getSelectedNoteName = () => {
    if (!sourceNoteId) return 'No source note';
    const selectedNote = notes.find(note => note.noteId === sourceNoteId);
    return selectedNote ? selectedNote.title : 'Unknown note';
  };

  const renderNoteItem = ({ item }: { item: Note }) => (
    <TouchableOpacity
      style={[styles.noteItem, { 
        backgroundColor: cardColor,
        borderColor: borderColor
      }]}
      onPress={() => {
        onSourceNoteChange(item.noteId);
        setShowNotesModal(false);
      }}
    >
      <Text style={[styles.noteTitle, { color: textColor }]} numberOfLines={2}>
        {item.title}
      </Text>
      <Text style={[styles.noteDate, { color: mutedColor }]}>
        {new Date(item.createdAt).toLocaleDateString()}
      </Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={[styles.container, { backgroundColor }]} showsVerticalScrollIndicator={false}>
      {/* Tags Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="pricetag-outline" size={20} color={tintColor} />
          <Text style={[styles.sectionTitle, { color: textColor }]}>Tags</Text>
        </View>

        {/* Tag Input */}
        <View style={styles.tagInputContainer}>
          <TextInput
            style={[styles.tagInput, { 
              color: textColor,
              backgroundColor: cardColor,
              borderColor: borderColor
            }]}
            value={newTag}
            onChangeText={setNewTag}
            onSubmitEditing={handleAddTag}
            onKeyPress={handleKeyPress}
            placeholder="Add a tag..."
            placeholderTextColor={mutedColor}
            returnKeyType="done"
          />
          <TouchableOpacity 
            style={[styles.addTagButton, { backgroundColor: tintColor }]}
            onPress={handleAddTag}
          >
            <Ionicons name="add" size={20} color="white" />
          </TouchableOpacity>
        </View>

        {/* Tags Display */}
        {tags.length > 0 && (
          <View style={styles.tagsContainer}>
            {tags.map((tag, index) => (
              <View key={index} style={[styles.tag, { backgroundColor: tintColor + '20' }]}>
                <Text style={[styles.tagText, { color: tintColor }]}>
                  {tag}
                </Text>
                <TouchableOpacity onPress={() => handleRemoveTag(tag)}>
                  <Ionicons name="close" size={16} color={tintColor} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Assessment Scores Section */}
      <View style={[styles.assessmentContainer, {
        backgroundColor: cardColor,
        borderColor: borderColor
      }]}>
        {/* Header */}
        <View style={styles.assessmentHeader}>
          <Text style={[styles.assessmentTitle, { color: textColor }]}>Assessment Scores</Text>
          <Text style={[styles.assessmentSubtitle, { color: mutedColor }]}>AI-generated • Editable</Text>
        </View>

        {/* Importance Section */}
        <View style={styles.scoreSection}>
          <View style={styles.scoreHeader}>
            <View style={styles.scoreLabel}>
              <Ionicons name="star" size={14} color="#F59E0B" />
              <Text style={[styles.scoreName, { color: textColor }]}>Importance</Text>
            </View>
            <Text style={[styles.scoreValue, { color: textColor }]}>
              {importance.toFixed(1)}/5.0
            </Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={1.0}
            maximumValue={5.0}
            step={0.1}
            value={importance}
            onValueChange={onImportanceChange}
            minimumTrackTintColor="#eab308"
            maximumTrackTintColor="#e5e7eb"
            thumbTintColor="#eab308"
            thumbStyle={{ 
              backgroundColor: "#eab308",
              width: 20,
              height: 20
            }}
          />
        </View>

        {/* Difficulty Section */}
        <View style={styles.scoreSection}>
          <View style={styles.scoreHeader}>
            <View style={styles.scoreLabel}>
              <Ionicons name="school" size={14} color="#9333EA" />
              <Text style={[styles.scoreName, { color: textColor }]}>Difficulty</Text>
            </View>
            <Text style={[styles.scoreValue, { color: textColor }]}>
              {difficulty.toFixed(1)}/5.0
            </Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={1.0}
            maximumValue={5.0}
            step={0.1}
            value={difficulty}
            onValueChange={onDifficultyChange}
            minimumTrackTintColor="#9333ea"
            maximumTrackTintColor="#e5e7eb"
            thumbTintColor="#9333ea"
            thumbStyle={{ 
              backgroundColor: "#9333ea",
              width: 20,
              height: 20
            }}
          />
        </View>
      </View>

      {/* Source Note Assignment Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="document-text-outline" size={20} color={tintColor} />
          <Text style={[styles.sectionTitle, { color: textColor }]}>Source Note</Text>
        </View>

        <TouchableOpacity
          style={[styles.sourceNoteButton, { 
            backgroundColor: cardColor,
            borderColor: borderColor
          }]}
          onPress={() => setShowNotesModal(true)}
          disabled={isLoadingNotes}
        >
          <Text style={[styles.sourceNoteText, { color: textColor }]} numberOfLines={1}>
            {isLoadingNotes ? 'Loading notes...' : getSelectedNoteName()}
          </Text>
          <Ionicons name="chevron-down" size={20} color={mutedColor} />
        </TouchableOpacity>
      </View>

      {/* Notes Selection Modal */}
      <Modal
        visible={showNotesModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={[styles.modalContainer, { backgroundColor }]}>
          <View style={[styles.modalHeader, { borderBottomColor: borderColor }]}>
            <Text style={[styles.modalTitle, { color: textColor }]}>Select Source Note</Text>
            <TouchableOpacity onPress={() => setShowNotesModal(false)}>
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.noteItem, { 
              backgroundColor: cardColor,
              borderColor: borderColor
            }]}
            onPress={() => {
              onSourceNoteChange(null);
              setShowNotesModal(false);
            }}
          >
            <Text style={[styles.noteTitle, { color: textColor }]}>
              No source note
            </Text>
          </TouchableOpacity>

          <FlatList
            data={notes}
            renderItem={renderNoteItem}
            keyExtractor={(item) => item.noteId}
            style={styles.notesList}
            showsVerticalScrollIndicator={false}
          />
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  tagInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  tagInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
  },
  addTagButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
  assessmentContainer: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  assessmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  assessmentTitle: {
    fontSize: 14,
    fontWeight: '500',
  },
  assessmentSubtitle: {
    fontSize: 12,
  },
  scoreSection: {
    marginBottom: 16,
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
    gap: 8,
  },
  scoreName: {
    fontSize: 14,
  },
  scoreValue: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  slider: {
    width: '100%',
    height: 40,
  },
  sourceNoteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  sourceNoteText: {
    flex: 1,
    fontSize: 16,
    marginRight: 8,
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  notesList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  noteItem: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginVertical: 4,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  noteDate: {
    fontSize: 12,
  },
});
