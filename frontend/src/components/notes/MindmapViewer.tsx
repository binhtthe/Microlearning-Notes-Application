import { useEffect, useState, useRef, useCallback, memo } from "react";
import axiosInstance from "@/API/axiosInstance";
import type { Atom } from "@/types/atom";
import MindmapCanvas from "../mindmap/MindmapCanvas";
import type { Graph } from "@antv/x6";

interface MindmapViewerProps {
  noteId: string;
  readOnly?: boolean;
}

function MindmapViewer({ noteId, readOnly = true }: MindmapViewerProps) {
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const graphRef = useRef<Graph | null>(null);

  const fetchAtoms = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
      const data: Atom[] = res.data.data.atoms;
      setAtoms(data);
    } catch {
      setAtoms([]);
    } finally {
      setIsLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    if (noteId) fetchAtoms();
  }, [noteId, fetchAtoms]);

  if (isLoading) {
    return <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">Loading mindmap...</div>;
  }
  if (atoms.length === 0) {
    return <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">No mindmap data.</div>;
  }

  return (
    <div className="w-full h-full flex flex-col">
      {/* Mindmap content */}
      <div className="flex-1">
        <MindmapCanvas
          atoms={atoms}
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