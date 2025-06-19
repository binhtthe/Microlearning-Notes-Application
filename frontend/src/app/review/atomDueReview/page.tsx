'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

import Sidebar from '@/components/Sidebar'
import { reviewService, GetDueReviewsResponse } from '@/services/reviewService'
import { getCurrentUserId } from '@/utils/auth'
import { debugTimezone } from '@/utils/timezone'
import { Atom, convertReviewAtomToAtom } from '@/utils/atomConversion'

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
            debugTimezone(metadata.dueAtoms[0].nextReviewDate || '');

            // Debug: Check if title field is present in the API response
            console.log('🔍 Sample ReviewAtom from API:', metadata.dueAtoms[0]);
            console.log('🔍 title field present:', !!metadata.dueAtoms[0].title);
            console.log('🔍 title value:', metadata.dueAtoms[0].title);
            console.log('🔍 content preview:', metadata.dueAtoms[0].content?.substring(0, 100));
            console.log('🔍 reviewLevel field present:', !!metadata.dueAtoms[0].reviewLevel);
            console.log('🔍 reviewLevel value:', metadata.dueAtoms[0].reviewLevel);

            // Convert ReviewAtom[] to Atom[]
            console.log('🔄 Converting ReviewAtoms to UI Atoms...');
            const convertedAtoms = metadata.dueAtoms.map(convertReviewAtomToAtom);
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

  // Handle starting a review session
  const handleStartReview = async () => {
    setStartingSession(true);
    try {
      const userId = getCurrentUserId();
      console.log('🚀 Starting review session from main review page...');
      console.log('📊 Available atoms for session:', reviewAtoms.length);

      // Get the first atom to review
      if (reviewAtoms.length === 0) {
        throw new Error('No atoms available for review');
      }

      const firstAtom = reviewAtoms[0];
      console.log('🎯 First atom to review:', firstAtom);

      // Check if we're in development mode to avoid CORS errors
      const isDevelopment = process.env.NODE_ENV === 'development' || window.location.hostname === 'localhost';
      
      if (isDevelopment) {
        console.log('🔧 Development mode detected, using local session to avoid CORS issues');
        
        // Create a local session ID for development
        const localSessionId = `local-session-${Date.now()}`;
        console.log('🔧 Using local session ID for development:', localSessionId);

        // Navigate to Level 1 with local session ID
        const level1Url = `/review/session/level1?sessionId=${localSessionId}&atomId=${firstAtom.id}`;
        console.log('🔗 Navigating to Level 1 with local session:', level1Url);
        router.push(level1Url);
      } else {
        try {
          // Try to start a review session with the backend (production only)
          const sessionData = await reviewService.startReviewSession(userId, 20);
          console.log('✅ Session started successfully:', sessionData.sessionId);
          console.log('📋 Session data:', sessionData);

          // Ensure we have a valid session ID
          if (!sessionData.sessionId) {
            throw new Error('No session ID returned from server');
          }

          // Navigate to Level 1 with the session ID from backend
          const level1Url = `/review/session/level1?sessionId=${sessionData.sessionId}&atomId=${firstAtom.id}`;
          console.log('🔗 Navigating to Level 1 with backend session:', level1Url);
          router.push(level1Url);
        } catch (apiError) {
          console.warn('⚠️ Backend session creation failed, using local session:', apiError);
          
          // Fallback: Create a local session ID for production errors
          const localSessionId = `local-session-${Date.now()}`;
          console.log('🔧 Using local session ID as fallback:', localSessionId);

          // Navigate to Level 1 with local session ID
          const level1Url = `/review/session/level1?sessionId=${localSessionId}&atomId=${firstAtom.id}`;
          console.log('🔗 Navigating to Level 1 with local session:', level1Url);
          router.push(level1Url);
        }
      }

      console.log('✅ Navigation initiated');
    } catch (error) {
      console.error('❌ Error starting review session:', error);

      // Show error to user instead of silently falling back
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
  const progressPercentage = (learnedToday / totalAtoms) * 100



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