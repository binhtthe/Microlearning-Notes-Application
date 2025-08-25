/**
 * Mindmap Types
 *
 * TypeScript interfaces for mindmap data structures that match the backend models
 * Synchronized with web frontend and backend C# models
 */

/**
 * Represents a single node in a mindmap
 * Matches backend MindmapNode.cs model
 */
export interface MindmapNode {
  nodeId: string;
  noteId: string;
  title: string;
  content: string;
  description?: string;
  parentNodeId?: string | null;
  childNodeIds?: string[];
  positionX?: number;
  positionY?: number;
  userId?: string;
  createdAt?: string;
  updatedAt?: string;
  // Additional fields for UI state
  children?: MindmapNode[];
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
 * Matches web frontend interface
 */
export interface CreateMindmapNodeRequest {
  noteId: string;
  title?: string;
  content: string;
  description?: string;
  parentNodeId?: string;
  positionX?: number;
  positionY?: number;
}

/**
 * Request payload for updating a mindmap node
 * Matches web frontend interface
 */
export interface UpdateMindmapNodeRequest {
  title?: string;
  content?: string;
  description?: string;
  parentNodeId?: string;
  positionX?: number;
  positionY?: number;
}

/**
 * Request payload for updating node position only
 */
export interface UpdateNodePositionRequest {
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
 * Mindmap operations - Enhanced to match web frontend
 */
export interface MindmapOperations {
  generateMindmap: (noteId: string) => Promise<void>;
  fetchMindmapNodes: (noteId: string) => Promise<void>;
  createNode: (nodeData: CreateMindmapNodeRequest) => Promise<void>;
  updateNode: (nodeId: string, nodeData: UpdateMindmapNodeRequest) => Promise<void>;
  updateNodePosition: (nodeId: string, positionData: UpdateNodePositionRequest) => Promise<void>;
  deleteNode: (nodeId: string) => Promise<void>;
  clearError: () => void;
  reset: () => void;
}

/**
 * Combined mindmap hook return type - Enhanced with UI state
 */
export interface UseMindmapReturn extends MindmapState, MindmapOperations {
  // UI State
  selectedNode: MindmapNode | null;
  selectedNodeId: string | null;
  editMode: NodeEditMode | null;
  showNodeEditor: boolean;
  theme: MindmapTheme;

  // UI Operations
  selectNode: (node: MindmapNode | null, mode?: NodeEditMode) => void;
  clearSelection: () => void;
  setTheme: (theme: MindmapTheme) => void;
}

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
 * Error types for mindmap operations - Enhanced error handling
 */
export interface MindmapError {
  type: 'generation' | 'fetch' | 'create' | 'update' | 'delete' | 'position' | 'network' | 'validation';
  message: string;
  details?: any;
  nodeId?: string;
  operation?: string;
}

/**
 * Node edit modes - matches web frontend
 */
export type NodeEditMode = 'create' | 'edit' | 'delete' | 'view';

/**
 * Mindmap theme options
 */
export type MindmapTheme = 'light' | 'dark';

/**
 * Enhanced mindmap state for better UI control
 */
export interface MindmapUIState {
  selectedNodeId: string | null;
  editMode: NodeEditMode | null;
  selectedNode: MindmapNode | null;
  showNodeEditor: boolean;
  theme: MindmapTheme;
}