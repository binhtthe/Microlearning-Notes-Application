'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Plus } from 'lucide-react'

import Sidebar from '@/components/Sidebar'
import { atomService } from '@/services/atomService'
import { getCurrentUserId } from '@/utils/auth'
import { Atom, convertUIAtomToAtom } from '@/utils/atomConversion'
import { UIAtom } from '@/types/atom'

// Import components for All Atoms page
import AllAtomsGrid from '@/components/atoms/AllAtomsGrid'
import PaginationControls from '@/components/review/PaginationControls'
import { LoadingState, ErrorState } from '@/components/review/ReviewStates'

// Custom header component for All Atoms page
function AllAtomsHeader({
  totalAtoms,
  searchTerm,
  onSearchChange,
  onCreateAtom
}: {
  totalAtoms: number;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  onCreateAtom: () => void;
}) {
  return (
    <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10">
      <div className="px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">All Atoms</h1>
            <p className="text-sm text-[var(--foreground-secondary)]">
              {totalAtoms} atoms in your knowledge base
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

        {/* Search Bar */}
        <div className="relative w-full">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search atoms..."
            className="w-full border border-[var(--border)] bg-[var(--card)] rounded-lg py-2 px-4 pr-10 text-sm text-[var(--foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]/50 focus:border-transparent"
          />
          <Search className="w-4 h-4 absolute right-3 top-2.5 text-[var(--muted)]" />
        </div>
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

export default function AllAtomsPage() {
  const router = useRouter()
  const [currentPage, setCurrentPage] = useState(1)
  const [allAtoms, setAllAtoms] = useState<Atom[]>([])
  const [filteredAtoms, setFilteredAtoms] = useState<Atom[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const atomsPerPage = 4
  const totalAtoms = filteredAtoms.length

  // Fetch all atoms on component mount
  useEffect(() => {
    const fetchAllAtoms = async () => {
      try {
        console.log('🚀 Starting to fetch all atoms...');
        setLoading(true);
        setError(null);

        let userId: string;
        try {
          userId = getCurrentUserId();
          console.log('✅ Successfully got user ID for all atoms:', userId);
        } catch (authError) {
          console.warn('❌ Authentication required:', authError);
          setError('Please log in to view your atoms');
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
        setError(`Failed to load atoms: ${error instanceof Error ? error.message : 'Unknown error'}`);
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
    } else {
      // Re-apply current search when atoms list changes
      handleSearchChange(searchTerm);
    }
  }, [allAtoms]); // eslint-disable-line react-hooks/exhaustive-deps

  // Search functionality
  const handleSearchChange = (term: string) => {
    setSearchTerm(term);
    setCurrentPage(1); // Reset to first page when searching

    if (!term.trim()) {
      setFilteredAtoms(allAtoms);
      return;
    }

    const filtered = allAtoms.filter(atom =>
      atom.title.toLowerCase().includes(term.toLowerCase()) ||
      atom.content.toLowerCase().includes(term.toLowerCase()) ||
      atom.category.toLowerCase().includes(term.toLowerCase()) ||
      atom.source.toLowerCase().includes(term.toLowerCase())
    );

    setFilteredAtoms(filtered);
  };

  // Create atom handler
  const handleCreateAtom = () => {
    router.push('/atoms/create');
  };

  // Pagination logic
  const totalPages = Math.ceil(totalAtoms / atomsPerPage)
  const startIndex = (currentPage - 1) * atomsPerPage
  const endIndex = startIndex + atomsPerPage
  const currentAtoms = filteredAtoms.slice(startIndex, endIndex)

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
          onSearchChange={handleSearchChange}
          onCreateAtom={handleCreateAtom}
        />

        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden p-6">
          <div className="max-w-7xl mx-auto h-full flex flex-col">
            {/* Loading State */}
            {loading && <LoadingState message="Loading your atoms..." />}

            {/* Error State */}
            {error && !loading && <ErrorState error={error} />}

            {/* Empty State */}
            {!loading && !error && allAtoms.length === 0 && <AllAtomsEmptyState />}

            {/* No Search Results */}
            {!loading && !error && allAtoms.length > 0 && filteredAtoms.length === 0 && (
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
            {!loading && !error && filteredAtoms.length > 0 && (
              <AllAtomsGrid atoms={currentAtoms} />
            )}

            {/* Pagination Controls */}
            {!loading && !error && filteredAtoms.length > 0 && (
              <PaginationControls
                currentPage={currentPage}
                totalPages={totalPages}
                startIndex={startIndex}
                endIndex={endIndex}
                totalAtoms={totalAtoms}
                onPageChange={setCurrentPage}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
