import { Atom } from "@/types/atom";
import { TreeNode } from "@/types/mindmapTypes";

export function buildMindmapTreeFromAtoms(atoms: Atom[]): TreeNode | null {
  const atomMap = new Map<string, Atom>();
  const childrenMap = new Map<string | null, Atom[]>();

  // Tạo map lookup
  atoms.forEach((atom) => {
    atomMap.set(atom.atomId, atom);
    const parentId = atom.parentAtomId ?? null;
    if (!childrenMap.has(parentId)) {
      childrenMap.set(parentId, []);
    }
    childrenMap.get(parentId)?.push(atom);
  });

  // Tìm node gốc (parentAtomId = null)
  const rootAtoms = childrenMap.get(null);
  if (!rootAtoms || rootAtoms.length === 0) {
    console.warn("❌ Không tìm thấy node gốc (parentAtomId = null)");
    return null;
  }

  // Hàm đệ quy dựng node
  const buildTree = (atom: Atom, visited: Set<string>): TreeNode => {
    if (visited.has(atom.atomId)) {
      console.warn(`🔁 Vòng lặp phát hiện tại ${atom.atomId}`);
      return {
        name: atom.title + " (loop detected)",
        attributes: {
          content: atom.content,
          atomId: atom.atomId,
        },
        children: [],
      };
    }

    visited.add(atom.atomId);

    const childrenAtoms = childrenMap.get(atom.atomId) || [];

    const children = childrenAtoms.map((child) =>
      buildTree(child, new Set(visited))
    );

    return {
      name: atom.title,
      attributes: {
        content: atom.content,
        atomId: atom.atomId,
      },
      children,
    };
  };

  // ⚠ Nếu có nhiều root node thì chọn node đầu tiên (hoặc xử lý tuỳ yêu cầu)
  return buildTree(rootAtoms[0], new Set());
}
