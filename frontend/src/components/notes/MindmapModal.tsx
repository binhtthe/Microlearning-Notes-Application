import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { toast } from "react-toastify";
import axiosInstance from "@/API/axiosInstance";
import { getCurrentUserId } from "@/utils/auth";
import { useMindmapStore } from "@/hooks/useMindmapStore";
import type { Atom } from "@/types/atom";
import type { TreeNode } from "@/types/mindmapTypes";
import { buildMindmapTreeFromAtoms } from "@/utils/buildMindmapTreeFromAtoms";
import MindmapToolbar from "../mindmap/MindmapToolbar";
import NodeTooltip from "../mindmap/NodeTooltip";
import MindmapTree from "../mindmap/MindmapTree";
import NodeEditPanel from "./NodeEditPanel";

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

export default function MindmapModal({
  noteId,
  onClose,
  mode,
}: MindmapModalProps) {
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editMode, setEditMode] = useState<"edit" | "create" | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const isFetchingRef = useRef(false);

  const treeData = useMindmapStore((state) => state.treeData);
  const setTreeData = useMindmapStore((state) => state.setTreeData);
  const selectedNode = useMindmapStore((state) => state.selectedNode);
  const setSelectedNode = useMindmapStore((state) => state.setSelectedNode);
  const theme = useMindmapStore((state) => state.theme);

  useEffect(() => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    const generateAndPollMindmap = async () => {
      try {
        await axiosInstance.post("/mindmaps/generate", { noteId });
        toast.info("🧠 Đang tạo mindmap...");

        const pollInterval = 3000;
        const maxAttempts = 30;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
          const data: Atom[] = res.data.data.atoms;

          if (data && data.length > 0) {
            const root = data.find(
              (atom: Atom) =>
                atom.parentAtomId === null || atom.parentAtomId === ""
            );

            if (root) {
              console.log("🧩 Atoms:", data);
              console.log("🌳 Found root:", root);

              const tree = buildMindmapTreeFromAtoms(data);
              if (tree) {
                console.log("🌲 Built mindmap tree:", tree);
                setAtoms(data);
                setTreeData([tree]);
                toast.success("✅ Mindmap đã tạo xong!");
                break;
              }
            }
          }

          await new Promise((resolve) => setTimeout(resolve, pollInterval));
        }
      } catch (err) {
        console.error("❌ Mindmap generation error:", err);
        toast.error("❌ Tạo mindmap thất bại.");
      } finally {
        setIsLoading(false); // ✅ luôn được gọi
      }
    };

    const fetchAtoms = async () => {
      try {
        const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
        const data: Atom[] = res.data.data.atoms;

        console.log("📥 [API] Atoms response:", data);

        if (data && data.length > 0) {
          const root = data.find(
            (atom: Atom) =>
              atom.parentAtomId === null ||
              atom.parentAtomId === "" ||
              atom.parentAtomId === undefined
          );
          console.log("🔍 [Root Check] Root node found:", root);

          if (!root) {
            console.warn("❌ Không tìm thấy node gốc. Danh sách parentAtomId:");
            data.forEach((a) =>
              console.log(
                `AtomId: ${a.atomId} | parentAtomId: ${a.parentAtomId}`
              )
            );
          }

          const tree = buildMindmapTreeFromAtoms(data);
          console.log("🌲 [Tree] Mindmap tree:", tree);

          if (tree) {
            setAtoms(data);
            setTreeData([tree]);
          } else {
            toast.error("❌ Không thể tạo cây mindmap.");
          }
        } else {
          toast.error("❌ Không có atom nào.");
        }
      } catch (err) {
        console.error("❌ Lỗi khi tải atoms:", err);
        toast.error("❌ Không thể tải atoms từ server");
      } finally {
        setIsLoading(false); // ✅ luôn được gọi
      }
    };

    if (noteId) {
      setIsLoading(true);
      if (mode === "create") {
        generateAndPollMindmap();
      } else {
        fetchAtoms();
      }
    }

    return () => {
    };
  }, [noteId, mode, setTreeData]);

  const handleNodeClick = (node: TreeNode) => {
    setSelectedNode(node);
    setEditMode(null);
  };

  const rebuildTreeFromAtoms = (updatedAtoms: Atom[]) => {
    const tree = buildMindmapTreeFromAtoms(updatedAtoms);
    if (tree) {
      setAtoms(updatedAtoms);
      setTreeData([tree]);
    } else {
      toast.error("❌ Failed to rebuild mindmap tree.");
    }
  };

  const handleCreateChildNode = async ({
    title,
    description,
  }: {
    title: string;
    description: string;
  }) => {
    if (!selectedNode?.attributes.atomId) return;
    setIsProcessing(true);
    try {
      const userId = getCurrentUserId();
      const payload = {
        title,
        content: description,
        parentAtomId: selectedNode.attributes.atomId,
        noteId,
        userId,
      };
      await createAtom(payload);
      toast.success("✅ Child node created successfully.");
      const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
      const updatedAtoms: Atom[] = res.data.data.atoms;
      rebuildTreeFromAtoms(updatedAtoms);
    } catch {
      toast.error("❌ Failed to create child node.");
    } finally {
      setIsProcessing(false);
      setSelectedNode(null);
      setEditMode(null);
    }
  };

  const handleUpdateNode = async ({
    title,
    description,
  }: {
    title: string;
    description: string;
  }) => {
    if (!selectedNode?.attributes.atomId) return;
    setIsProcessing(true);
    try {
      const userId = getCurrentUserId();
      const payload = {
        title,
        content: description,
        userId,
        noteId,
      };
      await updateAtom(selectedNode.attributes.atomId, payload);
      toast.success("Node updated successfully!");
      const updatedAtoms = atoms.map((a) =>
        a.atomId === selectedNode.attributes.atomId ? { ...a, ...payload } : a
      );
      rebuildTreeFromAtoms(updatedAtoms);
    } catch {
      toast.error("Failed to update node!");
    } finally {
      setIsProcessing(false);
      setEditMode(null);
    }
  };

  const handleDeleteNode = async () => {
    if (!selectedNode?.attributes.atomId) return;
    setIsProcessing(true);
    try {
      await deleteAtom(selectedNode.attributes.atomId);
      toast.success("Node deleted successfully!");
      const updatedAtoms = atoms.filter(
        (a) => a.atomId !== selectedNode.attributes.atomId
      );
      rebuildTreeFromAtoms(updatedAtoms);
      setSelectedNode(null);
    } catch {
      toast.error("Failed to delete node!");
    } finally {
      setIsProcessing(false);
      setEditMode(null);
    }
  };

  const getThemeBackground = () =>
    theme === "dark" ? "bg-[#111827]" : "bg-[#f0f4f8]";
  const getCanvasBackground = () =>
    theme === "dark" ? "bg-[#1e293b]" : "bg-white";
  return (
    <div
      className={`fixed inset-0 flex items-center justify-center z-50 transition-colors duration-300 ${getThemeBackground()}`}
    >
      <div className="rounded-2xl shadow-xl border border-gray-200 p-6 w-[90vw] max-w-6xl h-[85vh] relative overflow-hidden bg-[#1e293b]">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-600 hover:text-black"
        >
          <X />
        </button>

        <MindmapToolbar />
        <h2 className="text-xl font-semibold mb-4">Mindmap</h2>

        <div
          className={`w-full h-full rounded-lg p-2 transition-colors duration-300 ${getCanvasBackground()}`}
        >
          {isLoading ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 animate-pulse text-center">
              <div className="text-5xl">🧠</div>
              <div className="text-lg text-gray-500">Đang tải mindmap...</div>
              <div className="h-1.5 w-40 bg-gray-200 rounded-full overflow-hidden">
                <div className="h-full w-2/3 bg-blue-400 animate-pulse rounded-full" />
              </div>
            </div>
          ) : treeData ? (
            <>
              <MindmapTree treeData={treeData} onNodeClick={handleNodeClick} />
              <NodeTooltip />
            </>
          ) : (
            <div className="text-center py-10 text-muted-foreground">
              Không có mindmap để hiển thị.
            </div>
          )}
        </div>

        {selectedNode && editMode === null && (
          <div className="fixed top-1/2 left-1/2 z-50 w-[320px] -translate-x-1/2 -translate-y-1/2 bg-white shadow-xl rounded-lg p-4 border border-gray-200 space-y-4">
            <div className="font-bold text-lg">{selectedNode.name}</div>
            <div className="text-sm text-gray-600">
              {selectedNode.attributes.content}
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={() => setEditMode("create")}
                className="bg-blue-500 text-white px-4 py-1 rounded"
              >
                ➕ Tạo Node Con
              </button>
              <button
                onClick={() => setEditMode("edit")}
                className="bg-yellow-400 text-black px-4 py-1 rounded"
              >
                🛠 Chỉnh sửa Node
              </button>
              {!!atoms.find(a => a.atomId === selectedNode.attributes.atomId)?.parentAtomId && (
              <button
                onClick={handleDeleteNode}
                className="bg-red-500 text-white px-4 py-1 rounded"
              >
                🗑 Xoá Node
              </button>
              )}
              <button
                onClick={() => setSelectedNode(null)}
                className="border px-4 py-1 rounded"
              >
                ❌ Đóng
              </button>
            </div>
          </div>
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
          />
        )}

        {isProcessing && (
          <div className="absolute top-4 left-4 text-sm text-gray-500">
            ⏳ Đang xử lý...
          </div>
        )}
      </div>
    </div>
  );
}
