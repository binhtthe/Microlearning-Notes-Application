import type { Atom } from "./atom";
export interface MindmapNode {
  id: string;
  title: string;
  icon?: string;
  description?: string;
  atomIds: string[];
  children: MindmapNode[];
}

export interface TreeNode {
  id: string;
  name: string;
  icon?: string;
  children: TreeNode[];
  nodeRef: Atom;
  __rd3t?: {
    depth: number;
  };
}

export interface RawMindmapNode {
  id?: string; // thêm dòng này
  title: string;
  atomIds: string[];
  children: RawMindmapNode[];
}
