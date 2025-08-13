'use client'
import { useState, useEffect, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

import Sidebar from '@/components/Sidebar'
import { reviewService, GetDueReviewsResponse, ReviewAtom } from '@/services/unifiedReviewService'
import { getCurrentUserId } from '@/utils/auth'
// import { debugTimezone } from '@/utils/timezone' // Removed - using priority-based algorithm
import { Atom, convertReviewAtomToAtom } from '@/utils/atomConversion'

// Import review components
import ReviewHeader from '@/components/review/ReviewHeader'
import AtomGrid from '@/components/review/AtomGrid'
import PaginationControls from '@/components/review/PaginationControls'
import { LoadingState, ErrorState, EmptyState } from '@/components/review/ReviewStates'
import { usePauseSessionNotification } from '@/components/review/PauseSessionNotification'
import Notification from '@/components/common/Notification'

function TodaysAtomReviewPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [currentPage, setCurrentPage] = useState(1)
  const [reviewAtoms, setReviewAtoms] = useState<Atom[]>([])
  const [rawReviewAtoms, setRawReviewAtoms] = useState<ReviewAtom[]>([]) // Store raw review atoms with level statistics
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reviewMetadata, setReviewMetadata] = useState<GetDueReviewsResponse | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [startingSession, setStartingSession] = useState(false)
  const [hasExistingSession, setHasExistingSession] = useState(false)
  const [isExistingSessionPaused, setIsExistingSessionPaused] = useState(false)
  const [notification, setNotification] = useState<{ title: string; message: string; type: 'success' | 'error' } | null>(null)

  // Pause session notification hook
  const { showNotification, NotificationContainer } = usePauseSessionNotification()

  // Ref to track if notification has been shown to prevent duplicate notifications
  const notificationShownRef = useRef(false)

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

  // Check for notification parameters on page load
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      const notificationType = url.searchParams.get('notification')
      const atomTitle = url.searchParams.get('atomTitle')

      if (notificationType && atomTitle) {
        // Show notification based on type
        if (notificationType === 'deleted') {
          setNotification({
            title: 'Atom Deleted',
            message: `"${atomTitle}" has been moved to the trash successfully.`,
            type: 'success'
          })
        } else if (notificationType === 'archived') {
          setNotification({
            title: 'Atom Archived',
            message: `"${atomTitle}" has been archived successfully.`,
            type: 'success'
          })
        }

        // Clean up URL parameters
        url.searchParams.delete('notification')
        url.searchParams.delete('atomTitle')
        window.history.replaceState({}, '', url.toString())

        // Auto-hide notification after 3 seconds
        setTimeout(() => {
          setNotification(null)
        }, 3000)
      }
    }
  }, [])

  // Check for pause session notification on page load
  useEffect(() => {
    // Prevent duplicate notifications
    if (notificationShownRef.current) {
      return;
    }

    const fromPause = searchParams.get('fromPause');
    const sessionId = searchParams.get('sessionId');
    const atomTitle = searchParams.get('atomTitle');
    const currentLevel = searchParams.get('currentLevel');

    if (fromPause === 'true' && sessionId && atomTitle && currentLevel) {
      console.log('🎯 Detected pause session redirect, showing notification');

      // Mark notification as shown
      notificationShownRef.current = true;

      // Show the pause session notification
      showNotification(
        sessionId,
        decodeURIComponent(atomTitle),
        parseInt(currentLevel, 10) || 1
      );

      // Clean up URL parameters immediately to avoid showing notification on refresh
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('fromPause');
      newUrl.searchParams.delete('sessionId');
      newUrl.searchParams.delete('atomTitle');
      newUrl.searchParams.delete('currentLevel');

      // Replace the current URL without the pause parameters
      window.history.replaceState({}, '', newUrl.toString());
    }
  }, [searchParams, showNotification]);

  // Check for existing sessions to determine button state (READ-ONLY operation)
  // This checks the backend directly and doesn't create new sessions
  useEffect(() => {
    const checkExistingSession = async () => {
      try {
        const userId = getCurrentUserId();
        console.log('✅ Successfully got user ID for session check:', userId);

        console.log('🔍 Checking for existing DAILY session (backend-based)...');
        console.log('🔍 User ID:', userId);

        // This is a READ-ONLY check that queries the backend directly for DAILY sessions
        const sessionCheck = await reviewService.checkForExistingDailySessionBackend(userId);

        console.log('🔍 Raw session check response:', sessionCheck);

        setHasExistingSession(sessionCheck.hasSession);
        setIsExistingSessionPaused(sessionCheck.isPaused || false);

        console.log('🔍 Session check result (READ-ONLY):', {
          hasSession: sessionCheck.hasSession,
          isPaused: sessionCheck.isPaused,
          sessionId: sessionCheck.sessionData?.sessionId
        });

        console.log('🔍 Button state will be:', {
          hasExistingSession: sessionCheck.hasSession,
          buttonText: sessionCheck.hasSession ? 'Continue Unified Session' : 'Start Unified Session',
          buttonColor: sessionCheck.hasSession ? 'blue' : 'green'
        });
      } catch (error) {
        console.error('❌ Error checking for existing session:', error);
        // Default to no existing session on error
        setHasExistingSession(false);
        setIsExistingSessionPaused(false);
      }
    };

    // Check on component mount
    checkExistingSession();

    // Also check when the page becomes visible again (user returns from session page)
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        console.log('📱 Page became visible, re-checking for existing session...');
        checkExistingSession();
      }
    };

    // Add event listener for page visibility changes
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Also check when window gains focus (user returns to tab)
    const handleFocus = () => {
      console.log('🎯 Window gained focus, re-checking for existing session...');
      checkExistingSession();
    };

    window.addEventListener('focus', handleFocus);

    // Cleanup event listeners
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  // Fetch review atoms on component mount using Today's atom review priority system
  useEffect(() => {
    const fetchReviewAtoms = async () => {
      try {
        console.log('🚀 Starting to fetch Today\'s priority-based review atoms...');
        setLoading(true);
        setError(null);

        let userId: string;
        try {
          userId = getCurrentUserId();
          console.log('✅ Successfully got user ID for Today\'s review atoms:', userId);
        } catch (authError) {
          console.warn('❌ Authentication required:', authError);
          setError('Authentication required. Please log in to view your review atoms.');
          setReviewAtoms([]);
          setLoading(false);
          // Redirect to login page after a short delay
          setTimeout(() => {
            window.location.href = '/auth/login';
          }, 2000);
          return;
        }

        console.log('📡 Getting Today\'s due review atoms (GET request)...');

        // Use GET method to retrieve today's atoms without starting a session
        // Get more atoms for the full list view, but session will use top 15
        const metadata = await reviewService.getTodayReviewAtoms(userId, 20);

        console.log('📦 Received due atoms metadata:', metadata);

        if (metadata && metadata.dueAtoms && metadata.dueAtoms.length > 0) {
          console.log('✅ Due atoms retrieved successfully');

          // Use the metadata directly from the GET request

          setReviewMetadata(metadata);

          // Debug session information
          console.log('🕐 Session Time:', new Date().toISOString());
          console.log('📊 Total Atoms:', metadata.totalCount);
          console.log('📊 Priority-based Atoms:', metadata.dueAtoms?.length || 0);
          console.log('📊 Estimated Time:', metadata.estimatedReviewTimeMinutes);
          console.log('📊 Level 1 Count:', metadata.level1Count);
          console.log('📊 Level 2 Count:', metadata.level2Count);
          console.log('📊 Level 3 Count:', metadata.level3Count);

          if (metadata.dueAtoms && metadata.dueAtoms.length > 0) {
            // Debug: Check atom structure
            console.log('🔍 Sample Priority-based Atom:', metadata.dueAtoms[0]);
            console.log('🔍 title field present:', !!metadata.dueAtoms[0].title);
            console.log('🔍 title value:', metadata.dueAtoms[0].title);
            console.log('🔍 content preview:', metadata.dueAtoms[0].content?.substring(0, 100));
            console.log('🔍 reviewLevel field present:', !!metadata.dueAtoms[0].reviewLevel);
            console.log('🔍 reviewLevel value:', metadata.dueAtoms[0].reviewLevel);

            // Fetch note titles for atoms that don't have noteTitle
            console.log('📡 Fetching missing note titles...');
            const atomsWithTitles = await fetchNoteTitlesForAtoms(metadata.dueAtoms);

            // Store raw review atoms with level statistics
            setRawReviewAtoms(atomsWithTitles);

            // Convert ReviewAtom[] to Atom[]
            console.log('🔄 Converting Priority-based Atoms to UI Atoms...');
            const convertedAtoms = atomsWithTitles.map((atom, index) => convertReviewAtomToAtom(atom, index));
            setReviewAtoms(convertedAtoms);

            console.log('✅ Successfully loaded Today\'s priority-based review atoms:', convertedAtoms.length);
            if (convertedAtoms.length > 0) {
              console.log('🔍 Sample converted atom title:', convertedAtoms[0]?.title);
              console.log('🔍 Sample converted atom content preview:', convertedAtoms[0]?.content?.substring(0, 100));
            }
          } else {
            console.log('📭 No priority-based atoms found in session');
            setReviewAtoms([]);
          }
        } else {
          // No data available from due atoms API - this is a normal state, not an error
          console.log('📭 No Today\'s review atoms available - user has completed all reviews for today');
          setReviewAtoms([]);
          // Don't set error - this will show the EmptyState component instead of ErrorState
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

  // Handle starting a unified review session with Today's priority-based atoms
  const handleStartReview = async () => {
    setStartingSession(true);
    try {
      const userId = getCurrentUserId();

      console.log('🚀 Starting Today\'s priority-based review session...');
      
      // First, check if we have an existing DAILY session to resume (not note-specific sessions)
      console.log('🔍 Checking for existing DAILY session to resume...');
      const existingSessionCheck = await reviewService.checkForExistingDailySession(userId);

      if (existingSessionCheck.hasSession && existingSessionCheck.sessionData) {
        console.log('✅ Found existing DAILY session to resume:', existingSessionCheck.sessionData.sessionId);

        // Resume the existing daily session directly (like the Resume button)
        const unifiedSessionUrl = `/reviews/unified/sessions?sessionId=${existingSessionCheck.sessionData.sessionId}`;
        console.log('🔗 Resuming existing DAILY session:', unifiedSessionUrl);
        router.push(unifiedSessionUrl);

        console.log('✅ Existing DAILY session resumed successfully');
        return;
      }

      // No existing session found, create a new one
      console.log('📝 No existing session found, creating new session...');
      console.log('📊 Available atoms for session:', reviewAtoms.length);

      // Check if we have atoms available for review
      if (reviewAtoms.length === 0) {
        throw new Error('No atoms available for Today\'s review');
      }

      console.log('🎯 Creating new unified session with Today\'s priority-ordered atoms');

      // Get or reuse today's unified session (15 atoms for daily session)
      const sessionResponse = await reviewService.getTodaysSession(userId, 15);

      console.log('✅ Today\'s priority-based session created:', sessionResponse.sessionId);
      console.log('📊 Session contains atoms:', sessionResponse.atoms.length);

      // Validate session has atoms
      if (sessionResponse.atoms.length === 0) {
        throw new Error('No atoms found in the Today\'s review session');
      }

      console.log('🎯 First priority atom for review:', {
        atomId: sessionResponse.atoms[0].atomId,
        title: sessionResponse.atoms[0].title,
        currentReviewLevel: sessionResponse.atoms[0].currentReviewLevel
      });

      // Route to the unified session interface (matches backend API structure)
      const unifiedSessionUrl = `/reviews/unified/sessions?sessionId=${sessionResponse.sessionId}`;

      console.log('🔗 Routing to Today\'s priority-based session interface:', unifiedSessionUrl);
      router.push(unifiedSessionUrl);

      console.log('✅ Today\'s priority-based session navigation initiated');
    } catch (error) {
      console.error('❌ Error starting Today\'s priority-based review session:', error);
      setError(`Failed to start Today's review session: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setStartingSession(false);
    }
  };







  // Pagination logic
  const totalPages = Math.ceil(totalAtoms / atomsPerPage)
  const startIndex = (currentPage - 1) * atomsPerPage
  const endIndex = startIndex + atomsPerPage
  const currentAtoms = reviewAtoms.slice(startIndex, endIndex)
  const currentRawAtoms = rawReviewAtoms.slice(startIndex, endIndex)



  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
      {/* Pause Session Notification */}
      <NotificationContainer />

      {/* Fixed Notion-style Sidebar */}
          <Sidebar
      sidebarCollapsed={sidebarCollapsed}
      setSidebarCollapsed={setSidebarCollapsed}
    />

      {/* Main Content */}
      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden transition-all duration-300 ease-in-out`}>
        {/* Header */}
        <ReviewHeader
          totalAtoms={totalAtoms}
          learnedToday={learnedToday}
          onStartReview={handleStartReview}
          startingSession={startingSession}
          hasExistingSession={hasExistingSession}
          isExistingSessionPaused={isExistingSessionPaused}
          onGuideClick={() => router.push('/reviews/unified/review-intro')}
        />



        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden p-6">
          <div className="max-w-7xl mx-auto h-full flex flex-col">

            {/* Loading State */}
            {loading && <LoadingState />}

            {/* Error State */}
            {error && !loading && <ErrorState error={error} />}

            {/* Empty State */}
            {!loading && !error && reviewAtoms.length === 0 && (
              <EmptyState
                message="No Today's Review Atoms Available"
                description="All your atoms have been reviewed today or no atoms are due for review. Check back tomorrow for new priority-based reviews!"
              />
            )}

            {/* Atoms Grid */}
            {!loading && !error && reviewAtoms.length > 0 && (
              <AtomGrid
                atoms={currentAtoms}
                reviewAtoms={currentRawAtoms}
                useEnhancedCards={false}
                onStartReview={(atomId) => {
                  // Navigate to review session for this specific atom
                  router.push(`/reviews/unified/session?atomId=${atomId}&sessionType=daily`);
                }}
                showReviewButton={true}
              />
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
  )
}

export default function TodaysAtomReviewPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <TodaysAtomReviewPageContent />
    </Suspense>
  )
}
