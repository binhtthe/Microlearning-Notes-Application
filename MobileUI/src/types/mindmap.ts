/**
 * Mindmap Types
 *
 * TypeScript interfaces for mindmap data structures that match the backend models
 */

/**
 * Represents a single node in a mindmap
 */
export interface MindmapNode {
  nodeId: string;
  title: string;
  content: string;
  parentNodeId?: string | null;
  childNodeIds?: string[];
  positionX?: number;
  positionY?: number;
  noteId: string;
  userId: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Request payload for generating a mindmap
 */
export interface GenerateMindmapRequest {
  noteId: string;
}

/**
 * Response from mindmap generation API
 */
export interface GenerateMindmapResponse {
  message: string;
  status?: string;
}

/**
 * Response from getting mindmap nodes
 */
export interface GetMindmapNodesResponse {
  data?: {
    nodes?: MindmapNode[];
    totalCount?: number;
  } | MindmapNode[];
  nodes?: MindmapNode[];
  totalCount?: number;
}

/**
 * Request payload for creating a mindmap node
 */
export interface CreateMindmapNodeRequest {
  title: string;
  content: string;
  ParentNodeId?: string;
  noteId: string;
  userId: string;
  positionX?: number;
  positionY?: number;
}

/**
 * Request payload for updating a mindmap node
 */
export interface UpdateMindmapNodeRequest {
  title: string;
  content: string;
  ParentNodeId?: string;
  userId: string;
  noteId: string;
  positionX?: number;
  positionY?: number;
}

/**
 * Mindmap metadata for listing user's mindmaps
 */
export interface MindmapMetadata {
  noteId: string;
  noteTitle: string;
  hasMindmap: boolean;
  createdAt: string;
}

/**
 * Response from getting user's mindmaps
 */
export interface GetUserMindmapsResponse {
  data: MindmapMetadata[];
}

/**
 * Mindmap generation status
 */
export type MindmapGenerationStatus =
  | 'idle'
  | 'generating'
  | 'polling'
  | 'success'
  | 'error';

/**
 * Mindmap hook state
 */
export interface MindmapState {
  nodes: MindmapNode[];
  isLoading: boolean;
  isGenerating: boolean;
  error: string | null;
  status: MindmapGenerationStatus;
}

/**
 * Mindmap operations
 */
export interface MindmapOperations {
  generateMindmap: (noteId: string) => Promise<void>;
  fetchMindmapNodes: (noteId: string) => Promise<void>;
  createNode: (nodeData: CreateMindmapNodeRequest) => Promise<void>;
  updateNode: (nodeId: string, nodeData: UpdateMindmapNodeRequest) => Promise<void>;
  deleteNode: (nodeId: string) => Promise<void>;
  clearError: () => void;
  reset: () => void;
}

/**
 * Combined mindmap hook return type
 */
export interface UseMindmapReturn extends MindmapState, MindmapOperations {}

/**
 * Mindmap modal props
 */
export interface MindmapModalProps {
  visible: boolean;
  noteId: string;
  noteTitle: string;
  noteContent?: string;
  mode: 'create' | 'view';
  onClose: () => void;
  onSuccess?: () => void;
}

/**
 * Mindmap visualization props
 */
export interface MindmapVisualizationProps {
  nodes: MindmapNode[];
  onNodePress?: (node: MindmapNode) => void;
  onNodeLongPress?: (node: MindmapNode) => void;
  readOnly?: boolean;
  theme?: 'light' | 'dark';
}

/**
 * Error types for mindmap operations
 */
export interface MindmapError {
  type: 'generation' | 'fetch' | 'create' | 'update' | 'delete' | 'network';
  message: string;
  details?: any;
}