/**
 * MindmapModal Component
 *
 * Modal component for displaying and interacting with mindmaps in React Native
 */

import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  ActivityIndicator,
  ScrollView,
  Alert,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { currentColors } from '@/src/constants';
import { useThemeColor } from '@/src/hooks';
import { useMindmap } from '@/src/hooks/useMindmap';
import { MindmapModalProps, MindmapNode } from '@/src/types/mindmap';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

/**
 * Simple mindmap visualization component for React Native
 * Since we can't use complex graph libraries like @antv/x6 in React Native,
 * we'll create a simple tree-like visualization
 */
interface MindmapVisualizationProps {
  nodes: MindmapNode[];
  onNodePress?: (node: MindmapNode) => void;
  theme: 'light' | 'dark';
}

function MindmapVisualization({ nodes, onNodePress, theme }: MindmapVisualizationProps) {
  const textColor = useThemeColor({}, 'text');
  const cardBackground = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');

  // Find root nodes (nodes without parents)
  const rootNodes = nodes.filter(node => !node.parentNodeId);

  // Function to get children of a node
  const getChildren = (parentId: string): MindmapNode[] => {
    return nodes.filter(node => node.parentNodeId === parentId);
  };

  // Recursive component to render node tree
  const renderNode = (node: MindmapNode, level: number = 0): React.ReactNode => {
    const children = getChildren(node.nodeId);
    const isRoot = level === 0;

    return (
      <View key={node.nodeId} style={[styles.nodeContainer, { marginLeft: level * 20 }]}>
        <TouchableOpacity
          style={[
            styles.nodeCard,
            {
              backgroundColor: cardBackground,
              borderColor: borderColor,
              borderWidth: isRoot ? 2 : 1,
              borderLeftColor: isRoot ? '#007AFF' : borderColor,
              borderLeftWidth: isRoot ? 4 : 1,
            }
          ]}
          onPress={() => onNodePress?.(node)}
          activeOpacity={0.7}
        >
          <View style={styles.nodeHeader}>
            <Text style={[
              styles.nodeTitle,
              {
                color: textColor,
                fontWeight: isRoot ? '700' : '600',
                fontSize: isRoot ? 16 : 14
              }
            ]}>
              {node.title}
            </Text>
            {children.length > 0 && (
              <View style={styles.childrenIndicator}>
                <Text style={[styles.childrenCount, { color: '#007AFF' }]}>
                  {children.length}
                </Text>
              </View>
            )}
          </View>
          {node.content && node.content !== node.title && (
            <Text style={[styles.nodeContent, { color: textColor }]} numberOfLines={2}>
              {node.content}
            </Text>
          )}
        </TouchableOpacity>

        {/* Render children */}
        {children.map(child => renderNode(child, level + 1))}
      </View>
    );
  };

  if (nodes.length === 0) {
    return (
      <View style={styles.emptyState}>
        <Ionicons name="git-network-outline" size={48} color="#9CA3AF" />
        <Text style={[styles.emptyStateText, { color: textColor }]}>
          No mindmap nodes found
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.mindmapContainer} showsVerticalScrollIndicator={false}>
      <View style={styles.mindmapContent}>
        {rootNodes.map(rootNode => renderNode(rootNode, 0))}
      </View>
    </ScrollView>
  );
}

/**
 * Loading state component
 */
function MindmapLoadingState({ message }: { message: string }) {
  const textColor = useThemeColor({}, 'text');

  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color="#007AFF" />
      <Text style={[styles.loadingText, { color: textColor }]}>
        {message}
      </Text>
      <Text style={[styles.loadingSubtext, { color: textColor }]}>
        This process may take 1-2 minutes
      </Text>
    </View>
  );
}

/**
 * Error state component
 */
function MindmapErrorState({ error, onRetry }: { error: string; onRetry: () => void }) {
  const textColor = useThemeColor({}, 'text');

  return (
    <View style={styles.errorContainer}>
      <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
      <Text style={[styles.errorText, { color: textColor }]}>
        {error}
      </Text>
      <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
        <Text style={styles.retryButtonText}>Try Again</Text>
      </TouchableOpacity>
    </View>
  );
}

