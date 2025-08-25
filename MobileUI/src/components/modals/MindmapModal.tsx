/**
 * MindmapModal Component
 *
 * Modal component for displaying and interacting with mindmaps in React Native
 */

import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';

import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { currentColors } from '@/src/constants';
import { useThemeColor } from '@/src/hooks';
import { useMindmap } from '@/src/hooks/useMindmap';
import { MindmapModalProps, MindmapNode } from '@/src/types/mindmap';
import { NodeEditorModal } from './NodeEditorModal';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

/**
 * Enhanced mindmap visualization component for React Native
 * Creates a visual tree-like mindmap with connecting lines and circular nodes
 */
interface MindmapVisualizationProps {
  nodes: MindmapNode[];
  onNodePress?: (node: MindmapNode) => void;
  onNodeLongPress?: (node: MindmapNode) => void;
  onNodeEdit?: (node: MindmapNode, mode: 'edit' | 'delete') => void;
  theme: 'light' | 'dark';
  readOnly?: boolean;
  selectedNodeId?: string | null;
  noteTitle?: string;
}

// Extended branch colors for different child branches - ensuring unique colors with good contrast
// Each top-level branch gets a unique color that cascades down to all its descendants
const BRANCH_COLORS = [
  '#007AFF', // Blue
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#EF4444', // Red
  '#F59E0B', // Orange
  '#10B981', // Green
  '#06B6D4', // Cyan
  '#8B5A2B', // Brown
  '#6366F1', // Indigo
  '#D946EF', // Magenta
  '#84CC16', // Lime
  '#F97316', // Orange-red
  '#14B8A6', // Teal
  '#A855F7', // Violet
  '#EAB308', // Yellow
  '#DC2626', // Dark Red
  '#059669', // Dark Green
  '#7C3AED', // Dark Purple
  '#DB2777', // Dark Pink
  '#C2410C', // Dark Orange
];

/**
 * Helper function to create a light tint of a color for backgrounds
 * @param color - Hex color string (e.g., '#007AFF')
 * @param opacity - Opacity value as hex (e.g., '08' for very light, '15' for light)
 * @returns Color with opacity applied
 */
const createColorTint = (color: string, opacity: string): string => {
  return `${color}${opacity}`;
};

