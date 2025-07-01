import React, { useState } from "react";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";
import type { TreeNode } from "@/types/MindmapTypes";
import { useMindmapStore } from "@/hooks/useMindmapStore";

interface NodeEditPanelProps {
  node: TreeNode;
  onSave: () => void;
  onCancel: () => void;
}

export default function NodeEditPanel({
  node,
  onSave,
  onCancel,
}: NodeEditPanelProps) {
  const [title, setTitle] = useState(node.name);
  const [description, setDescription] = useState(
    node.nodeRef?.description || ""
  );
  const [showPicker, setShowPicker] = useState(false);

  const treeData = useMindmapStore((state) => state.treeData);
  const setTreeData = useMindmapStore((state) => state.setTreeData);

  const handleSave = () => {
    node.name = title;
    if (node.nodeRef) {
      node.nodeRef.title = title;
      node.nodeRef.description = description;
    }
    setTreeData(treeData ? [...treeData] : null);
    onSave();
  };

  const handleEmojiSelect = (emoji: { native: string }) => {
    if (node.nodeRef) {
      node.nodeRef.icon = emoji.native;
    }
    node.icon = emoji.native;
    setTreeData(treeData ? [...treeData] : null);
    setShowPicker(false);
  };

  const handleAddChild = () => {
    const newNode: TreeNode = {
      name: "New Node",
      icon: "🧠",
      nodeRef: {
        id: Date.now().toString(),
        title: "New Node",
        description: "",
        icon: "🧠",
        atomIds: [],
        children: [],
      },
      children: [],
    };
    node.children = node.children || [];
    node.children.push(newNode);
    if (node.nodeRef) {
      node.nodeRef.children = node.nodeRef.children || [];
      if (newNode.nodeRef) {
        node.nodeRef.children.push(newNode.nodeRef);
      }
    }
    setTreeData(treeData ? [...treeData] : null);
  };

  return (
    <div className="fixed top-1/2 left-1/2 z-50 w-[360px] -translate-x-1/2 -translate-y-1/2 bg-white shadow-xl rounded-lg p-4 border border-gray-200 space-y-4">
      <h3 className="text-lg font-semibold text-center">🛠 Chỉnh sửa Node</h3>
      <div className="space-y-2">
        <div>
          <label className="block text-sm font-medium">🏷 Tiêu đề</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-1 rounded border border-gray-300"
          />
        </div>
        <div>
          <label className="block text-sm font-medium">📝 Mô tả</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-1 rounded border border-gray-300"
            rows={3}
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPicker(!showPicker)}
            className="px-3 py-1 bg-yellow-300 text-black rounded"
          >
            🌟 Chọn Icon
          </button>
          <button
            onClick={handleAddChild}
            className="px-3 py-1 bg-blue-500 text-white rounded"
          >
            ➕ Thêm node con
          </button>
        </div>
        {showPicker && (
          <div className="mt-2">
            <Picker data={data} onEmojiSelect={handleEmojiSelect} />
          </div>
        )}
        <div className="flex justify-end gap-2 pt-4">
          <button
            onClick={onCancel}
            className="px-3 py-1 rounded border border-gray-400 text-gray-700"
          >
            Hủy
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-1 rounded bg-green-500 text-white font-semibold"
          >
            💾 Lưu
          </button>
        </div>
      </div>
    </div>
  );
}
