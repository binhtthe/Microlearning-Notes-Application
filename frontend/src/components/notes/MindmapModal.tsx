import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import axios from "axios";
import { API_URL } from "@/API/URIB";
import { toast } from "react-toastify";
// import Picker from "@emoji-mart/react";
// import data from "@emoji-mart/data";
import { useMindmapStore } from "@/hooks/useMindmapStore";
import type {
  MindmapNode,
  TreeNode,
  RawMindmapNode,
} from "@/types/mindmapTypes";
import type { Atom, AtomPayload } from "@/types/atom";
// import AtomListSidebar from "../mindmap/AtomListSidebar";
import MindmapToolbar from "../mindmap/MindmapToolbar";
import NodeTooltip from "../mindmap/NodeTooltip";
import MindmapTree from "../mindmap/MindmapTree";
import NodeEditPanel from "./NodeEditPanel";
import axiosInstance from "@/API/axiosInstance";
import { getCurrentUserId } from "@/utils/auth";

// Inline atom service API functions
const createAtom = (data: AtomPayload) => axiosInstance.post("/atoms", data);
const updateAtom = (id: string, data: AtomPayload) =>
  axiosInstance.put(`/atoms/${id}`, data);
const deleteAtom = (id: string) => axiosInstance.delete(`/atoms/${id}`);

interface MindmapModalProps {
  noteId: string;
  title: string;
  content: string;
  onClose: () => void;
  mode: "create" | "view";
}

export function convertMindmapToTree(node?: RawMindmapNode): TreeNode {
  // Nếu node không tồn tại hoặc thiếu atomIds thì trả về fallback
  if (!node || !Array.isArray(node.atomIds)) {
    console.warn("⚠️ Skipping invalid node:", node);
    return {
      id: "Invalid",
      name: "Invalid node",
      icon: "❓",
      nodeRef: {
        id: "invalid",
        title: "Invalid",
        description: "Missing or malformed node",
        icon: "❓",
        atomIds: [],
        children: [],
        content: `${node?.title}`,
        userId: getCurrentUserId(),
        ParentAtomId: "",
      },
      children: [],
    };
  }

  // Build Atom giả từ RawMindmapNode
  const fakeAtom: Atom = {
    id: node.id ?? node.atomIds?.[0] ?? "invalid",
    title: node.title,
    description: "", // fallback
    icon: "🧠", // fallback
    atomIds: node.atomIds,
    children: [], // không dùng thực tế nhưng phải có field
    content: `${node?.title}`,
    userId: getCurrentUserId(),
    ParentAtomId: "",
  };

  return {
    id: fakeAtom.id,
    name: node.title,
    icon: fakeAtom.icon,
    nodeRef: fakeAtom,
    children: (node.children ?? []).map(convertMindmapToTree),
  };
}

function patchNodeWithId(node: RawMindmapNode): void {
  if (node?.atomIds?.length && !node.id) {
    node.id = node.atomIds[0];
  }

  if (Array.isArray(node.children)) {
    node.children.forEach(patchNodeWithId);
  }
}

function addChildToTree(
  tree: TreeNode[],
  parentId: string,
  child: TreeNode
): TreeNode[] {
  return tree.map((node) => {
    if (node.nodeRef?.id === parentId) {
      const safeNodeRef = node.nodeRef!;
      return {
        ...node,
        children: [...(node.children || []), child],
        nodeRef: {
          ...safeNodeRef,
          children: [
            ...(safeNodeRef.children?.filter(Boolean) || []),
            child.nodeRef!,
          ],
          atomIds: [...(safeNodeRef.atomIds || []), child.nodeRef!.id],
        },
      };
    }

    return {
      ...node,
      children: addChildToTree(node.children || [], parentId, child),
    };
  });
}

function updateNodeInTree(
  tree: TreeNode[],
  atomId: string,
  updatedAtom: Atom
): TreeNode[] {
  return tree.map((node) => {
    if (node.nodeRef?.id === atomId) {
      const updatedNode: TreeNode = {
        ...node,
        id: node.id ?? node.nodeRef.id,
        name: updatedAtom.title,
        icon: updatedAtom.icon,
        nodeRef: {
          ...node.nodeRef,
          ...updatedAtom,
        },
      };

      console.log("✅ Updated node in tree:", updatedNode);
      return updatedNode;
    }

    return {
      ...node,
      children: updateNodeInTree(node.children || [], atomId, updatedAtom),
    };
  });
}

