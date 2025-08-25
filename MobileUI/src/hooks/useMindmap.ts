/**
 * useMindmap Hook
 *
 * Custom hook for managing mindmap state and operations
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import {
  MindmapNode,
  MindmapState,
  MindmapGenerationStatus,
  CreateMindmapNodeRequest,
  UpdateMindmapNodeRequest,
  UpdateNodePositionRequest,
  UseMindmapReturn,
  MindmapError,
  NodeEditMode,
  MindmapUIState
} from '@/src/types/mindmap';
import * as mindmapService from '@/src/services/api/mindmapService';

/**
 * Custom hook for mindmap operations
 */
export function useMindmap(): UseMindmapReturn {
  const [state, setState] = useState<MindmapState>({
    nodes: [],
    isLoading: false,
    isGenerating: false,
    error: null,
    status: 'idle'
  });

  // Enhanced UI state for better user experience
  const [uiState, setUIState] = useState<MindmapUIState>({
    selectedNodeId: null,
    editMode: null,
    selectedNode: null,
    showNodeEditor: false,
    theme: 'light'
  });

  /**
   * Update state helper
   */
  const updateState = useCallback((updates: Partial<MindmapState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  /**
   * Clear error state
   */
  const clearError = useCallback(() => {
    updateState({ error: null });
  }, [updateState]);

  /**
   * Reset all state
   */
  const reset = useCallback(() => {
    // Stop any ongoing polling
    pollingRef.current.shouldStop = true;

    setState({
      nodes: [],
      isLoading: false,
      isGenerating: false,
      error: null,
      status: 'idle'
    });
  }, []);

  // Add polling control
  const pollingRef = useRef<{ shouldStop: boolean }>({ shouldStop: false });

  /**
   * Generate a mindmap for a note
   */
  const generateMindmap = useCallback(async (noteId: string) => {
    try {
      // Prevent multiple simultaneous generations
      if (state.isGenerating) {
        return;
      }

      // Reset polling control
      pollingRef.current.shouldStop = false;

      updateState({
        isGenerating: true,
        isLoading: true,
        status: 'generating',
        error: null
      });

      // Start mindmap generation
      await mindmapService.generateMindmap(noteId);

      // Start polling for results
      updateState({ status: 'polling' });

      const pollInterval = 2000; // Reduced to 2 seconds
      const maxAttempts = 20; // Reduced to 20 attempts (40 seconds total)

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        // Check if polling should stop
        if (pollingRef.current.shouldStop) {
          return;
        }

        try {
          const nodes = await mindmapService.fetchMindmapNodes(noteId);

          if (nodes && nodes.length > 0) {
            updateState({
              nodes,
              isLoading: false,
              isGenerating: false,
              status: 'success'
            });
            return;
          }
        } catch (pollError) {
          // Continue polling even if individual attempts fail
        }

        // Wait before next poll (with early exit check)
        await new Promise(resolve => {
          const timeoutId = setTimeout(resolve, pollInterval);
          // Allow early exit if needed
          if (pollingRef.current.shouldStop) {
            clearTimeout(timeoutId);
            resolve(undefined);
          }
        });
      }

      // If we reach here, polling timed out
      updateState({
        isLoading: false,
        isGenerating: false,
        status: 'error',
        error: 'Mindmap generation timed out. Please try again.'
      });

    } catch (error) {
      updateState({
        isLoading: false,
        isGenerating: false,
        status: 'error',
        error: error instanceof Error ? error.message : 'Failed to generate mindmap'
      });
    }
  }, [updateState]);

  /**
   * Fetch mindmap nodes for a note
   */
  const fetchMindmapNodes = useCallback(async (noteId: string) => {
    try {
      updateState({
        isLoading: true,
        error: null
      });

      const nodes = await mindmapService.fetchMindmapNodes(noteId);

      updateState({
        nodes,
        isLoading: false,
        status: nodes.length > 0 ? 'success' : 'idle'
      });

    } catch (error) {
      updateState({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to fetch mindmap nodes'
      });
    }
  }, [updateState]);

  /**
   * Create a new mindmap node
   */
  const createNode = useCallback(async (nodeData: CreateMindmapNodeRequest) => {
    try {
      const newNode = await mindmapService.createMindmapNode(nodeData);

      // Refresh nodes after creation
      await fetchMindmapNodes(nodeData.noteId);

    } catch (error) {
      updateState({
        error: error instanceof Error ? error.message : 'Failed to create node'
      });
    }
  }, [fetchMindmapNodes, updateState]);

  /**
   * Update an existing mindmap node
   */
  const updateNode = useCallback(async (nodeId: string, nodeData: UpdateMindmapNodeRequest) => {
    try {
      const updatedNode = await mindmapService.updateMindmapNode(nodeId, nodeData);

      // Refresh nodes after update
      await fetchMindmapNodes(nodeData.noteId);

    } catch (error) {
      updateState({
        error: error instanceof Error ? error.message : 'Failed to update node'
      });
    }
  }, [fetchMindmapNodes, updateState]);

  /**
   * Delete a mindmap node
   */
  const deleteNode = useCallback(async (nodeId: string) => {
    try {
      // Find the node to get noteId for refresh
      const nodeToDelete = state.nodes.find(n => n.nodeId === nodeId);
      if (!nodeToDelete) {
        throw new Error('Node not found');
      }

      await mindmapService.deleteMindmapNode(nodeId);

      // Refresh nodes after deletion
      await fetchMindmapNodes(nodeToDelete.noteId);

    } catch (error) {
      updateState({
        error: error instanceof Error ? error.message : 'Failed to delete node'
      });
    }
  }, [state.nodes, fetchMindmapNodes, updateState]);

  /**
   * Update node position only
   */
  const updateNodePosition = useCallback(async (nodeId: string, positionData: UpdateNodePositionRequest) => {
    try {
      await mindmapService.updateNodePosition(nodeId, positionData);

      // Update local state without full refresh for better performance
      updateState({
        nodes: state.nodes.map(node =>
          node.nodeId === nodeId
            ? { ...node, ...positionData }
            : node
        )
      });

    } catch (error) {
      updateState({
        error: error instanceof Error ? error.message : 'Failed to update node position'
      });
    }
  }, [state.nodes, updateState]);

  /**
   * Select a node for editing or viewing
   */
  const selectNode = useCallback((node: MindmapNode | null, mode: NodeEditMode = 'view') => {
    setUIState(prev => ({
      ...prev,
      selectedNode: node,
      selectedNodeId: node?.nodeId || null,
      editMode: mode,
      showNodeEditor: mode !== 'view' && node !== null
    }));
  }, []);

  /**
   * Clear node selection
   */
  const clearSelection = useCallback(() => {
    setUIState(prev => ({
      ...prev,
      selectedNode: null,
      selectedNodeId: null,
      editMode: null,
      showNodeEditor: false
    }));
  }, []);

  /**
   * Set mindmap theme
   */
  const setTheme = useCallback((theme: 'light' | 'dark') => {
    setUIState(prev => ({ ...prev, theme }));
  }, []);

  return {
    // State
    nodes: state.nodes,
    isLoading: state.isLoading,
    isGenerating: state.isGenerating,
    error: state.error,
    status: state.status,

    // UI State
    selectedNode: uiState.selectedNode,
    selectedNodeId: uiState.selectedNodeId,
    editMode: uiState.editMode,
    showNodeEditor: uiState.showNodeEditor,
    theme: uiState.theme,

    // Operations
    generateMindmap,
    fetchMindmapNodes,
    createNode,
    updateNode,
    updateNodePosition,
    deleteNode,
    selectNode,
    clearSelection,
    setTheme,
    clearError,
    reset
  };

  // Cleanup effect to stop polling on unmount
  useEffect(() => {
    return () => {
      pollingRef.current.shouldStop = true;
    };
  }, []);

  return {
    // State
    nodes: state.nodes,
    isLoading: state.isLoading,
    isGenerating: state.isGenerating,
    error: state.error,
    status: state.status,

    // UI State
    selectedNode: uiState.selectedNode,
    selectedNodeId: uiState.selectedNodeId,
    editMode: uiState.editMode,
    showNodeEditor: uiState.showNodeEditor,
    theme: uiState.theme,

    // Actions
    generateMindmap,
    fetchMindmapNodes,
    createNode,
    updateNode,
    updateNodePosition,
    deleteNode,
    selectNode,
    clearSelection,
    setTheme,
    clearError,
    reset
  };
}