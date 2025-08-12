"use client";

import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { API_URL } from "@/API/URIB";
import { ChevronLeft, ChevronRight, Network, Search, Plus, Filter, Calendar } from "lucide-react";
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

// Utility function to format relative time
const formatRelativeTime = (dateString: string): string => {
  const now = new Date();
  const date = new Date(dateString);
  const diffInMs = now.getTime() - date.getTime();
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  if (diffInDays > 0) {
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  } else if (diffInHours > 0) {
    return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
  } else if (diffInMinutes > 0) {
    return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
  } else {
    return 'Just now';
  }
};

function MindmapsHeader({ 
  totalMindmaps, 
  searchQuery, 
  onSearchChange, 
  onFilterChange 
}: { 
  totalMindmaps: number;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onFilterChange: (filter: string) => void;
}) {
  return (
    <header className="bg-gradient-to-r from-[var(--background)] to-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10">
      <div className="px-6 py-6">
        {/* Main Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
              <Network className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-[var(--foreground)] to-[var(--foreground-secondary)] bg-clip-text text-transparent">
                Mindmaps
              </h1>
              <p className="text-sm text-[var(--foreground-secondary)] mt-1">
                {totalMindmaps} mindmap{totalMindmaps !== 1 ? "s" : ""} in your knowledge base
              </p>
            </div>
          </div>
          
          {/* Action Button */}
          <Link 
            href="/notes/create" 
            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg font-medium flex items-center space-x-2 transition-all duration-200 hover:scale-105 hover:shadow-lg"
          >
            <Plus className="h-4 w-4" />
            <span>Create Note</span>
          </Link>
        </div>

        {/* Search and Filter Bar */}
        <div className="flex items-center space-x-4">
                     {/* Search Input */}
           <div className="flex-1 relative">
             <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--foreground-secondary)]" />
             <input
               type="text"
               placeholder="Search mindmaps by title..."
               value={searchQuery}
               onChange={(e) => onSearchChange(e.target.value)}
               className="w-full pl-10 pr-4 py-3 bg-[var(--card)] border border-[var(--border)] rounded-lg transition-all duration-200 placeholder-[var(--foreground-secondary)]"
             />
           </div>

           {/* Filter Dropdown */}
           <div className="relative">
             <select
               onChange={(e) => onFilterChange(e.target.value)}
               className="px-4 py-3 bg-[var(--card)] border border-[var(--border)] rounded-lg transition-all duration-200 appearance-none pr-10 cursor-pointer"
             >
               <option value="all">All Mindmaps</option>
               <option value="recent">Recently Created</option>
               <option value="oldest">Oldest First</option>
             </select>
             <Filter className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--foreground-secondary)] pointer-events-none" />
           </div>
        </div>
      </div>
    </header>
  );
}

function MindmapsEmptyState() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="text-center max-w-md">
        <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center">
          <Network className="h-12 w-12 text-blue-600" />
        </div>
        <h3 className="text-2xl font-bold text-[var(--foreground)] mb-3">No Mindmaps Yet</h3>
        <p className="text-[var(--foreground-secondary)] mb-6 leading-relaxed">
          Start building your knowledge network by creating mindmaps for your notes. 
          Mindmaps help you visualize connections and understand concepts better.
        </p>
        <div className="space-y-3">
          <Link 
            href="/notes/create" 
            className="inline-flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg font-medium hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 hover:scale-105 hover:shadow-lg"
          >
            <Plus className="h-4 w-4" />
            <span>Create Your First Note</span>
          </Link>
          <p className="text-xs text-[var(--foreground-secondary)]">
            Notes with mindmaps will appear here automatically
          </p>
        </div>
      </div>
    </div>
  );
}

