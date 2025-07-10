"use client";

import { useEffect, useState } from "react";
import type { Graph } from "@antv/x6";
import { Atom } from "@/types/atom";
import ChangeParentDialog from "../mindmap/ChangeParentDialog";

interface NodeEditPanelProps {
  node: Atom;
  mode: "edit" | "create";
  onSave: (data: { title: string; description: string }) => void;
  onDelete?: () => void;
  onCancel: () => void;
  graph?: Graph; // optional: để hỗ trợ zoom vào node
  atoms: Atom[];
  onChangeParentSuccess?: () => void;
}

export default function NodeEditPanel({
  node,
  mode,
  onSave,
  onDelete,
  onCancel,
  graph,
  atoms,
  onChangeParentSuccess,
}: NodeEditPanelProps) {
  const [title, setTitle] = useState(node.title);
  const [description, setDescription] = useState(node.content);
  const [showChangeParent, setShowChangeParent] = useState(false);

  useEffect(() => {
    // Nếu có graph, zoom đến node này
    if (graph && node.atomId) {
      const target = graph.getCellById(node.atomId);
      if (target?.isNode()) {
        const { x, y } = target.getPosition();
        graph.centerPoint(x, y);
      }
    }
  }, [graph, node.atomId]);

  const handleSave = () => {
    if (!title.trim()) {
      alert("Tiêu đề không được để trống");
      return;
    }
    onSave({ title: title.trim(), description: description.trim() });
  };

  return (
    <div className="fixed top-1/2 left-1/2 z-50 w-[400px] max-w-full -translate-x-1/2 -translate-y-1/2 bg-white shadow-xl rounded-lg p-6 border border-gray-200 space-y-4">
      <h3 className="text-lg font-bold text-center">
        {mode === "edit" ? "🛠 Chỉnh sửa Node" : "➕ Tạo Node Con"}
      </h3>

      <div className="space-y-2">
        <label className="text-sm font-medium">Tiêu đề</label>
        <input
          type="text"
          className="w-full border px-3 py-2 rounded focus:outline-none focus:ring-2 focus:ring-blue-400"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nhập tiêu đề node"
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Nội dung</label>
        <textarea
          className="w-full border px-3 py-2 rounded resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Mô tả ngắn gọn nội dung node"
        />
      </div>

      <div className="flex justify-between items-center pt-4">
        <button
          onClick={onCancel}
          className="px-4 py-1 border rounded hover:bg-gray-100"
        >
          Hủy
        </button>

        <div className="flex gap-2">
          {mode === "edit" && onDelete && (
            <button
              onClick={onDelete}
              className="bg-red-500 text-white px-4 py-1 rounded hover:bg-red-600"
            >
              Xoá
            </button>
          )}
          <button
            onClick={handleSave}
            className="bg-blue-500 text-white px-4 py-1 rounded hover:bg-blue-600"
          >
            {mode === "edit" ? "Lưu" : "Tạo"}
          </button>
        </div>
      </div>

      {mode === "edit" && (
        <div className="pt-2 text-right">
          <button
            onClick={() => setShowChangeParent(true)}
            className="text-sm text-blue-600 hover:underline"
          >
            🔁 Đổi node cha
          </button>
        </div>
      )}

      {showChangeParent && (
        <ChangeParentDialog
          atoms={atoms}
          currentAtom={node}
          onClose={() => setShowChangeParent(false)}
          onSuccess={onChangeParentSuccess}
        />
      )}
    </div>
  );
}
