"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { X } from "lucide-react";
import axios from "axios";
import { API_URL } from "@/API/URIB";
import { toast } from "react-toastify";

const Tree = dynamic(() => import("react-d3-tree").then((mod) => mod.Tree), {
  ssr: false,
});

interface MindmapNode {
  title: string;
  atomIds: string[];
  children: MindmapNode[];
}

interface TreeNode {
  name: string;
  children?: TreeNode[];
}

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
    children: node.children?.map(convertMindmapToTree) || [],
  };
}

export default function MindmapModal({
  noteId,
  title,
  content,
  onClose,
  mode,
}: MindmapModalProps) {
  const [mindmap, setMindmap] = useState<MindmapNode | null>(null);
  const [treeData, setTreeData] = useState<TreeNode[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isFetchingRef = useRef(false);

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
            console.log("🧠 Mindmap raw response:", parsed);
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
          const mindmap =
            parsed?.mindmap && parsed?.mindmap?.title
              ? parsed.mindmap
              : parsed?.title
              ? parsed
              : null;
          if (mindmap?.title) {
            setMindmap(mindmap);
            const tree = convertMindmapToTree(mindmap);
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
  }, [noteId, title, content, mode]);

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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-lg p-4 w-[90vw] h-[80vh] relative overflow-hidden">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-600 hover:text-black"
        >
          <X />
        </button>
        <h2 className="text-xl font-semibold mb-4">Mindmap</h2>
        <div className="w-full h-full">
          {isLoading ? (
            <div className="w-full h-full flex items-center justify-center">
              <div className="text-gray-500 text-lg animate-pulse">
                {mode === "create"
                  ? "Generating mindmap..."
                  : "Loading mindmap..."}
              </div>
            </div>
          ) : treeData ? (
            <Tree
              data={treeData}
              orientation="vertical"
              zoomable
              collapsible
              translate={{ x: window.innerWidth / 2.5, y: 100 }}
              scaleExtent={{ min: 0.3, max: 2 }}
              separation={{ siblings: 1.5, nonSiblings: 2 }}
              pathFunc="diagonal"
              renderCustomNodeElement={({ nodeDatum }) => (
                <g>
                  <circle r={8} fill="#4f46e5" />
                  <text fill="#1f2937" fontSize={14} x={10} dy=".35em">
                    {nodeDatum.name}
                  </text>
                </g>
              )}
            />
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
      </div>
    </div>
  );
}
