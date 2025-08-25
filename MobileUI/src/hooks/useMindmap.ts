/**
 * useMindmap Hook
 *
 * Custom hook for managing mindmap state and operations
 */

import { useState, useCallback } from 'react';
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
    setState({
      nodes: [],
      isLoading: false,
      isGenerating: false,
      error: null,
      status: 'idle'
    });
  }, []);

  /**
   * Generate a mindmap for a note
   */
  const generateMindmap = useCallback(async (noteId: string) => {
    try {
      console.log('🚀 [useMindmap] Starting mindmap generation for noteId:', noteId);

      updateState({
        isGenerating: true,
        isLoading: true,
        status: 'generating',
        error: null
      });

      // Start mindmap generation
      await mindmapService.generateMindmap(noteId);
      console.log('✅ [useMindmap] Mindmap generation request sent successfully');

      // Start polling for results
      updateState({ status: 'polling' });

      const pollInterval = 3000; // 3 seconds
      const maxAttempts = 60; // 3 minutes total

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        console.log(`🌀 [useMindmap] Poll attempt ${attempt}`);

        try {
          const nodes = await mindmapService.fetchMindmapNodes(noteId);
          console.log('🔍 [useMindmap] Poll attempt', attempt, 'nodes:', nodes);

          if (nodes && nodes.length > 0) {
            console.log('✅ [useMindmap] Found', nodes.length, 'nodes, stopping poll');
            updateState({
              nodes,
              isLoading: false,
              isGenerating: false,
              status: 'success'
            });
            return;
          }
        } catch (pollError) {
          console.warn(`⚠️ [useMindmap] Poll attempt ${attempt} failed:`, pollError);
          // Continue polling even if individual attempts fail
        }

        // Wait before next poll
        await new Promise(resolve => setTimeout(resolve, pollInterval));
      }

      // If we reach here, polling timed out
      console.log('⚠️ [useMindmap] No nodes found after', maxAttempts, 'attempts');
      updateState({
        isLoading: false,
        isGenerating: false,
        status: 'error',
        error: 'Mindmap generation timed out. Please try again.'
      });

    } catch (error) {
      console.error('❌ [useMindmap] Error generating mindmap:', error);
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
      console.log('🔍 [useMindmap] Fetching mindmap nodes for noteId:', noteId);

      updateState({
        isLoading: true,
        error: null
      });

      const nodes = await mindmapService.fetchMindmapNodes(noteId);
      console.log('✅ [useMindmap] Mindmap nodes fetched:', nodes);

      updateState({
        nodes,
        isLoading: false,
        status: nodes.length > 0 ? 'success' : 'idle'
      });

    } catch (error) {
      console.error('❌ [useMindmap] Error fetching mindmap nodes:', error);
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
      console.log('📤 [useMindmap] Creating mindmap node:', nodeData);

      const newNode = await mindmapService.createMindmapNode(nodeData);
      console.log('✅ [useMindmap] Node created:', newNode);

      // Refresh nodes after creation
      await fetchMindmapNodes(nodeData.noteId);

    } catch (error) {
      console.error('❌ [useMindmap] Error creating node:', error);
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
      console.log('📝 [useMindmap] Updating mindmap node:', nodeId, nodeData);

      const updatedNode = await mindmapService.updateMindmapNode(nodeId, nodeData);
      console.log('✅ [useMindmap] Node updated:', updatedNode);

      // Refresh nodes after update
      await fetchMindmapNodes(nodeData.noteId);

    } catch (error) {
      console.error('❌ [useMindmap] Error updating node:', error);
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
      console.log('🗑️ [useMindmap] Deleting mindmap node:', nodeId);

      // Find the node to get noteId for refresh
      const nodeToDelete = state.nodes.find(n => n.nodeId === nodeId);
      if (!nodeToDelete) {
        throw new Error('Node not found');
      }

      await mindmapService.deleteMindmapNode(nodeId);
      console.log('✅ [useMindmap] Node deleted successfully');

      // Refresh nodes after deletion
      await fetchMindmapNodes(nodeToDelete.noteId);

    } catch (error) {
      console.error('❌ [useMindmap] Error deleting node:', error);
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
      console.log('📍 [useMindmap] Updating node position:', nodeId, positionData);

      await mindmapService.updateNodePosition(nodeId, positionData);
      console.log('✅ [useMindmap] Node position updated successfully');

      // Update local state without full refresh for better performance
      updateState({
        nodes: state.nodes.map(node =>
          node.nodeId === nodeId
            ? { ...node, ...positionData }
            : node
        )
      });

    } catch (error) {
      console.error('❌ [useMindmap] Error updating node position:', error);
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
}