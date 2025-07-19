'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import { uniq } from 'lodash'
import { API_URL } from '@/API/URIB'

import Sidebar from '@/components/Sidebar'
import { atomService } from '@/services/atomService'
import { getCurrentUserId } from '@/utils/auth'
import { Atom, convertUIAtomToAtom } from '@/utils/atomConversion'
import { UIAtom } from '@/types/atom'

// Import components for All Atoms page
import AllAtomsGrid from '@/components/atoms/AllAtomsGrid'
import { LoadingState } from '@/components/review/ReviewStates'
import DeleteConfirmationModal from '@/components/notes/DeleteConfirmationModal'
import Notification from '@/components/common/Notification'

// Custom header component for All Atoms page
function AllAtomsHeader({
  totalAtoms,
  searchTerm,
  onCreateAtom,
  searchMode
}: {
  totalAtoms: number;
  searchTerm: string;
  onCreateAtom: () => void;
  searchMode?: boolean;
}) {
  return (
    <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10">
      <div className="px-6 py-2">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">All Atoms</h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              {searchMode ? (
                <>
                  {totalAtoms} search result{totalAtoms !== 1 ? 's' : ''} 
                  {searchTerm && <span> for &ldquo;<span className="font-medium">{searchTerm}</span>&rdquo;</span>}
                </>
              ) : (
                `${totalAtoms} atoms in your knowledge base`
              )}
            </p>
          </div>
          <button
            onClick={onCreateAtom}
            className="flex items-center bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>New Atom</span>
          </button>
        </div>
        {/* Removed old search bar here */}
      </div>
    </header>
  )
}

// Custom empty state for All Atoms page
function AllAtomsEmptyState() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-center">
        <div className="text-[var(--foreground-secondary)] mb-4">
          <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No Atoms Found</h3>
        <p className="text-[var(--foreground-secondary)]">Start creating notes to extract atoms for your knowledge base.</p>
      </div>
    </div>
  )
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