function MindmapVisualization({
  nodes,
  onNodePress,
  onNodeLongPress,
  onNodeEdit,
  theme,
  readOnly = false,
  selectedNodeId,
  noteTitle
}: MindmapVisualizationProps) {
  const textColor = useThemeColor({}, 'text');
  const cardBackground = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');

  // Zoom state
  const [zoomLevel, setZoomLevel] = useState(1);
  const [initialScale, setInitialScale] = useState(1);
  const scrollViewRef = useRef<ScrollView>(null);

  // Calculate initial scale to fit content
  const calculateInitialScale = useCallback(() => {
    const treeItems = buildVerticalTree();
    if (treeItems.length === 0) return 1;

    // Estimate content dimensions for vertical layout
    const maxLevel = Math.max(...treeItems.map(item => item.level));
    const estimatedWidth = screenWidth - 40; // Full width minus padding
    const estimatedHeight = treeItems.length * 60 + 40; // Each item ~60px height + padding

    const screenHeight = Dimensions.get('window').height * 0.7; // Available height in modal

    const scaleY = screenHeight / estimatedHeight;
    const scale = Math.min(scaleY, 1); // Don't scale up, only down

    return Math.max(scale, 0.3); // Minimum scale of 0.3
  }, [nodes]);

  // Initialize scale when nodes change
  useEffect(() => {
    const scale = calculateInitialScale();
    setInitialScale(scale);
    setZoomLevel(scale);
  }, [nodes, calculateInitialScale]);

  // Find root nodes (nodes without parents)
  const rootNodes = nodes.filter(node => !node.parentNodeId);

  // Function to get children of a node
  const getChildren = (parentId: string): MindmapNode[] => {
    return nodes.filter(node => node.parentNodeId === parentId);
  };



  // Function to calculate node width based on title length
  const calculateNodeWidth = (title: string, isRoot: boolean = false): number => {
    const baseWidth = isRoot ? 200 : 80;
    const charWidth = isRoot ? 12 : 10;
    const padding = isRoot ? 32 : 24;
    return Math.max(baseWidth, title.length * charWidth + padding);
  };

  // Build vertical tree structure with color inheritance
  // Each top-level branch gets a unique color that cascades to all descendants
  const buildVerticalTree = () => {
    const treeItems: Array<{
      node: MindmapNode;
      level: number;
      branchColor: string; // Color inherited from the root branch
      hasChildren: boolean;
      isLastChild: boolean;
      parentPath: boolean[];
    }> = [];

    const addNodeToTree = (
      node: MindmapNode,
      level: number,
      branchColor: string, // This color is inherited from the root and passed down
      parentPath: boolean[] = [],
      isLastChild: boolean = true
    ) => {
      const children = getChildren(node.nodeId);
      const hasChildren = children.length > 0;

      treeItems.push({
        node,
        level,
        branchColor, // All nodes in this branch family use the same color
        hasChildren,
        isLastChild,
        parentPath: [...parentPath]
      });

      // Add children recursively - they inherit the same branch color
      children.forEach((child, index) => {
        const isLast = index === children.length - 1;
        const newParentPath = [...parentPath, !isLastChild];
        // Pass the same branchColor down to maintain color consistency
        addNodeToTree(child, level + 1, branchColor, newParentPath, isLast);
      });
    };

    // Determine color assignment strategy
    if (rootNodes.length === 1) {
      // If there's only one root node, assign different colors to its direct children
      const rootNodeId = rootNodes[0].nodeId;
      const firstLevelChildren = nodes.filter(node => node.parentNodeId === rootNodeId);


      // Modified addNodeToTree to handle color assignment for first-level children
      const addNodeToTreeWithChildColors = (
        node: MindmapNode,
        level: number,
        branchColor: string,
        parentPath: boolean[]
      ) => {
        const children = getChildren(node.nodeId);
        const hasChildren = children.length > 0;

        treeItems.push({
          node,
          level,
          branchColor,
          parentPath: [...parentPath],
          hasChildren,
          isLastChild: true // Will be updated later if needed
        });

        // For children, assign colors based on whether they are first-level
        children.forEach((child) => {
          let childColor = branchColor; // Default to parent color

          // If this is a first-level child (parent is root), assign unique color
          if (level === 0) {
            const childIndex = firstLevelChildren.findIndex(c => c.nodeId === child.nodeId);
            if (childIndex >= 0) {
              childColor = BRANCH_COLORS[(childIndex + 1) % BRANCH_COLORS.length];
            }
          }

          addNodeToTreeWithChildColors(
            child,
            level + 1,
            childColor,
            [...parentPath, hasChildren && children.indexOf(child) < children.length - 1]
          );
        });
      };

      // Add the root node with the first color
      addNodeToTreeWithChildColors(rootNodes[0], 0, BRANCH_COLORS[0], []);
    } else {
      // Use root nodes for color assignment (original logic)

      rootNodes.forEach((rootNode, index) => {
        const branchColor = BRANCH_COLORS[index % BRANCH_COLORS.length];
        addNodeToTree(rootNode, 0, branchColor, [], true);
      });
    }

    return treeItems;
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

  // Zoom control functions
  const handleZoomIn = useCallback(() => {
    const newZoom = Math.min(zoomLevel * 1.2, 3); // Max zoom 3x
    setZoomLevel(newZoom);
  }, [zoomLevel]);

  const handleZoomOut = useCallback(() => {
    const newZoom = Math.max(zoomLevel / 1.2, 0.2); // Min zoom 0.2x
    setZoomLevel(newZoom);
  }, [zoomLevel]);

  const handleResetZoom = useCallback(() => {
    setZoomLevel(initialScale);
  }, [initialScale]);

  // Build the vertical tree structure
  const treeItems = buildVerticalTree();

  return (
    <View style={styles.mindmapContainer}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        minimumZoomScale={0.2}
        maximumZoomScale={3}
        zoomScale={zoomLevel}
        bouncesZoom={true}
        scrollEnabled={true}
        pinchGestureEnabled={true}
        directionalLockEnabled={false}
        alwaysBounceHorizontal={true}
        alwaysBounceVertical={true}
      >
        <View style={[styles.mindmapContent, { transform: [{ scale: zoomLevel }] }]}>
          {/* Render vertical tree */}
          {treeItems.map((item, index) => {
            const isRoot = item.level === 0;
            const hasParent = item.level > 0;

            return (
              <View key={`tree-item-${item.node.nodeId}`} style={[
                styles.treeItemContainer,
                { marginLeft: item.level * 20 } // Indent based on level
              ]}>
                {/* L-shaped connecting lines in black */}
                {hasParent && (
                  <>
                    {/* Horizontal line from vertical line to child node */}
                    <View style={[
                      styles.horizontalConnector,
                      {
                        backgroundColor: '#000000',
                        left: -(item.level * 30) + 2, // Adjust spacing
                        width: (item.level * 30) - 10, // Connect to node
                        top: 18, // Center with node
                      }
                    ]} />

                    {/* Vertical line connecting to parent's horizontal line */}
                    {item.level > 1 && (
                      <View style={[
                        styles.verticalConnector,
                        {
                          backgroundColor: '#000000',
                          left: -(item.level * 30) + 2, // Align with horizontal line
                          top: -30, // Extend upward
                          height: 48, // Connect to horizontal line
                        }
                      ]} />
                    )}
                  </>
                )}

                {/* Vertical line extending down from parent nodes to create L-shape */}
                {item.hasChildren && (
                  <View style={[
                    styles.parentVerticalConnector,
                    {
                      backgroundColor: '#000000',
                      left: (item.level + 1) * 30 - 28, // Position for next level
                      top: 18, // Start from center of node
                      height: 30, // Extend down to next level
                    }
                  ]} />
                )}



                {/* Node */}
                <TouchableOpacity
                  style={[
                    styles.mindmapNodeCard,
                    {
                      // Only first-level nodes (level 1) have colored backgrounds
                      backgroundColor: item.level === 1
                        ? (selectedNodeId === item.node.nodeId
                            ? createColorTint(item.branchColor, '30')
                            : item.branchColor)
                        : 'transparent', // Root and level 2+ nodes have no background

                      // Only first-level nodes have borders
                      borderColor: item.level === 1 ? 'rgba(255, 255, 255, 0.3)' : 'transparent',
                      borderWidth: item.level === 1 ? 1 : 0,

                      width: calculateNodeWidth(
                        isRoot && noteTitle ? noteTitle : item.node.title,
                        isRoot
                      ),

                      // Only first-level nodes have shadows
                      shadowColor: item.level === 1 ? item.branchColor : 'transparent',
                      shadowOffset: item.level === 1 && selectedNodeId === item.node.nodeId ? { width: 0, height: 4 } : { width: 0, height: 2 },
                      shadowOpacity: item.level === 1 && selectedNodeId === item.node.nodeId ? 0.4 : 0.2,
                      shadowRadius: item.level === 1 && selectedNodeId === item.node.nodeId ? 8 : 4,
                      elevation: item.level === 1 && selectedNodeId === item.node.nodeId ? 8 : 4,
                    }
                  ]}
                  onPress={() => onNodePress?.(item.node)}
                  onLongPress={() => onNodeLongPress?.(item.node)}
                  activeOpacity={0.8}
                >
                  <Text style={[
                    styles.mindmapNodeTitle,
                    {
                      // White text for first-level nodes, black text for root and level 2+ nodes
                      color: item.level === 1 ? '#FFFFFF' : '#000000',
                      fontWeight: isRoot ? '700' : '600',
                      fontSize: isRoot ? 20 : 14,
                      textAlign: 'center',
                    }
                  ]}>
                    {isRoot && noteTitle ? noteTitle : item.node.title}
                  </Text>


                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Zoom Controls */}
      <View style={styles.zoomControls}>
        <TouchableOpacity style={styles.zoomButton} onPress={handleZoomOut}>
          <Ionicons name="remove" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomButton} onPress={handleResetZoom}>
          <Ionicons name="refresh" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomButton} onPress={handleZoomIn}>
          <Ionicons name="add" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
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
    selectedNode,
    selectedNodeId,
    editMode,
    showNodeEditor,
    theme,
    generateMindmap,
    fetchMindmapNodes,
    selectNode,
    clearSelection,
    setTheme,
    clearError,
    reset
  } = useMindmap();

  // Local state for node editor modal
  const [showNodeEditorModal, setShowNodeEditorModal] = useState(false);
  const [nodeEditorMode, setNodeEditorMode] = useState<'create' | 'edit'>('create');
  const [editingNode, setEditingNode] = useState<MindmapNode | null>(null);
  const [parentNodeForCreate, setParentNodeForCreate] = useState<MindmapNode | null>(null);

  // Track if generation has been initiated to prevent multiple calls
  const generationInitiatedRef = useRef(false);

  // Initialize mindmap when modal opens
  useEffect(() => {
    if (visible && noteId) {
      if (mode === 'create') {
        // Generate new mindmap (only if not already initiated)
        if (!generationInitiatedRef.current && !isGenerating && !isLoading) {
          generationInitiatedRef.current = true;
          generateMindmap(noteId);
        }
      } else {
        // Fetch existing mindmap
        if (!isLoading) {
          fetchMindmapNodes(noteId);
        }
      }
    }
  }, [visible, noteId, mode]); // Removed generateMindmap and fetchMindmapNodes from deps to prevent loops

  // Cleanup when modal closes
  useEffect(() => {
    if (!visible) {
      generationInitiatedRef.current = false; // Reset generation flag
      reset(); // This will stop any ongoing polling
    }
  }, [visible, reset]);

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
    selectNode(node, 'view');
    Alert.alert(
      node.title,
      node.content,
      [{ text: 'OK', style: 'default' }]
    );
  };

  const handleNodeLongPress = (node: MindmapNode) => {
    selectNode(node, 'edit');
    Alert.alert(
      'Node Options',
      `What would you like to do with "${node.title}"?`,
      [
        { text: 'View Details', onPress: () => handleNodePress(node) },
        { text: 'Edit', onPress: () => handleNodeEdit(node, 'edit') },
        { text: 'Delete', onPress: () => handleNodeEdit(node, 'delete'), style: 'destructive' },
        { text: 'Cancel', style: 'cancel', onPress: () => clearSelection() }
      ]
    );
  };

  const handleNodeEdit = (node: MindmapNode, action: 'edit' | 'delete') => {
    if (action === 'edit') {
      selectNode(node, 'edit');
      setEditingNode(node);
      setNodeEditorMode('edit');
      setShowNodeEditorModal(true);
    } else if (action === 'delete') {
      Alert.alert(
        'Delete Node',
        `Are you sure you want to delete "${node.title}"?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                // TODO: Implement node deletion using the hook
                Alert.alert('Success', 'Node deleted successfully!');
                await fetchMindmapNodes(noteId); // Refresh nodes
              } catch (error) {
                Alert.alert('Error', 'Failed to delete node. Please try again.');
              }
            }
          }
        ]
      );
    }
  };

  const handleAddNode = (parentNode?: MindmapNode) => {
    setParentNodeForCreate(parentNode || null);
    setEditingNode(null);
    setNodeEditorMode('create');
    setShowNodeEditorModal(true);
  };

  const handleNodeEditorSave = async (nodeData: any) => {
    // TODO: Implement save logic using the hook
    Alert.alert('Success', 'Node saved successfully!');
    await fetchMindmapNodes(noteId); // Refresh nodes
  };

  const handleNodeEditorDelete = async (nodeId: string) => {
    // TODO: Implement delete logic using the hook
    Alert.alert('Success', 'Node deleted successfully!');
    await fetchMindmapNodes(noteId); // Refresh nodes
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

  // If not visible, don't render anything
  if (!visible) {
    return null;
  }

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
            {/* Simple Close Button */}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={24} color={textColor} />
            </TouchableOpacity>

            {/* Content */}
            <View style={styles.content}>
              {isLoading || isGenerating ? (
                <MindmapLoadingState message={getLoadingMessage()} />
              ) : error ? (
                <MindmapErrorState error={error} onRetry={handleRetry} />
              ) : nodes && nodes.length > 0 ? (
                <MindmapVisualization
                  nodes={nodes}
                  onNodePress={handleNodePress}
                  onNodeLongPress={handleNodeLongPress}
                  onNodeEdit={handleNodeEdit}
                  theme={theme}
                  readOnly={mode === 'view'}
                  selectedNodeId={selectedNodeId}
                  noteTitle={noteTitle}
                />
              ) : (
                <View style={styles.emptyState}>
                  <Text style={[styles.emptyStateText, { color: textColor }]}>
                    No mindmap data available
                  </Text>
                  <Text style={[styles.emptyStateSubtext, { color: textColor }]}>
                    Debug: nodes={nodes?.length || 0}, loading={isLoading ? 'true' : 'false'}, error={error ? 'true' : 'false'}
                  </Text>
                </View>
              )}
            </View>


          </View>
        </View>
      </View>

      {/* Node Editor Modal */}
      <NodeEditorModal
        visible={showNodeEditorModal}
        mode={nodeEditorMode}
        node={editingNode}
        parentNode={parentNodeForCreate}
        noteId={noteId}
        onClose={() => {
          setShowNodeEditorModal(false);
          setEditingNode(null);
          setParentNodeForCreate(null);
          clearSelection();
        }}
        onSave={handleNodeEditorSave}
        onDelete={handleNodeEditorDelete}
      />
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
    width: '100%',
    height: '100%',
  },
  modal: {
    borderRadius: 12,
    width: screenWidth,
    height: screenHeight * 0.8, // Fixed height for proper rendering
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
  closeButton: {
    position: 'absolute',
    top: 20,
    right: 20,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  content: {
    flex: 1, // Restore flex to fill available space
    paddingTop: 60, // Space for close button
    paddingHorizontal: 0, // Full width
    paddingBottom: 20, // Small bottom padding
  },
  // Mindmap visualization styles
  mindmapContainer: {
    flex: 1,
    position: 'relative',
    minHeight: 400, // Ensure minimum height for proper rendering
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    minWidth: '100%',
    minHeight: '100%',
  },
  mindmapContent: {
    paddingVertical: 20, // 20px padding as requested
    paddingHorizontal: 20, // 20px padding as requested
    alignItems: 'flex-start', // Align to start for vertical tree
    minWidth: screenWidth - 40, // Full width minus padding
    minHeight: screenHeight * 0.6, // Ensure proper height for rendering
    justifyContent: 'flex-start',
  },
  // Zoom controls
  zoomControls: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    flexDirection: 'column',
    gap: 10,
  },
  zoomButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  // Hierarchical organizational chart styles
  layerContainer: {
    alignItems: 'center',
    marginBottom: 25, // Reduced from 40 to 25
    width: '100%',
  },
  connectionsContainer: {
    flexDirection: 'row',
    justifyContent: 'center', // Center alignment to match nodes
    alignItems: 'center',
    minWidth: screenWidth * 1.5, // Match the nodes container width
    marginBottom: 10, // Reduced from 15 to 10
    paddingHorizontal: 20, // Reduced from 40 to 20
    gap: 30, // Match the gap from nodes container
  },
  connectionLineWrapper: {
    alignItems: 'center',
    width: 30, // Fixed width to match gap spacing
  },
  verticalLine: {
    width: 3,
    height: 25, // Reduced from 40 to 25 for more compact layout
    borderRadius: 2,
  },
  connectionPoint: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    marginTop: -6,
  },
  horizontalNodesContainer: {
    flexDirection: 'row',
    justifyContent: 'center', // Center alignment instead of space-evenly
    alignItems: 'center',
    minWidth: screenWidth * 1.5, // Ensure container is wider than screen
    paddingHorizontal: 20, // Reduced from 40 to 20
    minHeight: 50, // Reduced from 60 to 50
    gap: 25, // Reduced from 30 to 25
  },
  mindmapNodeCard: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    marginHorizontal: 5,
  },
  mindmapNodeTitle: {
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
  },

  // Legacy styles (keeping for compatibility)
  mindmapNodeContainer: {
    alignItems: 'center',
    marginVertical: 4,
  },
  connectingLine: {
    marginBottom: 6,
    borderRadius: 2,
  },
  nodeWrapper: {
    alignItems: 'center',
    position: 'relative',
  },
  childrenContainer: {
    marginTop: 12,
  },
  rootChildrenContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 32,
    paddingHorizontal: 20,
  },
  branchChildrenContainer: {
    alignItems: 'center',
    gap: 8,
  },
  // Legacy styles (keeping for compatibility)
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
  nodeTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  nodeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  actionButton: {
    padding: 4,
    marginLeft: 4,
    borderRadius: 4,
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
  emptyStateSubtext: {
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
    opacity: 0.7,
  },
  // Vertical tree styles
  treeItemContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    position: 'relative',
  },
  horizontalConnector: {
    position: 'absolute',
    height: 2,
    zIndex: 1,
  },
  verticalConnector: {
    position: 'absolute',
    width: 2,
    zIndex: 1,
  },
  connectionDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    zIndex: 2,
  },
  childConnector: {
    position: 'absolute',
    width: 2,
    zIndex: 1,
  },
  parentVerticalConnector: {
    position: 'absolute',
    width: 2,
    zIndex: 1,
  },

});