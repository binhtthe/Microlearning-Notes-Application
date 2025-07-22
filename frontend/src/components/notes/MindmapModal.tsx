"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X } from "lucide-react";
import { toast } from "react-toastify";
import axiosInstance from "@/API/axiosInstance";
import { getCurrentUserId } from "@/utils/auth";
import type { Atom } from "@/types/atom";
import MindmapCanvas from "../mindmap/MindmapCanvas";
import NodeEditPanel from "./NodeEditPanel";
import Lottie, { LottieComponentProps } from "lottie-react";
import type { Graph } from "@antv/x6";
import Notification from '@/components/common/Notification';
// import MindmapToolbar from "../mindmap/MindmapToolbar";
// import { useMindmapStore } from "@/hooks/useMindmapStore";

const createAtom = (data: Partial<Atom> & { userId: string }) =>
  axiosInstance.post("/atoms", data);
const updateAtom = (id: string, data: Partial<Atom> & { userId: string }) =>
  axiosInstance.put(`/atoms/${id}`, data);
const deleteAtom = (id: string) => axiosInstance.delete(`/atoms/${id}`);

interface MindmapModalProps {
  noteId: string;
  title: string;
  content: string;
  onClose: () => void;
  mode: "create" | "view";
  readOnly?: boolean;
}

type LottieData = LottieComponentProps["animationData"];

