'use client'
import { useState, useEffect } from 'react'

import Sidebar from '@/components/Sidebar'
import { atomService } from '@/services/atomService'
import { getCurrentUserId } from '@/utils/auth'
import { Atom, convertUIAtomToAtom } from '@/utils/atomConversion'
import { UIAtom } from '@/types/atom'

// Import review components (reusing the same interface)
import AtomGrid from '@/components/review/AtomGrid'
import PaginationControls from '@/components/review/PaginationControls'
import { LoadingState, ErrorState } from '@/components/review/ReviewStates'

// Custom header component for All Atoms page
function AllAtomsHeader({ totalAtoms }: { totalAtoms: number }) {
  return (
    <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10">
      <div className="px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-6">
            <div>
              <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">All Atoms</h1>
              <p className="text-sm text-[var(--foreground-secondary)]">
                {totalAtoms} atoms in your knowledge base
              </p>
            </div>
          </div>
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
  const [currentPage, setCurrentPage] = useState(1)
  const [allAtoms, setAllAtoms] = useState<Atom[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const atomsPerPage = 4
  const totalAtoms = allAtoms.length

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

          console.log('✅ Successfully loaded all atoms:', convertedAtoms.length);
          if (convertedAtoms.length > 0) {
            console.log('🔍 Sample converted atom title:', convertedAtoms[0]?.title);
            console.log('🔍 Sample converted atom content preview:', convertedAtoms[0]?.content?.substring(0, 100));
          }
        } else {
          console.log('📭 No atoms found for user');
          setAllAtoms([]);
        }
      } catch (error) {
        console.error('❌ Error fetching all atoms:', error);
        setError(`Failed to load atoms: ${error instanceof Error ? error.message : 'Unknown error'}`);
        setAllAtoms([]);
      } finally {
        setLoading(false);
      }
    };

    fetchAllAtoms();
  }, []);

  // Pagination logic
  const totalPages = Math.ceil(totalAtoms / atomsPerPage)
  const startIndex = (currentPage - 1) * atomsPerPage
  const endIndex = startIndex + atomsPerPage
  const currentAtoms = allAtoms.slice(startIndex, endIndex)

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
        <AllAtomsHeader totalAtoms={totalAtoms} />

        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden p-6">
          <div className="max-w-7xl mx-auto h-full flex flex-col">
            {/* Loading State */}
            {loading && <LoadingState message="Loading your atoms..." />}

            {/* Error State */}
            {error && !loading && <ErrorState error={error} />}

            {/* Empty State */}
            {!loading && !error && allAtoms.length === 0 && <AllAtomsEmptyState />}

            {/* Atoms Grid */}
            {!loading && !error && allAtoms.length > 0 && (
              <AtomGrid atoms={currentAtoms} />
            )}

            {/* Pagination Controls */}
            {!loading && !error && allAtoms.length > 0 && (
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
