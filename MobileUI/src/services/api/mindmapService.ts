/**
 * Mindmap API Service
 *
 * Service for handling mindmap-related API operations
 */

import { api } from './client';
import {
  MindmapNode,
  GenerateMindmapRequest,
  GenerateMindmapResponse,
  GetMindmapNodesResponse,
  CreateMindmapNodeRequest,
  UpdateMindmapNodeRequest,
  UpdateNodePositionRequest,
  GetUserMindmapsResponse,
  MindmapMetadata,
  MindmapError
} from '@/src/types/mindmap';

/**
 * Normalize API response to always return an array of nodes
 * This matches the logic from the web frontend
 */
function normalizeNodesResponse(apiResponse: any): MindmapNode[] {
  const root = apiResponse?.data ?? apiResponse;
  let data: MindmapNode[] = [];

  // Handle direct response structure: { nodes: [...], totalCount: 5 }
  if (root && typeof root === 'object' && 'nodes' in root && Array.isArray(root.nodes)) {
    data = root.nodes;
  }
  // Handle nested data structure: { data: { nodes: [...] } }
  else if (root && typeof root === 'object' && 'data' in root) {
    const dataField = root.data;
    if (dataField && typeof dataField === 'object' && 'nodes' in dataField && Array.isArray(dataField.nodes)) {
      data = dataField.nodes;
    } else if (Array.isArray(dataField)) {
      data = dataField;
    }
  }
  // Handle direct array: [...]
  else if (Array.isArray(root)) {
    data = root;
  }

  console.log('🔍 [normalizeNodesResponse] Raw data before mapping:', data);

  // Backend now uses ParentNodeId/ChildNodeIds, no mapping needed
  const mappedData = data as MindmapNode[];

  console.log('🔍 [normalizeNodesResponse] Mapped data after mapping:', mappedData);
  return mappedData.map(normalizeNode);
}

/**
 * Enhanced error handling for mindmap operations
 */
function createMindmapError(type: MindmapError['type'], message: string, details?: any, nodeId?: string, operation?: string): MindmapError {
  return {
    type,
    message,
    details,
    nodeId,
    operation
  };
}

/**
 * Normalize individual node to ensure consistent field names and handle backend variations
 */
function normalizeNode(node: any): MindmapNode {
  return {
    nodeId: node.nodeId || node.NodeId || node.id,
    noteId: node.noteId || node.NoteId,
    title: node.title || node.Title || '',
    content: node.content || node.Content || '',
    description: node.description || node.Description,
    parentNodeId: node.parentNodeId || node.ParentNodeId || node.parentAtomId,
    childNodeIds: node.childNodeIds || node.ChildNodeIds || node.childAtomIds || [],
    positionX: node.positionX || node.PositionX,
    positionY: node.positionY || node.PositionY,
    userId: node.userId || node.UserId,
    createdAt: node.createdAt || node.CreatedAt,
    updatedAt: node.updatedAt || node.UpdatedAt
  };
}

/**
 * Generate a mindmap for a note
 */
export async function generateMindmap(noteId: string): Promise<GenerateMindmapResponse> {
  console.log('🚀 [mindmapService] Generating mindmap for noteId:', noteId);

  const response = await api.post<GenerateMindmapResponse>(
    '/mindmaps/generate',
    { noteId }
  );

  if (response.error) {
    console.error('❌ [mindmapService] Generate mindmap error:', response.error);
    throw createMindmapError('generation', 'Failed to generate mindmap', response.error, undefined, 'generateMindmap');
  }

  console.log('✅ [mindmapService] Mindmap generation started:', response.data);
  return response.data!;
}

/**
 * Fetch mindmap nodes for a note
 */
export async function fetchMindmapNodes(noteId: string): Promise<MindmapNode[]> {
  console.log('🔍 [mindmapService] Fetching mindmap nodes for noteId:', noteId);

  const response = await api.get<GetMindmapNodesResponse>(`/nodes?noteId=${noteId}`);

  if (response.error) {
    console.error('❌ [mindmapService] Fetch nodes error:', response.error);
    throw createMindmapError('fetch', 'Failed to fetch mindmap nodes', response.error, undefined, 'fetchMindmapNodes');
  }

  console.log('🔍 [mindmapService] Raw API response:', response.data);
  const nodes = normalizeNodesResponse(response.data);
  console.log('✅ [mindmapService] Normalized nodes:', nodes);

  return nodes;
}

