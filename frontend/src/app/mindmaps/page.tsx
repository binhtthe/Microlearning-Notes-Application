"use client";

import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { API_URL } from "@/API/URIB";
import { ChevronLeft, ChevronRight, Network } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import Notification from "@/components/common/Notification";
import { UINotificationData } from "@/types/notification";
import Link from "next/link";
import dynamic from "next/dynamic";

const MindmapThumbnail = dynamic(() => import("@/components/mindmap/MindmapThumbnail"), { ssr: false });
const MindmapModal = dynamic(() => import("@/components/notes/MindmapModal"), { ssr: false });

interface ApiMindmap {
  noteId: string;
  noteTitle: string;
  hasMindmap: boolean;
  createdAt: string;
}

interface Mindmap {
  id: string;
  noteId: string;
  noteTitle: string;
  hasMindmap: boolean;
  createdAt: string;
}

function MindmapsHeader({ totalMindmaps }: { totalMindmaps: number }) {
  return (
    <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10">
      <div className="px-6 py-2">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">All Mindmaps</h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              {totalMindmaps} mindmap{totalMindmaps !== 1 ? "s" : ""} in your knowledge base
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}

function MindmapsEmptyState() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-center">
        <div className="text-[var(--foreground-secondary)] mb-4">
          <Network className="w-12 h-12 mx-auto" />
        </div>
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No Mindmaps Found</h3>
        <p className="text-[var(--foreground-secondary)]">Generate mindmaps for your notes to visualize your knowledge.</p>
      </div>
    </div>
  );
}

