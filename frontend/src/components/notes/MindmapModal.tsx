"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X } from "lucide-react";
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
  const [notification, setNotification] = useState<{ title: string; message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTargetNode, setDeleteTargetNode] = useState<Atom | null>(null);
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
      setNotification({ title: 'Error', message: 'Failed to load mindmap data', type: 'error' });
      setTimeout(() => setNotification(null), 4000);
    } finally {
      setIsLoading(false);
    }
  }, [noteId]);

  const generateAndPollMindmap = useCallback(async () => {
    try {
      await axiosInstance.post("/mindmaps/generate", { noteId });
      setNotification({ title: 'Info', message: '🧠 Generating mindmap...', type: 'info' });
      setTimeout(() => setNotification(null), 4000);

      const pollInterval = 3000;
      const maxAttempts = 60;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        console.log(`🌀 Poll attempt ${attempt}`);
        const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
        const data: Atom[] = res.data.data.atoms;
        if (data && data.length > 0) {
          setAtoms(data);
          setNotification({ title: 'Success', message: 'Mindmap created successfully', type: 'success' });
          setTimeout(() => setNotification(null), 4000);
          break;
        }
        await new Promise((r) => setTimeout(r, pollInterval));
      }
    } catch (error) {
      console.error("❌ [generate] Lỗi khi tạo mindmap:", error);
      setNotification({ title: 'Error', message: 'Failed to generate mindmap', type: 'error' });
      setTimeout(() => setNotification(null), 4000);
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
    let positionX: number | undefined = undefined;
    let positionY: number | undefined = undefined;

    if (selectedNode) {
      if (selectedNode.atomId !== "") {
        parentAtomId = selectedNode.atomId;
      } else if (selectedNode.parentAtomId) {
        parentAtomId = selectedNode.parentAtomId;
      }
      // Tính vị trí node con dựa trên số lượng node con hiện có
      if (typeof selectedNode.positionX === 'number' && typeof selectedNode.positionY === 'number' && parentAtomId) {
        const siblings = atoms.filter(a => a.parentAtomId === parentAtomId);
        const siblingCount = siblings.length;
        // Phân bố node con theo hình quạt (arc)
        const angleStep = Math.PI / 6; // 30 độ
        const baseAngle = Math.PI / 2 - (siblingCount / 2) * angleStep; // căn giữa
        const angle = baseAngle + siblingCount * angleStep;
        const offset = 120;
        positionX = selectedNode.positionX + Math.cos(angle) * offset;
        positionY = selectedNode.positionY + Math.sin(angle) * offset;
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
      console.log('DEBUG positionX:', positionX, 'positionY:', positionY);
      const userId = getCurrentUserId();
      const payload = {
        title,
        content: description,
        parentAtomId,
        noteId,
        userId,
        positionX,
        positionY,
      };
      console.log("📤 Payload gửi createAtom:", payload);

      await createAtom(payload);

      const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
      const updatedAtoms: Atom[] = res.data.data.atoms;
      setAtoms(updatedAtoms);
      setSelectedNode(null);
      setEditMode(null);
    } catch {
      setNotification({ title: 'Error', message: 'Failed to create node. Please fill all fields and try again.', type: 'error' });
      setTimeout(() => setNotification(null), 4000);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteNode = async () => {
    if (!deleteTargetNode) return;
    setShowDeleteConfirm(false);
    setDeleteTargetNode(null);
    setIsProcessing(true);

    // Optimistic update: remove node from atoms immediately
    setAtoms(prevAtoms => prevAtoms.filter(atom => atom.atomId !== deleteTargetNode.atomId));
    
    try {
      await deleteAtom(deleteTargetNode.atomId);
      await fetchAtoms();
      // Only clear selectedNode if it matches the deleted node
      setSelectedNode((prev) => (prev && prev.atomId === deleteTargetNode.atomId ? null : prev));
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
                setDeleteTargetNode(node);
                setShowDeleteConfirm(true);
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
            onSave={editMode === "edit" ? handleUpdateNode : handleCreateChildNode}
            onCancel={() => setEditMode(null)}
            graph={graphRef.current || undefined}
          />
        )}
        {showDeleteConfirm && deleteTargetNode && (
          <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/30">
            <div className="bg-white rounded-xl shadow-2xl p-6 relative min-w-[340px] border border-black flex flex-col items-center">
              <button
                className="absolute top-3 right-3 p-2 rounded-full hover:bg-[var(--accent)] transition-colors"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeleteTargetNode(null);
                }}
                aria-label="Close"
              >
                <X size={18} />
              </button>
              <h2 className="text-lg font-semibold text-center text-[var(--foreground)] mb-4">Delete Node</h2>
              <p className="mb-6 text-center">Are you sure you want to delete the node <span className="font-bold">{deleteTargetNode.title}</span>?</p>
              <div className="flex gap-4">
                <button
                  className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 font-semibold shadow-md"
                  onClick={handleDeleteNode}
                >
                  Delete
                </button>
                <button
                  className="bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300 font-semibold shadow-md"
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setDeleteTargetNode(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Toolbar and export features would also be hidden if readOnly */}
      </div>
    </div>
  );
}
