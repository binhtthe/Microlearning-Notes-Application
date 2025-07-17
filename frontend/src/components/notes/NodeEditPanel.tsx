"use client";

import { useEffect, useState } from "react";
import type { Graph } from "@antv/x6";
import { Atom } from "@/types/atom";
import { Button } from "../ui/Button";
import { Edit3, Plus, Trash2, X } from 'lucide-react';

interface NodeEditPanelProps {
  node: Atom;
  mode: "edit" | "create";
  onSave: (data: { title: string; description: string }) => void;
  onDelete?: () => void;
  onCancel: () => void;
  graph?: Graph; // optional: để hỗ trợ zoom vào node
}

export default function NodeEditPanel({
  node,
  mode,
  onSave,
  onDelete,
  onCancel,
  graph,
  showDeleteConfirm: externalShowDeleteConfirm = false,
  onRequestCloseDeleteConfirm,
}: NodeEditPanelProps & { showDeleteConfirm?: boolean; onRequestCloseDeleteConfirm?: () => void }) {
  const [title, setTitle] = useState(node.title);
  const [description, setDescription] = useState(node.content);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (externalShowDeleteConfirm) setShowDeleteConfirm(true);
  }, [externalShowDeleteConfirm]);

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
    <div className="fixed top-1/2 left-1/2 z-50 w-[400px] max-w-full -translate-x-1/2 -translate-y-1/2 bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md p-6 space-y-4">
      <div className="flex flex-col items-center gap-2 mb-4">
        <Edit3 className="text-[var(--primary)] w-6 h-6" />
        <h3 className="text-lg font-semibold text-center text-[var(--foreground)]">
          {mode === "edit" ? "Edit Node" : "Create Child Node"}
        </h3>
      </div>
      <div className="border-b border-[var(--border)] mb-4" />
      <label className="text-sm font-medium text-[var(--foreground)]">Title</label>
      <div className="space-y-2 border border-[var(--border)] rounded-lg p-2 shadow-[0_2px_8px_rgba(0,0,0,0.10)]">
        <input
          type="text"
          className="w-full border border-[var(--border)] px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)] bg-[var(--background)]"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter node title"
        />
      </div>
      <label className="text-sm font-medium text-[var(--foreground)]">Content</label>
      <div className="space-y-2 border border-[var(--border)] rounded-lg p-2 shadow-[0_2px_8px_rgba(0,0,0,0.10)]">
        
        <textarea
          className="w-full border border-[var(--border)] px-3 py-2 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[var(--primary)] bg-[var(--background)]"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description of node content"
        />
      </div>
      <div className="flex justify-between items-center pt-4">
        <Button variant="outline" size="sm" onClick={onCancel}>
          <X className="w-4 h-4 mr-1" /> Cancel
        </Button>
        <div className="flex gap-2">
          {mode === "edit" && onDelete && (
            <Button variant="outline" size="sm" className="border-red-500 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setShowDeleteConfirm(true)}>
              <Trash2 className="w-4 h-4 mr-1" /> Delete
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={handleSave}>
            {mode === "edit" ? <Edit3 className="w-4 h-4 mr-1" /> : <Plus className="w-4 h-4 mr-1" />}
            {mode === "edit" ? "Save" : "Create"}
          </Button>
        </div>
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md p-6 min-w-[320px] flex flex-col items-center">
            <div className="flex flex-col items-center gap-2 mb-4">
              <Trash2 className="text-red-500 w-6 h-6" />
              <h4 className="text-lg font-semibold text-center text-[var(--foreground)]">Confirm delete node?</h4>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" size="sm" onClick={() => { 
                setShowDeleteConfirm(false); 
                if (onRequestCloseDeleteConfirm) onRequestCloseDeleteConfirm(); 
              }}>
                <X className="w-4 h-4 mr-1" /> Cancel
              </Button>
              <Button variant="primary" size="sm" className="bg-red-500 hover:bg-red-600" onClick={() => { 
                setShowDeleteConfirm(false); 
                if (onDelete) onDelete(); 
                if (onRequestCloseDeleteConfirm) onRequestCloseDeleteConfirm(); 
              }}>
                <Trash2 className="w-4 h-4 mr-1" /> Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
