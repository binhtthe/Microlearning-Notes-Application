import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import axios from "axios";
import { API_URL } from "@/API/URIB";
import { toast } from "react-toastify";
  // import Picker from "@emoji-mart/react";
  // import data from "@emoji-mart/data";
import { useMindmapStore } from "@/hooks/useMindmapStore";
import type { MindmapNode, TreeNode } from "@/types/MindmapTypes";
// import AtomListSidebar from "../mindmap/AtomListSidebar";
import MindmapToolbar from "../mindmap/MindmapToolbar";
import NodeTooltip from "../mindmap/NodeTooltip";
import MindmapTree from "../mindmap/MindmapTree";
import NodeEditPanel from "./NodeEditPanel";

interface MindmapModalProps {
  noteId: string;
  title: string;
  content: string;
  onClose: () => void;
  mode: "create" | "view";
}

function convertMindmapToTree(node: MindmapNode): TreeNode {
  return {
    name: node.title,
    icon: node.icon,
    nodeRef: node,
    children: node.children?.map(convertMindmapToTree) || [],
  };
}

export default function MindmapModal({ noteId, onClose, mode }: MindmapModalProps) {
  const [mindmap, setMindmap] = useState<MindmapNode | null>(null);
  const [isLoading, setIsLoading] = useState(true);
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
        const token = localStorage.getItem("token");
        await axios.post(
          `${API_URL}/mindmaps/generate`,
          { noteId },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.info("🧠 Mindmap is being generated...");

        const pollInterval = 3000;
        const maxAttempts = 60;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          const res = await axios.get(`${API_URL}/notes/${noteId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });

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
    setSelectedNode(node);
  };

  // const handleSelectEmoji = (emoji: { native: string }) => {
  //   if (selectedNode && selectedNode.nodeRef) {
  //     selectedNode.nodeRef.icon = emoji.native;
  //     setTreeData(treeData ? [...treeData] : null);
  //     setSelectedNode(null);
  //   }
  // };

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
    <div className={`fixed inset-0 flex items-center justify-center z-50 transition-colors duration-300 ${getThemeBackground()}`}>
      <div className="rounded-lg shadow-md border border-gray-300 p-4 w-[90vw] h-[80vh] relative overflow-hidden">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-600 hover:text-black"
        >
          <X />
        </button>

        <MindmapToolbar />

        <h2 className="text-xl font-semibold mb-4">Mindmap</h2>

        <div className={`w-full h-full rounded-lg p-2 transition-colors duration-300 ${getCanvasBackground()}`}>
          {isLoading ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 animate-pulse text-center">
              <div className="text-5xl">🧠</div>
              <div className="text-lg text-gray-500">
                {mode === "create" ? "Generating Mindmap..." : "Mindmap is being generated..."}
              </div>
              {mode === "create" && (
                <div className="text-sm text-gray-400">
                  This may take 1–2 minutes depending on note length. Please wait.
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

        {mode === "create" && mindmap && (
          <div className="absolute bottom-6 right-6">
            <button
              onClick={handleSaveMindmap}
              className="bg-[#7db1e7] text-white px-5 py-2 rounded-full flex items-center gap-2 shadow hover:brightness-105 transition"
            >
              💾 Save Mindmap
            </button>
          </div>
        )}

        {/* {selectedNode && (
          <div className="absolute bottom-20 right-6 bg-white shadow-lg rounded-lg p-2 z-50">
            <Picker data={data} onEmojiSelect={handleSelectEmoji} />
          </div>
        )} */}

        {selectedNode && (
          <NodeEditPanel
            node={selectedNode}
            onSave={() => setSelectedNode(null)}
            onCancel={() => setSelectedNode(null)}
          />
        )}
      </div>
    </div>
  );
}