export default function MindmapsListPage() {
  const [mindmaps, setMindmaps] = useState<Mindmap[]>([]);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<UINotificationData | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [mindmapsPerPage] = useState(4);
  const [activeModal, setActiveModal] = useState<{ noteId: string; noteTitle: string } | null>(null);

  const fetchMindmaps = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setNotification({ title: "Error", message: "No token found", type: "error" });
        return;
      }
      let userId = "";
      try {
        const tokenPayload = JSON.parse(atob(token.split(".")[1]));
        userId = tokenPayload.userId || tokenPayload.sub || "";
      } catch {
        userId = token;
      }
      if (!userId) {
        setNotification({ title: "Error", message: "No userId found in token", type: "error" });
        return;
      }
      // Call backend API to get mindmaps for user
      const res = await axios.post(`${API_URL}/mindmaps/by-user`, {
        userId: userId
      }, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const data = res.data?.data || [];
      if (!Array.isArray(data)) {
        setNotification({ title: "Error", message: "Unexpected response format", type: "error" });
        return;
      }
      const mapped: Mindmap[] = data.map((item: ApiMindmap) => ({
        id: item.noteId,
        noteId: item.noteId,
        noteTitle: item.noteTitle,
        hasMindmap: item.hasMindmap,
        createdAt: item.createdAt,
      }));
      const onlyWithMindmap = mapped.filter(m => m.hasMindmap);
      setMindmaps(onlyWithMindmap);
      setCurrentPage(1);
    } catch {
      setNotification({ title: "Error", message: "Failed to fetch mindmaps", type: "error" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMindmaps();
  }, [fetchMindmaps]);

  // Ensure current page is valid when mindmaps change
  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(mindmaps.length / mindmapsPerPage));
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [mindmaps, mindmapsPerPage, currentPage]);

  const totalMindmaps = mindmaps.length;
  const totalPages = Math.ceil(totalMindmaps / mindmapsPerPage) || 0;
  const startIndex = (currentPage - 1) * mindmapsPerPage;
  const endIndex = startIndex + mindmapsPerPage;
  const currentMindmaps = mindmaps.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
  };

  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
      <Sidebar sidebarCollapsed={sidebarCollapsed} setSidebarCollapsed={setSidebarCollapsed} />
      <main className={`${sidebarCollapsed ? "ml-20" : "ml-64"} bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden transition-all duration-300 ease-in-out`}>
        <MindmapsHeader totalMindmaps={mindmaps.length} />
        <div className="flex-1 overflow-hidden p-3">
          <div className="max-w-7xl mx-auto h-full flex flex-col">
            <div className="flex-1 min-h-0 flex flex-col">
              {loading && (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
                    <p className="text-[var(--foreground-secondary)]">Loading your mindmaps...</p>
                  </div>
                </div>
              )}
              {!loading && mindmaps.length === 0 && <MindmapsEmptyState />}
              {!loading && mindmaps.length > 0 && (
                <div className={currentMindmaps.length <= 2 ? 'flex-1' : ''}>
                  <div
                    className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-3 ${
                      currentMindmaps.length <= 2 ? 'h-full' : ''
                    }`}
                    style={{
                      gridTemplateRows: currentMindmaps.length <= 2 ? '1fr' : 'auto'
                    }}
                  >
                    {currentMindmaps.map((mindmap) => (
                      <div key={mindmap.id || mindmap.noteId} className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 shadow-md flex flex-col justify-between min-h-[34vh]">
                        <div className="mb-4">
                          <h2 className="text-lg font-semibold text-[var(--foreground)] mb-2 truncate">{mindmap.noteTitle}</h2>
                          {mindmap.hasMindmap ? (
                            <button
                              type="button"
                              onClick={() => setActiveModal({ noteId: mindmap.noteId, noteTitle: mindmap.noteTitle })}
                              className="w-full text-left"
                            >
                              <div
                                className="mb-3 rounded-lg overflow-hidden border border-[var(--border)] transition-all duration-150 cursor-pointer hover:border-[var(--primary)] hover:ring-2 hover:ring-[var(--primary)]"
                              >
                                <MindmapThumbnail noteId={mindmap.noteId} height="24vh" />
                              </div>
                            </button>
                          ) : (
                            <Link href={`/notes/${mindmap.noteId}?openMindmap=true`} className="block mt-2 text-orange-600 hover:underline font-medium">
                              Click here to generate mindmap
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Pagination Controls */}
            {!loading && mindmaps.length > 0 && (
              <div className="flex items-center justify-between mt-2.5 flex-shrink-0">
                {/* Pagination Info */}
                <div className="text-sm text-[var(--foreground-secondary)]">
                  Showing {mindmaps.length === 0 ? 0 : startIndex + 1}-{Math.min(endIndex, totalMindmaps)} of {totalMindmaps} mindmaps
                </div>
                {/* Pagination Controls */}
                <div className="flex items-center space-x-2">
                  {/* Previous Button */}
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1 || totalPages === 0}
                    className={`p-2 rounded-md border border-[var(--border)] transition-colors ${
                      currentPage === 1 || totalPages === 0
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {/* Page Numbers */}
                  {(() => {
                    const pages: number[] = [];
                    const maxVisiblePages = 3;
                    if (totalPages <= maxVisiblePages) {
                      for (let i = 1; i <= totalPages; i++) pages.push(i);
                    } else {
                      if (currentPage <= 2) {
                        pages.push(1, 2, 3);
                      } else if (currentPage >= totalPages - 1) {
                        pages.push(totalPages - 2, totalPages - 1, totalPages);
                      } else {
                        pages.push(currentPage - 1, currentPage, currentPage + 1);
                      }
                    }
                    return pages.map((pageNum) => (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`px-3 py-1 text-sm rounded-md border border-[var(--border)] transition-colors ${
                          currentPage === pageNum
                            ? 'bg-[var(--primary)] text-white'
                            : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)]'
                        }`}
                      >
                        {pageNum}
                      </button>
                    ));
                  })()}
                  {/* Next Button */}
                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages || totalPages === 0}
                    className={`p-2 rounded-md border border-[var(--border)] transition-colors ${
                      currentPage === totalPages || totalPages === 0
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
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
          </div>
        </div>
      </main>
      {activeModal && (
        <MindmapModal
          noteId={activeModal.noteId}
          title={activeModal.noteTitle}
          content={""}
          onClose={() => setActiveModal(null)}
          mode="create"
          readOnly={false}
          showSuccessNotification={false}
        />
      )}
    </div>
  );
}