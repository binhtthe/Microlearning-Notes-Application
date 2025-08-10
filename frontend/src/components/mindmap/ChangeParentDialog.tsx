import React, { useMemo, useState } from "react";
import type { MindmapNode } from "@/types/atom";
import axiosInstance from "@/API/axiosInstance";
import { Button } from "../ui/Button";
import { CornerDownRight, X } from 'lucide-react';

interface Props {
  nodes: MindmapNode[];
  currentNode: MindmapNode;
  onClose: () => void;
  onSuccess?: () => void;
}

const levelColors = [
  "#D72638", // đỏ
  "#3A86FF", // xanh dương
  "#2EC4B6", // xanh ngọc
  "#FF9F1C", // cam
  "#6A4C93", // tím
  "#FF6B6B", // hồng
  "#118AB2", // xanh biển
  "#06D6A0", // xanh mint
];

function flattenNodesByLevel(nodes: MindmapNode[]): { node: MindmapNode; level: number }[] {
  const map: Record<string, MindmapNode & { children: MindmapNode[] }> = {};
  nodes.forEach((n) => (map[n.nodeId] = { ...n, children: [] }));

  const rootNodes: MindmapNode[] = [];
  nodes.forEach((n) => {
    if (n.parentNodeId && map[n.parentNodeId]) {
      map[n.parentNodeId].children.push(map[n.nodeId]);
    } else {
      rootNodes.push(map[n.nodeId]);
    }
  });

  const result: { node: MindmapNode; level: number }[] = [];

  const dfs = (node: MindmapNode, level: number) => {
    result.push({ node: node, level });
    map[node.nodeId].children.forEach((child) => dfs(child, level + 1));
  };

  rootNodes.forEach((r) => dfs(r, 0));
  return result;
}

function buildDescendantMap(nodes: MindmapNode[]): Record<string, Set<string>> {
  const map: Record<string, string[]> = {};
  nodes.forEach((n) => {
    if (!map[n.parentNodeId ?? "root"]) map[n.parentNodeId ?? "root"] = [];
    map[n.parentNodeId ?? "root"].push(n.nodeId);
  });

  const descendantMap: Record<string, Set<string>> = {};

  const collect = (id: string): Set<string> => {
    const result = new Set<string>();
    const children = map[id] || [];
    for (const child of children) {
      result.add(child);
      const sub = collect(child);
      sub.forEach((x) => result.add(x));
    }
    return result;
  };

  nodes.forEach((n) => {
    descendantMap[n.nodeId] = collect(n.nodeId);
  });

  return descendantMap;
}

export default function ChangeParentDialog({
  nodes,
  currentNode,
  onClose,
  onSuccess,
}: Props) {
  const [selectedParentId, setSelectedParentId] = useState<string | null>(
    currentNode.parentNodeId ?? null
  );
  const [isLoading, setIsLoading] = useState(false);

  const nodesByLevel = useMemo(() => flattenNodesByLevel(nodes), [nodes]);
  const descendantMap = useMemo(() => buildDescendantMap(nodes), [nodes]);

  const handleSubmit = async () => {
    setIsLoading(true);
    console.log("🚀 handleSubmit start");
    console.log("👉 nodeId:", currentNode.nodeId);
    console.log("👉 parentNodeId:", selectedParentId);
    
    try {
      // Xử lý trường hợp "no parent" (root node)
      const payload = selectedParentId === "" ? { parentNodeId: null } : { parentNodeId: selectedParentId };
      
      // Update parent relationship - backend will calculate new position
      const response = await axiosInstance.patch(`/nodes/${currentNode.nodeId}/parent`, payload);
      console.log("✅ Đã cập nhật node cha mới và vị trí:", response.data);

      if (onSuccess) onSuccess();
      onClose();
    } catch (error) {
      console.error("❌ Không thể cập nhật node cha hoặc vị trí:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md w-full max-w-md">
      <div className="flex items-center gap-2 mb-4">
        <CornerDownRight className="text-[var(--primary)] w-6 h-6" />
        <h2 className="text-lg font-semibold text-[var(--foreground)]">Change Parent Node</h2>
      </div>
      <div className="border-b border-[var(--border)] mb-4" />
      <div className="mb-4">
        <label className="block mb-1 text-sm font-medium text-[var(--foreground)]">
          Change new parent node:
        </label>
        {/* Hiển thị parent hiện tại */}
        <div className="mb-2 p-2 bg-[var(--accent)] rounded-md text-sm">
          <span className="text-[var(--foreground-secondary)]">Current Parent: </span>
          <span className="font-medium">
            {currentNode.parentNodeId ? 
              nodes.find(n => n.nodeId === currentNode.parentNodeId)?.title || "Unknown" 
              : "Root Node (No Parent)"
            }
          </span>
        </div>
        <select
          value={selectedParentId ?? ""}
          onChange={(e) => setSelectedParentId(e.target.value || null)}
          className="w-full border border-[var(--border)] rounded-lg px-3 py-2 bg-[var(--background)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
        >
          {/* Option để đặt thành root node */}
          <option value="">🌳 Root Node (No Parent)</option>
          
          {nodesByLevel.map(({ node, level }) => {
            // Kiểm tra node có hợp lệ không
            const isInvalid =
              node.nodeId === currentNode.nodeId ||
              (descendantMap[currentNode.nodeId] && descendantMap[currentNode.nodeId].has(node.nodeId));
            
            if (isInvalid) return null;

            const indent = Array(level).fill("—").join("");
            const color = levelColors[level % levelColors.length];
            const isCurrentParent = node.nodeId === currentNode.parentNodeId;

            return (
              <option 
                key={node.nodeId} 
                value={node.nodeId} 
                style={{ color }}
                className={isCurrentParent ? "font-bold" : ""}
              >
                {indent} {node.title} {isCurrentParent ? "(Current Parent)" : ""}
              </option>
            );
          })}
        </select>
      </div>
      <div className="flex justify-end gap-2 mt-4">
        <Button variant="outline" size="sm" onClick={onClose}>
          <X className="w-4 h-4 mr-1" /> Cancel
        </Button>
        <Button variant="primary" size="sm" onClick={handleSubmit} disabled={isLoading}>
          {isLoading ? "Updating..." : "Save changes"}
        </Button>
      </div>
    </div>
  );
}
