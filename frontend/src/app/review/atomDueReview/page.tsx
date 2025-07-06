'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

import Sidebar from '@/components/Sidebar'
import { reviewService, GetDueReviewsResponse } from '@/services/reviewService'
import { getCurrentUserId } from '@/utils/auth'
// import { debugTimezone } from '@/utils/timezone' // Removed - using priority-based algorithm
import { Atom, convertReviewAtomToAtom } from '@/utils/atomConversion'
import { ReviewAtom } from '@/services/reviewService'

// Import review components
import ReviewHeader from '@/components/review/ReviewHeader'
import ReviewProgressBar from '@/components/review/ReviewProgressBar'
import AtomGrid from '@/components/review/AtomGrid'
import PaginationControls from '@/components/review/PaginationControls'
import { LoadingState, ErrorState, EmptyState } from '@/components/review/ReviewStates'

export default function ReviewPage() {
  const router = useRouter()
  const [currentPage, setCurrentPage] = useState(1)
  const [reviewAtoms, setReviewAtoms] = useState<Atom[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reviewMetadata, setReviewMetadata] = useState<GetDueReviewsResponse | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [startingSession, setStartingSession] = useState(false)

  const atomsPerPage = 4
  const totalAtoms = reviewMetadata?.totalCount || reviewAtoms.length
  const learnedToday = Math.max(0, totalAtoms - reviewAtoms.length) // Atoms completed today

  // Function to fetch note titles for atoms that don't have noteTitle
  const fetchNoteTitlesForAtoms = async (atoms: ReviewAtom[]) => {
    console.log('🔄 Fetching note titles for atoms...');
    
    // Create a map to store note titles
    const noteTitleCache = new Map<string, string>();
    
    // Get unique noteIds that don't have noteTitle
    const noteIdsToFetch = atoms
      .filter(atom => atom.noteId && !atom.noteTitle)
      .map(atom => atom.noteId)
      .filter((noteId, index, arr) => arr.indexOf(noteId) === index); // Remove duplicates
    
    console.log('📋 Note IDs to fetch:', noteIdsToFetch);
    
    if (noteIdsToFetch.length === 0) {
      console.log('✅ All atoms already have note titles or no noteIds');
      return atoms;
    }
    
    // Fetch note titles with timeout
    const { noteService } = await import('@/services/noteService');
    const notePromises = noteIdsToFetch.map(async (noteId) => {
      if (!noteId) return; // Skip if noteId is undefined

      try {
        const timeoutPromise = new Promise<null>((_, reject) =>
          setTimeout(() => reject(new Error('Timeout')), 3000)
        );

        const notePromise = noteService.getNoteById(noteId);
        const note = await Promise.race([notePromise, timeoutPromise]);

        if (note) {
          noteTitleCache.set(noteId, note.title);
          console.log(`✅ Fetched note title for ${noteId}: ${note.title}`);
        } else {
          noteTitleCache.set(noteId, 'Unknown Note');
          console.log(`⚠️ Note not found for ${noteId}`);
        }
      } catch (error) {
        console.warn(`❌ Failed to fetch note title for ${noteId}:`, error);
        noteTitleCache.set(noteId, 'Unknown Note');
      }
    });
    
    // Wait for all fetches to complete
    await Promise.allSettled(notePromises);
    
    // Update atoms with fetched note titles
    const updatedAtoms = atoms.map(atom => ({
      ...atom,
      noteTitle: atom.noteTitle || (atom.noteId ? noteTitleCache.get(atom.noteId) : null) || 'Unknown Note'
    }));
    
    console.log('✅ Updated atoms with note titles');
    return updatedAtoms;
  };





  // Apply no-scroll to body when component mounts
  useEffect(() => {
    // Add no-scroll class to body
    document.body.classList.add('no-scroll-body');

    // Cleanup: remove no-scroll class when component unmounts
    return () => {
      document.body.classList.remove('no-scroll-body');
    };
  }, []);

  // Fetch review atoms on component mount
  useEffect(() => {
    const fetchReviewAtoms = async () => {
      try {
        console.log('🚀 Starting to fetch review atoms...');
        setLoading(true);
        setError(null);

        let userId: string;
        try {
          userId = getCurrentUserId();
          console.log('✅ Successfully got user ID for review atoms:', userId);
        } catch (authError) {
          console.warn('❌ Authentication required:', authError);
          setError('Please log in to view your review atoms');
          setReviewAtoms([]);
          setLoading(false);
          return;
        }

        console.log('📡 Calling reviewService.getDueReviewsWithMetadata...');

        // Get both the atoms and metadata
        const metadata = await reviewService.getDueReviewsWithMetadata(userId);

        console.log('📦 Received metadata from service:', metadata);

        if (metadata) {
          console.log('✅ Metadata received successfully');
          setReviewMetadata(metadata);

          // Debug timezone information
          console.log('🕐 Server Time (UTC):', metadata.serverTimeUtc);
          console.log('🌍 User Timezone:', metadata.userTimezone);
          console.log('📊 Total Count:', metadata.totalCount);
          console.log('📊 Due Atoms Count:', metadata.dueAtoms?.length || 0);
          console.log('📊 Estimated Time:', metadata.estimatedReviewTimeMinutes);
          console.log('📊 Level 1 Count:', metadata.level1Count);
          console.log('📊 Level 2 Count:', metadata.level2Count);
          console.log('📊 Level 3 Count:', metadata.level3Count);

          if (metadata.dueAtoms && metadata.dueAtoms.length > 0) {
            // Debug: Check if title field is present in the API response
            console.log('🔍 Sample ReviewAtom from API:', metadata.dueAtoms[0]);
            console.log('🔍 title field present:', !!metadata.dueAtoms[0].title);
            console.log('🔍 title value:', metadata.dueAtoms[0].title);
            console.log('🔍 content preview:', metadata.dueAtoms[0].content?.substring(0, 100));
            console.log('🔍 reviewLevel field present:', !!metadata.dueAtoms[0].reviewLevel);
            console.log('🔍 reviewLevel value:', metadata.dueAtoms[0].reviewLevel);
            console.log('🔍 importanceScore field present:', !!metadata.dueAtoms[0].importanceScore);
            console.log('🔍 importanceScore value:', metadata.dueAtoms[0].importanceScore);
            console.log('🔍 difficultyScore field present:', !!metadata.dueAtoms[0].difficultyScore);
            console.log('🔍 difficultyScore value:', metadata.dueAtoms[0].difficultyScore);

            // Fetch note titles for atoms that don't have noteTitle
            console.log('📡 Fetching missing note titles...');
            const atomsWithTitles = await fetchNoteTitlesForAtoms(metadata.dueAtoms);

            // Convert ReviewAtom[] to Atom[]
            console.log('🔄 Converting ReviewAtoms to UI Atoms...');
            const convertedAtoms = atomsWithTitles.map(convertReviewAtomToAtom);
            setReviewAtoms(convertedAtoms);

            console.log('✅ Successfully loaded review atoms:', convertedAtoms.length);
            if (convertedAtoms.length > 0) {
              console.log('🔍 Sample converted atom title:', convertedAtoms[0]?.title);
              console.log('🔍 Sample converted atom content preview:', convertedAtoms[0]?.content?.substring(0, 100));
            }
          } else {
            console.log('📭 No due atoms found in metadata');
            setReviewAtoms([]);
          }
        } else {
          // No data available from API
          console.warn('❌ No review atoms data received from API');
          setReviewAtoms([]);
          setError('No review data available. This could be due to authentication issues or no atoms being due for review.');
        }
      } catch (err) {
        console.error('❌ Error fetching review atoms:', err);

        // Log detailed error information
        if (err instanceof Error) {
          console.error('❌ Error name:', err.name);
          console.error('❌ Error message:', err.message);
          console.error('❌ Error stack:', err.stack);
        }

        // Check if it's an authentication error
        const token = localStorage.getItem('token');
        if (!token) {
          console.error('❌ No authentication token found');
          setError('Please log in to view your review atoms');
        } else {
          console.error('❌ Authentication token exists but request failed');
          console.log('🔍 Token preview:', token.substring(0, 50) + '...');
          setError('Failed to load review atoms. Please try again.');
        }
        setReviewAtoms([]);
      } finally {
        setLoading(false);
        console.log('🏁 Finished fetching review atoms');
      }
    };

    fetchReviewAtoms();
  }, []);

  // Handle starting a review session - directly route to first atom's level
  const handleStartReview = async () => {
    setStartingSession(true);
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      console.log('🚀 Starting unified review session with direct level routing...');
      console.log('📊 Available atoms for session:', reviewAtoms.length);

      // Check if we have atoms available for review
      if (reviewAtoms.length === 0) {
        throw new Error('No atoms available for review');
      }

      console.log('🎯 Creating daily unified session with due atoms');

      // Create the unified session using the new unified service
      const { unifiedReviewService } = await import('@/services/unifiedReviewService');
      const sessionResponse = await unifiedReviewService.startUnifiedSession(userId, 20);

      console.log('✅ Daily unified session created:', sessionResponse.sessionId);
      console.log('📊 Session contains atoms:', sessionResponse.atoms.length);

      // Get the first atom and determine its review level
      if (sessionResponse.atoms.length === 0) {
        throw new Error('No atoms found in the created session');
      }

      const firstAtom = sessionResponse.atoms[0];
      console.log('🎯 First atom for review:', {
        atomId: firstAtom.atomId,
        title: firstAtom.title,
        currentReviewLevel: firstAtom.currentReviewLevel
      });

      // Get detailed progression for the first atom to ensure we have the correct level
      let atomProgression;
      try {
        atomProgression = await unifiedReviewService.getAtomProgression(firstAtom.atomId);
        console.log('📊 First atom progression:', atomProgression);
      } catch (progressionError) {
        console.warn('⚠️ Could not get atom progression, using session data:', progressionError);
        atomProgression = {
          currentReviewLevel: firstAtom.currentReviewLevel,
          progressionStatus: firstAtom.progressionStatus,
          canProgress: true
        };
      }

      // Check if the atom can be reviewed
      if (!atomProgression.canProgress) {
        if (atomProgression.progressionStatus === 'WaitingForRetry') {
          throw new Error(`First atom is waiting for retry at Level ${atomProgression.currentReviewLevel}. Please try again later.`);
        } else if (atomProgression.progressionStatus === 'AllLevelsCompleted') {
          throw new Error('First atom has been mastered at all levels. Please check for other atoms.');
        }
      }

      // Route directly to the appropriate level interface
      const level = atomProgression.currentReviewLevel;
      let levelUrl: string;

      switch (level) {
        case 1:
          levelUrl = `/review/session/level1?sessionId=${sessionResponse.sessionId}&atomId=${firstAtom.atomId}&unified=true`;
          break;
        case 2:
          levelUrl = `/review/session/level2?sessionId=${sessionResponse.sessionId}&atomId=${firstAtom.atomId}&unified=true`;
          break;
        case 3:
          levelUrl = `/review/session/level3?sessionId=${sessionResponse.sessionId}&atomId=${firstAtom.atomId}&unified=true`;
          break;
        default:
          throw new Error(`Invalid review level: ${level}`);
      }

      console.log(`🔗 Routing directly to Level ${level} interface:`, levelUrl);
      router.push(levelUrl);

      console.log('✅ Direct level navigation initiated');
    } catch (error) {
      console.error('❌ Error starting review session:', error);
      setError(`Failed to start review session: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setStartingSession(false);
    }
  };







  // Pagination logic
  const totalPages = Math.ceil(totalAtoms / atomsPerPage)
  const startIndex = (currentPage - 1) * atomsPerPage
  const endIndex = startIndex + atomsPerPage
  const currentAtoms = reviewAtoms.slice(startIndex, endIndex)



  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
      {/* Fixed Notion-style Sidebar */}
      <Sidebar
        todayReviewCount={totalAtoms - learnedToday}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />

      {/* Main Content */}
      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden transition-all duration-300 ease-in-out`}>
        {/* Header */}
        <ReviewHeader
          totalAtoms={totalAtoms}
          learnedToday={learnedToday}
          estimatedTime={reviewMetadata?.estimatedReviewTimeMinutes || reviewAtoms.reduce((total, atom) => total + parseInt(atom.details.estimatedStudyTime), 0)}
          onStartReview={handleStartReview}
          startingSession={startingSession}
        />

        {/* Progress Bar */}
        <div className="px-6 pb-4">
          <ReviewProgressBar learnedToday={learnedToday} totalAtoms={totalAtoms} />
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden p-6">
          <div className="max-w-7xl mx-auto h-full flex flex-col">
            {/* Loading State */}
            {loading && <LoadingState />}

            {/* Error State */}
            {error && !loading && <ErrorState error={error} />}

            {/* Empty State */}
            {!loading && !error && reviewAtoms.length === 0 && <EmptyState />}

            {/* Atoms Grid */}
            {!loading && !error && reviewAtoms.length > 0 && (
              <AtomGrid atoms={currentAtoms} />
            )}

            {/* Pagination Controls */}
            {!loading && !error && reviewAtoms.length > 0 && (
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