export default function MindmapModal({
  noteId,
  onClose,
  mode,
}: MindmapModalProps) {
  const [mindmap, setMindmap] = useState<MindmapNode | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [editMode, setEditMode] = useState<"edit" | "create" | null>(null);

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
        toast.info("🧠 Mindmap is being generated...");

        const pollInterval = 3000;
        const maxAttempts = 60;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          const res = await axiosInstance.get(`${API_URL}/notes/${noteId}`);

          const raw = res.data?.data?.mindmap;
          if (raw) {
            const parsed = JSON.parse(raw);
            const fetchedMindmap =
              parsed?.mindmap && parsed?.mindmap?.title
                ? parsed.mindmap
                : parsed?.title
                ? parsed
                : null;

            if (fetchedMindmap?.title) {
              patchNodeWithId(fetchedMindmap);
              setMindmap(fetchedMindmap);

              const tree = convertMindmapToTree(fetchedMindmap);
              setTreeData([tree]);
              toast.success("✅ Mindmap generated!");
              setIsLoading(false);
              return;
            }
          }

          await new Promise((res) => setTimeout(res, pollInterval));
        }

        toast.error("⏱ Timeout: Mindmap generation took too long.");
        setIsLoading(false);
      } catch (err: unknown) {
        const error = err as Error;
        console.error("❌ Mindmap generation error:", error.message);
        toast.error("❌ Failed to trigger mindmap generation.");
        setIsLoading(false);
      }
    };

    const fetchMindmap = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await axios.get(`${API_URL}/notes/${noteId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const raw = res.data?.data?.mindmap;
        if (raw) {
          const parsed = JSON.parse(raw);
          const mindmapData =
            parsed?.mindmap && parsed?.mindmap?.title
              ? parsed.mindmap
              : parsed?.title
              ? parsed
              : null;

          if (mindmapData?.title) {
            console.log("🧠 MindmapData:", mindmapData);
            console.log("📦 At root:", mindmapData?.atomIds);
            setMindmap(mindmapData);
            const tree = convertMindmapToTree(mindmapData);
            setTreeData([tree]);
          } else {
            toast.error("No mindmap data available.");
            setTreeData(null);
          }
        }
      } catch (err: unknown) {
        const error = err as Error;
        console.error("❌ Mindmap load failed:", error.message);
        toast.error("Failed to load mindmap.");
        setTreeData(null);
      } finally {
        setIsLoading(false);
      }
    };

    if (mode === "create") {
      generateAndPollMindmap();
    } else {
      fetchMindmap();
    }
  }, [noteId, mode, setTreeData]);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleSaveMindmap = async () => {
    try {
      const token = localStorage.getItem("token");
      await axios.post(
        `${API_URL}/notes/${noteId}/mindmap`,
        { mindmap },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("✅ Mindmap saved successfully!");
    } catch (err) {
      console.error("❌ Failed to save mindmap", err);
      toast.error("❌ Failed to save mindmap");
    }
  };

  const handleNodeClick = (node: TreeNode) => {
    console.log("Node clicked: ", node);
    setSelectedNode(node);
    setEditMode(null);
  };

  // const handleSelectEmoji = (emoji: { native: string }) => {
  //   if (selectedNode && selectedNode.nodeRef) {
  //     selectedNode.nodeRef.icon = emoji.native;
  //     setTreeData(treeData ? [...treeData] : null);
  //     setSelectedNode(null);
  //   }
  // };
  const [isProcessing, setIsProcessing] = useState(false);

  const handleCreateChildNode = async (data: {
    title: string;
    description: string;
    icon: string;
  }) => {
    if (!selectedNode?.nodeRef?.id) {
      toast.error("❌ Không xác định được node cha để tạo node con.");
      return;
    }

    const userId = getCurrentUserId();

    const payload = {
      title: data.title,
      description: data.description,
      icon: data.icon,
      ParentAtomId: selectedNode.nodeRef.id,
      noteId,
      userId,
      content: `${data.description}`,
    };

    setIsProcessing(true);

    try {
      const res = await createAtom(payload);
      console.log("🔎 Full response data:", res.data);
      const createdAtom: Atom = res.data.atom;

      const newNode: TreeNode = {
        id: createdAtom.id,
        name: createdAtom.title,
        icon: createdAtom.icon,
        nodeRef: createdAtom,
        children: [],
      };

      const updatedTree = addChildToTree(
        treeData || [],
        selectedNode.nodeRef.id,
        newNode
      );
      setTreeData(updatedTree);

      console.log("📌 Payload gửi createAtom:", payload);
      console.log("🧩 Created TreeNode:", newNode);
      console.log("✅ Atom trả về:", createdAtom);
      toast.success("✅ Tạo node con thành công!");
    } catch (error) {
      console.error("❌ Failed to create atom", error);
      toast.error("❌ Lỗi khi tạo node con");
    } finally {
      setIsProcessing(false);
      setSelectedNode(null);
      setEditMode(null);
    }
  };

  const handleUpdateNode = async (data: {
    title: string;
    description: string;
    icon: string;
  }) => {
    if (!selectedNode?.nodeRef?.id) return;

    setIsProcessing(true);

    try {
      const userId = getCurrentUserId();

      const payload = {
        title: data.title,
        description: data.description,
        icon: data.icon,
        userId,
        content: `${data.title}: ${data.description}`,
        noteId,
        ParentAtomId: selectedNode.nodeRef.ParentAtomId,
      };

      console.log("📤 Payload gửi updateAtom:", payload);

      const res = await updateAtom(selectedNode.nodeRef.id, payload);
      const updatedAtom: Atom = res.data.atom;

      console.log("📥 Atom trả về từ API:", updatedAtom);

      const updatedTree = updateNodeInTree(
        treeData || [],
        updatedAtom.id,
        updatedAtom
      );
      setTreeData(updatedTree);

      // ✅ Cập nhật lại selectedNode để panel hiển thị đúng nội dung
      setSelectedNode({
        ...selectedNode,
        name: updatedAtom.title,
        icon: updatedAtom.icon,
        nodeRef: updatedAtom,
      });

      toast.success("✅ Node updated!");
    } catch (error) {
      console.error("❌ Failed to update atom", error);
      toast.error("❌ Failed to update node");
    }

    setEditMode(null);
    setIsProcessing(false);
  };

  const handleDeleteNode = async () => {
    if (!selectedNode?.nodeRef?.id) return;

    setIsProcessing(true);

    try {
      await deleteAtom(selectedNode.nodeRef.id);

      const userId = getCurrentUserId();

      const updateParentChildren = (nodes: TreeNode[]): TreeNode[] => {
        return nodes.map((node) => {
          const isParent = node.children?.some(
            (child) => child === selectedNode
          );

          if (isParent && node.nodeRef) {
            node.children =
              node.children?.filter((child) => child !== selectedNode) ?? [];

            node.nodeRef.children =
              node.nodeRef.children?.filter(
                (child) => child.id !== selectedNode.nodeRef?.id
              ) ?? [];

            node.nodeRef.atomIds =
              node.nodeRef.atomIds?.filter(
                (id) => id !== selectedNode.nodeRef?.id
              ) ?? [];

            updateAtom(node.nodeRef.id, {
              ...node.nodeRef,
              userId,
              content: `${node.nodeRef.title}: ${node.nodeRef.description}`,
              ParentAtomId: node.nodeRef.ParentAtomId, // giữ nguyên nếu có
            });
          }

          return {
            ...node,
            children: updateParentChildren(node.children ?? []),
          };
        });
      };

      const updatedTree = updateParentChildren(treeData || []);
      setTreeData(updatedTree);
      toast.success("🗑 Node deleted and parent updated!");
    } catch (error) {
      console.error("❌ Failed to delete atom", error);
      toast.error("❌ Failed to delete node");
    } finally {
      setIsProcessing(false);
      setSelectedNode(null);
      setEditMode(null);
    }
  };

  const getThemeBackground = () => {
    switch (theme) {
      case "dark":
        return "bg-[#111827]";
      // case "biology":
      //   return "bg-[#e3fcec]";
      // case "history":
      //   return "bg-[#fff7e6]";
      default:
        return "bg-[#f0f4f8]";
    }
  };

  const getCanvasBackground = () => {
    switch (theme) {
      case "dark":
        return "bg-[#1e293b]";
      // case "biology":
      //   return "bg-[#e6f4ea]";
      // case "history":
      //   return "bg-[#fff8e1]";
      default:
        return "bg-white";
    }
  };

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
              <div className="text-lg text-gray-500">
                {mode === "create"
                  ? "Generating Mindmap..."
                  : "Mindmap is being generated..."}
              </div>
              {mode === "create" && (
                <div className="text-sm text-gray-400">
                  This may take 1–2 minutes depending on note length. Please
                  wait.
                </div>
              )}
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
              No mindmap available.
            </div>
          )}
        </div>

        {/* {selectedNode && (
          <div className="absolute bottom-20 right-6 bg-white shadow-lg rounded-lg p-2 z-50">
            <Picker data={data} onEmojiSelect={handleSelectEmoji} />
          </div>
        )} */}
        {/* Action panel cho node */}
        {selectedNode && editMode === null && (
          <div className="fixed top-1/2 left-1/2 z-50 w-[320px] -translate-x-1/2 -translate-y-1/2 bg-white shadow-xl rounded-lg p-4 border border-gray-200 space-y-4">
            <div className="relative w-full flex justify-center text-4xl">
              {selectedNode.icon || "🧠"}
            </div>
            <div className="font-bold">{selectedNode.name}</div>
            {selectedNode.nodeRef?.description && (
              <div className="text-sm text-gray-600">
                {selectedNode.nodeRef.description}
              </div>
            )}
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
              <button
                onClick={handleDeleteNode}
                className="bg-red-500 text-white px-4 py-1 rounded"
              >
                🗑 Xoá Node
              </button>
              <button
                onClick={() => setSelectedNode(null)}
                className="border px-4 py-1 rounded"
              >
                ❌ Đóng
              </button>
            </div>
          </div>
        )}

        {/* NodeEditPanel hiển thị sau khi chọn chức năng */}
        {selectedNode && editMode && (
          <NodeEditPanel
            node={selectedNode}
            mode={editMode}
            onSave={
              editMode === "edit" ? handleUpdateNode : handleCreateChildNode
            }
            onDelete={editMode === "edit" ? handleDeleteNode : undefined}
            onCancel={() => {
              setEditMode(null);
            }}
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
