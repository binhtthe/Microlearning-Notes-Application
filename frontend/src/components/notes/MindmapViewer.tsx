import { useEffect, useState, useRef, useCallback, memo } from "react";
import axiosInstance from "@/API/axiosInstance";
import type { MindmapNode } from "@/types/atom";
import MindmapCanvas from "../mindmap/MindmapCanvas";
import type { Graph } from "@antv/x6";

interface MindmapViewerProps {
  noteId: string;
  readOnly?: boolean;
}

// ---------- Typed helpers (no 'any') ----------
interface NodesContainer {
  nodes?: MindmapNode[];
  totalCount?: number;
}
interface DataContainer {
  data?: MindmapNode[] | NodesContainer;
}

type ApiEnvelope = MindmapNode[] | NodesContainer | DataContainer;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function extractNodes(root: unknown): MindmapNode[] {
  if (Array.isArray(root)) {
    return root as MindmapNode[];
  }
  if (isRecord(root)) {
    // Case: { nodes: [...] }
    const maybeNodes = (root as { nodes?: unknown }).nodes;
    if (Array.isArray(maybeNodes)) {
      return maybeNodes as MindmapNode[];
    }
    // Case: { data: { nodes: [...] } } or { data: [...] }
    const dataField = (root as { data?: unknown }).data;
    if (Array.isArray(dataField)) {
      return dataField as MindmapNode[];
    }
    if (isRecord(dataField)) {
      const nodesField = (dataField as { nodes?: unknown }).nodes;
      if (Array.isArray(nodesField)) {
        return nodesField as MindmapNode[];
      }
    }
  }
  return [];
}

function normalizeNodesResponse(apiResponse: unknown): MindmapNode[] {
  const data = extractNodes(apiResponse);
  // Map legacy keys if present without using 'any'
  const mapped: MindmapNode[] = data.map((n) => {
    const withLegacy = n as MindmapNode & { parentAtomId?: string | null; childAtomIds?: string[] };
    return {
      ...n,
      parentNodeId: n.parentNodeId ?? withLegacy.parentAtomId ?? null,
      childNodeIds: n.childNodeIds ?? (withLegacy.childAtomIds ?? []),
    };
  });
  return mapped;
}
// ---------- End helpers ----------

function MindmapViewer({ noteId, readOnly = true }: MindmapViewerProps) {
  const [nodes, setNodes] = useState<MindmapNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const graphRef = useRef<Graph | null>(null);
  const attemptsRef = useRef(0);
  const isMountedRef = useRef(true);

  const fetchNodes = useCallback(async () => {
    try {
      const res = await axiosInstance.get(`/nodes?noteId=${noteId}`);
      const data = normalizeNodesResponse(res.data as ApiEnvelope);
      setNodes(data);
      return data.length;
    } catch {
      setNodes([]);
      return 0;
    } finally {
      setIsLoading(false);
    }
  }, [noteId]);

  // Initial load + short polling to wait for backend to finish
  useEffect(() => {
    isMountedRef.current = true;
    attemptsRef.current = 0;
    setIsLoading(true);
    setNodes([]);

    const poll = async () => {
      if (!isMountedRef.current) return;
      const count = await fetchNodes();
      if (count === 0 && attemptsRef.current < 8) {
        attemptsRef.current += 1;
        setTimeout(poll, 1500);
      }
    };

    poll();
    return () => {
      isMountedRef.current = false;
    };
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