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
import type { MindmapNode } from "@/types/atom";
import { Export } from "@antv/x6-plugin-export";
import { Edit3, Plus, Trash2, CornerDownRight, X } from 'lucide-react';
import ChangeParentDialog from './ChangeParentDialog';
import { createPortal } from 'react-dom';
import { debounce } from "lodash";
import Notification from '@/components/common/Notification';

interface MindmapCanvasProps {
  mindmapNodes: MindmapNode[];
  theme?: "light" | "dark";
  triggerZoomToFit?: boolean;
  autoZoomToFit?: boolean;
  onNodeClick?: (node: MindmapNode | null) => void;
  onNodeEdit?: (node: MindmapNode, mode: "edit" | "create" | "delete") => void;
  onGraphReady?: (graph: Graph) => void;
  onNodeUpdated?: () => void;
  readOnly?: boolean;
  onNodePositionUpdate?: (nodeId: string, x: number, y: number) => void;
  title?: string; // note title
}

function MindmapCanvas({
  mindmapNodes,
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
  const [changeParentNode, setChangeParentNode] = useState<MindmapNode | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    node: MindmapNode | null;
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
  const [selectedNodeForModal, setSelectedNodeForModal] = useState<MindmapNode | null>(null);

  // Tooltip timeout ref
  const tooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Lưu trạng thái graph trước khi dispose để khôi phục sau khi change parent
  const prevNodeCountRef = useRef<number>(mindmapNodes.length);
  const prevNodesRef = useRef<MindmapNode[]>(mindmapNodes);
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

  // Removed unused buildTree to satisfy linter

  // Xóa hoàn toàn feynmanStyleLayout và runLayout - chỉ dùng vị trí từ backend

  // Hàm đơn giản để render nodes theo vị trí có sẵn
  const renderNodesFromBackendPositions = useCallback(() => {
    const nodes: Node.Metadata[] = [];
    const edges: Edge.Metadata[] = [];
    
    // Tính toán level/depth cho từng node
    const nodeLevels = new Map<string, number>();
    const nodeMap = new Map<string, MindmapNode>();
    
    // Tạo map để truy cập nhanh
    mindmapNodes.forEach(node => nodeMap.set(node.nodeId, node));
    
    // Tính level cho từng node
    const calculateLevel = (nodeId: string, visited = new Set<string>()): number => {
      if (visited.has(nodeId)) return 0; // Tránh circular reference
      visited.add(nodeId);
      
      const node = nodeMap.get(nodeId);
      if (!node || !node.parentNodeId) {
        nodeLevels.set(nodeId, 0); // Root node = level 0
        return 0;
      }
      
      const parentLevel = calculateLevel(node.parentNodeId, visited);
      const currentLevel = parentLevel + 1;
      nodeLevels.set(nodeId, currentLevel);
      return currentLevel;
    };
    
    // Tính level cho tất cả nodes
    mindmapNodes.forEach(node => {
      if (!nodeLevels.has(node.nodeId)) {
        calculateLevel(node.nodeId);
      }
    });
    
    // Log cấu trúc phân cấp để debug
    if (process.env.NODE_ENV === 'development') {
      console.log("🔍 [renderNodesFromBackendPositions] Node levels:", Object.fromEntries(nodeLevels));
      console.log("🔍 [renderNodesFromBackendPositions] Total nodes:", mindmapNodes.length);
    }
    
    // Render từng node theo vị trí từ backend
    mindmapNodes.forEach((node) => {
      // Sử dụng vị trí từ backend, fallback về tâm nếu không có
      const x = node.positionX ?? 0;
      const y = node.positionY ?? 0;
      
      // Lấy level của node để phân biệt màu sắc và kích thước
      const level = nodeLevels.get(node.nodeId) || 0;
      const fill = levelColors[level % levelColors.length]; // Màu theo level
      
      // Cấu hình layout node theo level
      const minWidth = 100;
      const maxWidth = 240;
      const paddingX = 16;
      const paddingY = 20;

      // Root node (level 0) lớn hơn, children nhỏ dần
      const levelScale = level === 0 ? 1.2 : Math.max(0.8, 1.0 - (level * 0.1));
      const baseWidth = Math.max(minWidth, Math.min(maxWidth, node.title.length * 7.5 + paddingX));
      const finalWidth = baseWidth * levelScale;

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
      const finalHeight = (paddingY + lineCount * 18) * levelScale;

      // Stroke width và shadow theo level
      const strokeWidth = level === 0 ? 3 : 2;
      const shadowFilter = level === 0 ? 'drop-shadow(0 4px 12px rgba(0,0,0,0.15))' : 'drop-shadow(0 2px 8px rgba(0,0,0,0.10))';

      // Thêm level indicator cho root node
      const levelIndicator = level === 0 ? {
        text: "ROOT",
        fontSize: 10,
        fontWeight: "bold",
        fill: "#666",
        textAnchor: "middle",
        refX: "50%",
        refY: -8,
      } : null;

      nodes.push({
        id: node.nodeId,
        x: x,
        y: y,
        shape: "rect",
        label: wrappedText,
        data: node,
        size: { width: finalWidth, height: finalHeight },
        attrs: {
          body: {
            fill,
            stroke: node.nodeId === selectedNodeId ? adjustColor(fill, 60) : "#999999",
            strokeWidth,
            rx: 12,
            ry: 12,
            filter: shadowFilter,
          },
          label: {
            text: wrappedText,
            fontSize: level === 0 ? 15 : 13, // Root node font lớn hơn
            fontWeight: level === 0 ? "bold" : "bold",
            fill: "#000",
            textVerticalAnchor: "middle",
            refX: "50%",
            refY: "50%",
            textAnchor: "middle",
            lineHeight: 18,
          },
          // Thêm level indicator nếu là root node
          ...(levelIndicator && { levelIndicator }),
        },
        interactable: true,
      });
    });

    // Tạo edges dựa trên parent-child relationships với màu theo level
    mindmapNodes.forEach((node) => {
      if (node.parentNodeId) {
        const parentLevel = nodeLevels.get(node.parentNodeId) || 0;
        const edgeColor = levelColors[parentLevel % levelColors.length];
        
            edges.push({
          source: node.parentNodeId,
          target: node.nodeId,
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
      }
    });
      
      return { nodes, edges };
  }, [mindmapNodes, levelColors, selectedNodeId]);

  // --- useEffect 1: Khởi tạo graph và đăng ký event ---
  useEffect(() => {
    // Guard: ensure we have a real array of nodes
    if (!containerRef.current) return;
    if (!Array.isArray(mindmapNodes) || mindmapNodes.length === 0) return;

    // Xác định có phải change parent không
    let parentChanged = false;
    mindmapNodes.forEach(node => {
      if (prevParentIdsRef.current[node.nodeId] !== node.parentNodeId) {
        parentChanged = true;
      }
    });
    // Lưu lại parentId hiện tại
    mindmapNodes.forEach(node => {
      prevParentIdsRef.current[node.nodeId] = node.parentNodeId;
    });

    // Nếu số lượng node thay đổi (CRUD node) hoặc change parent, dispose và tạo lại graph
    const prevNodeCount = prevNodeCountRef.current;
    if (graphRef.current && (mindmapNodes.length !== prevNodeCount || parentChanged)) {
      // Lưu trạng thái zoom, selection
      prevZoomRef.current = graphRef.current.zoom();
      prevSelectedIdRef.current = selectedNodeId;
      graphRef.current.dispose();
      graphRef.current = null;
    }
    prevNodeCountRef.current = mindmapNodes.length;

    // Nếu graph đã tồn tại và chỉ update vị trí node hoặc label, không tạo lại graph
    if (graphRef.current && mindmapNodes.length === prevNodeCount && !parentChanged) {
      const prevNodes = prevNodesRef.current;
      mindmapNodes.forEach(node => {
        const prev = prevNodes.find(n => n.nodeId === node.nodeId);
        // Update vị trí node nếu thay đổi
        if (prev && (prev.positionX !== node.positionX || prev.positionY !== node.positionY)) {
          const graphNode = graphRef.current?.getCellById(node.nodeId) as Node;
          if (graphNode && node.positionX !== undefined && node.positionY !== undefined) {
            graphNode.setPosition(node.positionX, node.positionY);
          }
        }
        // Update label node nếu thay đổi
        if (prev && prev.title !== node.title) {
          const graphNode = graphRef.current?.getCellById(node.nodeId) as Node;
          if (graphNode) {
            // Recalculate wrapped text and size
            const minWidth = 100;
            const maxWidth = 240;
            const paddingX = 16;
            const paddingY = 20;
            const approxWidth = node.title.length * 7.5 + paddingX;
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
            const wrappedText = wrapText(node.title, charsPerLine);
            const lineCount = wrappedText.split('\n').length;
            const finalHeight = paddingY + lineCount * 18;
            graphNode.attr('label/text', wrappedText);
            graphNode.size(finalWidth, finalHeight);
          }
        }
      });
      prevNodesRef.current = mindmapNodes;
      return;
    }
    prevNodesRef.current = mindmapNodes;

    const graph = new Graph({
      container: containerRef.current,
      autoResize: true,
      panning: true,
      mousewheel: { enabled: true },
      background: { color: theme === "dark" ? "#0e0e11" : "#f9f9f9" },
      connecting: { allowBlank: false },
      interacting: { nodeMovable: !readOnly },
    });

    if (process.env.NODE_ENV === 'development') {
      console.log("🔧 [MindmapCanvas] Graph created with readOnly:", readOnly, "nodeMovable:", !readOnly);
    }

    // ✅ Thêm plugin Transform để bật drag
    graph.use(new Transform());
    // ✅ Thêm plugin Export để dùng graph.toSVG
    graph.use(new Export());

    graphRef.current = graph;

    // ✅ Lưu vị trí ban đầu từ API
    mindmapNodes.forEach((node) => {
      if (node.positionX !== undefined && node.positionY !== undefined) {
        savedPositionsRef.current[node.nodeId] = {
          x: node.positionX,
          y: node.positionY,
        };
      }
    });

    graph.on('node:moved', ({ node }) => {
      if (process.env.NODE_ENV === 'development') {
        console.log('✅ node:moved', node.id, node.getPosition());
      }
    });
    graph.on("node:mousedown", ({ node }) => {
      if (process.env.NODE_ENV === 'development') {
        console.log("🟡 node.mousedown", node.id);
      }
    });
    graph.on("node:mouseup", ({ node }) => {
      if (process.env.NODE_ENV === 'development') {
        console.log("🟢 node.mouseup", node.id);
        console.log("🟢 node data:", node.getData());
        console.log("🟢 node position:", node.getPosition());
      }
    });

    // Debounce PATCH vị trí node khi thả chuột
    const patchPosition = debounce(async (node: Node) => {
      const { x, y } = node.getPosition();
      const nodeData = node.getData<MindmapNode>();
      const nodeId = nodeData?.nodeId;
      if (!nodeId) {
        console.error("❌ [patchPosition] No nodeId found in node data:", nodeData);
        return;
      }
      if (process.env.NODE_ENV === 'development') {
        console.log(`[PATCH] Saving position of ${nodeId} at (${x}, ${y})`);
      }
      try {
        await axiosInstance.patch(`/nodes/${nodeId}/position`, {
          positionX: x,
          positionY: y,
        });
        // 1. Update trực tiếp node trên graph (đã có)
        node.setPosition(x, y);
        // 2. Gọi onNodePositionUpdate để parent cập nhật state atoms (optimistic update)
        onNodePositionUpdate?.(nodeId, x, y);
        if (process.env.NODE_ENV === 'development') {
          console.log(`✅ [PATCH] Successfully updated position for ${nodeId}`);
        }
      } catch (error) {
        console.error("❌ [PATCH] Position update failed:", error);
      }
    }, 150);

    // Đăng ký sự kiện mouseup để lưu vị trí node
    graph.on("node:mouseup", ({ node }) => {
      patchPosition(node);
    });

    // ✅ Render layout - chỉ dùng vị trí từ backend
    const { nodes, edges } = renderNodesFromBackendPositions();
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
          node: node.getData<MindmapNode>(),
        });
      });
    }

    graph.on("node:click", ({ node }) => {
      const data = node.getData<MindmapNode>();
      setSelectedNodeId(data.nodeId);
      graph.getNodes().forEach((n) => {
        const stroke = n.id === data.nodeId ? "#FF8800" : "#999999";
        n.setAttrs({ body: { stroke } });
      });
      graph.zoomTo(1.2);
      setTimeout(() => graph.centerCell(node), 0);
      onNodeClick?.(data);
    });

    // Add hover tooltip functionality
    graph.on("node:mouseenter", ({ node, e }) => {
      const data = node.getData<MindmapNode>();
      const content = data.content || data.title || "No content available";
      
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
      const data = node.getData<MindmapNode>();
      setSelectedNodeForModal(data);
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
  }, [mindmapNodes, theme, readOnly, autoZoomToFit, renderNodesFromBackendPositions, onGraphReady, onNodeClick, onNodePositionUpdate, selectedNodeId]); 

  // Thêm effect để update background khi theme thay đổi
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.log('🎨 Theme changed to:', theme);
    }
    if (containerRef.current) {
      const newBackgroundColor = theme === "dark" ? "#10141d" : "#f9f9f9";
      if (process.env.NODE_ENV === 'development') {
        console.log('🎨 Setting background to:', newBackgroundColor);
      }

      // Thêm delay để đảm bảo SVG đã được render
      setTimeout(() => {
        // Tìm SVG element của graph và update background
        const svgElement = containerRef.current?.querySelector('svg');
        if (svgElement) {
          svgElement.style.backgroundColor = newBackgroundColor;
          if (process.env.NODE_ENV === 'development') {
            console.log('✅ Background updated successfully');
          }
        } else if (process.env.NODE_ENV === 'development') {
          console.log('❌ SVG element not found after delay');
        }
      }, 100);
    } else if (process.env.NODE_ENV === 'development') {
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
                    const isRootNode = !contextMenu.node.parentNodeId || contextMenu.node.parentNodeId === '';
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
                const nodeId = raw?.nodeId;
                const childNode: MindmapNode = {
                  nodeId: "",
                  title: "",
          
                  parentNodeId: nodeId,
                  noteId: raw.noteId,
                  childNodeIds: [],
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
                  setChangeParentNode(contextMenu.node!);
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
      {showChangeParent && changeParentNode && (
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
                nodes={mindmapNodes}
                currentNode={changeParentNode}
                onClose={() => setShowChangeParent(false)}
                onSuccess={() => {
                  // Refresh nodes to show updated positions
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
      {showContentModal && selectedNodeForModal && (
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
                {selectedNodeForModal.title}
              </h2>
              
              <div className="flex-1 overflow-y-auto">
                <div>
                  <h3 className="text-sm font-medium text-gray-600 mb-2">Content</h3>
                  <div className={`text-sm ${theme === 'dark' ? 'text-gray-200 bg-gray-800' : 'text-gray-800 bg-gray-50'} p-3 rounded-lg whitespace-pre-wrap`}>
                    {selectedNodeForModal.content || selectedNodeForModal.title || "No content available"}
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
                    onNodeEdit?.(selectedNodeForModal, 'edit');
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