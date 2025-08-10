"use client";

import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { API_URL } from "@/API/URIB";
import { ChevronLeft, ChevronRight, Search, Plus } from "lucide-react";
import NoteCard from "@/components/notes/NoteCard";
import Notification from "@/components/common/Notification";
import ArchiveNoteModal from "@/components/notes/ArchiveNoteModal";
import { toast } from "react-toastify";
import Sidebar from "@/components/Sidebar";
import { UINotificationData } from "@/types/notification";
import React from "react";
import DeleteNoteWithAtomsModal from "@/components/notes/DeleteNoteWithAtomsModal";
// import { useRouter } from "next/navigation";
// import { jwtDecode } from "jwt-decode";
import { useAuthorization } from "@/hooks/useAuthorization";
import { UpgradePopup } from "@/components/notes/UpgradePopup";

interface ApiNote {
  noteId: string;
  title: string;
  content: string;
  isArchived: boolean;
  createdAt: string;
  tags?: string[];
  atomCount?: number;
  wordCount?: number;
}

interface Note {
  id: string;
  title: string;
  preview: string;
  isArchived: boolean;
  createdAt: string;
  tags?: string[];
  atomCount?: number;
  wordCount?: number;
}

// Helper to convert HTML to plain text
function htmlToText(html: string) {
  if (typeof window !== "undefined") {
    const div = document.createElement("div");
    div.innerHTML = html;
    return div.textContent || div.innerText || "";
  }
  return html.replace(/<[^>]+>/g, "");
}

// Custom header component for All Notes page
function AllNotesHeader({
  totalNotes,
  searchTerm,
  onCreateNote,
  searchMode,
}: {
  totalNotes: number;
  searchTerm: string;
  onCreateNote: () => void;
  searchMode?: boolean;
}) {
  return (
    <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10">
      <div className="px-6 py-2">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">
              All Notes
            </h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              {searchMode ? (
                <>
                  {totalNotes} search result{totalNotes !== 1 ? "s" : ""}
                  {searchTerm && (
                    <span>
                      {" "}
                      for &ldquo;
                      <span className="font-medium">{searchTerm}</span>&rdquo;
                    </span>
                  )}
                </>
              ) : (
                `${totalNotes} notes in your knowledge base`
              )}
            </p>
          </div>
          <button
            onClick={onCreateNote}
            className="flex items-center bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>New Note</span>
          </button>
        </div>
      </div>
    </header>
  );
}

// Custom empty state for All Notes page
function AllNotesEmptyState() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-center">
        <div className="text-[var(--foreground-secondary)] mb-4">
          <svg
            className="w-12 h-12 mx-auto"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
            />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
          No Notes Found
        </h3>
        <p className="text-[var(--foreground-secondary)]">
          Start creating notes for your knowledge base.
        </p>
      </div>
    </div>
  );
}

