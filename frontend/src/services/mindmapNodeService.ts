import { API_URL } from '@/API/URIB';

export interface MindmapNode {
  nodeId: string;
  noteId: string;
  title: string;
  content: string;
  description?: string;
  parentAtomId?: string;
  childAtomIds: string[];
  positionX?: number;
  positionY?: number;
  createdAt: string;
  updatedAt?: string;
  children?: MindmapNode[];
}

export interface CreateMindmapNodeRequest {
  noteId: string;
  title?: string;
  content: string;
  description?: string;
  parentAtomId?: string;
  positionX?: number;
  positionY?: number;
}

export interface UpdateMindmapNodeRequest {
  title?: string;
  content?: string;
  description?: string;
  parentAtomId?: string;
}

export interface UpdateNodePositionRequest {
  positionX?: number;
  positionY?: number;
}

export interface UpdateNodeParentRequest {
  parentAtomId?: string;
}

export interface MindmapTreeResponse {
  noteId: string;
  tree: MindmapNode[];
}

export interface GetNodesResponse {
  nodes: MindmapNode[];
  totalCount: number;
}

export const mindmapNodeService = {
  /**
   * Get all mindmap nodes for a note
   */
  async getNodesByNoteId(noteId: string): Promise<MindmapNode[]> {
    try {
      const response = await fetch(`${API_URL}/nodes?noteId=${encodeURIComponent(noteId)}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: GetNodesResponse = await response.json();
      return data.nodes;
    } catch (error) {
      console.error('Error fetching mindmap nodes:', error);
      throw error;
    }
  },

  /**
   * Get mindmap nodes as tree structure for a note
   */
  async getNodesTree(noteId: string): Promise<MindmapTreeResponse> {
    try {
      const response = await fetch(`${API_URL}/nodes/${encodeURIComponent(noteId)}/tree`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: MindmapTreeResponse = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching mindmap tree:', error);
      throw error;
    }
  },

  /**
   * Get a specific mindmap node by ID
   */
  async getNodeById(nodeId: string): Promise<MindmapNode | null> {
    try {
      const response = await fetch(`${API_URL}/nodes/${encodeURIComponent(nodeId)}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 404) {
          return null;
        }
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: MindmapNode = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching mindmap node:', error);
      throw error;
    }
  },

  /**
   * Create a new mindmap node
   */
  async createNode(request: CreateMindmapNodeRequest): Promise<MindmapNode> {
    try {
      const response = await fetch(`${API_URL}/nodes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.node;
    } catch (error) {
      console.error('Error creating mindmap node:', error);
      throw error;
    }
  },

  /**
   * Update an existing mindmap node
   */
  async updateNode(nodeId: string, request: UpdateMindmapNodeRequest): Promise<MindmapNode> {
    try {
      const response = await fetch(`${API_URL}/nodes/${encodeURIComponent(nodeId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.node;
    } catch (error) {
      console.error('Error updating mindmap node:', error);
      throw error;
    }
  },

  /**
   * Delete a mindmap node
   */
  async deleteNode(nodeId: string): Promise<boolean> {
    try {
      const response = await fetch(`${API_URL}/nodes/${encodeURIComponent(nodeId)}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.success;
    } catch (error) {
      console.error('Error deleting mindmap node:', error);
      throw error;
    }
  },

  /**
   * Update node position
   */
  async updateNodePosition(nodeId: string, request: UpdateNodePositionRequest): Promise<boolean> {
    try {
      const response = await fetch(`${API_URL}/nodes/${encodeURIComponent(nodeId)}/position`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return true;
    } catch (error) {
      console.error('Error updating node position:', error);
      throw error;
    }
  },

  /**
   * Update node parent
   */
  async updateNodeParent(nodeId: string, request: UpdateNodeParentRequest): Promise<MindmapNode> {
    try {
      const response = await fetch(`${API_URL}/nodes/${encodeURIComponent(nodeId)}/parent`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.node;
    } catch (error) {
      console.error('Error updating node parent:', error);
      throw error;
    }
  },
};
