"use client";

import { X, Lightbulb, Download } from "lucide-react";
import Lottie, { LottieComponentProps } from "lottie-react";
import { useState, useRef, useCallback, useEffect } from "react";
import axiosInstance from "@/API/axiosInstance";
import type { MindmapNode as MindmapNodeType } from "@/types/atom";
import { getCurrentUserId } from "@/utils/auth";
import { Graph } from "@antv/x6";
import NodeEditPanel from "./NodeEditPanel";
import MindmapCanvas from "../mindmap/MindmapCanvas";
import Notification from "@/components/common/Notification";
import ChangeParentDialog from "../mindmap/ChangeParentDialog";

// Mindmap Empty State component
function MindmapEmptyState() {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="text-center">
        <div className="text-[var(--foreground-secondary)] mb-4">
          <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 4m0 13V4m-6 3l6-3" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No Mindmap Created</h3>
        <p className="text-[var(--foreground-secondary)]">This note doesn&apos;t have a mindmap yet. Create one to visualize your knowledge structure.</p>
      </div>
    </div>
  )
}

const createMindmapNode = (data: Partial<MindmapNodeType> & { userId: string }) =>
  axiosInstance.post("/nodes", data);
const updateMindmapNode = (id: string, data: Partial<MindmapNodeType> & { userId: string }) =>
  axiosInstance.put(`/nodes/${id}`, data);
const deleteMindmapNode = (id: string) => axiosInstance.delete(`/nodes/${id}`);

interface MindmapModalProps {
  noteId: string;
  title: string;
  content?: string;
  onClose: () => void;
  mode: "create" | "view";
  readOnly?: boolean;
  onSwitchToViewMode?: () => void;
  showSuccessNotification?: boolean; 
}

type LottieData = LottieComponentProps["animationData"];

