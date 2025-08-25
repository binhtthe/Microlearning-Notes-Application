/**
 * Node Editor Modal Component
 * 
 * Advanced node editing modal for mobile mindmap functionality
 * Matches web frontend capabilities for node CRUD operations
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { MindmapNode, NodeEditMode, CreateMindmapNodeRequest, UpdateMindmapNodeRequest } from '@/src/types/mindmap';

interface NodeEditorModalProps {
  visible: boolean;
  mode: NodeEditMode;
  node?: MindmapNode | null;
  parentNode?: MindmapNode | null;
  noteId: string;
  onClose: () => void;
  onSave: (nodeData: CreateMindmapNodeRequest | UpdateMindmapNodeRequest) => Promise<void>;
  onDelete?: (nodeId: string) => Promise<void>;
}

export function NodeEditorModal({
  visible,
  mode,
  node,
  parentNode,
  noteId,
  onClose,
  onSave,
  onDelete
}: NodeEditorModalProps) {
  const textColor = useThemeColor({}, 'text');
  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [description, setDescription] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Initialize form data when modal opens
  useEffect(() => {
    if (visible) {
      if (mode === 'edit' && node) {
        setTitle(node.title || '');
        setContent(node.content || '');
        setDescription(node.description || '');
      } else if (mode === 'create') {
        setTitle('');
        setContent('');
        setDescription('');
      }
    }
  }, [visible, mode, node]);

  const handleSave = async () => {
    if (!title.trim() && !content.trim()) {
      Alert.alert('Validation Error', 'Please enter a title or content for the node.');
      return;
    }

    setIsLoading(true);
    try {
      if (mode === 'create') {
        const nodeData: CreateMindmapNodeRequest = {
          noteId,
          title: title.trim(),
          content: content.trim(),
          description: description.trim() || undefined,
          parentNodeId: parentNode?.nodeId || undefined,
        };
        await onSave(nodeData);
      } else if (mode === 'edit' && node) {
        const nodeData: UpdateMindmapNodeRequest = {
          title: title.trim(),
          content: content.trim(),
          description: description.trim() || undefined,
        };
        await onSave(nodeData);
      }
      onClose();
    } catch (error) {
      Alert.alert('Error', 'Failed to save node. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!node || !onDelete) return;

    Alert.alert(
      'Delete Node',
      `Are you sure you want to delete "${node.title}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsLoading(true);
            try {
              await onDelete(node.nodeId);
              onClose();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete node. Please try again.');
            } finally {
              setIsLoading(false);
            }
          }
        }
      ]
    );
  };

  const getModalTitle = () => {
    switch (mode) {
      case 'create':
        return 'Create New Node';
      case 'edit':
        return 'Edit Node';
      default:
        return 'Node Details';
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView 
        style={[styles.container, { backgroundColor }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={onClose}
            disabled={isLoading}
          >
            <Text style={[styles.headerButtonText, { color: '#007AFF' }]}>Cancel</Text>
          </TouchableOpacity>
          
          <Text style={[styles.headerTitle, { color: textColor }]}>
            {getModalTitle()}
          </Text>
          
          <TouchableOpacity
            style={[styles.headerButton, isLoading && styles.disabledButton]}
            onPress={handleSave}
            disabled={isLoading}
          >
            <Text style={[
              styles.headerButtonText, 
              { color: isLoading ? '#999' : '#007AFF' },
              styles.saveButtonText
            ]}>
              {isLoading ? 'Saving...' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content */}
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Parent Node Info */}
          {parentNode && mode === 'create' && (
            <View style={[styles.parentInfo, { backgroundColor: cardBackground, borderColor }]}>
              <Ionicons name="arrow-up-outline" size={16} color="#666" />
              <Text style={[styles.parentInfoText, { color: textColor }]}>
                Creating child node under: {parentNode.title}
              </Text>
            </View>
          )}

          {/* Title Input */}
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: textColor }]}>Title</Text>
            <TextInput
              style={[styles.textInput, { 
                backgroundColor: cardBackground, 
                borderColor, 
                color: textColor 
              }]}
              value={title}
              onChangeText={setTitle}
              placeholder="Enter node title..."
              placeholderTextColor="#999"
              editable={!isLoading}
            />
          </View>

          {/* Content Input */}
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: textColor }]}>Content</Text>
            <TextInput
              style={[styles.textArea, { 
                backgroundColor: cardBackground, 
                borderColor, 
                color: textColor 
              }]}
              value={content}
              onChangeText={setContent}
              placeholder="Enter node content..."
              placeholderTextColor="#999"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              editable={!isLoading}
            />
          </View>

          {/* Description Input */}
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: textColor }]}>Description (Optional)</Text>
            <TextInput
              style={[styles.textArea, { 
                backgroundColor: cardBackground, 
                borderColor, 
                color: textColor 
              }]}
              value={description}
              onChangeText={setDescription}
              placeholder="Enter additional description..."
              placeholderTextColor="#999"
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              editable={!isLoading}
            />
          </View>

          {/* Delete Button for Edit Mode */}
          {mode === 'edit' && node && onDelete && (
            <TouchableOpacity
              style={[styles.deleteButton, isLoading && styles.disabledButton]}
              onPress={handleDelete}
              disabled={isLoading}
            >
              <Ionicons name="trash-outline" size={20} color="#FF3B30" />
              <Text style={styles.deleteButtonText}>Delete Node</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    paddingTop: 50, // Account for status bar
  },
  headerButton: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    minWidth: 60,
  },
  headerButtonText: {
    fontSize: 16,
    fontWeight: '500',
  },
  saveButtonText: {
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },
  disabledButton: {
    opacity: 0.5,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  parentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 16,
    marginBottom: 8,
  },
  parentInfoText: {
    fontSize: 14,
    marginLeft: 8,
    flex: 1,
  },
  inputGroup: {
    marginTop: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 100,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FED7D7',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 32,
    marginBottom: 32,
  },
  deleteButtonText: {
    color: '#FF3B30',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
