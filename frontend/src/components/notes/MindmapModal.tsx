"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { X } from "lucide-react";
import axios from "axios";
import { API_URL } from "@/API/URIB";
import { toast } from "react-toastify";

const Tree = dynamic(() => import("react-d3-tree").then((mod) => mod.Tree), {
  ssr: false,
});

interface Atom {
  atomId: string;
  title: string;
  path: string[];
}

interface MindmapNode {
  title: string;
  atomIds: string[];
  children: MindmapNode[];
}

function buildMindmapTreeFromAtoms(atoms: Atom[]): MindmapNode {
  const root: MindmapNode = { title: "Main Topic", atomIds: [], children: [] };

  for (const atom of atoms) {
    let current = root;
    for (const label of atom.path || []) {
      let next = current.children.find((c) => c.title === label);
      if (!next) {
        next = { title: label, atomIds: [], children: [] };
        current.children.push(next);
      }
      current = next;
    }
    current.atomIds.push(atom.atomId);
  }

  return root;
}

interface TreeNode {
  name: string;
  children?: TreeNode[];
}

function convertMindmapToTree(node: MindmapNode): TreeNode {
  return {
    name: node.title,
    children: node.children?.map(convertMindmapToTree) || [],
  };
}

interface MindmapModalProps {
  noteId: string;
  title: string;
  content: string;
  onClose: () => void;
  mode: "create" | "view";
}

export default function MindmapModal({
  noteId,
  title,
  content,
  onClose,
  mode,
}: MindmapModalProps) {
  const [treeData, setTreeData] = useState<TreeNode[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchMindmap = async () => {
      try {
        const token = localStorage.getItem("token");

        if (mode === "create") {
          await axios.post(
            `${API_URL}/mindmaps/generate`,
            { noteId, title, content, format: "mindmap" },
            { headers: { Authorization: `Bearer ${token}` } }
          );
          toast.success("✅ Mindmap generated!");
        }

        const atomRes = await axios.get(`${API_URL}/atoms?noteId=${noteId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const atoms: Atom[] = atomRes.data?.data?.atoms || [];
        console.log("✅ atoms from backend:", atoms);
        if (!atoms.length) {
          toast.error("No atoms found.");
          setTreeData(null);
          return;
        }

        const mindmap = buildMindmapTreeFromAtoms(atoms);
        const tree = convertMindmapToTree(mindmap);
        setTreeData([tree]);
      } catch (err) {
        console.error("❌ Failed to load/generate mindmap:", err);
        toast.error("Failed to load or generate mindmap.");
        setTreeData(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMindmap();
  }, [noteId, title, content, mode]);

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
      </div>
    </div>
  );
}
