import React, { useMemo, useState } from "react";
import type { Atom } from "@/types/atom";
import { toast } from "react-toastify";
import axiosInstance from "@/API/axiosInstance";
import { Button } from "../ui/Button";
import { CornerDownRight, X } from 'lucide-react';

interface Props {
  atoms: Atom[];
  currentAtom: Atom;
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

function flattenAtomsByLevel(atoms: Atom[]): { atom: Atom; level: number }[] {
  const map: Record<string, Atom & { children: Atom[] }> = {};
  atoms.forEach((a) => (map[a.atomId] = { ...a, children: [] }));

  const rootNodes: Atom[] = [];
  atoms.forEach((a) => {
    if (a.parentAtomId && map[a.parentAtomId]) {
      map[a.parentAtomId].children.push(map[a.atomId]);
    } else {
      rootNodes.push(map[a.atomId]);
    }
  });

  const result: { atom: Atom; level: number }[] = [];

  const dfs = (node: Atom, level: number) => {
    result.push({ atom: node, level });
    map[node.atomId].children.forEach((child) => dfs(child, level + 1));
  };

  rootNodes.forEach((r) => dfs(r, 0));
  return result;
}

function buildDescendantMap(atoms: Atom[]): Record<string, Set<string>> {
  const map: Record<string, string[]> = {};
  atoms.forEach((a) => {
    if (!map[a.parentAtomId ?? "root"]) map[a.parentAtomId ?? "root"] = [];
    map[a.parentAtomId ?? "root"].push(a.atomId);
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

  atoms.forEach((a) => {
    descendantMap[a.atomId] = collect(a.atomId);
  });

  return descendantMap;
}

export default function ChangeParentDialog({
  atoms,
  currentAtom,
  onClose,
  onSuccess,
}: Props) {
  const [selectedParentId, setSelectedParentId] = useState<string | null>(
    currentAtom.parentAtomId ?? null
  );
  const [isLoading, setIsLoading] = useState(false);

  const nodesByLevel = useMemo(() => flattenAtomsByLevel(atoms), [atoms]);
  const descendantMap = useMemo(() => buildDescendantMap(atoms), [atoms]);

  const handleSubmit = async () => {
    setIsLoading(true);
    console.log("🚀 handleSubmit start");
    console.log("👉 atomId:", currentAtom.atomId);
    console.log("👉 parentAtomId:", selectedParentId);
    try {
      await axiosInstance.patch(`/atoms/${currentAtom.atomId}/parent`, {
        parentAtomId: selectedParentId,
      });
      toast.success("✅ Đã cập nhật node cha mới");
      if (onSuccess) onSuccess();
      onClose();
    } catch {
      toast.error("❌ Không thể cập nhật node cha");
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
        <select
          value={selectedParentId ?? ""}
          onChange={(e) => setSelectedParentId(e.target.value || null)}
          className="w-full border border-[var(--border)] rounded-lg px-3 py-2 bg-[var(--background)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
        >
          {nodesByLevel.map(({ atom, level }) => {
            const isInvalid =
              atom.atomId === currentAtom.atomId ||
              descendantMap[currentAtom.atomId]?.has(atom.atomId);
            if (isInvalid) return null;

            const indent = Array(level).fill("—").join("");
            const color = levelColors[level % levelColors.length];

            return (
              <option key={atom.atomId} value={atom.atomId} style={{ color }}>
                {indent} {atom.title}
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