/**
 * Main MindmapModal component
 */
export function MindmapModal({
  visible,
  noteId,
  noteTitle,
  noteContent,
  mode,
  onClose,
  onSuccess
}: MindmapModalProps) {
  const textColor = useThemeColor({}, 'text');
  const backgroundColor = useThemeColor({}, 'background');
  const {
    nodes,
    isLoading,
    isGenerating,
    error,
    status,
    generateMindmap,
    fetchMindmapNodes,
    clearError,
    reset
  } = useMindmap();

  // Initialize mindmap when modal opens
  useEffect(() => {
    if (visible && noteId) {
      console.log('🚀 [MindmapModal] Modal opened for noteId:', noteId, 'mode:', mode);

      if (mode === 'create') {
        // Generate new mindmap
        generateMindmap(noteId);
      } else {
        // Fetch existing mindmap
        fetchMindmapNodes(noteId);
      }
    }
  }, [visible, noteId, mode, generateMindmap, fetchMindmapNodes]);

  // Reset state when modal closes
  useEffect(() => {
    if (!visible) {
      reset();
    }
  }, [visible, reset]);

  // Handle success callback
  useEffect(() => {
    if (status === 'success' && nodes.length > 0 && onSuccess) {
      onSuccess();
    }
  }, [status, nodes.length, onSuccess]);

  const handleNodePress = (node: MindmapNode) => {
    Alert.alert(
      node.title,
      node.content,
      [{ text: 'OK', style: 'default' }]
    );
  };

  const handleRetry = () => {
    clearError();
    if (mode === 'create') {
      generateMindmap(noteId);
    } else {
      fetchMindmapNodes(noteId);
    }
  };

  const getLoadingMessage = () => {
    switch (status) {
      case 'generating':
        return 'Generating mindmap from your note...';
      case 'polling':
        return 'Processing mindmap data...';
      default:
        return 'Loading mindmap...';
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <StatusBar backgroundColor="rgba(0,0,0,0.5)" barStyle="light-content" />

      {/* Backdrop with blur effect */}
      <View style={styles.backdrop}>
        <BlurView intensity={20} style={StyleSheet.absoluteFill} />
        <View style={styles.overlay} />

        {/* Modal Content */}
        <View style={styles.modalContainer}>
          <View style={[styles.modal, { backgroundColor }]}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.titleContainer}>
                <Ionicons name="git-network-outline" size={24} color="#007AFF" />
                <Text style={[styles.title, { color: textColor }]} numberOfLines={1}>
                  {noteTitle}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={24} color={textColor} />
              </TouchableOpacity>
            </View>

            {/* Content */}
            <View style={styles.content}>
              {isLoading || isGenerating ? (
                <MindmapLoadingState message={getLoadingMessage()} />
              ) : error ? (
                <MindmapErrorState error={error} onRetry={handleRetry} />
              ) : (
                <MindmapVisualization
                  nodes={nodes}
                  onNodePress={handleNodePress}
                  theme="light"
                />
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    width: '100%',
    height: '100%',
  },
  modal: {
    borderRadius: 12,
    width: screenWidth - 32,
    height: screenHeight * 0.85,
    maxWidth: '100%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  closeButton: {
    padding: 4,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  // Mindmap visualization styles
  mindmapContainer: {
    flex: 1,
  },
  mindmapContent: {
    paddingVertical: 8,
  },
  nodeContainer: {
    marginVertical: 4,
  },
  nodeCard: {
    padding: 12,
    borderRadius: 8,
    marginVertical: 2,
  },
  nodeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nodeTitle: {
    flex: 1,
    marginRight: 8,
  },
  nodeContent: {
    fontSize: 12,
    marginTop: 4,
    opacity: 0.8,
  },
  childrenIndicator: {
    backgroundColor: '#E3F2FD',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: 'center',
  },
  childrenCount: {
    fontSize: 10,
    fontWeight: '600',
  },
  // Loading state styles
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
    marginTop: 16,
    textAlign: 'center',
  },
  loadingSubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
    opacity: 0.7,
  },
  // Error state styles
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  errorText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
    lineHeight: 24,
  },
  retryButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  // Empty state styles
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyStateText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
});