import { create } from "zustand";
import type { TreeNode } from "@/types/mindmapTypes";

export type MindmapOrientation = "vertical" | "horizontal" | "radial";
export type ThemeType = "light" | "dark";
interface MindmapStore {
  orientation: MindmapOrientation;
  setOrientation: (orientation: MindmapOrientation) => void;

  theme: ThemeType;
  setTheme: (theme: ThemeType) => void;

  selectedNodeId: string | null;
  setSelectedNodeId: (id: string | null) => void;

  showAtomSidebar: boolean;
  setShowAtomSidebar: (show: boolean) => void;

  tooltipContent: string | null;
  tooltipPosition: { x: number; y: number } | null;
  setTooltip: (content: string | null, position: { x: number; y: number } | null) => void;

  triggerZoomToFit: boolean;
  setTriggerZoomToFit: () => void;

  treeData: TreeNode[] | null;
  setTreeData: (data: TreeNode[] | null) => void;

  selectedNode: TreeNode | null;
  setSelectedNode: (node: TreeNode | null) => void;
}

export const useMindmapStore = create<MindmapStore>((set) => ({
  orientation: "vertical",
  setOrientation: (orientation) => set({ orientation }),

  theme: "light",
  setTheme: (theme) => set({ theme }),

  selectedNodeId: null,
  setSelectedNodeId: (id) => set({ selectedNodeId: id }),

  showAtomSidebar: false,
  setShowAtomSidebar: (show) => set({ showAtomSidebar: show }),

  tooltipContent: null,
  tooltipPosition: null,
  setTooltip: (content, position) => set({ tooltipContent: content, tooltipPosition: position }),

  triggerZoomToFit: true,
  setTriggerZoomToFit: () => {
  set({ triggerZoomToFit: false });
  setTimeout(() => set({ triggerZoomToFit: true }), 0);
},

  treeData: null,
  setTreeData: (data) => set({ treeData: data }),

  selectedNode: null,
  setSelectedNode: (node) => set({ selectedNode: node }),
}));