export default function MindmapModal({
  noteId,
  title,
  onClose,
  mode,
  readOnly = false,
}: MindmapModalProps) {
  console.log("🔁 RERENDER <MindmapModal>");
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<Atom | null>(null);
  const [editMode, setEditMode] = useState<"edit" | "create" | null>(null);
  const [, setIsProcessing] = useState(false);
  const graphRef = useRef<Graph | null>(null);
  const isFetchingRef = useRef(false);
  const [animationData, setAnimationData] = useState<LottieData | null>(null);
  const [notification, setNotification] = useState<{ title: string; message: string; type: 'success' | 'error' } | null>(null);
  // const theme = useMindmapStore((state) => state.theme);
  // const orientation = useMindmapStore((state) => state.orientation);
  // const triggerZoomToFit = useMindmapStore((state) => state.triggerZoomToFit);
  // const setTriggerZoomToFit = useMindmapStore(
  //   (state) => state.setTriggerZoomToFit
  // );

  useEffect(() => {
    fetch("/animation-loading.json")
      .then((res) => res.json())
      .then((data: LottieData) => setAnimationData(data))
      .catch((error) => {
        console.error("❌ Failed to load animation:", error);
      });
  }, []);

  const fetchAtoms = useCallback(async () => {
    try {
      const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
      const data: Atom[] = res.data.data.atoms;
      setAtoms(data);
    } catch (error) {
      console.error("❌ [fetchAtoms] Lỗi khi tải atoms:", error);
      toast.error("Không thể tải dữ liệu mindmap");
    } finally {
      setIsLoading(false);
    }
  }, [noteId]);

  const generateAndPollMindmap = useCallback(async () => {
    try {
      await axiosInstance.post("/mindmaps/generate", { noteId });
      toast.info("🧠 Đang tạo mindmap...");

      const pollInterval = 3000;
      const maxAttempts = 60;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        console.log(`🌀 Poll attempt ${attempt}`);
        const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
        const data: Atom[] = res.data.data.atoms;
        if (data && data.length > 0) {
          setAtoms(data);
          toast.success("Đã tạo mindmap thành công");
          break;
        }
        await new Promise((r) => setTimeout(r, pollInterval));
      }
    } catch (error) {
      console.error("❌ [generate] Lỗi khi tạo mindmap:", error);
      toast.error("Tạo mindmap thất bại");
    } finally {
      setIsLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    if (!noteId || !mode || isFetchingRef.current) return;
    isFetchingRef.current = true;
    setIsLoading(true);

    if (mode === "create") {
      generateAndPollMindmap();
    } else {
      fetchAtoms();
    }
  }, [noteId, mode, fetchAtoms, generateAndPollMindmap]);


  useEffect(() => {
    console.log(
      "🚀 [MindmapModal] useEffect chạy với noteId:",
      noteId,
      "mode:",
      mode
    );
    if (!noteId || !mode) {
      return;
    }
    if (isFetchingRef.current) {
      return;
    }
    isFetchingRef.current = true;
    setIsLoading(true);

    if (mode === "create") {
      generateAndPollMindmap();
    } else {
      fetchAtoms();
    }
  }, [noteId, mode, fetchAtoms, generateAndPollMindmap]);

  const handleNodeClick = (node: Atom | null) => {
    if (!node) {
      setSelectedNode(null);
    } else {
      setSelectedNode(node);
    }
  };

  const handleUpdateNode = async ({
    title,
    description,
  }: {
    title: string;
    description: string;
  }) => {
    if (!selectedNode) return;
    setIsProcessing(true);
    try {
      const userId = getCurrentUserId();
      await updateAtom(selectedNode.atomId, {
        title,
        content: description,
        userId,
        noteId,
      }); 
      await fetchAtoms();
    } catch (error) {
      console.error("❌ Lỗi khi cập nhật node:", error);
    } finally {
      setEditMode(null);
      setIsProcessing(false);
    }
  };

  const handleCreateChildNode = async ({
    title,
    description,
  }: {
    title: string;
    description: string;
  }) => {
    let parentAtomId: string | null = null;

    if (selectedNode) {
      // Nếu đang tạo con cho node hiện tại → parent là node hiện tại
      if (selectedNode.atomId !== "") {
        parentAtomId = selectedNode.atomId;
      } else if (selectedNode.parentAtomId) {
        // Nếu đang tạo node con, nhưng node là tạm thời (atomId = "")
        parentAtomId = selectedNode.parentAtomId;
      }
    }

    // Kiểm tra không cho tạo thêm root nếu đã có
    if (!parentAtomId) {
      const existingRoot = atoms.find(
        (a) => a.parentAtomId === "" || a.parentAtomId === null
      );
      console.log(" Root check:", existingRoot);
      if (existingRoot) {
        console.error("Mindmap chỉ được phép có 1 node gốc.");
        return;
      }
    }

    setIsProcessing(true);
    try {
      const userId = getCurrentUserId();
      const payload = {
        title,
        content: description,
        parentAtomId,
        noteId,
        userId,
      };
      console.log("📤 Payload gửi createAtom:", payload);

      await createAtom(payload);

      const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
      const updatedAtoms: Atom[] = res.data.data.atoms;
      setAtoms(updatedAtoms);
      setSelectedNode(null);
      setEditMode(null);
    } catch {
      setNotification({ title: 'Error', message: 'Failed to create node', type: 'error' });
      setTimeout(() => setNotification(null), 2000);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteNode = async () => {
    if (!selectedNode) return;
    setIsProcessing(true);
    try {
      await deleteAtom(selectedNode.atomId);
      await fetchAtoms();
      setSelectedNode(null);
    } catch {
      setNotification({ title: 'Error', message: 'Failed to delete node', type: 'error' });
      setTimeout(() => setNotification(null), 2000);
    } finally {
      setEditMode(null);
      setIsProcessing(false);
    }
  };

  // Optimistic update vị trí node trong FE khi kéo node
  const handleNodePositionUpdate = (atomId: string, x: number, y: number) => {
    setAtoms(prevAtoms =>
      prevAtoms.map(atom =>
        atom.atomId === atomId
          ? { ...atom, positionX: x, positionY: y }
          : atom
      )
    );
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-[95vw] max-w-7xl h-[90vh] bg-white rounded-xl shadow-2xl overflow-hidden">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-600 hover:text-black z-10"
        >
          <X />
        </button>

        <div className="absolute top-4 left-6 text-xl font-semibold z-10">
          🧠 {title}
        </div>
        {isLoading ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-center text-gray-500">
            {animationData ? (
              <Lottie
                animationData={animationData}
                loop
                autoplay
                style={{ height: 180 }}
              />
            ) : (
              <div className="text-5xl animate-pulse">🧠</div>
            )}
            <p className="mt-4 text-base">
              Generating mindmap from your note...
            </p>
            <p className="text-sm text-gray-400">
              This process may take 1-2 minutes
            </p>
          </div>
        ) : atoms.length === 0 ? (
          <div className="text-center text-gray-500 pt-20">
            ❌ You have not created any mindmap with this note.
            <br />
            Please create a mindmap and come back later.
          </div> 
          
        ) : (
          <MindmapCanvas
            atoms={atoms}
            readOnly={readOnly}
            onNodeEdit={readOnly ? undefined : (node, mode) => {
              if (mode === 'edit' || mode === 'create') {
                setSelectedNode(node);
                setEditMode(mode);
              } else if (mode === 'delete') {
                setSelectedNode(node);
                handleDeleteNode(); // Actually delete the node
              }
            }}
            onNodeClick={readOnly ? undefined : handleNodeClick}
            onGraphReady={(graph) => {
              graphRef.current = graph;
            }}
            onNodeUpdated={fetchAtoms}
            onNodePositionUpdate={handleNodePositionUpdate}
          />
        )}

        {notification && (
          <Notification
            title={notification.title}
            message={notification.message}
            type={notification.type}
            onClose={() => setNotification(null)}
          />
        )}

        {/* Only show NodeEditPanel if not readOnly */}
        {!readOnly && selectedNode && editMode && (
          <NodeEditPanel
            node={selectedNode}
            mode={editMode}
            onSave={
              editMode === "edit" ? handleUpdateNode : handleCreateChildNode
            }
            onDelete={editMode === "edit" ? handleDeleteNode : undefined}
            onCancel={() => setEditMode(null)}
            graph={graphRef.current || undefined}
          />
        )}
        {/* Toolbar and export features would also be hidden if readOnly */}
      </div>
    </div>
  );
}