export default function MindmapModal({
  noteId,
  title,
  content,
  onClose,
  mode,
  readOnly = false,
  onSwitchToViewMode,
  showSuccessNotification = true,
}: MindmapModalProps) {
  console.log("🔁 RERENDER <MindmapModal>", { noteId, title, content: content?.substring(0, 50) + "..." });
  const [nodes, setNodes] = useState<MindmapNodeType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<MindmapNodeType | null>(null);
  const [editMode, setEditMode] = useState<"edit" | "create" | null>(null);
  const [, setIsProcessing] = useState(false);
  const graphRef = useRef<Graph | null>(null);
  const isFetchingRef = useRef(false);
  const [animationData, setAnimationData] = useState<LottieData | null>(null);
  const [notification, setNotification] = useState<{ title: string; message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTargetNode, setDeleteTargetNode] = useState<MindmapNodeType | null>(null);
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exportCrop, setExportCrop] = useState(true);
  const [showChangeParent, setShowChangeParent] = useState(false);
  const [changeParentNode] = useState<MindmapNodeType | null>(null);
  // const theme = useMindmapStore((state) => state.theme);
  // const orientation = useMindmapStore((state) => state.orientation);
  // const triggerZoomToFit = useMindmapStore((state) => state.triggerZoomToFit);
  // const setTriggerZoomToFit = useMindmapStore(
  //   (state) => state.setTriggerZoomToFit
  // );

  // Normalize API response to always return an array of nodes
  const normalizeNodesResponse = (apiResponse: { data?: { data?: { nodes?: MindmapNodeType[] } | MindmapNodeType[] } | MindmapNodeType[] | { nodes?: MindmapNodeType[], totalCount?: number } }): MindmapNodeType[] => {
    const root = apiResponse?.data ?? apiResponse;
    let data: MindmapNodeType[] = [];
    
    // Handle direct response structure: { nodes: [...], totalCount: 5 }
    if (root && typeof root === 'object' && 'nodes' in root && Array.isArray(root.nodes)) {
      data = root.nodes;
    }
    // Handle nested data structure: { data: { nodes: [...] } }
    else if (root && typeof root === 'object' && 'data' in root) {
      const dataField = root.data;
      if (dataField && typeof dataField === 'object' && 'nodes' in dataField && Array.isArray(dataField.nodes)) {
        data = dataField.nodes;
      } else if (Array.isArray(dataField)) {
        data = dataField;
      }
    } 
    // Handle direct array: [...]
    else if (Array.isArray(root)) {
      data = root;
    }

    console.log("🔍 [normalizeNodesResponse] Raw data before mapping:", data);

    // Backend now uses ParentNodeId/ChildNodeIds, no mapping needed
    const mappedData = data as MindmapNodeType[];

    console.log("🔍 [normalizeNodesResponse] Mapped data after mapping:", mappedData);
    return mappedData;
  };

  useEffect(() => {
    fetch("/animation-loading.json")
      .then((res) => res.json())
      .then((data: LottieData) => setAnimationData(data))
      .catch((error) => {
        console.error("❌ Failed to load animation:", error);
      });
  }, []);

  const fetchMindmapNodes = useCallback(async () => {
    try {
      const res = await axiosInstance.get(`/nodes?noteId=${noteId}`);
      console.log("🔍 [fetchMindmapNodes] API Response:", res.data);
      const data: MindmapNodeType[] = normalizeNodesResponse(res);
      console.log("🔍 [fetchMindmapNodes] Normalized data:", data);
      console.log("🔍 [fetchMindmapNodes] Node count:", data.length);
      console.log("🔍 [fetchMindmapNodes] Root nodes:", data.filter(n => !n.parentNodeId));
      console.log("🔍 [fetchMindmapNodes] Child nodes:", data.filter(n => n.parentNodeId));
      setNodes(data);
    } catch (error) {
      console.error("❌ [fetchMindmapNodes] Lỗi khi tải mindmap nodes:", error);
      setNotification({ title: 'Error', message: 'Failed to load mindmap data', type: 'error' });
      setTimeout(() => setNotification(null), 4000);
    } finally {
      setIsLoading(false);
    }
  }, [noteId]);

  const generateAndPollMindmap = useCallback(async () => {
    try {
      console.log("🚀 [generateAndPollMindmap] Starting mindmap generation for noteId:", noteId);
      await axiosInstance.post("/mindmaps/generate", { noteId });
      console.log("✅ [generateAndPollMindmap] Mindmap generation request sent successfully");
      setTimeout(() => setNotification(null), 4000);

      const pollInterval = 3000;
      const maxAttempts = 60;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        console.log(`🌀 Poll attempt ${attempt}`);
        const res = await axiosInstance.get(`/nodes?noteId=${noteId}`);
        console.log("🔍 API Response:", res.data);
        const data: MindmapNodeType[] = normalizeNodesResponse(res);
        console.log("🔍 [generateAndPollMindmap] Poll attempt", attempt, "data:", data);
        if (data && data.length > 0) {
          console.log("✅ [generateAndPollMindmap] Found", data.length, "nodes, stopping poll");
          setNodes(data);
          if (showSuccessNotification) {
            setNotification({ title: 'Success', message: 'Mindmap created successfully', type: 'success' });
            setTimeout(() => setNotification(null), 4000);
          }
          break;
        }
        await new Promise((r) => setTimeout(r, pollInterval));
      }

      // If we reach here, it means we didn't find any nodes after all attempts
      console.log("⚠️ [generateAndPollMindmap] No nodes found after", maxAttempts, "attempts");
    } catch (error) {
      console.error("❌ [generate] Lỗi khi tạo mindmap:", error);
      setNotification({ title: 'Error', message: 'Failed to generate mindmap', type: 'error' });
      setTimeout(() => setNotification(null), 4000);
    } finally {
      setIsLoading(false);
    }
  }, [noteId, showSuccessNotification]);

  useEffect(() => {
    console.log(
      "🚀 [MindmapModal] useEffect chạy với noteId:",
      noteId,
      "mode:",
      mode
    );
    if (!noteId || !mode || isFetchingRef.current) return;
    isFetchingRef.current = true;
    setIsLoading(true);

    if (mode === "create") {
      generateAndPollMindmap();
    } else {
      fetchMindmapNodes();
    }
  }, [noteId, mode, fetchMindmapNodes, generateAndPollMindmap]);

  const handleNodeClick = (node: MindmapNodeType | null) => {
    if (!node) {
      setSelectedNode(null);
    } else {
      setSelectedNode(node);
    }
  };

  const handleUpdateNode = async ({
    title,
    content,
  }: {
    title: string;
    content?: string;
  }) => {
    if (!selectedNode) return;
    setIsProcessing(true);
    try {
      const userId = getCurrentUserId();
      await updateMindmapNode(selectedNode.nodeId, {
        title,
        content: content || title, // Use provided content or fallback to title
        ParentNodeId: selectedNode.parentNodeId, // Backend now expects ParentNodeId
        userId,
        noteId,
      });
      await fetchMindmapNodes();
    } catch (error) {
      console.error("❌ Lỗi khi cập nhật node:", error);
    } finally {
      setEditMode(null);
      setIsProcessing(false);
    }
  };

  const handleCreateChildNode = async ({
    title,
    content,
  }: {
    title: string;
    content: string;
  }) => {
    let parentNodeId: string | null = null;
    let positionX: number | undefined = undefined;
    let positionY: number | undefined = undefined;

    if (selectedNode) {
      if (selectedNode.nodeId !== "") {
        parentNodeId = selectedNode.nodeId;
      } else if (selectedNode.parentNodeId) {
        parentNodeId = selectedNode.parentNodeId;
      }
      // Tính vị trí node con theo logic FeynmanAI: tầng hình tròn riêng biệt
      if (typeof selectedNode.positionX === 'number' && typeof selectedNode.positionY === 'number' && parentNodeId) {
        const siblings = nodes.filter(n => n.parentNodeId === parentNodeId);
        const siblingCount = siblings.length;

        // Improved logic: more flexible positioning
        const baseRadius = 250; // Increased base distance

        // Calculate optimal angle and distance
        let angle: number;
        let distance: number;

        if (siblingCount === 0) {
          // First child: place directly below parent
          angle = Math.PI / 2; // 90 degrees (down)
          distance = baseRadius;
        } else {
          // Distribute children in a circle around parent
          const angleStep = (2 * Math.PI) / Math.max(siblingCount + 1, 8); // More spacing
          angle = angleStep * (siblingCount + 1); // +1 to avoid overlap with existing siblings

          // Dynamic distance based on number of siblings
          const distanceMultiplier = Math.min(1.2 + (siblingCount * 0.1), 2.0); // Scale distance with siblings
          distance = baseRadius * distanceMultiplier;
        }

        // Calculate initial position
        positionX = selectedNode.positionX + Math.cos(angle) * distance;
        positionY = selectedNode.positionY + Math.sin(angle) * distance;

        // Check for potential overlaps and adjust if needed
        const nodeSize = 80; // Approximate node size
        const safetyMargin = 20; // Extra margin

        for (let attempt = 0; attempt < 8; attempt++) { // Increased attempts
          let hasOverlap = false;

          // Check overlap with parent
          const distanceToParent = Math.sqrt(
            Math.pow(positionX - selectedNode.positionX, 2) +
            Math.pow(positionY - selectedNode.positionY, 2)
          );

          if (distanceToParent < (nodeSize + safetyMargin)) {
            hasOverlap = true;
          }

          // Check overlap with ALL existing nodes (not just siblings)
          for (const existingNode of nodes) {
            if (typeof existingNode.positionX === 'number' && typeof existingNode.positionY === 'number') {
              const distanceToExisting = Math.sqrt(
                Math.pow(positionX - existingNode.positionX, 2) +
                Math.pow(positionY - existingNode.positionY, 2)
              );

              // Require more distance between nodes
              const minDistance = nodeSize * 1.5 + safetyMargin;
              if (distanceToExisting < minDistance) {
                hasOverlap = true;
                break;
              }
            }
          }

          if (!hasOverlap) {
            break; // No overlap found, use this position
          }

          // Progressive adjustment: try different angles and distances
          const adjustmentAngle = angle + (Math.PI / 6) * (attempt + 1); // Smaller angle steps
          const adjustmentDistance = distance + (30 * (attempt + 1)); // Smaller distance increments
          positionX = selectedNode.positionX + Math.cos(adjustmentAngle) * adjustmentDistance;
          positionY = selectedNode.positionY + Math.sin(adjustmentAngle) * adjustmentDistance;
        }
      }
    }

    // Kiểm tra không cho tạo thêm root nếu đã có
    if (!parentNodeId) {
      const existingRoot = nodes.find(
        (n) => n.parentNodeId === "" || n.parentNodeId === null
      );
      console.log(" Root check:", existingRoot);
      if (existingRoot) {
        console.error("Mindmap chỉ được phép có 1 node gốc.");
        return;
      }
    }

    setIsProcessing(true);
    try {
      console.log('DEBUG positionX:', positionX, 'positionY:', positionY);
      const userId = getCurrentUserId();
                          const payload = {
        title,
        content: content, // Use the provided content
        ParentNodeId: parentNodeId ?? undefined, // Backend now expects ParentNodeId
        noteId,
        userId,
        positionX,
        positionY,
      };
      console.log("📤 Payload gửi createAtom:", payload);

      await createMindmapNode(payload);

      const res = await axiosInstance.get(`/nodes?noteId=${noteId}`);
      const updatedNodes: MindmapNodeType[] = normalizeNodesResponse(res);
      setNodes(updatedNodes);
      setSelectedNode(null);
      setEditMode(null);
    } catch {
      setNotification({ title: 'Error', message: 'Failed to create node. Please fill all fields and try again.', type: 'error' });
      setTimeout(() => setNotification(null), 4000);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteNode = async () => {
    if (!deleteTargetNode) return;
    setShowDeleteConfirm(false);
    setDeleteTargetNode(null);
    setIsProcessing(true);

    // Optimistic update: remove node from nodes immediately
    setNodes(prevNodes => prevNodes.filter(node => node.nodeId !== deleteTargetNode.nodeId));

    try {
      await deleteMindmapNode(deleteTargetNode.nodeId);
      await fetchMindmapNodes();
      // Only clear selectedNode if it matches the deleted node
      setSelectedNode((prev) => (prev && prev.nodeId === deleteTargetNode.nodeId ? null : prev));
    } catch {
      setNotification({ title: 'Error', message: 'Failed to delete node', type: 'error' });
      setTimeout(() => setNotification(null), 2000);
    } finally {
      setEditMode(null);
      setIsProcessing(false);
    }
  };

  // Optimistic update vị trí node trong FE khi kéo node
  const handleNodePositionUpdate = (nodeId: string, x: number, y: number) => {
    setNodes(prevNodes =>
      prevNodes.map(node =>
        node.nodeId === nodeId
          ? { ...node, positionX: x, positionY: y }
          : node
      )
    );
  };

  const toggleTheme = () => {
    console.log('🔦 Toggle theme clicked, current isDarkTheme:', isDarkTheme);
    setIsDarkTheme(!isDarkTheme);
    console.log('🔦 New isDarkTheme will be:', !isDarkTheme);
  };

  // Debug theme changes
  useEffect(() => {
    console.log('🎨 Theme state changed to:', isDarkTheme ? "dark" : "light");
  }, [isDarkTheme]);

  const handleExportImage = () => {
    const graph = graphRef.current;
    if (!graph) {
      setNotification({ title: 'Error', message: 'Mindmap not found.', type: 'error' });
      setTimeout(() => setNotification(null), 2000);
      return;
    }

    try {
      const fileName = `${title.replace(/[^a-zA-Z0-9-_]/g, '_')}-mindmap.png`;

      if (exportCrop) {
        // Export với crop (như cũ)
        graph.exportPNG(fileName.replace('.png', ''));
      } else {
        // Export với padding bằng cách tạm thời thêm background node
        exportWithRealPadding(graph, fileName);
      }

      setShowExportModal(false);
      setNotification({ title: 'Success', message: 'Mindmap exported successfully!', type: 'success' });
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      setNotification({ title: 'Error', message: 'Export failed.', type: 'error' });
      setTimeout(() => setNotification(null), 2000);
      console.error(err);
    }
  };

  // Export với padding thực sự
  const exportWithRealPadding = (graph: Graph, fileName: string) => {
    console.log('🎨 Starting export with padding...');

    // Lấy bounds của tất cả nodes hiện tại
    const nodes = graph.getNodes();
    if (nodes.length === 0) {
      console.log('❌ No nodes found, using default export');
      graph.exportPNG(fileName.replace('.png', ''));
      return;
    }

    // Tính toán bounds
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    nodes.forEach(node => {
      const position = node.getPosition();
      const size = node.getSize();
      minX = Math.min(minX, position.x);
      minY = Math.min(minY, position.y);
      maxX = Math.max(maxX, position.x + size.width);
      maxY = Math.max(maxY, position.y + size.height);
    });

    console.log('📐 Calculated bounds:', { minX, minY, maxX, maxY });

    // Thử cách 1: Sử dụng exportPNG với custom bounds
    try {
      const padding = 150;
      const width = maxX - minX + (padding * 2);
      const height = maxY - minY + (padding * 2);

      console.log('🎨 Trying exportPNG with custom bounds:', { width, height });

      // Export với custom bounds - thêm padding cho cả 4 phía
      graph.exportPNG(fileName.replace('.png', ''), {
        width: width,
        height: height,
        backgroundColor: isDarkTheme ? '#10141d' : '#f9f9f9',
        // Thêm padding cho cả 4 phía
        padding: {
          top: padding,
          bottom: padding,
          left: padding,
          right: padding
        }
      });

      console.log('✅ Export with custom bounds successful');
      return;
    } catch (error) {
      console.log('❌ Custom bounds export failed, trying padding node method:', error);
    }

    // Cách 2: Thêm padding node
    const padding = 150;
    const paddingNodeId = 'temp-padding-node';

    console.log('🎨 Creating padding node with size:', {
      width: maxX - minX + (padding * 2),
      height: maxY - minY + (padding * 2)
    });

    // Tạo background node lớn để tạo padding cho cả 4 phía
    graph.addNode({
      id: paddingNodeId,
      x: minX - padding,
      y: minY - padding,
      width: maxX - minX + (padding * 2),
      height: maxY - minY + (padding * 2),
      shape: 'rect',
      attrs: {
        body: {
          fill: isDarkTheme ? '#10141d' : '#f9f9f9',
          stroke: 'none',
          opacity: 0.01, // Gần như trong suốt
        },
        label: {
          text: '',
        },
      },
      zIndex: -1, // Đặt ở dưới cùng
    });

    console.log('✅ Padding node created, exporting...');

    // Export với background node
    graph.exportPNG(fileName.replace('.png', ''));

    // Xóa background node
    graph.removeNode(paddingNodeId);
    console.log('✅ Padding node removed, export complete');
  };

  // Control export modal animation
  useEffect(() => {
    if (showExportModal) {
      setExportModalVisible(true);
    } else {
      const timer = setTimeout(() => {
        setExportModalVisible(false);
      }, 300); // Match transition duration
      return () => clearTimeout(timer);
    }
  }, [showExportModal]);

  // Handle escape key for export modal
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showExportModal) {
        setShowExportModal(false);
      }
    };

    if (showExportModal) {
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showExportModal]);

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-[95vw] max-w-7xl h-[90vh] bg-white rounded-xl shadow-2xl overflow-hidden">
        {/* Header with buttons and title */}
        <div className="absolute top-4 left-0 right-0 z-10 flex items-center justify-between px-6">
          {/* Title */}
          <div className={`text-xl font-semibold transition-colors duration-300 ${isDarkTheme ? 'text-white' : 'text-gray-800'
            }`}>
            🗺️ {title}
          </div>

          {/* Action buttons - only show when mindmap exists */}
          {nodes.length > 0 && (
            <div className="flex items-center gap-3">
              {/* View Mode button - only show when onSwitchToViewMode is provided */}
              {onSwitchToViewMode && (
                <button
                  onClick={onSwitchToViewMode}
                  className={`p-2 rounded-lg transition-colors ${isDarkTheme
                      ? 'text-green-400 hover:text-green-300 hover:bg-gray-800'
                      : 'text-gray-600 hover:text-green-600 hover:bg-gray-100'
                    }`}
                  title="Switch to view mode"
                >
                  <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </button>
              )}

              {/* Export button */}
              <button
                onClick={() => setShowExportModal(true)}
                className={`p-2 rounded-lg transition-colors ${isDarkTheme
                    ? 'text-blue-400 hover:text-blue-300 hover:bg-gray-800'
                    : 'text-gray-600 hover:text-blue-600 hover:bg-gray-100'
                  }`}
                title="Export mindmap"
              >
                <Download size={20} />
              </button>

              {/* Theme toggle button */}
              <button
                onClick={toggleTheme}
                className={`p-2 rounded-lg transition-colors ${isDarkTheme
                    ? 'text-yellow-400 hover:text-yellow-300 hover:bg-gray-800'
                    : 'text-gray-600 hover:text-yellow-600 hover:bg-gray-100'
                  }`}
                title={isDarkTheme ? "Switch to light theme" : "Switch to dark theme"}
              >
                <Lightbulb size={20} />
              </button>

              {/* Close button */}
              <button
                onClick={onClose}
                className={`p-2 rounded-lg transition-colors ${isDarkTheme
                    ? 'text-gray-300 hover:text-white hover:bg-gray-800'
                    : 'text-gray-600 hover:text-black hover:bg-gray-100'
                  }`}
                title="Close"
              >
                <X size={20} />
              </button>
            </div>
          )}

          {/* Close button only when no mindmap */}
          {nodes.length === 0 && (
            <button
              onClick={onClose}
              className="p-2 rounded-lg transition-colors text-gray-600 hover:text-black hover:bg-gray-100"
              title="Close"
            >
              <X size={20} />
            </button>
          )}
        </div>
        {isLoading ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-center text-gray-500">
            {animationData ? (
              <Lottie
                animationData={animationData}
                loop
                autoplay
                style={{ height: 180 }}
              />
            ) : (
              <div className="text-5xl animate-pulse">🗺️</div>
            )}
            <p className="mt-4 text-base">
              Generating mindmap from your note...
            </p>
            <p className="text-sm text-gray-400">
              This process may take 1-2 minutes
            </p>
          </div>
        ) : nodes.length === 0 ? (
          <MindmapEmptyState />

        ) : (
          <div className="w-full h-full">
            <MindmapCanvas
              mindmapNodes={nodes}
              theme={isDarkTheme ? "dark" : "light"}
              readOnly={readOnly}
              onNodeEdit={readOnly ? undefined : (node, mode) => {
                if (mode === 'edit' || mode === 'create') {
                  setSelectedNode(node);
                  setEditMode(mode);
                } else if (mode === 'delete') {
                  setDeleteTargetNode(node);
                  setShowDeleteConfirm(true);
                }
              }}
              onNodeClick={readOnly ? undefined : handleNodeClick}
              onGraphReady={(graph) => {
                graphRef.current = graph;
              }}
              onNodeUpdated={fetchMindmapNodes}
              onNodePositionUpdate={handleNodePositionUpdate}
            />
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

        {/* Only show NodeEditPanel if not readOnly */}
        {!readOnly && selectedNode && editMode && (
          <NodeEditPanel
            node={selectedNode}
            mode={editMode}
            onSave={editMode === "edit" ? handleUpdateNode : handleCreateChildNode}
            onCancel={() => setEditMode(null)}
            graph={graphRef.current || undefined}
          />
        )}
        {showDeleteConfirm && deleteTargetNode && (
          <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/30">
            <div className="bg-white rounded-xl shadow-2xl p-6 relative min-w-[340px] border border-black flex flex-col items-center">
              <button
                className="absolute top-3 right-3 p-2 rounded-full hover:bg-[var(--accent)] transition-colors"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeleteTargetNode(null);
                }}
                aria-label="Close"
              >
                <X size={18} />
              </button>
              <h2 className="text-lg font-semibold text-center text-[var(--foreground)] mb-4">Delete Node</h2>
              <p className="mb-6 text-center">Are you sure you want to delete the node <span className="font-bold">{deleteTargetNode.title}</span>?</p>
              <div className="flex gap-4">
                <button
                  className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 font-semibold shadow-md"
                  onClick={handleDeleteNode}
                >
                  Delete
                </button>
                <button
                  className="bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300 font-semibold shadow-md"
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setDeleteTargetNode(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Export Modal */}
        {exportModalVisible && (
          <div
            className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/30"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowExportModal(false);
              }
            }}
          >
            <div className={`bg-white rounded-b-xl shadow-2xl p-6 relative min-w-[400px] border border-gray-200 transform transition-all duration-300 ease-out ${showExportModal ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
              }`}>
              <button
                className="absolute top-3 right-3 p-2 rounded-full hover:bg-gray-100 transition-colors"
                onClick={() => setShowExportModal(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-2 mb-4">
                  <h2 className="text-lg font-semibold text-center text-[var(--foreground)]">Export Mindmap</h2>
                </div>
                <div className="w-full space-y-4">
                  <div className="flex gap-2 items-center">
                    <Download size={18} className="text-[var(--primary)]" />
                    <label className="text-[var(--foreground)] font-medium">Format: <b>PNG</b></label>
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
                      Mindmap only (no space around mindmap)
                    </label>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={handleExportImage}
                      className="bg-[#FFA500] text-white px-4 py-2 rounded-lg hover:bg-[#FF8800] active:scale-95 transition-all flex items-center justify-center gap-2 font-semibold shadow-md flex-1"
                      type="button"
                    >
                      <Download size={16} />
                      Export
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        {/* Toolbar and export features would also be hidden if readOnly */}

        {/* Change Parent Dialog */}
        {showChangeParent && changeParentNode && (
          <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/30">
            <ChangeParentDialog
              nodes={nodes}
              currentNode={changeParentNode}
              onClose={() => setShowChangeParent(false)}
              onSuccess={() => {
                // Refresh nodes to show updated positions
                fetchMindmapNodes();
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
