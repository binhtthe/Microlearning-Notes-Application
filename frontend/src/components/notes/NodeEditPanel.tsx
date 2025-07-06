import { useState } from "react";
import type { TreeNode } from "@/types/mindmapTypes";

interface NodeEditPanelProps {
  node: TreeNode;
  mode: "edit" | "create";
  onSave: (data: { title: string; description: string }) => void;
  onDelete?: () => void;
  onCancel: () => void;
}

export default function NodeEditPanel({
  node,
  mode,
  onSave,
  onDelete,
  onCancel,
}: NodeEditPanelProps) {
  const [title, setTitle] = useState(node.name);
  const [description, setDescription] = useState(node.attributes.content);

  const handleSave = () => {
    if (!title.trim()) return alert("Tiêu đề không được để trống");
    onSave({ title: title.trim(), description: description.trim() });
  };

  return (
    <div className="fixed top-1/2 left-1/2 z-50 w-[360px] -translate-x-1/2 -translate-y-1/2 bg-white shadow-xl rounded-lg p-5 border border-gray-200 space-y-4">
      <h3 className="text-lg font-bold text-center">
        {mode === "edit" ? "🛠 Chỉnh sửa Node" : "➕ Tạo Node Con"}
      </h3>

      <div className="space-y-2">
        <label className="text-sm font-medium">Tiêu đề</label>
        <input
          type="text"
          className="w-full border px-3 py-2 rounded"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nhập tiêu đề node"
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Nội dung</label>
        <textarea
          className="w-full border px-3 py-2 rounded resize-none"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Mô tả ngắn gọn nội dung node"
        />
      </div>

      <div className="flex justify-between items-center pt-2">
        <button onClick={onCancel} className="px-4 py-1 border rounded">
          Hủy
        </button>

        <div className="flex gap-2">
          {mode === "edit" && onDelete && (
            <button
              onClick={onDelete}
              className="bg-red-500 text-white px-4 py-1 rounded"
            >
              Xoá
            </button>
          )}
          <button
            onClick={handleSave}
            className="bg-blue-500 text-white px-4 py-1 rounded"
          >
            {mode === "edit" ? "Lưu" : "Tạo"}
          </button>
        </div>
      </div>
    </div>
  );
}
