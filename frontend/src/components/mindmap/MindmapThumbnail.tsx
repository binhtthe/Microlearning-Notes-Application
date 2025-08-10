"use client";

import React, { useEffect, useState } from "react";
import { mindmapNodeService } from "@/services/mindmapNodeService";
import type { MindmapNode as ApiMindmapNode } from "@/services/mindmapNodeService";
import type { MindmapNode } from "@/types/atom";
import MindmapCanvas from "./MindmapCanvas";

interface MindmapThumbnailProps {
  noteId: string;
  height?: number | string; // px or css unit (e.g., '100%')
}

// Type for API response with potential legacy field names
interface ApiNodeWithLegacyFields {
  nodeId?: string;
  NodeId?: string;
  noteId?: string;
  NoteId?: string;
  parentNodeId?: string | null;
  ParentNodeId?: string | null;
  childNodeIds?: string[];
  ChildNodeIds?: string[];
  title?: string;
  Title?: string;
  content?: string;
  Content?: string;
  positionX?: number;
  PositionX?: number;
  positionY?: number;
  PositionY?: number;
  createdAt?: string;
  CreatedAt?: string;
  updatedAt?: string;
  UpdatedAt?: string;
}

export default function MindmapThumbnail({ noteId, height = 180 }: MindmapThumbnailProps) {
  const [nodes, setNodes] = useState<MindmapNode[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    mindmapNodeService
      .getNodesByNoteId(noteId)
      .then((data: ApiMindmapNode[]) => {
        if (!isMounted) return;
        // Map service node -> UI MindmapNode shape
        const mapped: MindmapNode[] = data.map((n: ApiNodeWithLegacyFields) => ({
          nodeId: n.nodeId ?? n.NodeId ?? "",
          noteId: n.noteId ?? n.NoteId ?? noteId,
          parentNodeId: n.parentNodeId ?? n.ParentNodeId ?? null,
          childNodeIds: n.childNodeIds ?? n.ChildNodeIds ?? [],
          title: n.title ?? n.Title ?? "",
          content: n.content ?? n.Content ?? undefined,
          positionX: n.positionX ?? n.PositionX,
          positionY: n.positionY ?? n.PositionY,
          createdAt: n.createdAt ?? n.CreatedAt,
          updatedAt: n.updatedAt ?? n.UpdatedAt,
        }));
        setNodes(mapped);
      })
      .catch(() => {
        if (!isMounted) return;
        setError("Failed to load mindmap");
      })
      .finally(() => {
        if (!isMounted) return;
        setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [noteId]);

  const resolvedHeight = typeof height === 'number' ? `${height}px` : height;

  return (
    <div className="w-full rounded-md overflow-hidden bg-[var(--background)]" style={{ height: resolvedHeight }}>
      {loading && (
        <div className="w-full h-full flex items-center justify-center text-[var(--foreground-secondary)] text-sm">
          Loading preview...
        </div>
      )}
      {!loading && error && (
        <div className="w-full h-full flex items-center justify-center text-red-500 text-sm">
          {error}
        </div>
      )}
      {!loading && !error && nodes && nodes.length > 0 && (
        <div className="w-full h-full pointer-events-none" aria-hidden>
          <MindmapCanvas
            mindmapNodes={nodes}
            readOnly
            autoZoomToFit
            theme="light"
          />
        </div>
      )}
      {!loading && !error && nodes && nodes.length === 0 && (
        <div className="w-full h-full flex items-center justify-center text-[var(--foreground-secondary)] text-sm">
          No mindmap data
        </div>
      )}
    </div>
  );
}


