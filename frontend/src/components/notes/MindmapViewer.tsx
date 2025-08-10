import { useEffect, useState, useRef, useCallback, memo } from "react";
import axiosInstance from "@/API/axiosInstance";
import type { MindmapNode } from "@/types/atom";
import MindmapCanvas from "../mindmap/MindmapCanvas";
import type { Graph } from "@antv/x6";

interface MindmapViewerProps {
  noteId: string;
  readOnly?: boolean;
}

function MindmapViewer({ noteId, readOnly = true }: MindmapViewerProps) {
  const [nodes, setNodes] = useState<MindmapNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const graphRef = useRef<Graph | null>(null);

  const fetchNodes = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await axiosInstance.get(`/nodes?noteId=${noteId}`);
      // Normalize possible API response envelope
      const root = (res as { data?: { data?: { nodes?: MindmapNode[] } | MindmapNode[] } | MindmapNode[] })?.data;
      let data: MindmapNode[] = [];
      
      if (root && typeof root === 'object' && 'data' in root) {
        const dataField = root.data;
        if (dataField && typeof dataField === 'object' && 'nodes' in dataField && Array.isArray(dataField.nodes)) {
          data = dataField.nodes;
        } else if (Array.isArray(dataField)) {
          data = dataField;
        }
      } else if (Array.isArray(root)) {
        data = root;
      }

      // Map legacy backend keys (ParentAtomId/ChildAtomIds) if present
      data = data.map((n: MindmapNode & { parentAtomId?: string; childAtomIds?: string[] }) => ({
        ...n,
        parentNodeId: n.parentNodeId ?? n.parentAtomId ?? null,
        childNodeIds: n.childNodeIds ?? n.childAtomIds ?? [],
      }));
      setNodes(data);
    } catch {
      setNodes([]);
    } finally {
      setIsLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    if (noteId) fetchNodes();
  }, [noteId, fetchNodes]);

  if (isLoading) {
    return <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">Loading mindmap...</div>;
  }
  if (nodes.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-center">
          <div className="text-[var(--foreground-secondary)] mb-4">
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 4m0 13V4m-6 3l6-3" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No Mindmap Created</h3>
          <p className="text-[var(--foreground-secondary)]">This note doesn&apos;t have a mindmap yet. Create one to visualize your knowledge structure.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col">
      {/* Mindmap content */}
      <div className="flex-1">
        <MindmapCanvas
          mindmapNodes={nodes}
          readOnly={readOnly}
          autoZoomToFit={true}
          onGraphReady={(graph) => {
            graphRef.current = graph;
          }}
        />
      </div>
    </div>
  );
}

export default memo(MindmapViewer); 