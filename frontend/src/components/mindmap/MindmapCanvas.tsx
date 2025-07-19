"use client";

import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
  memo,
} from "react";
import { Graph, Node, Edge } from "@antv/x6";
import { Selection } from "@antv/x6-plugin-selection";
// import { toast } from "react-toastify";
// import axiosInstance from "@/API/axiosInstance";
import type { Atom } from "@/types/atom";
import { Export } from "@antv/x6-plugin-export";
import { Edit3, Plus, Trash2, Share, ArrowBigRight, CornerDownRight, X } from 'lucide-react';
import ChangeParentDialog from './ChangeParentDialog';
import { createPortal } from 'react-dom';


interface MindmapCanvasProps {
  atoms: Atom[];
  theme?: "light" | "dark";
  triggerZoomToFit?: boolean;
  autoZoomToFit?: boolean;
  onNodeClick?: (node: Atom | null) => void;
  onNodeEdit?: (node: Atom, mode: "edit" | "create" | "delete") => void;
  onGraphReady?: (graph: Graph) => void;
  onNodeUpdated?: () => void;
  readOnly?: boolean;
}

function MindmapCanvas({
  atoms,
  theme = "light",
  onNodeClick,
  onNodeEdit,
  onGraphReady,
  readOnly = false,
  onNodeUpdated,
  autoZoomToFit = true,
}: //   onNodeUpdated,
MindmapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);
  const exportPluginRef = useRef<Export | null>(null);
  const savedPositionsRef = useRef<Record<string, { x: number; y: number }>>(
    {}
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<"png" | "svg">("png");
  const [exportCrop, setExportCrop] = useState(true);
  const [showChangeParent, setShowChangeParent] = useState(false);
  const [changeParentAtom, setChangeParentAtom] = useState<Atom | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    node: Atom | null;
  }>({ visible: false, x: 0, y: 0, node: null });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTargetAtom, setDeleteTargetAtom] = useState<Atom | null>(null);

  const levelColors = useMemo(
    () => [
      "#FFB7C3",
      "#A0D2EB",
      "#B0F2B6",
      "#FFF5BA",
      "#C3B1E1",
      "#FFDAC1",
      "#E2F0CB",
      "#CDE7F0",
    ],
    []
  );

  // Add a color utility to darken/brighten a hex color
  function adjustColor(hex: string, amount: number) {
    let col = hex.replace('#', '');
    if (col.length === 3) col = col.split('').map(x => x + x).join('');
    const num = parseInt(col, 16);
    let r = (num >> 16) + amount;
    let g = ((num >> 8) & 0x00FF) + amount;
    let b = (num & 0x0000FF) + amount;
    r = Math.max(Math.min(255, r), 0);
    g = Math.max(Math.min(255, g), 0);
    b = Math.max(Math.min(255, b), 0);
    return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`;
  }

  const buildTree = useCallback(() => {
    const map: Record<string, Atom & { children: Atom[] }> = {};
    atoms.forEach((a) => (map[a.atomId] = { ...a, children: [] }));

    let root: Atom | null = null;
    atoms.forEach((a) => {
      if (a.parentAtomId && map[a.parentAtomId]) {
        map[a.parentAtomId].children.push(map[a.atomId]);
      } else {
        root = map[a.atomId];
      }
    });

    return root;
  }, [atoms]);

  const radialLayoutRecursive = useCallback(
    (
      node: Atom & { children?: Atom[] },
      centerX: number,
      centerY: number,
      radius: number,
      level: number,
      angleStart: number,
      angleEnd: number,
      nodes: Node.Metadata[],
      edges: Edge.Metadata[]
    ) => {
      const angleMid = (angleStart + angleEnd) / 2;
      const x = centerX + radius * Math.cos(angleMid);
      const y = centerY + radius * Math.sin(angleMid);

      const saved = savedPositionsRef.current[node.atomId];
      const finalX = saved?.x ?? x;
      const finalY = saved?.y ?? y;
      const fill = levelColors[level % levelColors.length];

      const approxCharWidth = 7.5;
      const padding = 32;
      const rawWidth = node.title.length * approxCharWidth + padding;
      const finalWidth = Math.min(Math.max(rawWidth, 80), 360);

      nodes.push({
        id: node.atomId,
        x: finalX,
        y: finalY,
        shape: "rect",
        label: node.title,
        data: node,
        size: { width: finalWidth, height: 50 },
        attrs: {
          body: {
            fill,
            stroke: node.atomId === selectedNodeId ? adjustColor(fill, 60) : "#999999",
            strokeWidth: 2,
            rx: 12,
            ry: 12,
            filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.10))', // subtle blurred border
          },
          label: {
            text: node.title,
            fontSize: 13,
            fontWeight: "bold",
            fill: "#000",
            textVerticalAnchor: "middle",
            refX: "50%",
            refY: "50%",
            textAnchor: "middle",
          },
        },
      });

      const children = node.children ?? [];
      const anglePadding = 0.1;
      const totalAngle = angleEnd - angleStart;
      const adjustedAngle = totalAngle - anglePadding * (children.length - 1);
      const angleStep = adjustedAngle / Math.max(children.length, 1);

      children.forEach((child, index) => {
        const childAngleStart = angleStart + index * angleStep;
        const childAngleEnd = childAngleStart + angleStep;

        const edgeColor = levelColors[level % levelColors.length];
        edges.push({
          source: node.atomId,
          target: child.atomId,
          connector: { name: "smooth" },
          zIndex: 0,
          attrs: {
            line: {
              stroke: edgeColor,
              strokeWidth: 2,
              targetMarker: null,
            },
          },
        });

        radialLayoutRecursive(
          child,
          centerX,
          centerY,
          radius + 160,
          level + 1,
          childAngleStart,
          childAngleEnd,
          nodes,
          edges
        );
      });
    },
    [levelColors, selectedNodeId]
  );

  const runLayout = useCallback(
    (root: Atom & { children?: Atom[] }) => {
      const nodes: Node.Metadata[] = [];
      const edges: Edge.Metadata[] = [];
      radialLayoutRecursive(root, 400, 300, 0, 0, 0, 2 * Math.PI, nodes, edges);
      return { nodes, edges };
    },
    [radialLayoutRecursive]
  );

  const handleExportImage = () => {
    const graph = graphRef.current;
    if (!graph) {
      alert("❌ Graph not found.");
      return;
    }

    // ✅ Ensure all nodes are displayed before exporting SVG
    graph.zoomToFit({ padding: 100 });

    // ✅ Start SVG export
    setTimeout(() => {
      const bbox = graph.getContentBBox();
      const padding = 100;

      //   const x = bbox.x - padding;
      //   const y = bbox.y - padding;
      const width = bbox.width + padding * 6;
      const height = bbox.height + padding * 6;
      const centerOffsetX = (width - bbox.width) / 2;
      const centerOffsetY = (height - bbox.height) / 2;

      const extraX = -200;
      const extraY = -250;

      const translateX = -bbox.x + centerOffsetX + extraX;
      const translateY = -bbox.y + centerOffsetY + extraY;
      graph.toSVG((innerSvg: string) => {
        const svgWrapper = `
        <svg xmlns="http://www.w3.org/2000/svg"
             width="${width}"
             height="${height}"
             viewBox="0 0 ${width} ${height}">
          <g transform="translate(${translateX}, ${translateY})">
            ${innerSvg}
          </g>
        </svg>
      `.trim();

        const blob = new Blob([svgWrapper], {
          type: "image/svg+xml;charset=utf-8",
        });
        const url = URL.createObjectURL(blob);

        const img = new Image();
        img.onload = () => {
          const scale = 3;
          const canvas = document.createElement("canvas");
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            alert("❌ Cannot create canvas.");
            return;
          }

          ctx.fillStyle = theme === "dark" ? "#0e0e11" : "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0);

          canvas.toBlob((blob) => {
            if (!blob) {
              alert("❌ Cannot convert to PNG.");
              return;
            }

            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = "mindmap.png";
            link.click();
            URL.revokeObjectURL(url);
          }, "image/png");
        };

        img.onerror = () => alert("❌ Cannot load SVG to render.");
        img.src = url;
      });
    }, 300); // 👈 Wait a bit for graph to re-render after zoomToFit
  };

  useEffect(() => {
    if (!containerRef.current || atoms.length === 0) return;

    if (graphRef.current) {
      graphRef.current.dispose();
      graphRef.current = null;
    }

    const graph = new Graph({
      container: containerRef.current,
      autoResize: true,
      panning: true,
      mousewheel: { enabled: true, modifiers: ["ctrl", "meta"] },
      background: { color: theme === "dark" ? "#0e0e11" : "#f9f9f9" },
      connecting: { allowBlank: false },
      interacting: { nodeMovable: !readOnly },
    });

    graphRef.current = graph;
    const exportPlugin = new Export();
    exportPluginRef.current = exportPlugin;

    graph.use(new Selection({ enabled: true }));
    graph.use(exportPlugin);
    onGraphReady?.(graph);

    graph.on("node:position:changed", (args: { node: Node }) => {
      const pos = args.node.getPosition();
      savedPositionsRef.current[args.node.id] = pos;
    });

    const root = buildTree();
    if (!root) return;

    const { nodes, edges } = runLayout(root);
    graph.fromJSON({ nodes, edges });

    // Auto zoom to fit when mindmap is loaded
    if (autoZoomToFit) {
      setTimeout(() => {
        graph.zoomToFit({ padding: 50 });
      }, 100);
    }

    // graph.on("node:mouseenter", ({ node }) => {
    //   const content = node.getData<Atom>().content;
    //   const tooltip = document.createElement("div");
    //   tooltip.innerText = content;
    //   tooltip.id = "node-tooltip";
    //   tooltip.style.position = "fixed";
    //   tooltip.style.background = "#333";
    //   tooltip.style.color = "#fff";
    //   tooltip.style.padding = "6px 10px";
    //   tooltip.style.borderRadius = "6px";
    //   tooltip.style.pointerEvents = "none";
    //   tooltip.style.fontSize = "12px";
    //   tooltip.style.zIndex = "10000";
    //   document.body.appendChild(tooltip);

    //   const updatePosition = (e: MouseEvent) => {
    //     tooltip.style.left = `${e.clientX + 10}px`;
    //     tooltip.style.top = `${e.clientY + 10}px`;
    //   };
    //   document.addEventListener("mousemove", updatePosition);
    //   node.setData({ tooltipListener: updatePosition });
    // });

    // graph.on("node:mouseleave", ({ node }) => {
    //   document.getElementById("node-tooltip")?.remove();
    //   const update = node.getData().tooltipListener;
    //   if (update) document.removeEventListener("mousemove", update);
    // });

    graph.on("node:click", ({ node }) => {
      const data = node.getData<Atom>();
      setSelectedNodeId(data.atomId);

      graph.getNodes().forEach((n) => {
        const stroke = n.id === data.atomId ? "#FF8800" : "#999999";
        n.setAttrs({ body: { stroke } });
      });

      graph.centerCell(node);
      graph.zoomTo(1.2);
      onNodeClick?.(data);
    });

    // graph.on("node:mouseup", ({ node, e }) => {
    //   const draggedAtom = node.getData<Atom>();

    //   // Lấy tọa độ chuột
    //   const { clientX, clientY } = e;

    //   const containerRect = containerRef.current!.getBoundingClientRect();
    //   const mouseX = clientX - containerRect.left;
    //   const mouseY = clientY - containerRect.top;

    //   // Tìm node khác mà chuột đang nằm trong vùng bounding box
    //   const targetNode = graph.getNodes().find((n) => {
    //     if (n.id === node.id) return false; // loại chính nó
    //     const { x, y } = n.getPosition();
    //     const { width, height } = n.size();
    //     return (
    //       mouseX >= x &&
    //       mouseX <= x + width &&
    //       mouseY >= y &&
    //       mouseY <= y + height
    //     );
    //   });

    //   if (targetNode) {
    //     const targetAtom = targetNode.getData<Atom>();

    //     const descendantMap: Record<string, Set<string>> = {};
    //     const buildDescendants = (id: string): Set<string> => {
    //       const result = new Set<string>();
    //       atoms
    //         .filter((a) => a.parentAtomId === id)
    //         .forEach((child) => {
    //           result.add(child.atomId);
    //           buildDescendants(child.atomId).forEach((x) => result.add(x));
    //         });
    //       return result;
    //     };
    //     atoms.forEach(
    //       (a) => (descendantMap[a.atomId] = buildDescendants(a.atomId))
    //     );

    //     // Ngăn kéo node vào chính nó hoặc con nó
    //     if (
    //       targetAtom.atomId === draggedAtom.atomId ||
    //       descendantMap[draggedAtom.atomId]?.has(targetAtom.atomId)
    //     ) {
    //       toast.error("❌ Cannot set child node as parent.");
    //       return;
    //     }

    //     const confirmChange = window.confirm(
    //       `Do you want to move node "${draggedAtom.title}" under node "${targetAtom.title}" ?`
    //     );

    //     if (confirmChange) {
    //       axiosInstance
    //         .patch(`/atoms/${draggedAtom.atomId}/parent`, {
    //           parentAtomId: targetAtom.atomId,
    //         })
    //         .then(() => {
    //           toast.success("✅ Parent changed");
    //           onNodeUpdated?.(); // ✅ Gọi lại để reload
    //         })
    //         .catch(() => {
    //           toast.error("❌ Cannot change parent");
    //         });
    //     }
    //   }
    // });

    if (!readOnly) {
      graph.on("node:contextmenu", ({ e, node }) => {
        e.preventDefault();
        setContextMenu({
          visible: true,
          x: e.clientX,
          y: e.clientY,
          node: node.getData<Atom>(),
        });
      });
    }
  }, [
    atoms,
    theme,
    onGraphReady,
    onNodeClick,
    onNodeEdit,
    buildTree,
    runLayout,
    readOnly,
    autoZoomToFit,
    // contextMenu.visible REMOVED
  ]);

  // Remove context menu on click outside or Escape
  const handleClick = (e?: MouseEvent) => {
    // Only close if click is outside the context menu
    const menu = document.getElementById("context-menu");
    if (menu && e && menu.contains(e.target as unknown as globalThis.Node)) return;
    setContextMenu((m) => ({ ...m, visible: false }));
  };
  const handleEsc = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') setContextMenu((m) => ({ ...m, visible: false }));
  };
  useEffect(() => {
    if (contextMenu.visible) {
      setTimeout(() => {
        document.addEventListener('mousedown', handleClick);
        document.addEventListener('keydown', handleEsc);
      }, 0);
    }
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [readOnly, contextMenu.visible]);

  return (
    <>
      <div
        ref={containerRef}
        className={theme === "dark" ? "dark" : ""}
        style={{ width: "100%", height: "100%" }}
      />
      {/* Context Menu (React Portal) */}
      {contextMenu.visible && contextMenu.node && createPortal(
        <div
          id="context-menu"
          className="fixed z-[2001] min-w-[200px] bg-white border border-black rounded-xl shadow-md py-2"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          tabIndex={-1}
          role="menu"
        >
          <button
            className="w-full flex items-center gap-3 px-5 py-3 text-left text-[var(--foreground)] hover:bg-[var(--accent)] rounded-xl transition-colors font-semibold"
            onClick={() => {
              onNodeClick?.(contextMenu.node!);
              onNodeEdit?.(contextMenu.node!, 'edit');
              setContextMenu((m) => ({ ...m, visible: false }));
            }}
            role="menuitem"
          >
            <Edit3 size={20} /> Edit node
          </button>
          <div className="border-t border-dashed border-[var(--border)] mx-4 my-1" />
          <button
            className="w-full flex items-center gap-3 px-5 py-3 text-left text-[var(--foreground)] hover:bg-[var(--accent)] rounded-xl transition-colors font-semibold"
            onClick={() => {
              const raw = contextMenu.node!;
              const atomId = raw?.atomId;
              const childNode: Atom = {
                atomId: "",
                title: "",
                content: "",
                parentAtomId: atomId,
                noteId: raw.noteId,
                childAtomIds: [],
              };
              onNodeClick?.(childNode);
              onNodeEdit?.(childNode, 'create');
              setContextMenu((m) => ({ ...m, visible: false }));
            }}
            role="menuitem"
          >
            <Plus size={20} /> Add child node
          </button>
          <div className="border-t border-dashed border-[var(--border)] mx-4 my-1" />
          <button
            className="w-full flex items-center gap-3 px-5 py-3 text-left text-[var(--foreground)] hover:bg-[var(--accent)] rounded-xl transition-colors font-semibold"
            onClick={() => {
              setChangeParentAtom(contextMenu.node!);
              setShowChangeParent(true);
              setContextMenu((m) => ({ ...m, visible: false }));
            }}
            role="menuitem"
          >
            <CornerDownRight size={20} /> Change parent node
          </button>
          <div className="border-t border-dashed border-[var(--border)] mx-4 my-1" />
          <button
            className="w-full flex items-center gap-3 px-5 py-3 text-left text-red-600 hover:bg-red-50 hover:text-red-700 rounded-xl transition-colors font-semibold"
            onClick={() => {
              setDeleteTargetAtom(contextMenu.node!);
              setShowDeleteConfirm(true);
              setContextMenu((m) => ({ ...m, visible: false }));
            }}
            role="menuitem"
          >
            <Trash2 size={20} /> Delete node
          </button>
        </div>,
        document.body
      )}
      {/* Export Controls */}
      {!readOnly && !showDeleteConfirm && (
        <div className="absolute top-16 right-4 z-50 bg-white border border-black rounded-xl shadow-md px-6 py-4 space-y-3 text-sm flex flex-col min-w-[220px]">
          <div className="flex gap-2 items-center">
            <Share size={18} className="text-[var(--primary)]" />
            <label className="text-[var(--foreground)] font-medium">Export format:</label>
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as "png" | "svg")}
              className="text-[var(--foreground)] border px-2 py-1 rounded-lg bg-transparent"
            >
              <option value="png">PNG</option>
              <option value="svg">SVG</option>
            </select>
          </div>
          <div className="flex gap-2 items-center">
            <input
              type="checkbox"
              id="crop"
              checked={exportCrop}
              onChange={() => setExportCrop((prev) => !prev)}
              className="accent-[var(--primary)]"
            />
            <label className="text-[var(--foreground)]" htmlFor="crop">
              Mindmap only
            </label>
          </div>
          <button
            onClick={handleExportImage}
            className="bg-[#FFA500] text-white px-4 py-2 rounded-lg hover:bg-[#FF8800] active:scale-95 transition-all w-full flex items-center justify-center gap-2 font-semibold shadow-md"
          >
            <ArrowBigRight size={18} /> Export
          </button>
        </div>
      )}
      {/* Change Parent Modal */}
      {showChangeParent && changeParentAtom && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/30">
          <div className="bg-white rounded-xl shadow-2xl p-6 relative min-w-[340px] border border-black">
            <button
              className="absolute top-3 right-3 p-2 rounded-full hover:bg-[var(--accent)] transition-colors"
              onClick={() => setShowChangeParent(false)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <div className="flex flex-col items-center">
              <h2 className="text-lg font-semibold text-center text-[var(--foreground)] mb-2">Change parent node</h2>
              <ChangeParentDialog
                atoms={atoms}
                currentAtom={changeParentAtom}
                onClose={() => setShowChangeParent(false)}
                onSuccess={() => {
                  setShowChangeParent(false);
                  onNodeUpdated?.(); // trigger mindmap refresh
                }}
              />
            </div>
          </div>
        </div>
      )}
      {showDeleteConfirm && deleteTargetAtom && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/30">
          <div className="bg-white rounded-xl shadow-2xl p-6 relative min-w-[340px] border border-black flex flex-col items-center">
            <button
              className="absolute top-3 right-3 p-2 rounded-full hover:bg-[var(--accent)] transition-colors"
              onClick={() => {
                setShowDeleteConfirm(false);
                setDeleteTargetAtom(null);
              }}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <h2 className="text-lg font-semibold text-center text-[var(--foreground)] mb-4">Delete Node</h2>
            <p className="mb-6 text-center">Are you sure you want to delete the node <span className="font-bold">{deleteTargetAtom.title}</span>?</p>
            <div className="flex gap-4">
              <button
                className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 font-semibold shadow-md"
                onClick={() => {
                  onNodeEdit?.(deleteTargetAtom, 'delete');
                  setShowDeleteConfirm(false);
                  setDeleteTargetAtom(null);
                }}
              >
                Delete
              </button>
              <button
                className="bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300 font-semibold shadow-md"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeleteTargetAtom(null);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default memo(MindmapCanvas);
