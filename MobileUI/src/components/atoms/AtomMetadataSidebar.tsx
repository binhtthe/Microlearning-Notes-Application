import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import DropDownPicker from 'react-native-dropdown-picker';
import { useThemeColor } from '@/src/hooks';
import { notesService } from '@/src/services/api/notesService';
import { useAuth } from '@/src/context/AuthContext';

interface Note {
  noteId: string;
  title: string;
  createdAt: string;
}

const NO_SOURCE_NOTE = 'NO_SOURCE_NOTE';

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
  const [openSourceNote, setOpenSourceNote] = useState(false);
  const [sourceNoteValue, setSourceNoteValue] = useState<string>(sourceNoteId || NO_SOURCE_NOTE);
  
  
  // Theme colors
  const textColor = useThemeColor({}, 'text');
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const tintColor = useThemeColor({}, 'tint');
  const mutedColor = useThemeColor({}, 'tabIconDefault');

  // Get user information from auth context
  const { user } = useAuth();

  // Transform notes for dropdown
  const dropdownItems = [
    { label: 'No source note', value: NO_SOURCE_NOTE },
    ...notes.map(note => ({
      label: note.title,
      value: note.noteId,
    }))
  ];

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

  // Sync sourceNoteValue with sourceNoteId prop
  useEffect(() => {
    const newValue = sourceNoteId || NO_SOURCE_NOTE;
    if (sourceNoteValue !== newValue) {
      setSourceNoteValue(newValue);
    }
  }, [sourceNoteId]);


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

  // Handle source note change
  const handleSourceNoteChange = (value: string) => {
    setSourceNoteValue(value);
    const newValue = value === NO_SOURCE_NOTE ? null : value;
    const currentValue = sourceNoteId;
    // Only call onChange if value actually changed
    if (newValue !== currentValue) {
      onSourceNoteChange(newValue);
    }
  };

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
            style={{ width: "100%", height: 40 }}
            minimumValue={1.0}
            maximumValue={5.0}
            step={0.1}
            value={importance}
            onSlidingComplete={(value) => {
              // Only call onChange if value actually changed
              if (Math.abs(value - importance) > 0.05) {
                onImportanceChange(value);
              }
            }}
            minimumTrackTintColor="#eab308"
            maximumTrackTintColor="#e5e7eb"
            thumbTintColor="#eab308"
          />
        </View>

        {/* Difficulty Section */}
        <View style={styles.scoreSection}>
          <View style={styles.scoreHeader}>
            <View style={styles.scoreLabel}>
              <MaterialCommunityIcons name="bug" size={14} color="#9333EA" />
              <Text style={[styles.scoreName, { color: textColor }]}>Difficulty</Text>
            </View>
            <Text style={[styles.scoreValue, { color: textColor }]}>
              {difficulty.toFixed(1)}/5.0
            </Text>
          </View>
          <Slider
            style={{ width: "100%", height: 40 }}
            minimumValue={1.0}
            maximumValue={5.0}
            step={0.1}
            value={difficulty}
            onSlidingComplete={(value) => {
              // Only call onChange if value actually changed
              if (Math.abs(value - difficulty) > 0.05) {
                onDifficultyChange(value);
              }
            }}
            minimumTrackTintColor="#9333ea"
            maximumTrackTintColor="#e5e7eb"
            thumbTintColor="#9333ea"
          />
        </View>
      </View>

      {/* Source Note Section */}
      <View style={[styles.section, { zIndex: 1000 }]}>
        <View style={styles.sectionHeader}>
          <Ionicons name="document-text-outline" size={20} color={tintColor} />
          <Text style={[styles.sectionTitle, { color: textColor }]}>Source Note</Text>
        </View>
        
        <View style={[styles.dropdownContainer, { zIndex: 1000 }]}>
          <DropDownPicker
            open={openSourceNote}
            value={sourceNoteValue}
            items={dropdownItems}
            setOpen={setOpenSourceNote}
            setValue={setSourceNoteValue}
            onChangeValue={(value) => {
              if (value) {
                const newValue = value === NO_SOURCE_NOTE ? null : value;
                const currentValue = sourceNoteId;
                // Only call onChange if value actually changed
                if (newValue !== currentValue) {
                  onSourceNoteChange(newValue);
                }
              }
            }}
            loading={isLoadingNotes}
            placeholder="Select a source note"
            style={{
              backgroundColor: cardColor,
              borderColor: borderColor,
              minHeight: 36,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 4,
            }}
            textStyle={{
              color: textColor,
              fontSize: 14,
              fontWeight: '400',
              lineHeight: 20,
              textAlign: 'left',
              textAlignVertical: 'center',
            }}
            dropDownContainerStyle={{
              backgroundColor: cardColor,
              borderColor: borderColor,
              borderWidth: 1,
              borderTopWidth: 0,
              borderRadius: 8,
              borderTopLeftRadius: 0,
              borderTopRightRadius: 0,
              maxHeight: 200,
            }}
            listMode="SCROLLVIEW"
            scrollViewProps={{
              nestedScrollEnabled: true,
            }}
            dropDownDirection="BOTTOM"
            placeholderStyle={{
              color: mutedColor,
              fontSize: 14,
              fontWeight: '400',
            }}
            listItemLabelStyle={{
              color: textColor,
              fontSize: 14,
              fontWeight: '400',
              textAlign: 'left',
              width: '100%',
            }}
            listItemContainerStyle={{
              height: 36,
              justifyContent: 'center',
              alignItems: 'center',
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: borderColor,
              paddingHorizontal: 12,
            }}
            selectedItemContainerStyle={{
              backgroundColor: tintColor + '10',
            }}
            selectedItemLabelStyle={{
              color: tintColor,
              fontWeight: '500',
            }}
            showArrowIcon={true}
            ArrowDownIconComponent={({ style }) => (
              <Ionicons name="chevron-down" size={20} color={mutedColor} />
            )}
            ArrowUpIconComponent={({ style }) => (
              <Ionicons name="chevron-up" size={20} color={mutedColor} />
            )}
          />
        </View>
        {/* Add flexible space for dropdown when open */}
        {openSourceNote && <View style={{ flex: 1, minHeight: 100 }} />}
      </View>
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
    marginBottom: 16,
  },
  assessmentTitle: {
    fontSize: 14,
    fontWeight: '500',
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
  dropdownContainer: {
    marginTop: 8,
    marginBottom: 0,
  },
});
