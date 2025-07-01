export interface MindmapNode {
  id: string;
  title: string;
  icon?: string;
  description?: string;
  atomIds: string[];
  children: MindmapNode[];
}

export interface TreeNode {
  name: string;
  icon?: string;
  children?: TreeNode[];
  nodeRef?: MindmapNode;
  __rd3t?: {
    depth: number;
  };
}
