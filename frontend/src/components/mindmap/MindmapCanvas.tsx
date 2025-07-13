"use client";

import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import { Graph, Node, Edge } from "@antv/x6";
import { Selection } from "@antv/x6-plugin-selection";
// import { toast } from "react-toastify";
// import axiosInstance from "@/API/axiosInstance";
import type { Atom } from "@/types/atom";
import { Export } from "@antv/x6-plugin-export";

interface MindmapCanvasProps {
  atoms: Atom[];
  theme?: "light" | "dark";
  triggerZoomToFit?: boolean;
  onNodeClick?: (node: Atom | null) => void;
  onNodeEdit?: (node: Atom, mode: "edit" | "create" | "delete") => void;
  onGraphReady?: (graph: Graph) => void;
  onNodeUpdated?: () => void;
  readOnly?: boolean;
}

export default function MindmapCanvas({
  atoms,
  theme = "light",
  onNodeClick,
  onNodeEdit,
  onGraphReady,
  readOnly = false,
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
            stroke: node.atomId === selectedNodeId ? "#FF8800" : "#999999",
            strokeWidth: 2,
            rx: 12,
            ry: 12,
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
      alert("❌ Không tìm thấy graph.");
      return;
    }

    // ✅ Đảm bảo toàn bộ node hiển thị trước khi export SVG
    graph.zoomToFit({ padding: 100 });

    // ✅ Bắt đầu xuất SVG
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
            alert("❌ Không thể tạo canvas.");
            return;
          }

          ctx.fillStyle = theme === "dark" ? "#0e0e11" : "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0);

          canvas.toBlob((blob) => {
            if (!blob) {
              alert("❌ Không thể chuyển sang PNG.");
              return;
            }

            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = "mindmap.png";
            link.click();
            URL.revokeObjectURL(url);
          }, "image/png");
        };

        img.onerror = () => alert("❌ Không thể load SVG để render.");
        img.src = url;
      });
    }, 300); // 👈 đợi 1 chút để graph render lại sau zoomToFit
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
    //       toast.error("❌ Không thể đặt node con làm node cha.");
    //       return;
    //     }

    //     const confirmChange = window.confirm(
    //       `Bạn có muốn chuyển node "${draggedAtom.title}" sang dưới node "${targetAtom.title}" không?`
    //     );

    //     if (confirmChange) {
    //       axiosInstance
    //         .patch(`/atoms/${draggedAtom.atomId}/parent`, {
    //           parentAtomId: targetAtom.atomId,
    //         })
    //         .then(() => {
    //           toast.success("✅ Đã đổi node cha");
    //           onNodeUpdated?.(); // ✅ Gọi lại để reload
    //         })
    //         .catch(() => {
    //           toast.error("❌ Không thể đổi node cha");
    //         });
    //     }
    //   }
    // });

    if (!readOnly) {
      graph.on("node:contextmenu", ({ e, node }) => {
        e.preventDefault();
        document.getElementById("context-menu")?.remove();
        const menu = document.createElement("div");
        menu.id = "context-menu";
        menu.style.position = "fixed";
        menu.style.left = `${e.clientX}px`;
        menu.style.top = `${e.clientY}px`;
        menu.style.background = "#fff";
        menu.style.border = "1px solid #ccc";
        menu.style.padding = "8px";
        menu.style.borderRadius = "6px";
        menu.style.boxShadow = "0 2px 6px rgba(0,0,0,0.2)";
        menu.style.zIndex = "1000";
        menu.innerHTML = `
        <div style="padding: 4px 8px; cursor: pointer;" id="edit-node">✏️ Sửa node</div>
        <div style="padding: 4px 8px; cursor: pointer;" id="add-child">➕ Thêm node con</div>
        <div style="padding: 4px 8px; cursor: pointer;" id="delete-node">🗑 Xoá node</div>
      `;
        document.body.appendChild(menu);

        const removeMenu = () => {
          document.getElementById("context-menu")?.remove();
          document.removeEventListener("click", removeMenu);
        };
        document.addEventListener("click", removeMenu);

        const nodeData = node.getData<Atom>();
        document.getElementById("edit-node")?.addEventListener("click", () => {
          onNodeClick?.(nodeData);
          onNodeEdit?.(nodeData, "edit");
          removeMenu();
        });

        document.getElementById("add-child")?.addEventListener("click", () => {
          const raw = node.getData<Atom>();
          const atomId = raw?.atomId ?? node.id;

          const childNode: Atom = {
            atomId: "",
            title: "",
            content: "",
            parentAtomId: atomId,
            noteId: raw.noteId,
            childAtomIds: [],
          };
          onNodeClick?.(childNode);
          onNodeEdit?.(childNode, "create");
          removeMenu();
        });

        document
          .getElementById("delete-node")
          ?.addEventListener("click", () => {
            onNodeClick?.(nodeData);
            onNodeEdit?.(nodeData, "edit");
            removeMenu();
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
  ]);

  return (
    <>
      <div
        ref={containerRef}
        className={theme === "dark" ? "dark" : ""}
        style={{ width: "100%", height: "100%" }}
      />
      {!readOnly && (
        <div className="absolute top-16 right-4 z-50 bg-white dark:bg-neutral-900 border rounded shadow px-4 py-3 space-y-2 text-sm">
          <div className="flex gap-2 items-center">
            <label className="dark:text-white">Định dạng:</label>
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as "png" | "svg")}
              className="dark:text-white border px-2 py-1 rounded"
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
            />
            <label className="dark:text-white" htmlFor="crop">
              Chỉ vùng mindmap
            </label>
          </div>
          <button
            onClick={handleExportImage}
            className="bg-green-500 text-white px-4 py-1 rounded hover:bg-green-600 w-full"
          >
            📸 Export
          </button>
        </div>
      )}
    </>
  );
}
