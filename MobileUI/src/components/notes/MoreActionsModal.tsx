import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';

interface MoreActionsModalProps {
  visible: boolean;
  title: string;
  content: string;
  wordCount: number;
  onClose: () => void;
  onDuplicateNote: () => void;
  onClearAll: () => void;
}

export function MoreActionsModal({
  visible,
  title,
  content,
  wordCount,
  onClose,
  onDuplicateNote,
  onClearAll,
}: MoreActionsModalProps) {
  const handleShareNote = () => {
    onClose();
    Alert.alert('Share Note', 'Share functionality coming soon!');
  };

  const handleExportPDF = () => {
    onClose();
    Alert.alert('Export PDF', 'PDF export functionality coming soon!');
  };

  const handleDuplicate = () => {
    onClose();
    if (title.trim() || content.trim()) {
      Alert.alert(
        'Duplicate Note',
        'Create a copy of this note?',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Duplicate', 
            onPress: onDuplicateNote
          }
        ]
      );
    } else {
      Alert.alert('Empty Note', 'Add some content before duplicating.');
    }
  };

  const handleClearAll = () => {
    onClose();
    if (title.trim() || content.trim()) {
      Alert.alert(
        'Clear All Content',
        'This will delete all content in this note. Are you sure?',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Clear All', 
            style: 'destructive',
            onPress: onClearAll
          }
        ]
      );
    } else {
      Alert.alert('Note Empty', 'There is no content to clear.');
    }
  };

  const handleDocumentStats = () => {
    onClose();
    const chars = content.length;
    const charsNoSpaces = content.replace(/\s/g, '').length;
    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
    const paragraphs = content.split(/\n\s*\n/).filter(p => p.trim().length > 0).length;
    
    Alert.alert(
      'Document Statistics',
      `Words: ${wordCount}\nCharacters: ${chars}\nCharacters (no spaces): ${charsNoSpaces}\nSentences: ${sentences}\nParagraphs: ${paragraphs}`
    );
  };

  const handleHelp = () => {
    onClose();
    Alert.alert(
      'How to Use',
      '• Type your note content\n• Use the toolbar for formatting\n• Extract atoms to create study materials\n• Notes are auto-saved as you type'
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity 
        style={styles.moreModalOverlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.moreModalContent}>
          {/* Share Note */}
          <TouchableOpacity 
            style={styles.moreMenuItem}
            onPress={handleShareNote}
          >
            <Ionicons name="share-outline" size={20} color={useThemeColor({}, 'text')} />
            <Text style={[styles.moreMenuText, { color: useThemeColor({}, 'text') }]}>Share Note</Text>
          </TouchableOpacity>

          {/* Export as PDF */}
          <TouchableOpacity 
            style={styles.moreMenuItem}
            onPress={handleExportPDF}
          >
            <Ionicons name="document-text-outline" size={20} color={useThemeColor({}, 'text')} />
            <Text style={[styles.moreMenuText, { color: useThemeColor({}, 'text') }]}>Export as PDF</Text>
          </TouchableOpacity>

          {/* Duplicate Note */}
          <TouchableOpacity 
            style={styles.moreMenuItem}
            onPress={handleDuplicate}
          >
            <Ionicons name="copy-outline" size={20} color={useThemeColor({}, 'text')} />
            <Text style={[styles.moreMenuText, { color: useThemeColor({}, 'text') }]}>Duplicate Note</Text>
          </TouchableOpacity>

          {/* Clear All */}
          <TouchableOpacity 
            style={styles.moreMenuItem}
            onPress={handleClearAll}
          >
            <Ionicons name="trash-outline" size={20} color={useThemeColor({}, 'error')} />
            <Text style={[styles.moreMenuText, { color: useThemeColor({}, 'error') }]}>Clear All</Text>
          </TouchableOpacity>

          {/* Word Count Info */}
          <TouchableOpacity 
            style={styles.moreMenuItem}
            onPress={handleDocumentStats}
          >
            <Ionicons name="analytics-outline" size={20} color={useThemeColor({}, 'text')} />
            <Text style={[styles.moreMenuText, { color: useThemeColor({}, 'text') }]}>Document Stats</Text>
          </TouchableOpacity>

          {/* Help */}
          <TouchableOpacity 
            style={styles.moreMenuItem}
            onPress={handleHelp}
          >
            <Ionicons name="help-circle-outline" size={20} color={useThemeColor({}, 'text')} />
            <Text style={[styles.moreMenuText, { color: useThemeColor({}, 'text') }]}>Help</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  moreModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  moreModalContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    minWidth: 250,
    maxWidth: 300,
    marginHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  moreMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5E7',
  },
  moreMenuText: {
    fontSize: 16,
    marginLeft: 12,
    flex: 1,
  },
});
