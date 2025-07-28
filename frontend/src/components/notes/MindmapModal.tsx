"use client";

import { X, Lightbulb, Download } from "lucide-react";
import Lottie, { LottieComponentProps } from "lottie-react";
import { useState, useRef, useCallback, useEffect } from "react";
import axiosInstance from "@/API/axiosInstance";
import type { Atom } from "@/types/atom";
import { getCurrentUserId } from "@/utils/auth";
import { Graph } from "@antv/x6";
import NodeEditPanel from "./NodeEditPanel";
import MindmapCanvas from "../mindmap/MindmapCanvas";
import Notification from "@/components/common/Notification";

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

const createAtom = (data: Partial<Atom> & { userId: string }) =>
  axiosInstance.post("/atoms", data);
const updateAtom = (id: string, data: Partial<Atom> & { userId: string }) =>
  axiosInstance.put(`/atoms/${id}`, data);
const deleteAtom = (id: string) => axiosInstance.delete(`/atoms/${id}`);

interface MindmapModalProps {
  noteId: string;
  title: string;
  content: string;
  onClose: () => void;
  mode: "create" | "view";
  readOnly?: boolean;
}

type LottieData = LottieComponentProps["animationData"];

export default function MindmapModal({
  noteId,
  title,
  onClose,
  mode,
  readOnly = false,
}: MindmapModalProps) {
  console.log("🔁 RERENDER <MindmapModal>");
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<Atom | null>(null);
  const [editMode, setEditMode] = useState<"edit" | "create" | null>(null);
  const [, setIsProcessing] = useState(false);
  const graphRef = useRef<Graph | null>(null);
  const isFetchingRef = useRef(false);
  const [animationData, setAnimationData] = useState<LottieData | null>(null);
  const [notification, setNotification] = useState<{ title: string; message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTargetNode, setDeleteTargetNode] = useState<Atom | null>(null);
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exportCrop, setExportCrop] = useState(true);
  // const theme = useMindmapStore((state) => state.theme);
  // const orientation = useMindmapStore((state) => state.orientation);
  // const triggerZoomToFit = useMindmapStore((state) => state.triggerZoomToFit);
  // const setTriggerZoomToFit = useMindmapStore(
  //   (state) => state.setTriggerZoomToFit
  // );

  useEffect(() => {
    fetch("/animation-loading.json")
      .then((res) => res.json())
      .then((data: LottieData) => setAnimationData(data))
      .catch((error) => {
        console.error("❌ Failed to load animation:", error);
      });
  }, []);

  const fetchAtoms = useCallback(async () => {
    try {
      const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
      const data: Atom[] = res.data.data.atoms;
      setAtoms(data);
    } catch (error) {
      console.error("❌ [fetchAtoms] Lỗi khi tải atoms:", error);
      setNotification({ title: 'Error', message: 'Failed to load mindmap data', type: 'error' });
      setTimeout(() => setNotification(null), 4000);
    } finally {
      setIsLoading(false);
    }
  }, [noteId]);

  const generateAndPollMindmap = useCallback(async () => {
    try {
      await axiosInstance.post("/mindmaps/generate", { noteId });
      setNotification({ title: 'Generating mindmap...', message: '', type: 'info' });
      setTimeout(() => setNotification(null), 4000);

      const pollInterval = 3000;
      const maxAttempts = 60;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        console.log(`🌀 Poll attempt ${attempt}`);
        const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
        const data: Atom[] = res.data.data.atoms;
        if (data && data.length > 0) {
          setAtoms(data);
          setNotification({ title: 'Success', message: 'Mindmap created successfully', type: 'success' });
          setTimeout(() => setNotification(null), 4000);
          break;
        }
        await new Promise((r) => setTimeout(r, pollInterval));
      }
    } catch (error) {
      console.error("❌ [generate] Lỗi khi tạo mindmap:", error);
      setNotification({ title: 'Error', message: 'Failed to generate mindmap', type: 'error' });
      setTimeout(() => setNotification(null), 4000);
    } finally {
      setIsLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    if (!noteId || !mode || isFetchingRef.current) return;
    isFetchingRef.current = true;
    setIsLoading(true);

    if (mode === "create") {
      generateAndPollMindmap();
    } else {
      fetchAtoms();
    }
  }, [noteId, mode, fetchAtoms, generateAndPollMindmap]);


  useEffect(() => {
    console.log(
      "🚀 [MindmapModal] useEffect chạy với noteId:",
      noteId,
      "mode:",
      mode
    );
    if (!noteId || !mode) {
      return;
    }
    if (isFetchingRef.current) {
      return;
    }
    isFetchingRef.current = true;
    setIsLoading(true);

    if (mode === "create") {
      generateAndPollMindmap();
    } else {
      fetchAtoms();
    }
  }, [noteId, mode, fetchAtoms, generateAndPollMindmap]);

  const handleNodeClick = (node: Atom | null) => {
    if (!node) {
      setSelectedNode(null);
    } else {
      setSelectedNode(node);
    }
  };

  const handleUpdateNode = async ({
    title,
    description,
  }: {
    title: string;
    description: string;
  }) => {
    if (!selectedNode) return;
    setIsProcessing(true);
    try {
      const userId = getCurrentUserId();
      await updateAtom(selectedNode.atomId, {
        title,
        content: description,
        userId,
        noteId,
      });
      await fetchAtoms();
    } catch (error) {
      console.error("❌ Lỗi khi cập nhật node:", error);
    } finally {
      setEditMode(null);
      setIsProcessing(false);
    }
  };

  const handleCreateChildNode = async ({
    title,
    description,
  }: {
    title: string;
    description: string;
  }) => {
    let parentAtomId: string | null = null;
    let positionX: number | undefined = undefined;
    let positionY: number | undefined = undefined;

    if (selectedNode) {
      if (selectedNode.atomId !== "") {
        parentAtomId = selectedNode.atomId;
      } else if (selectedNode.parentAtomId) {
        parentAtomId = selectedNode.parentAtomId;
      }
      // Tính vị trí node con theo logic FeynmanAI: tầng hình tròn riêng biệt
      if (typeof selectedNode.positionX === 'number' && typeof selectedNode.positionY === 'number' && parentAtomId) {
        const siblings = atoms.filter(a => a.parentAtomId === parentAtomId);
        const siblingCount = siblings.length;
        
        // Logic FeynmanAI: mỗi tầng có vòng tròn riêng với khoảng cách 200px
        const baseRadius = 200; // Khoảng cách giữa các tầng
        const level = 1; // Node con luôn ở tầng 1 so với node cha
        
        // Tính góc cho node con trong sector của node cha
        const angleStep = (2 * Math.PI) / Math.max(siblingCount + 1, 6); // Chia đều 360 độ
        const angle = angleStep * siblingCount; // Góc của node mới
        
        // Tính vị trí dựa trên vị trí node cha
        const radius = baseRadius * level;
        positionX = selectedNode.positionX + Math.cos(angle) * radius;
        positionY = selectedNode.positionY + Math.sin(angle) * radius;
      }
    }

    // Kiểm tra không cho tạo thêm root nếu đã có
    if (!parentAtomId) {
      const existingRoot = atoms.find(
        (a) => a.parentAtomId === "" || a.parentAtomId === null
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
        content: description,
        parentAtomId,
        noteId,
        userId,
        positionX,
        positionY,
      };
      console.log("📤 Payload gửi createAtom:", payload);

      await createAtom(payload);

      const res = await axiosInstance.get(`/atoms?noteId=${noteId}`);
      const updatedAtoms: Atom[] = res.data.data.atoms;
      setAtoms(updatedAtoms);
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

    // Optimistic update: remove node from atoms immediately
    setAtoms(prevAtoms => prevAtoms.filter(atom => atom.atomId !== deleteTargetNode.atomId));
    
    try {
      await deleteAtom(deleteTargetNode.atomId);
      await fetchAtoms();
      // Only clear selectedNode if it matches the deleted node
      setSelectedNode((prev) => (prev && prev.atomId === deleteTargetNode.atomId ? null : prev));
    } catch {
      setNotification({ title: 'Error', message: 'Failed to delete node', type: 'error' });
      setTimeout(() => setNotification(null), 2000);
    } finally {
      setEditMode(null);
      setIsProcessing(false);
    }
  };

  // Optimistic update vị trí node trong FE khi kéo node
  const handleNodePositionUpdate = (atomId: string, x: number, y: number) => {
    setAtoms(prevAtoms =>
      prevAtoms.map(atom =>
        atom.atomId === atomId
          ? { ...atom, positionX: x, positionY: y }
          : atom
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
      
      // Export với custom bounds
      graph.exportPNG(fileName.replace('.png', ''), {
        width: width,
        height: height,
        backgroundColor: isDarkTheme ? '#10141d' : '#f9f9f9'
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
    
    // Tạo background node lớn để tạo padding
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
          <div className={`text-xl font-semibold transition-colors duration-300 ${
            isDarkTheme ? 'text-white' : 'text-gray-800'
          }`}>
            🗺️ {title}
          </div>
          
          {/* Action buttons - only show when mindmap exists */}
          {atoms.length > 0 && (
            <div className="flex items-center gap-3">
              {/* Export button */}
              <button
                onClick={() => setShowExportModal(true)}
                className={`p-2 rounded-lg transition-colors ${
                  isDarkTheme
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
                className={`p-2 rounded-lg transition-colors ${
                  isDarkTheme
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
                className={`p-2 rounded-lg transition-colors ${
                  isDarkTheme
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
          {atoms.length === 0 && (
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
        ) : atoms.length === 0 ? (
          <MindmapEmptyState />

        ) : (
          <div className="w-full h-full">
            <MindmapCanvas
              atoms={atoms}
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
              onNodeUpdated={fetchAtoms}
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
            <div className={`bg-white rounded-b-xl shadow-2xl p-6 relative min-w-[400px] border border-gray-200 transform transition-all duration-300 ease-out ${
              showExportModal ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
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
                      Crop tightly (no padding around mindmap)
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
      </div>
    </div>
  );
}
