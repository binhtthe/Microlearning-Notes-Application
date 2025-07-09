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
}

type LottieData = LottieComponentProps["animationData"];

// interface AtomNode {
//   atomId: string;
//   title: string;
//   content: string;
//   parentAtomId: string | null;
// }

export default function MindmapModal({
  noteId,
  title,
  onClose,
  mode,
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
      const maxAttempts = 40;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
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
      toast.success("Đã cập nhật node");
      await fetchAtoms();
    } catch (error) {
      console.error("❌ Lỗi khi cập nhật node:", error);
      toast.error("Không cập nhật được node");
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
        toast.error("Mindmap chỉ được phép có 1 node gốc.");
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
      toast.success("Tạo node con thành công.");

      const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
      const updatedAtoms: Atom[] = res.data.data.atoms;
      setAtoms(updatedAtoms);
      setSelectedNode(null);
      setEditMode(null);
    } catch {
      toast.error("Lỗi khi tạo node.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteNode = async () => {
    if (!selectedNode) return;
    setIsProcessing(true);
    try {
      await deleteAtom(selectedNode.atomId);
      toast.success("Node đã xoá");
      await fetchAtoms();
      setSelectedNode(null);
    } catch (error) {
      console.error("❌ Lỗi khi xoá node:", error);
      toast.error("Xoá thất bại");
    } finally {
      setEditMode(null);
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative w-[95vw] max-w-7xl h-[90vh] bg-white rounded-xl shadow-lg overflow-hidden">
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
              Đang tạo mindmap từ ghi chú của bạn...
            </p>
            <p className="text-sm text-gray-400">
              Quá trình này có thể mất vài giây
            </p>
          </div>
        ) : atoms.length === 0 ? (
          <div className="text-center text-gray-500 pt-20">
            ❌ Không có dữ liệu mindmap.
          </div>
        ) : (
          <MindmapCanvas
            atoms={atoms}
            // theme={theme}
            // orientation={orientation}
            // triggerZoomToFit={triggerZoomToFit}
            // setTriggerZoomToFit={setTriggerZoomToFit}
            onNodeEdit={(node, mode) => {
              setSelectedNode(node);
              setEditMode(mode as "edit" | "create");
            }}
            onNodeClick={handleNodeClick}
            onGraphReady={(graph) => {
              graphRef.current = graph;
            }}
          />
        )}

        {selectedNode && editMode && (
          <NodeEditPanel
            node={selectedNode}
            mode={editMode}
            onSave={
              editMode === "edit" ? handleUpdateNode : handleCreateChildNode
            }
            onDelete={editMode === "edit" ? handleDeleteNode : undefined}
            onCancel={() => setEditMode(null)}
            graph={graphRef.current || undefined}
            atoms={atoms}
            onChangeParentSuccess={fetchAtoms}
          />
        )}
        {/* <MindmapToolbar className="absolute bottom-4 left-1/2 -translate-x-1/2 z-50" /> */}
      </div>
    </div>
  );
}