export default function AllAtomsPage() {
  const router = useRouter()
  const [currentPage, setCurrentPage] = useState(1)
  const [allAtoms, setAllAtoms] = useState<Atom[]>([])
  const [filteredAtoms, setFilteredAtoms] = useState<Atom[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [searchMode, setSearchMode] = useState(false) // Track if we're in search mode
  const [totalSearchResults, setTotalSearchResults] = useState(0)
  const [searchDebounceTimer, setSearchDebounceTimer] = useState<NodeJS.Timeout | null>(null)
  const [showConfirm, setShowConfirm] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ title: string; message: string; type: 'success' | 'error' } | null>(null);
  const [allTags, setAllTags] = useState<string[]>([])
  const [selectedTag, setSelectedTag] = useState<string>('All')

  const atomsPerPage = 4
  const totalAtoms = searchMode ? totalSearchResults : filteredAtoms.length

  // Fetch all atoms on component mount
  useEffect(() => {
    const fetchAllAtoms = async () => {
      try {
        console.log('🚀 Starting to fetch all atoms...');
        setLoading(true);

        let userId: string;
        try {
          userId = getCurrentUserId();
          console.log('✅ Successfully got user ID for all atoms:', userId);
        } catch (authError) {
          console.warn('❌ Authentication required:', authError);
          setAllAtoms([]);
          setLoading(false);
          return;
        }

        console.log('📡 Calling atomService.getAllAtomsByUser...');

        // Get all atoms for the user
        const uiAtoms: UIAtom[] = await atomService.getAllAtomsByUser(userId);

        console.log('📦 Received atoms from service:', uiAtoms);

        if (uiAtoms && uiAtoms.length > 0) {
          console.log('✅ Atoms received successfully');
          console.log('📊 Total Atoms Count:', uiAtoms.length);

          // Debug: Check if title field is present in the response
          console.log('🔍 Sample UIAtom from API:', uiAtoms[0]);
          console.log('🔍 title field present:', !!uiAtoms[0].title);
          console.log('🔍 title value:', uiAtoms[0].title);
          console.log('🔍 content preview:', uiAtoms[0].content?.substring(0, 100));

          // Convert UIAtom[] to Atom[]
          console.log('🔄 Converting UIAtoms to display Atoms...');
          const convertedAtoms = uiAtoms.map(convertUIAtomToAtom);
          setAllAtoms(convertedAtoms);
          setFilteredAtoms(convertedAtoms); // Initialize filtered atoms

          console.log('✅ Successfully loaded all atoms:', convertedAtoms.length);
          if (convertedAtoms.length > 0) {
            console.log('🔍 Sample converted atom title:', convertedAtoms[0]?.title);
            console.log('🔍 Sample converted atom content preview:', convertedAtoms[0]?.content?.substring(0, 100));
          }
        } else {
          console.log('📭 No atoms found for user');
          setAllAtoms([]);
          setFilteredAtoms([]);
        }
      } catch (error) {
        console.error('❌ Error fetching all atoms:', error);
        setAllAtoms([]);
        setFilteredAtoms([]);
      } finally {
        setLoading(false);
      }
    };

    fetchAllAtoms();
  }, []);

  // Update filtered atoms when allAtoms changes (ensures default display shows all atoms)
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredAtoms(allAtoms);
      setSearchMode(false);
    }
  }, [allAtoms, searchTerm]);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
      }
    };
  }, [searchDebounceTimer]);

  // Perform backend search
  const performSearch = async (query: string, page: number = 1) => {
    if (!query.trim()) {
      setSearchMode(false);
      setFilteredAtoms(allAtoms);
      setTotalSearchResults(0);
      return;
    }

    try {
      setIsSearching(true);
      console.log('Performing backend search for:', query, 'page:', page);

      // Helper function to call atomService.searchAtoms with a given searchType
      const searchWithType = async (searchType: "basic" | "fulltext" | "phonetic") => {
        return await atomService.searchAtoms(
          query,
          searchType,
          page,
          atomsPerPage
        );
      };

      // 1. Try basic search
      let searchResult = await searchWithType('basic');
      if (!searchResult || !searchResult.atoms || searchResult.atoms.length === 0) {
        // 2. Try fulltext search
        searchResult = await searchWithType('fulltext');
      }
      if (!searchResult || !searchResult.atoms || searchResult.atoms.length === 0) {
        // 3. Try phonetic search
        searchResult = await searchWithType('phonetic');
      }

      setSearchMode(true);
      setFilteredAtoms((searchResult.atoms || []).map(convertUIAtomToAtom));
      setTotalSearchResults(searchResult.totalCount || 0);
    } catch {
      setFilteredAtoms([]);
      setSearchMode(true);
      setTotalSearchResults(0);
    } finally {
      setIsSearching(false);
    }
  };

  // Search functionality with debouncing
  const handleSearchChange = (term: string) => {
    setSearchTerm(term);
    setCurrentPage(1); // Reset to first page when searching

    // Clear existing timer
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
    }

    // If search term is empty, show all atoms immediately
    if (!term.trim()) {
      setSearchMode(false);
      setFilteredAtoms(allAtoms);
      setTotalSearchResults(0);
      return;
    }

    // Set up debounced search
    const timer = setTimeout(() => {
      performSearch(term, 1);
    }, 500); // 500ms debounce delay

    setSearchDebounceTimer(timer);
  };

  // Handle page change for search results
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    
    if (searchMode && searchTerm.trim()) {
      performSearch(searchTerm, page);
    }
  };

  // Create atom handler
  const handleCreateAtom = () => {
    router.push('/atoms/create');
  };

  // Pagination logic
  const totalPages = Math.ceil(totalAtoms / atomsPerPage)
  const startIndex = (currentPage - 1) * atomsPerPage
  const endIndex = startIndex + atomsPerPage
  
  // For search mode, don't slice since backend already handles pagination
  // For non-search mode, slice the local array
  const currentAtoms = searchMode ? filteredAtoms : filteredAtoms.slice(startIndex, endIndex)

  // Lấy danh sách tag từ allAtoms mỗi khi allAtoms thay đổi
  useEffect(() => {
    const tags = uniq(
      allAtoms.flatMap(atom => atom.tags || [])
    );
    setAllTags(tags);
  }, [allAtoms]);

  // Hàm filter theo tag
  const handleTagFilter = async (tag: string) => {
    setSelectedTag(tag);
    setCurrentPage(1);
    if (tag === 'All') {
      setFilteredAtoms(allAtoms);
      setSearchMode(false);
      setTotalSearchResults(0);
      return;
    }
    try {
      setLoading(true);
      setIsSearching(true);
      const userId = getCurrentUserId();
      const token = localStorage.getItem('token');
      // Gọi API backend filter theo tag
      const response = await fetch(`${API_URL}/atoms?userId=${encodeURIComponent(userId)}&tag=${encodeURIComponent(tag)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await response.json();
      const atoms = (data.atoms || data.data?.atoms || []).map(convertUIAtomToAtom);
      setFilteredAtoms(atoms);
      setSearchMode(true);
      setTotalSearchResults(atoms.length);
    } catch {
      setFilteredAtoms([]);
      setSearchMode(true);
      setTotalSearchResults(0);
    } finally {
      setLoading(false);
      setIsSearching(false);
    }
  };

  // Hàm gọi khi bấm nút delete trên atom card
  const handleDeleteRequest = (atomId: string) => {
    setPendingDeleteId(atomId);
    setShowConfirm(true);
  };

  // Hàm xác nhận xóa (chuyển vào recycle bin)
  const handleConfirmDelete = async () => {
    if (!pendingDeleteId) return;
    setShowConfirm(false);
    try {
      const success = await atomService.softDeleteAtom(pendingDeleteId);
      if (success) {
        setAllAtoms((prev) => prev.filter((a) => a.id !== pendingDeleteId));
        setFilteredAtoms((prev) => prev.filter((a) => a.id !== pendingDeleteId));
        setNotification({ title: 'Moved to Recycle Bin', message: 'The atom has been moved to the recycle bin successfully!', type: 'success' });
        setTimeout(() => setNotification(null), 2000);
      } else {
        alert('Failed to move atom to recycle bin.');
      }
    } catch {
      alert('Error moving atom to recycle bin.');
    } finally {
      setPendingDeleteId(null);
    }
  };
//test
  // Hàm hủy popup
  const handleCancelDelete = () => {
    setShowConfirm(false);
    setPendingDeleteId(null);
  };

  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
      {/* Fixed Notion-style Sidebar */}
      <Sidebar
        todayReviewCount={0} // No review count for all atoms page
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />

      {/* Main Content */}
      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden transition-all duration-300 ease-in-out`}>
        {/* Header */}
        <AllAtomsHeader
          totalAtoms={totalAtoms}
          searchTerm={searchTerm}
          onCreateAtom={handleCreateAtom}
          searchMode={searchMode}
        />
        {/* Search Bar & Tag Filter Row */}
        <div className="flex flex-row gap-4 px-6 mt-4 items-center">
          <div className="flex-1 min-w-0">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search atoms... (powered by backend search)"
              className="w-full border border-[var(--border)] bg-[var(--card)] rounded-lg py-2 px-4 pr-10 text-sm text-[var(--foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]/50 focus:border-transparent"
            />
            <div className="absolute right-3 top-2.5">
              {isSearching ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[var(--primary)]"></div>
              ) : (
                <Search className="w-4 h-4 text-[var(--muted)]" />
              )}
            </div>
          </div>
          <div className="flex-none">
            <label htmlFor="tag-filter" className="text-sm font-medium text-[var(--foreground-secondary)] mr-2">Filter by tag:</label>
            <select
              id="tag-filter"
              className="w-40 border border-[var(--border)] bg-[var(--card)] rounded-lg py-2 px-3 text-sm text-[var(--foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]/50 focus:border-transparent"
              value={selectedTag}
              onChange={e => handleTagFilter(e.target.value)}
            >
              <option value="All">All</option>
              {allTags.map(tag => (
                <option key={tag} value={tag}>{tag}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden p-3">
          <div className="max-w-7xl mx-auto h-full flex flex-col">
            {/* Loading State */}
            {loading && <LoadingState message="Loading your atoms..." />}

            {/* Search Loading State */}
            {isSearching && !loading && (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
                  <p className="text-[var(--foreground-secondary)]">Searching atoms...</p>
                </div>
              </div>
            )}

            {/* Empty State */}
            {!loading && !isSearching && allAtoms.length === 0 && <AllAtomsEmptyState />}

            {/* No Search Results */}
            {!loading && !isSearching && searchMode && filteredAtoms.length === 0 && (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="text-[var(--foreground-secondary)] mb-4">
                    <Search className="w-12 h-12 mx-auto" />
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No atoms found</h3>
                  <p className="text-[var(--foreground-secondary)]">Try adjusting your search terms or use different keywords.</p>
                  {searchTerm && (
                    <p className="text-sm text-[var(--foreground-secondary)] mt-2">
                      Searched for: &ldquo;<span className="font-medium">{searchTerm}</span>&rdquo;
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* No Local Results (when not searching but have local atoms) */}
            {!loading && !isSearching && !searchMode && allAtoms.length > 0 && filteredAtoms.length === 0 && (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="text-[var(--foreground-secondary)] mb-4">
                    <Search className="w-12 h-12 mx-auto" />
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No atoms found</h3>
                  <p className="text-[var(--foreground-secondary)]">Try adjusting your search terms.</p>
                </div>
              </div>
            )}

            {/* Atoms Grid */}
            {!loading && !isSearching && filteredAtoms.length > 0 && (
              <AllAtomsGrid atoms={currentAtoms.map(atom => ({ ...atom, content: htmlToText(atom.content), preview: htmlToText(atom.content) }))} onDelete={handleDeleteRequest} />
            )}

            {/* Pagination Controls */}
            {!loading && !isSearching && filteredAtoms.length > 0 && (
              <div className="flex items-center justify-between mt-2.5">
                {/* Pagination Info */}
                <div className="text-sm text-[var(--foreground-secondary)]">
                  Showing {startIndex + 1}-{Math.min(endIndex, totalAtoms)} of {totalAtoms} atoms
                </div>
                {/* Pagination Controls */}
                <div className="flex items-center space-x-2">
                  {/* Previous Button */}
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className={`p-2 rounded-md border border-[var(--border)] transition-colors ${
                      currentPage === 1
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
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
                    disabled={currentPage === totalPages}
                    className={`p-2 rounded-md border border-[var(--border)] transition-colors ${
                      currentPage === totalPages
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {showConfirm && (
              <DeleteConfirmationModal
                noteId={pendingDeleteId || ''}
                onCancel={handleCancelDelete}
                onConfirm={() => handleConfirmDelete()}
                confirmText="Move to Recycle Bin"
                confirmColor="yellow"
              />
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
    </div>
  )
}