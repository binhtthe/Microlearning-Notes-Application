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
import { Transform } from "@antv/x6-plugin-transform";

// import { toast } from "react-toastify";
import axiosInstance from "@/API/axiosInstance";
import type { Atom } from "@/types/atom";
import { Export } from "@antv/x6-plugin-export";
import { Edit3, Plus, Trash2, CornerDownRight, X } from 'lucide-react';
import ChangeParentDialog from './ChangeParentDialog';
import { createPortal } from 'react-dom';
import { debounce } from "lodash";
import Notification from '@/components/common/Notification';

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
  onNodePositionUpdate?: (atomId: string, x: number, y: number) => void;
  title?: string; // note title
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
  onNodePositionUpdate,
}: MindmapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);
  const savedPositionsRef = useRef<Record<string, { x: number; y: number }>>(
    {}
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showChangeParent, setShowChangeParent] = useState(false);
  const [changeParentAtom, setChangeParentAtom] = useState<Atom | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    node: Atom | null;
  }>({ visible: false, x: 0, y: 0, node: null });
  const [notification, setNotification] = useState<{ title: string; message: string; type: 'success' | 'error' } | null>(null);

  // Tooltip state
  const [tooltip, setTooltip] = useState<{
    visible: boolean;
    x: number;
    y: number;
    content: string;
    title: string;
  }>({ visible: false, x: 0, y: 0, content: '', title: '' });

  // Double-click modal state
  const [showContentModal, setShowContentModal] = useState(false);
  const [selectedAtomForModal, setSelectedAtomForModal] = useState<Atom | null>(null);

  // Tooltip timeout ref
  const tooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Lưu trạng thái graph trước khi dispose để khôi phục sau khi change parent
  const prevNodeCountRef = useRef<number>(atoms.length);
  const prevAtomsRef = useRef<Atom[]>(atoms);
  const prevParentIdsRef = useRef<Record<string, string | null>>({});
  const prevZoomRef = useRef<number | null>(null);
  const prevSelectedIdRef = useRef<string | null>(null);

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

  // Logic FeynmanAI: Tầng hình tròn riêng biệt với khoảng cách đều (chỉ cho non-root nodes)
  const feynmanStyleLayout = useCallback(
    (
      node: Atom & { children?: Atom[] },
      centerX: number,
      centerY: number,
      level: number,
      angleStart: number,
      angleEnd: number,
      nodes: Node.Metadata[],
      edges: Edge.Metadata[]
    ) => {
      // Cấu hình khoảng cách giữa các tầng như FeynmanAI
      const baseRadius = 200; // Khoảng cách cơ bản giữa các tầng
      const radius = level * baseRadius; // Tầng 1 cách tâm 200px, tầng 2 cách 400px...
      
      const angleMid = (angleStart + angleEnd) / 2;
      const x = centerX + radius * Math.cos(angleMid);
      const y = centerY + radius * Math.sin(angleMid);

      // Ưu tiên vị trí từ backend nếu có, nếu không thì dùng vị trí tính toán
      const saved = savedPositionsRef.current[node.atomId];
      const finalX = typeof saved?.x === 'number' ? saved.x : (typeof node.positionX === 'number' ? node.positionX : x);
      const finalY = typeof saved?.y === 'number' ? saved.y : (typeof node.positionY === 'number' ? node.positionY : y);
      const fill = levelColors[level % levelColors.length];

      // Cấu hình layout node
      const minWidth = 100;
      const maxWidth = 240;
      const paddingX = 16;
      const paddingY = 20;

      // Ước lượng chiều rộng ban đầu
      const approxWidth = node.title.length * 7.5 + paddingX;
      const finalWidth = Math.min(Math.max(approxWidth, minWidth), maxWidth);

      // Tính số ký tự trên mỗi dòng để wrap
      const charsPerLine = Math.floor((finalWidth - paddingX) / 7.5);
      const wrapText = (text: string, maxChars: number): string => {
        const words = text.split(' ');
        const lines: string[] = [];
        let currentLine = '';
        for (const word of words) {
          if ((currentLine + ' ' + word).trim().length <= maxChars) {
            currentLine += (currentLine ? ' ' : '') + word;
          } else {
            lines.push(currentLine);
            currentLine = word;
          }
        }
        if (currentLine) lines.push(currentLine);
        return lines.join('\n');
      };

      const wrappedText = wrapText(node.title, charsPerLine);
      const lineCount = wrappedText.split('\n').length;
      const finalHeight = paddingY + lineCount * 18;

      nodes.push({
        id: node.atomId,
        x: finalX,
        y: finalY,
        shape: "rect",
        label: wrappedText,
        data: node,
        size: { width: finalWidth, height: finalHeight },
        attrs: {
          body: {
            fill,
            stroke: node.atomId === selectedNodeId ? adjustColor(fill, 60) : "#999999",
            strokeWidth: 2,
            rx: 12,
            ry: 12,
            filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.10))',
          },
          label: {
            text: wrappedText,
            fontSize: 13,
            fontWeight: "bold",
            fill: "#000",
            textVerticalAnchor: "middle",
            refX: "50%",
            refY: "50%",
            textAnchor: "middle",
            lineHeight: 18,
          },
        },
        interactable: true,
      });

      const children = node.children ?? [];
      
      // Logic FeynmanAI: Chia đều góc cho node con trong sector của node cha
      const anglePadding = 0.05; // Giảm padding để tạo khoảng cách nhỏ hơn
      const totalAngle = angleEnd - angleStart;
      const adjustedAngle = totalAngle - anglePadding * (children.length - 1);
      const angleStep = adjustedAngle / Math.max(children.length, 1);

      children.forEach((child, index) => {
        // Tính sector cho node con: chia đều góc của node cha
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

        feynmanStyleLayout(
          child,
          centerX,
          centerY,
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
      
      // Logic FeynmanAI: Root node ở tâm, các tầng khác tỏa ra xung quanh
      const centerX = 400;
      const centerY = 300;
      
      // Xử lý root node đặc biệt: đặt ở tâm
      if (root) {
        const saved = savedPositionsRef.current[root.atomId];
        const finalX = typeof saved?.x === 'number' ? saved.x : (typeof root.positionX === 'number' ? root.positionX : centerX);
        const finalY = typeof saved?.y === 'number' ? saved.y : (typeof root.positionY === 'number' ? root.positionY : centerY);
        
        const fill = levelColors[0];
        const minWidth = 100;
        const maxWidth = 240;
        const paddingX = 16;
        const paddingY = 20;
        
        const approxWidth = root.title.length * 7.5 + paddingX;
        const finalWidth = Math.min(Math.max(approxWidth, minWidth), maxWidth);
        
        const charsPerLine = Math.floor((finalWidth - paddingX) / 7.5);
        const wrapText = (text: string, maxChars: number): string => {
          const words = text.split(' ');
          const lines: string[] = [];
          let currentLine = '';
          for (const word of words) {
            if ((currentLine + ' ' + word).trim().length <= maxChars) {
              currentLine += (currentLine ? ' ' : '') + word;
            } else {
              lines.push(currentLine);
              currentLine = word;
            }
          }
          if (currentLine) lines.push(currentLine);
          return lines.join('\n');
        };
        
        const wrappedText = wrapText(root.title, charsPerLine);
        const lineCount = wrappedText.split('\n').length;
        const finalHeight = paddingY + lineCount * 18;
        
        nodes.push({
          id: root.atomId,
          x: finalX,
          y: finalY,
          shape: "rect",
          label: wrappedText,
          data: root,
          size: { width: finalWidth, height: finalHeight },
          attrs: {
            body: {
              fill,
              stroke: root.atomId === selectedNodeId ? adjustColor(fill, 60) : "#999999",
              strokeWidth: 2,
              rx: 12,
              ry: 12,
              filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.10))',
            },
            label: {
              text: wrappedText,
              fontSize: 13,
              fontWeight: "bold",
              fill: "#000",
              textVerticalAnchor: "middle",
              refX: "50%",
              refY: "50%",
              textAnchor: "middle",
              lineHeight: 18,
            },
          },
          interactable: true,
        });
        
        // Xử lý children của root với logic FeynmanAI
        const children = root.children ?? [];
        if (children.length > 0) {
          const angleStep = (2 * Math.PI) / children.length;
          children.forEach((child, index) => {
            const childAngleStart = index * angleStep;
            const childAngleEnd = (index + 1) * angleStep;
            
            const edgeColor = levelColors[0];
            edges.push({
              source: root.atomId,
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
            
            feynmanStyleLayout(
              child,
              centerX,
              centerY,
              1, // Level 1 cho children của root
              childAngleStart,
              childAngleEnd,
              nodes,
              edges
            );
          });
        }
      }
      
      return { nodes, edges };
    },
    [feynmanStyleLayout, levelColors, selectedNodeId]
  );

  // --- useEffect 1: Khởi tạo graph và đăng ký event ---
  useEffect(() => {
    if (!containerRef.current || atoms.length === 0) return;

    // Xác định có phải change parent không
    let parentChanged = false;
    atoms.forEach(atom => {
      if (prevParentIdsRef.current[atom.atomId] !== atom.parentAtomId) {
        parentChanged = true;
      }
    });
    // Lưu lại parentId hiện tại
    atoms.forEach(atom => {
      prevParentIdsRef.current[atom.atomId] = atom.parentAtomId;
    });

    // Nếu số lượng node thay đổi (CRUD node) hoặc change parent, dispose và tạo lại graph
    const prevNodeCount = prevNodeCountRef.current;
    if (graphRef.current && (atoms.length !== prevNodeCount || parentChanged)) {
      // Lưu trạng thái zoom, selection
      prevZoomRef.current = graphRef.current.zoom();
      prevSelectedIdRef.current = selectedNodeId;
      graphRef.current.dispose();
      graphRef.current = null;
    }
    prevNodeCountRef.current = atoms.length;

    // Nếu graph đã tồn tại và chỉ update vị trí node hoặc label, không tạo lại graph
    if (graphRef.current && atoms.length === prevNodeCount && !parentChanged) {
      const prevAtoms = prevAtomsRef.current;
      atoms.forEach(atom => {
        const prev = prevAtoms.find(a => a.atomId === atom.atomId);
        // Update vị trí node nếu thay đổi
        if (prev && (prev.positionX !== atom.positionX || prev.positionY !== atom.positionY)) {
          const node = graphRef.current?.getCellById(atom.atomId) as Node;
          if (node && atom.positionX !== undefined && atom.positionY !== undefined) {
            node.setPosition(atom.positionX, atom.positionY);
          }
        }
        // Update label node nếu thay đổi
        if (prev && prev.title !== atom.title) {
          const node = graphRef.current?.getCellById(atom.atomId) as Node;
          if (node) {
            // Recalculate wrapped text and size
            const minWidth = 100;
            const maxWidth = 240;
            const paddingX = 16;
            const paddingY = 20;
            const approxWidth = atom.title.length * 7.5 + paddingX;
            const finalWidth = Math.min(Math.max(approxWidth, minWidth), maxWidth);
            const charsPerLine = Math.floor((finalWidth - paddingX) / 7.5);
            const wrapText = (text: string, maxChars: number): string => {
              const words = text.split(' ');
              const lines: string[] = [];
              let currentLine = '';
              for (const word of words) {
                if ((currentLine + ' ' + word).trim().length <= maxChars) {
                  currentLine += (currentLine ? ' ' : '') + word;
                } else {
                  lines.push(currentLine);
                  currentLine = word;
                }
              }
              if (currentLine) lines.push(currentLine);
              return lines.join('\n');
            };
            const wrappedText = wrapText(atom.title, charsPerLine);
            const lineCount = wrappedText.split('\n').length;
            const finalHeight = paddingY + lineCount * 18;
            node.attr('label/text', wrappedText);
            node.size(finalWidth, finalHeight);
          }
        }
      });
      prevAtomsRef.current = atoms;
      return;
    }
    prevAtomsRef.current = atoms;

    const graph = new Graph({
      container: containerRef.current,
      autoResize: true,
      panning: true,
      mousewheel: { enabled: true },
      background: { color: theme === "dark" ? "#0e0e11" : "#f9f9f9" },
      connecting: { allowBlank: false },
      interacting: { nodeMovable: !readOnly },
    });

    // ✅ Thêm plugin Transform để bật drag
    graph.use(new Transform());
    // ✅ Thêm plugin Export để dùng graph.toSVG
    graph.use(new Export());

    graphRef.current = graph;

    // ✅ Lưu vị trí ban đầu từ API
    atoms.forEach((atom) => {
      if (atom.positionX !== undefined && atom.positionY !== undefined) {
        savedPositionsRef.current[atom.atomId] = {
          x: atom.positionX,
          y: atom.positionY,
        };
      }
    });

    graph.on('node:moved', ({ node }) => {
      console.log('✅ node:moved', node.id, node.getPosition());
    });
    graph.on("node:mousedown", ({ node }) => {
      console.log("🟡 node.mousedown", node.id);
    });
    graph.on("node:mouseup", ({ node }) => {
      console.log("🟢 node.mouseup", node.id);
    });

    // Debounce PATCH vị trí node khi thả chuột
    const patchPosition = debounce(async (node: Node) => {
      const { x, y } = node.getPosition();
      const atomId = node.getData()?.atomId;
      if (!atomId) return;
      console.log(`[PATCH] Saving position of ${atomId} at (${x}, ${y})`);
      try {
        await axiosInstance.patch(`/atoms/${atomId}/position`, {
          positionX: x,
          positionY: y,
        });
        // 1. Update trực tiếp node trên graph (đã có)
        node.setPosition(x, y);
        // 2. Gọi onNodePositionUpdate để parent cập nhật state atoms (optimistic update)
        // if (typeof onNodePositionUpdate === 'function') {
        onNodePositionUpdate?.(atomId, x, y);
        // }
      } catch (error) {
        console.error("PATCH position failed", error);
      }
    }, 150);

    // Đăng ký sự kiện mouseup để lưu vị trí node
    graph.on("node:mouseup", ({ node }) => {
      patchPosition(node);
    });

    // ✅ Render layout
    const root = buildTree();
    if (!root) return;

    const { nodes, edges } = runLayout(root);
    // graph.fromJSON({ nodes, edges });
    graphRef.current.fromJSON({ nodes, edges });

    if (autoZoomToFit) {
      setTimeout(() => {
        graph.zoomToFit({ padding: 50 });
      }, 100);
    }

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

    graph.on("node:click", ({ node }) => {
      const data = node.getData<Atom>();
      setSelectedNodeId(data.atomId);
      graph.getNodes().forEach((n) => {
        const stroke = n.id === data.atomId ? "#FF8800" : "#999999";
        n.setAttrs({ body: { stroke } });
      });
      graph.zoomTo(1.2);
      setTimeout(() => graph.centerCell(node), 0);
      onNodeClick?.(data);
    });

    // Add hover tooltip functionality
    graph.on("node:mouseenter", ({ node, e }) => {
      const data = node.getData<Atom>();
      const content = data.content || "No content available";
      
      // Clear existing timeout
      if (tooltipTimeoutRef.current) {
        clearTimeout(tooltipTimeoutRef.current);
      }
      
      // Show tooltip after 500ms delay
      tooltipTimeoutRef.current = setTimeout(() => {
        // Use mouse position but offset slightly below the cursor
        const tooltipX = e.clientX;
        const tooltipY = e.clientY + 20; // 20px below cursor
        
        setTooltip({
          visible: true,
          x: tooltipX,
          y: tooltipY,
          content: content.length > 200 ? content.substring(0, 200) + "..." : content,
          title: data.title
        });
      }, 500);
    });

    graph.on("node:mouseleave", () => {
      // Clear timeout and hide tooltip
      if (tooltipTimeoutRef.current) {
        clearTimeout(tooltipTimeoutRef.current);
        tooltipTimeoutRef.current = null;
      }
      setTooltip(prev => ({ ...prev, visible: false }));
    });

    // Add double-click functionality
    graph.on("node:dblclick", ({ node }) => {
      const data = node.getData<Atom>();
      setSelectedAtomForModal(data);
      setShowContentModal(true);
    });

    // Gửi graph cho parent nếu cần
    onGraphReady?.(graph);

    // Khôi phục trạng thái zoom, center, selection nếu có
    if (prevZoomRef.current) graph.zoomTo(prevZoomRef.current);
    if (prevSelectedIdRef.current) {
      const node = graph.getCellById(prevSelectedIdRef.current) as Node;
      if (node) {
        setSelectedNodeId(prevSelectedIdRef.current);
        node.setAttrs({ body: { stroke: "#FF8800" } });
      }
    }
  }, [atoms, theme, readOnly, autoZoomToFit, buildTree, runLayout, onGraphReady, onNodeClick, onNodePositionUpdate, selectedNodeId]); 

  // Thêm effect để update background khi theme thay đổi
  useEffect(() => {
    console.log('🎨 Theme changed to:', theme);
    if (containerRef.current) {
      const newBackgroundColor = theme === "dark" ? "#10141d" : "#f9f9f9";
      console.log('🎨 Setting background to:', newBackgroundColor);
      
      // Thêm delay để đảm bảo SVG đã được render
      setTimeout(() => {
        // Tìm SVG element của graph và update background
        const svgElement = containerRef.current?.querySelector('svg');
        if (svgElement) {
          svgElement.style.backgroundColor = newBackgroundColor;
          console.log('✅ Background updated successfully');
        } else {
          console.log('❌ SVG element not found after delay');
        }
      }, 100);
    } else {
      console.log('❌ Container ref not found');
    }
  }, [theme]);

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

  // Cleanup tooltip timeout on unmount
  useEffect(() => {
    return () => {
      if (tooltipTimeoutRef.current) {
        clearTimeout(tooltipTimeoutRef.current);
      }
    };
  }, []);

  return (
    <>
      <div
        ref={containerRef}
        className={theme === "dark" ? "dark" : ""}
        style={{ width: "100%", height: "100%" }}
      />
      {/* Context Menu (React Portal) */}
      {contextMenu.visible && contextMenu.node && (() => {
        const isRootNode = !contextMenu.node.parentAtomId || contextMenu.node.parentAtomId === '';
        return createPortal(
          <div
            id="context-menu"
            className="fixed z-[99999] min-w-[200px] bg-white border border-black rounded-xl shadow-md py-2"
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
                  positionX: raw.positionX,
                  positionY: raw.positionY,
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
            {/* Nút Change parent node chỉ hiển thị nếu không phải root node */}
            {!isRootNode && (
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
            )}
            <div className="border-t border-dashed border-[var(--border)] mx-4 my-1" />
            {/* Nút Delete node chỉ hiển thị nếu không phải root node */}
            {!isRootNode && (
              <button
                className="w-full flex items-center gap-3 px-5 py-3 text-left text-red-600 hover:bg-red-50 hover:text-red-700 rounded-xl transition-colors font-semibold"
                onClick={() => {
                  onNodeEdit?.(contextMenu.node!, 'delete');
                  setContextMenu((m) => ({ ...m, visible: false }));
                }}
                role="menuitem"
              >
                <Trash2 size={20} /> Delete node
              </button>
            )}
          </div>,
          document.body
        );
      })()}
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
                  // Refresh atoms to show updated positions
                  if (onNodeUpdated) {
                    onNodeUpdated();
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}
      {notification && (
        <Notification
          title={notification.title}
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}

      {/* Tooltip */}
      {tooltip.visible && (
        <div
          className="fixed z-[99998] max-w-sm bg-white border border-gray-300 rounded-lg shadow-lg p-3 pointer-events-none transition-opacity duration-200"
          style={{ 
            left: Math.min(tooltip.x, window.innerWidth - 320), // Prevent going off right edge
            top: Math.max(tooltip.y, 10), // Prevent going off top edge
          }}
        >
          <div className="font-semibold text-sm text-gray-800 mb-1">
            {tooltip.title}
          </div>
          <div className="text-xs text-gray-600 leading-relaxed">
            {tooltip.content}
          </div>
        </div>
      )}

      {/* Content Modal */}
      {showContentModal && selectedAtomForModal && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/30">
          <div className={`${theme === 'dark' ? 'bg-gray-900 text-white' : 'bg-white'} rounded-xl shadow-2xl p-6 relative max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden border border-black`}>
            <button
              className="absolute top-3 right-3 p-2 rounded-full hover:bg-[var(--accent)] transition-colors"
              onClick={() => setShowContentModal(false)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            
            <div className="flex flex-col h-full">
              <h2 className="text-xl font-semibold text-[var(--foreground)] mb-4 pr-8">
                {selectedAtomForModal.title}
              </h2>
              
              <div className="flex-1 overflow-y-auto">
                <div>
                  <h3 className="text-sm font-medium text-gray-600 mb-2">Content</h3>
                  <div className={`text-sm ${theme === 'dark' ? 'text-gray-200 bg-gray-800' : 'text-gray-800 bg-gray-50'} p-3 rounded-lg whitespace-pre-wrap`}>
                    {selectedAtomForModal.content}
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-gray-200">
                <button
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 transition-colors"
                  onClick={() => setShowContentModal(false)}
                >
                  Close
                </button>
                <button
                  className="px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  onClick={() => {
                    onNodeEdit?.(selectedAtomForModal, 'edit');
                    setShowContentModal(false);
                  }}
                >
                  Edit Node
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default memo(MindmapCanvas);