function MindmapCard({ 
  mindmap, 
  onClick 
}: { 
  mindmap: Mindmap; 
  onClick: () => void; 
}) {
  return (
    <div className="relative bg-[var(--card)] border border-[var(--border)] rounded-xl overflow-hidden">
      {/* Content */}
      <div className="relative p-6">
        {/* Header */}
        <div className="flex items-start justify-start mb-4">
          <h3 className="text-lg font-semibold text-[var(--foreground)] line-clamp-2">
            {mindmap.noteTitle}
          </h3>
        </div>

        {/* Thumbnail (hover effects only here) */}
        <div className="mb-4">
          <button onClick={onClick} className="w-full text-left">
            <div className="rounded-lg overflow-hidden border border-[var(--border)] transition-all duration-300 transform cursor-pointer hover:scale-105 hover:shadow-2xl hover:shadow-blue-500/20 hover:border-blue-300 hover:ring-2 hover:ring-blue-200">
              <MindmapThumbnail noteId={mindmap.noteId} height="20vh" />
            </div>
          </button>
        </div>

        {/* Footer Info */}
        <div className="flex items-center justify-between text-sm text-[var(--foreground-secondary)]">
          <div className="flex items-center space-x-2">
            <Calendar className="h-3 w-3" />
            <span>{formatRelativeTime(mindmap.createdAt)}</span>
          </div>
          <div className="flex items-center space-x-1 px-2 py-1 bg-green-50 text-green-600 rounded-full text-xs font-medium">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span>Active</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 animate-pulse">
          <div className="flex items-start justify-between mb-4">
            <div className="h-6 bg-[var(--accent)] rounded w-3/4"></div>
            <div className="flex space-x-2">
              <div className="w-8 h-8 bg-[var(--accent)] rounded-lg"></div>
              <div className="w-8 h-8 bg-[var(--accent)] rounded-lg"></div>
            </div>
          </div>
          <div className="mb-4">
            <div className="w-full h-32 bg-[var(--accent)] rounded-lg"></div>
          </div>
          <div className="flex items-center justify-between">
            <div className="h-4 bg-[var(--accent)] rounded w-24"></div>
            <div className="h-6 bg-[var(--accent)] rounded-full w-16"></div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function MindmapsListPage() {
  const [mindmaps, setMindmaps] = useState<Mindmap[]>([]);
  const [filteredMindmaps, setFilteredMindmaps] = useState<Mindmap[]>([]);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<UINotificationData | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [mindmapsPerPage] = useState(4);
  const [activeModal, setActiveModal] = useState<{ noteId: string; noteTitle: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("all");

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

  // Filter and search mindmaps
  useEffect(() => {
    let filtered = [...mindmaps];

    // Apply search filter
    if (searchQuery.trim()) {
      filtered = filtered.filter(mindmap =>
        mindmap.noteTitle.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Apply type filter
    switch (filterType) {
      case "recent":
        filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      case "oldest":
        filtered.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        break;
      default:
        // Keep original order
        break;
    }

    setFilteredMindmaps(filtered);
    setCurrentPage(1);
  }, [mindmaps, searchQuery, filterType]);

  useEffect(() => {
    fetchMindmaps();
  }, [fetchMindmaps]);

  // Ensure current page is valid when mindmaps change
  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(filteredMindmaps.length / mindmapsPerPage));
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [filteredMindmaps, mindmapsPerPage, currentPage]);

  const totalMindmaps = filteredMindmaps.length;
  const totalPages = Math.ceil(totalMindmaps / mindmapsPerPage) || 0;
  const startIndex = (currentPage - 1) * mindmapsPerPage;
  const endIndex = startIndex + mindmapsPerPage;
  const currentMindmaps = filteredMindmaps.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
  };

  const handleFilterChange = (filter: string) => {
    setFilterType(filter);
  };

  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
      <Sidebar sidebarCollapsed={sidebarCollapsed} setSidebarCollapsed={setSidebarCollapsed} />
      <main className={`${sidebarCollapsed ? "ml-20" : "ml-64"} bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden transition-all duration-300 ease-in-out`}>
        <MindmapsHeader 
          totalMindmaps={mindmaps.length}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          onFilterChange={handleFilterChange}
        />
        <div className="flex-1 overflow-hidden p-6">
          <div className="max-w-7xl mx-auto h-full flex flex-col">
            <div className="flex-1 min-h-0 flex flex-col">
              {loading && <LoadingSkeleton />}
              {!loading && totalMindmaps === 0 && mindmaps.length === 0 && <MindmapsEmptyState />}
              {!loading && totalMindmaps === 0 && mindmaps.length > 0 && (
                <div className="text-center py-12">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-yellow-100 flex items-center justify-center">
                    <Search className="h-8 w-8 text-yellow-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No mindmaps found</h3>
                  <p className="text-[var(--foreground-secondary)]">Try adjusting your search or filter criteria.</p>
                </div>
              )}
              {!loading && totalMindmaps > 0 && (
                <div className={currentMindmaps.length <= 2 ? 'flex-1' : ''}>
                  <div
                    className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 ${
                      currentMindmaps.length <= 2 ? 'h-full' : ''
                    }`}
                    style={{
                      gridTemplateRows: currentMindmaps.length <= 2 ? '1fr' : 'auto'
                    }}
                  >
                    {currentMindmaps.map((mindmap) => (
                      <MindmapCard
                        key={mindmap.id || mindmap.noteId}
                        mindmap={mindmap}
                        onClick={() => setActiveModal({ noteId: mindmap.noteId, noteTitle: mindmap.noteTitle })}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Pagination Controls */}
            {!loading && totalMindmaps > 0 && (
              <div className="flex items-center justify-between mt-8 flex-shrink-0">
                {/* Pagination Info */}
                <div className="text-sm text-[var(--foreground-secondary)]">
                  Showing {totalMindmaps === 0 ? 0 : startIndex + 1}-{Math.min(endIndex, totalMindmaps)} of {totalMindmaps} mindmaps
                </div>
                {/* Pagination Controls */}
                <div className="flex items-center space-x-2">
                  {/* Previous Button */}
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1 || totalPages === 0}
                    className={`p-2 rounded-lg border border-[var(--border)] transition-all duration-200 ${
                      currentPage === 1 || totalPages === 0
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)] hover:scale-105 hover:shadow-md'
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
                        className={`px-3 py-2 text-sm rounded-lg border border-[var(--border)] transition-all duration-200 hover:scale-105 ${
                          currentPage === pageNum
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-transparent shadow-lg'
                            : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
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
                    className={`p-2 rounded-lg border border-[var(--border)] transition-all duration-200 ${
                      currentPage === totalPages || totalPages === 0
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)] hover:scale-105 hover:shadow-md'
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
          mode="view"
          readOnly={false}
          showSuccessNotification={false}
        />
      )}
    </div>
  );
}