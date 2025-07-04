import React, { useState, useEffect } from "react";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";
import type { TreeNode } from "@/types/MindmapTypes";
import { Pencil } from "lucide-react";

interface NodeEditPanelProps {
  mode: "edit" | "create";
  node: TreeNode;
  onSave: (data: { title: string; description: string; icon: string }) => void;
  onCancel: () => void;
  onDelete?: () => void;
}

export default function NodeEditPanel({
  mode,
  node,
  onSave,
  onCancel,
}: NodeEditPanelProps) {
  const [title, setTitle] = useState(mode === "edit" ? node.name : "");
  const [description, setDescription] = useState(
    mode === "edit" ? node.nodeRef?.description || "" : ""
  );
  const [icon, setIcon] = useState(mode === "edit" ? node.icon || "🧠" : "🧠");
  const [showPicker, setShowPicker] = useState(false);

  useEffect(() => {
    console.log("🧩 NodeEditPanel opened in mode:", mode);
  }, [mode]);

  const handleSubmit = () => {
    onSave({ title, description, icon });
  };

  const handleEmojiSelect = (emoji: { native: string }) => {
    setIcon(emoji.native);
    setShowPicker(false);
  };

  return (
    <div className="fixed top-1/2 left-1/2 z-50 w-[360px] -translate-x-1/2 -translate-y-1/2 bg-white shadow-xl rounded-lg p-4 border border-gray-200 space-y-4">
      <h3 className="text-lg font-semibold text-center">
      </h3>

      <div className="space-y-3">
        {/* Icon hiển thị ở giữa, có nút đổi ở góc */}
        <div className="relative w-full flex justify-center">
          <div className="text-4xl">{icon}</div>
          <button
            onClick={() => setShowPicker(!showPicker)}
            className="absolute bottom-0 right-[calc(50%-1rem)] bg-yellow-300 hover:bg-yellow-400 text-xs px-1 py-0.5 rounded-full shadow border"
            title="Đổi icon"
          >
            <Pencil size={12} />
          </button>
        </div>

        {showPicker && (
          <div className="mt-2">
            <Picker data={data} onEmojiSelect={handleEmojiSelect} />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium">🏷 Tiêu đề</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nhập tiêu đề cho node..."
            className="w-full px-3 py-1 rounded border border-gray-300"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">📝 Mô tả</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mô tả chi tiết nội dung node..."
            className="w-full px-3 py-1 rounded border border-gray-300"
            rows={3}
          />
        </div>

        <div className="flex justify-between gap-2 pt-4">
          <button
            onClick={onCancel}
            className="px-4 py-1 rounded border border-gray-400 text-gray-700"
          >
            ❌ Hủy
          </button>

          <button
            onClick={handleSubmit}
            className="px-4 py-1 rounded bg-green-500 text-white font-semibold"
          >
            {mode === "edit" ? "💾 Lưu Node" : "➕ Tạo Node"}
          </button>
        </div>
      </div>
    </div>
  );
}