/**
 * Create a new mindmap node
 */
export async function createMindmapNode(nodeData: CreateMindmapNodeRequest): Promise<MindmapNode> {
  console.log('📤 [mindmapService] Creating mindmap node:', nodeData);

  const response = await api.post<MindmapNode>('/nodes', nodeData);

  if (response.error) {
    console.error('❌ [mindmapService] Create node error:', response.error);
    throw response.error;
  }

  console.log('✅ [mindmapService] Node created:', response.data);
  return response.data!;
}

/**
 * Update an existing mindmap node
 */
export async function updateMindmapNode(nodeId: string, nodeData: UpdateMindmapNodeRequest): Promise<MindmapNode> {
  console.log('📝 [mindmapService] Updating mindmap node:', nodeId, nodeData);

  const response = await api.put<MindmapNode>(`/nodes/${nodeId}`, nodeData);

  if (response.error) {
    console.error('❌ [mindmapService] Update node error:', response.error);
    throw response.error;
  }

  console.log('✅ [mindmapService] Node updated:', response.data);
  return response.data!;
}

/**
 * Delete a mindmap node
 */
export async function deleteMindmapNode(nodeId: string): Promise<void> {
  console.log('🗑️ [mindmapService] Deleting mindmap node:', nodeId);

  const response = await api.delete(`/nodes/${nodeId}`);

  if (response.error) {
    console.error('❌ [mindmapService] Delete node error:', response.error);
    throw response.error;
  }

  console.log('✅ [mindmapService] Node deleted successfully');
}

/**
 * Create a new mindmap node
 */
export async function createNode(nodeData: CreateMindmapNodeRequest): Promise<MindmapNode> {
  console.log('➕ [mindmapService] Creating new node:', nodeData);

  const response = await api.post<MindmapNode>('/nodes', nodeData);

  if (response.error) {
    console.error('❌ [mindmapService] Create node error:', response.error);
    throw response.error;
  }

  console.log('✅ [mindmapService] Node created successfully:', response.data);
  return response.data!;
}

/**
 * Update an existing mindmap node
 */
export async function updateNode(nodeId: string, nodeData: UpdateMindmapNodeRequest): Promise<MindmapNode> {
  console.log('✏️ [mindmapService] Updating node:', nodeId, nodeData);

  const response = await api.put<MindmapNode>(`/nodes/${nodeId}`, nodeData);

  if (response.error) {
    console.error('❌ [mindmapService] Update node error:', response.error);
    throw response.error;
  }

  console.log('✅ [mindmapService] Node updated successfully:', response.data);
  return response.data!;
}

/**
 * Update node position only
 */
export async function updateNodePosition(nodeId: string, positionData: UpdateNodePositionRequest): Promise<void> {
  console.log('📍 [mindmapService] Updating node position:', nodeId, positionData);

  const response = await api.patch(`/nodes/${nodeId}/position`, positionData);

  if (response.error) {
    console.error('❌ [mindmapService] Update position error:', response.error);
    throw response.error;
  }

  console.log('✅ [mindmapService] Node position updated successfully');
}

/**
 * Delete a mindmap node
 */
export async function deleteNode(nodeId: string): Promise<void> {
  console.log('🗑️ [mindmapService] Deleting node:', nodeId);

  const response = await api.delete(`/nodes/${nodeId}`);

  if (response.error) {
    console.error('❌ [mindmapService] Delete node error:', response.error);
    throw response.error;
  }

  console.log('✅ [mindmapService] Node deleted successfully');
}

/**
 * Get all mindmaps for a user
 */
export async function getUserMindmaps(userId: string): Promise<MindmapMetadata[]> {
  console.log('📋 [mindmapService] Fetching user mindmaps for userId:', userId);

  const response = await api.post<GetUserMindmapsResponse>('/mindmaps/by-user', { userId });

  if (response.error) {
    console.error('❌ [mindmapService] Get user mindmaps error:', response.error);
    throw response.error;
  }

  const data = response.data?.data || [];
  console.log('✅ [mindmapService] User mindmaps fetched:', data);

  return data;
}