export default function NotesListPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [filteredNotes, setFilteredNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [notesPerPage] = useState(4);
  const [selectedNoteIdToArchive, setSelectedNoteIdToArchive] = useState<
    string | null
  >(null);
  const [notification, setNotification] = useState<UINotificationData | null>(
    null
  );
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showDeleteNoteWithAtomsModal, setShowDeleteNoteWithAtomsModal] =
    useState(false);
  const [pendingDeleteNoteIdForAtoms, setPendingDeleteNoteIdForAtoms] =
    useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchMode, setSearchMode] = useState(false);
  const [totalSearchResults, setTotalSearchResults] = useState(0);
  const { canCreateNote, authState } = useAuthorization();
  const [showUpgradePopup, setShowUpgradePopup] = useState(false);

  const totalNotes = searchMode ? totalSearchResults : filteredNotes.length;

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        console.warn("No token found");
        return;
      }

      // Extract userId from token
      let userId = "";
      try {
        const tokenPayload = JSON.parse(atob(token.split(".")[1]));
        userId = tokenPayload.userId || tokenPayload.sub || "";
      } catch {
        console.warn(
          "Could not extract userId from token, using token as userId"
        );
        userId = token;
      }

      if (!userId) {
        console.warn("No userId found in token");
        return;
      }

      console.log("🔍 DEBUG: Fetching notes for userId:", userId);

      const res = await axios.post(
        `${API_URL}/notes/by-user`,
        {
          userId: userId,
          includeArchived: false,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      console.log("🔍 DEBUG: API Response:", res.data);

      // The backend returns data directly as an array, not nested in a Notes property
      const notes = res.data?.data || [];

      if (!Array.isArray(notes)) {
        console.error("Unexpected response format:", res.data);
        return;
      }

      console.log("🔍 DEBUG: Raw notes from API:", notes);
      console.log("🔍 DEBUG: Number of notes:", notes.length);

      // Debug first note's createdAt format
      if (notes.length > 0) {
        console.log('🔍 DEBUG: First note createdAt:', notes[0].createdAt, typeof notes[0].createdAt);
        console.log('🔍 DEBUG: First note createdAt parsed:', new Date(notes[0].createdAt));
      }

      const mapped = notes.map(
        (
          note: ApiNote & {
            atoms?: Array<{ atomId: string; title: string; content: string }>;
          }
        ) => ({
          id: note.noteId,
          title: note.title,
          preview: htmlToText(note.content),
          isArchived: note.isArchived,
          createdAt: note.createdAt,
          tags: note.tags,
          atomCount: Array.isArray(note.atoms)
            ? note.atoms.length
            : note.atomCount !== undefined
            ? note.atomCount
            : undefined,
          wordCount:
            note.wordCount !== undefined
              ? note.wordCount
              : note.content
              ? htmlToText(note.content).split(/\s+/).filter(Boolean).length
              : undefined,
        })
      );

      console.log("🔍 DEBUG: Mapped notes:", mapped);

      const sorted = mapped.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      console.log("🔍 DEBUG: Final sorted notes:", sorted);

      setNotes(sorted);
      setFilteredNotes(sorted);
    } catch (error) {
      console.error("Failed to fetch notes", error);
      toast.error("Failed to fetch notes");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  // Update filtered notes when notes changes (ensures default display shows all notes)
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredNotes(notes);
      setSearchMode(false);
    }
  }, [notes, searchTerm]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout);
      }
    };
  }, [searchTimeout]);

  const handleArchiveToggle = (noteId: string) => {
    setSelectedNoteIdToArchive(noteId);
  };

  const handleArchiveConfirm = () => {
    setSelectedNoteIdToArchive(null);
    fetchNotes();
  };

  const confirmDeleteNote = (noteId: string) => {
    setPendingDeleteNoteIdForAtoms(noteId);
    setShowDeleteNoteWithAtomsModal(true);
  };

  // Hàm xử lý xác nhận xóa note với danh sách atomId đã chọn
  const handleDeleteNoteWithAtoms = async (selectedAtomIds: string[]) => {
    if (!pendingDeleteNoteIdForAtoms) return;
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        console.warn("No token found");
        return;
      }
      let userId = "";
      try {
        const tokenPayload = JSON.parse(atob(token.split(".")[1]));
        userId = tokenPayload.userId || tokenPayload.sub || "";
      } catch {
        userId = token;
      }
      await axios.post(
        `${API_URL}/notes/soft-delete`,
        {
          NoteId: pendingDeleteNoteIdForAtoms,
          UserId: userId,
          AtomIds: selectedAtomIds, // truyền danh sách atomId đã chọn
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setNotification({
        title: "Moved to Recycle Bin",
        message: "The note has been moved to the recycle bin successfully!",
        type: "success",
      });
      setNotes((prevNotes) =>
        prevNotes.filter((note) => note.id !== pendingDeleteNoteIdForAtoms)
      );
      setFilteredNotes((prevNotes) =>
        prevNotes.filter((note) => note.id !== pendingDeleteNoteIdForAtoms)
      );
      setPendingDeleteNoteIdForAtoms(null);
      setShowDeleteNoteWithAtomsModal(false);
    } catch (error) {
      console.error("Error moving note to recycle bin", error);
      setNotification({
        title: "Failed",
        message: "Failed to move note to recycle bin",
        type: "error",
      });
    }
  };

  // Perform backend search
  const performSearch = async (query: string, page: number = 1) => {
    if (!query.trim()) {
      setSearchMode(false);
      setFilteredNotes(notes);
      setTotalSearchResults(0);
      return;
    }

    try {
      setIsSearching(true);
      const token = localStorage.getItem("token");
      if (!token) {
        console.warn("No token found");
        return;
      }

      // Extract userId from token (assuming token contains userId)
      let userId = "";
      try {
        const tokenPayload = JSON.parse(atob(token.split(".")[1]));
        userId = tokenPayload.userId || tokenPayload.sub || "";
      } catch {
        console.warn(
          "Could not extract userId from token, using token as userId"
        );
        userId = token;
      }

      // Helper function to call search API with a given searchType
      const searchWithType = async (searchType: string) => {
        const response = await axios.get(`${API_URL}/notes/search`, {
          params: {
            query: query,
            userId: userId,
            searchType: searchType,
            page: page,
            pageSize: notesPerPage,
            includeArchived: false,
          },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        return response.data?.data?.notes || [];
      };

      // 1. Try basic search
      let searchResults = await searchWithType("basic");
      if (!searchResults || searchResults.length === 0) {
        // 2. Try fulltext search
        searchResults = await searchWithType("fulltext");
      }
      if (!searchResults || searchResults.length === 0) {
        // 3. Try phonetic search
        searchResults = await searchWithType("phonetic");
      }

      const mapped = searchResults.map((note: ApiNote) => ({
        id: note.noteId,
        title: note.title,
        preview: htmlToText(note.content),
        isArchived: note.isArchived,
        createdAt: note.createdAt,
        tags: note.tags,
        atomCount: note.atomCount !== undefined ? note.atomCount : undefined,
        wordCount:
          note.wordCount !== undefined
            ? note.wordCount
            : note.content
            ? htmlToText(note.content).split(/\s+/).filter(Boolean).length
            : undefined,
      }));

      setSearchMode(true);
      setFilteredNotes(mapped);
      setTotalSearchResults(mapped.length);
    } catch (error: unknown) {
      console.error("Failed to search notes", error);
      // Handle specific error cases
      if (error && typeof error === "object" && "response" in error) {
        const axiosError = error as { response?: { status?: number } };
        if (axiosError.response?.status === 503) {
          toast.error(
            "Search service is temporarily unavailable. Please try again later."
          );
        } else if (axiosError.response?.status === 404) {
          toast.error("Search endpoint not found. Please contact support.");
        } else {
          toast.error("Failed to search notes. Please try again.");
        }
      } else {
        toast.error("Failed to search notes. Please try again.");
      }
      // Fallback to local search if API fails
      const localResults = notes.filter(
        (note) =>
          note.title.toLowerCase().includes(query.toLowerCase()) ||
          note.preview.toLowerCase().includes(query.toLowerCase())
      );
      setFilteredNotes(localResults);
      setSearchMode(true);
      setTotalSearchResults(localResults.length);
    } finally {
      setIsSearching(false);
    }
  };

  // Search functionality with debouncing
  const handleSearchChange = (term: string) => {
    setSearchTerm(term);
    setCurrentPage(1); // Reset to first page when searching

    // Clear existing timer
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    // If search term is empty, show all notes immediately
    if (!term.trim()) {
      setSearchMode(false);
      setFilteredNotes(notes);
      setTotalSearchResults(0);
      return;
    }

    // Set up debounced search
    const timer = setTimeout(() => {
      performSearch(term, 1);
    }, 500); // 500ms debounce delay

    setSearchTimeout(timer);
  };

  // Handle page change for search results
  const handlePageChange = (page: number) => {
    setCurrentPage(page);

    if (searchMode && searchTerm.trim()) {
      performSearch(searchTerm, page);
    }
  };

  // Create note handler
  const handleCreateNote = () => {
    if (!canCreateNote) {
      setShowUpgradePopup(true);
      return;
    }

    window.location.href = "/notes/create";
  };

  // Pagination logic
  const totalPages = Math.ceil(totalNotes / notesPerPage);
  const startIndex = (currentPage - 1) * notesPerPage;
  const endIndex = startIndex + notesPerPage;

  // For search mode, don't slice since backend already handles pagination
  // For non-search mode, slice the local array
  const currentNotes = searchMode
    ? filteredNotes
    : filteredNotes.slice(startIndex, endIndex);

  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
      {/* Upgrade Popup */}
      <UpgradePopup
        isOpen={showUpgradePopup}
        onClose={() => setShowUpgradePopup(false)}
        limits={authState?.limits}
      />

      {/* Sidebar */}
      <Sidebar
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />

      {/* Main content */}
      <main
        className={`${
          sidebarCollapsed ? "ml-20" : "ml-64"
        } bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden transition-all duration-300 ease-in-out`}
      >
        {/* Header */}
        <AllNotesHeader
          totalNotes={totalNotes}
          searchTerm={searchTerm}
          onCreateNote={handleCreateNote}
          searchMode={searchMode}
        />

        {/* Search Bar Full Width */}
        <div className="px-6 mt-4">
          <div className="relative w-full">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search notes..."
              className="w-full border-2 border-[var(--primary)] bg-[var(--card)] rounded-lg py-2 px-4 pr-10 text-sm text-[var(--foreground)] focus:outline-none"
            />
            <div className="absolute right-3 top-2.5">
              {isSearching ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[var(--primary)]"></div>
              ) : (
                <Search className="w-4 h-4 text-[var(--muted)]" />
              )}
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden p-3">
          <div className="max-w-7xl mx-auto h-full flex flex-col">
            {/* Content Area - Flex grow to fill available space */}
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Loading State */}
              {loading && (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
                    <p className="text-[var(--foreground-secondary)]">
                      Loading your notes...
                    </p>
                  </div>
                </div>
              )}

              {/* Search Loading State */}
              {isSearching && !loading && (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
                    <p className="text-[var(--foreground-secondary)]">
                      Searching notes...
                    </p>
                  </div>
                </div>
              )}

              {/* Empty State */}
              {!loading && !isSearching && notes.length === 0 && (
                <AllNotesEmptyState />
              )}

              {/* No Search Results */}
              {!loading &&
                !isSearching &&
                searchMode &&
                filteredNotes.length === 0 && (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <div className="text-[var(--foreground-secondary)] mb-4">
                        <Search className="w-12 h-12 mx-auto" />
                      </div>
                      <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
                        No notes found
                      </h3>
                      <p className="text-[var(--foreground-secondary)]">
                        Try adjusting your search terms or use different
                        keywords.
                      </p>
                      {searchTerm && (
                        <p className="text-sm text-[var(--foreground-secondary)] mt-2">
                          Searched for: &ldquo;
                          <span className="font-medium">{searchTerm}</span>
                          &rdquo;
                        </p>
                      )}
                    </div>
                  </div>
                )}

              {/* No Local Results (when not searching but have local notes) */}
              {!loading &&
                !isSearching &&
                !searchMode &&
                notes.length > 0 &&
                filteredNotes.length === 0 && (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <div className="text-[var(--foreground-secondary)] mb-4">
                        <Search className="w-12 h-12 mx-auto" />
                      </div>
                      <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
                        No notes found
                      </h3>
                      <p className="text-[var(--foreground-secondary)]">
                        Try adjusting your search terms.
                      </p>
                    </div>
                  </div>
                )}

              {/* Notes Grid */}
              {!loading && !isSearching && filteredNotes.length > 0 && (
                <div className={currentNotes.length <= 2 ? "flex-1" : ""}>
                  <div
                    className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-3 ${
                      currentNotes.length <= 2 ? "h-full" : ""
                    }`}
                    style={{
                      gridTemplateRows:
                        currentNotes.length <= 2 ? "1fr" : "auto",
                    }}
                  >
                    {currentNotes.map((note) => (
                      <NoteCard
                        key={note.id}
                        note={note}
                        onDelete={confirmDeleteNote}
                        onArchiveToggle={handleArchiveToggle}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Fixed Pagination Controls - Always at bottom */}
            {!loading && !isSearching && filteredNotes.length > 0 && (
              <div className="flex items-center justify-between mt-2.5 flex-shrink-0">
                {/* Pagination Info */}
                <div className="text-sm text-[var(--foreground-secondary)]">
                  Showing {startIndex + 1}-{Math.min(endIndex, totalNotes)} of{" "}
                  {totalNotes} notes
                </div>
                {/* Pagination Controls */}
                <div className="flex items-center space-x-2">
                  {/* Previous Button */}
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className={`p-2 rounded-md border border-[var(--border)] transition-colors ${
                      currentPage === 1
                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                        : "hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {/* Page Numbers */}
                  {(() => {
                    const pages = [];
                    const maxVisiblePages = 3;
                    if (totalPages <= maxVisiblePages) {
                      for (let i = 1; i <= totalPages; i++) pages.push(i);
                    } else {
                      if (currentPage <= 2) {
                        pages.push(1, 2, 3);
                      } else if (currentPage >= totalPages - 1) {
                        pages.push(totalPages - 2, totalPages - 1, totalPages);
                      } else {
                        pages.push(
                          currentPage - 1,
                          currentPage,
                          currentPage + 1
                        );
                      }
                    }
                    return pages.map((pageNum) => (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`px-3 py-1 text-sm rounded-md border border-[var(--border)] transition-colors ${
                          currentPage === pageNum
                            ? "bg-[var(--primary)] text-white"
                            : "hover:bg-[var(--accent)] text-[var(--foreground-secondary)]"
                        }`}
                      >
                        {pageNum}
                      </button>
                    ));
                  })()}
                  {/* Next Button */}
                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className={`p-2 rounded-md border border-[var(--border)] transition-colors ${
                      currentPage === totalPages
                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                        : "hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Modals */}
            {selectedNoteIdToArchive && (
              <ArchiveNoteModal
                noteId={selectedNoteIdToArchive}
                noteTitle={
                  notes.find((n) => n.id === selectedNoteIdToArchive)?.title ||
                  "Untitled document"
                }
                onCancel={() => setSelectedNoteIdToArchive(null)}
                onConfirm={handleArchiveConfirm}
                setNotification={setNotification}
              />
            )}
            {/* Modal chọn atom mới */}
            {showDeleteNoteWithAtomsModal && pendingDeleteNoteIdForAtoms && (
              <DeleteNoteWithAtomsModal
                noteId={pendingDeleteNoteIdForAtoms}
                onCancel={() => {
                  setShowDeleteNoteWithAtomsModal(false);
                  setPendingDeleteNoteIdForAtoms(null);
                }}
                onConfirm={handleDeleteNoteWithAtoms}
              />
            )}

            {/* Notification */}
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
    </div>
  );
}
