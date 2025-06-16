'use client'
import { useState, useEffect } from 'react'
import { Clock, Play, ChevronRight, X, BookOpen, Target, BarChart3, ChevronLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

import Sidebar from '@/components/Sidebar'
import { reviewService, GetDueReviewsResponse, ReviewAtom } from '@/services/reviewService'
import { getCurrentUserId } from '@/utils/auth'
import { formatRelativeTime, isOverdue, debugTimezone } from '@/utils/timezone'

interface Atom {
  id: string
  title: string
  content: string
  preview: string
  source: string
  difficulty: number
  lastReview: string
  masteryLevel: number
  category: string
  reviewCount: number
  nextReview: string
  reviewLevel: number // Review level (1, 2, or 3) indicating which level this atom is due for
  details: {
    fullContent: string
    examples: string[]
    relatedNote: {
      title: string
      createdAt: string
      id: string
    }
    tags: string[]
    studyHistory: Array<{
      date: string
      performance: number
    }>
    estimatedStudyTime: string
  }
}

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

  // Function to convert ReviewAtom to Atom interface
  const convertReviewAtomToAtom = (reviewAtom: ReviewAtom, index: number): Atom => {
    const masteryLevel = Math.round((reviewAtom.easeFactor || 2.5) * 20); // Convert ease factor to percentage
    const difficulty = Math.round((reviewAtom.difficultyScore || 0.5) * 5); // Convert to 1-5 scale

    const content = reviewAtom.content || 'No content available';

    // Use title field if available, otherwise extract from content
    const getTitle = (): string => {
      if (reviewAtom.title && reviewAtom.title.trim()) {
        console.log('🔍 Using provided title:', reviewAtom.title.trim());
        return reviewAtom.title.trim();
      }

      // Fallback: Extract title from content with improved logic
      const extractTitle = (text: string): string => {
        if (!text || text.trim().length === 0) {
          return 'Untitled Atom';
        }

        // Clean the text first
        const cleanText = text.trim();

        // Try to get first sentence (ending with . ! or ?)
        const firstSentence = cleanText.match(/^[^.!?]*[.!?]/);
        if (firstSentence && firstSentence[0].length > 10 && firstSentence[0].length <= 100) {
          const extractedTitle = firstSentence[0].trim().replace(/[.!?]+$/, '');
          console.log('🔍 Extracted title from first sentence:', extractedTitle);
          return extractedTitle;
        }

        // Try to get first line if it's reasonable length
        const firstLine = cleanText.split('\n')[0];
        if (firstLine.length > 10 && firstLine.length <= 100) {
          console.log('🔍 Extracted title from first line:', firstLine.trim());
          return firstLine.trim();
        }

        // Fallback to first 80 characters, but try to break at word boundary
        if (cleanText.length <= 80) {
          console.log('🔍 Using full content as title (short):', cleanText);
          return cleanText;
        }

        const truncated = cleanText.substring(0, 80);
        const lastSpace = truncated.lastIndexOf(' ');
        if (lastSpace > 40) {
          const extractedTitle = truncated.substring(0, lastSpace) + '...';
          console.log('🔍 Extracted title (truncated at word):', extractedTitle);
          return extractedTitle;
        }

        const extractedTitle = truncated + '...';
        console.log('🔍 Extracted title (truncated):', extractedTitle);
        return extractedTitle;
      };

      return extractTitle(content);
    };

    return {
      id: reviewAtom.atomId || `atom-${index + 1}`,
      title: getTitle(),
      content: content,
      preview: content.length > 150 ? content.substring(0, 150) + '...' : content,
      source: `Note ${reviewAtom.noteId || 'Unknown'}`,
      difficulty,
      lastReview: reviewAtom.lastReviewDate ? formatRelativeTime(reviewAtom.lastReviewDate) : 'Never',
      masteryLevel,
      category: reviewAtom.type || 'General',
      reviewCount: reviewAtom.reviewCount || 0,
      nextReview: reviewAtom.nextReviewDate ? (isOverdue(reviewAtom.nextReviewDate) ? 'Overdue' : 'Today') : 'Today',
      reviewLevel: reviewAtom.reviewLevel || 1, // Default to Level 1 if not specified
      details: {
        fullContent: content,
        examples: [], // We don't have examples in ReviewAtom, so empty array
        relatedNote: {
          title: `Note ${reviewAtom.noteId || 'Unknown'}`,
          createdAt: reviewAtom.createdAt ? new Date(reviewAtom.createdAt).toLocaleDateString() : 'Unknown',
          id: reviewAtom.noteId || `note-${index + 100}`
        },
        tags: reviewAtom.tags || [],
        studyHistory: [], // We don't have study history in ReviewAtom, so empty array
        estimatedStudyTime: '5 min' // Default estimate
      }
    };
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





  const getMasteryColorClass = (level: number) => {
    if (level >= 80) return 'text-green-600 bg-green-50'
    if (level >= 60) return 'text-amber-600 bg-amber-50'
    if (level >= 40) return 'text-indigo-600 bg-indigo-50'
    return 'text-red-600 bg-red-50'
  }

  const getCategoryColor = (category: string) => {
    const colors = {
      'React': 'bg-blue-100 text-blue-700 border-blue-200',
      'Learning Theory': 'bg-green-100 text-green-700 border-green-200',
      'Data Visualization': 'bg-purple-100 text-purple-700 border-purple-200',
      'CSS': 'bg-pink-100 text-pink-700 border-pink-200',
      'Algorithms': 'bg-orange-100 text-orange-700 border-orange-200',
      'Web Development': 'bg-cyan-100 text-cyan-700 border-cyan-200',
      'Machine Learning': 'bg-indigo-100 text-indigo-700 border-indigo-200',
      'Database': 'bg-emerald-100 text-emerald-700 border-emerald-200',
      'Architecture': 'bg-violet-100 text-violet-700 border-violet-200',
      'JavaScript': 'bg-yellow-100 text-yellow-700 border-yellow-200',
      'DevOps': 'bg-slate-100 text-slate-700 border-slate-200',
      'Design Patterns': 'bg-rose-100 text-rose-700 border-rose-200',
      'Version Control': 'bg-teal-100 text-teal-700 border-teal-200'
    }
    return colors[category as keyof typeof colors] || 'bg-gray-100 text-gray-700 border-gray-200'
  }

  const getReviewLevelColor = (level: number) => {
    switch (level) {
      case 1:
        return 'bg-emerald-100 text-emerald-700 border-emerald-200'
      case 2:
        return 'bg-amber-100 text-amber-700 border-amber-200'
      case 3:
        return 'bg-purple-100 text-purple-700 border-purple-200'
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200'
    }
  }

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
          <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10">
            <div className="px-6 py-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-6">
                  <div>
                    <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">Today&apos;s Learning</h1>
                    <p className="text-sm text-[var(--foreground-secondary)]">
                      {totalAtoms - learnedToday} atoms remaining • {reviewMetadata?.estimatedReviewTimeMinutes || reviewAtoms.reduce((total, atom) => total + parseInt(atom.details.estimatedStudyTime), 0)} min total
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleStartReview}
                  disabled={startingSession || reviewAtoms.length === 0}
                  className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-md transition-all duration-200 flex items-center space-x-2 text-sm shadow-sm"
                >
                  {startingSession ? (
                    <>
                      <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-white"></div>
                      <span>Starting...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Start Review</span>
                    </>
                  )}
                </button>
              </div>

              {/* Progress Bar */}
              <div className="relative w-full bg-gray-200 rounded-full h-1.5">
                <div
                  className="bg-gradient-to-r from-purple-400 via-pink-400 to-purple-500 h-1.5 rounded-full transition-all duration-500 relative"
                  style={{ width: `${progressPercentage}%` }}
                >
                  {/* Progress text on the bar */}
                  <span className="absolute right-2 top-0 transform -translate-y-6 text-xs text-purple-600 font-medium">
                    {learnedToday}
                    {/* /{totalAtoms} */}
                  </span>
                </div>
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <div className="flex-1 overflow-hidden p-6">
            <div className="max-w-7xl mx-auto h-full flex flex-col">
              {/* Loading State */}
              {loading && (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
                    <p className="text-[var(--foreground-secondary)]">Loading your review atoms...</p>
                  </div>
                </div>
              )}

              {/* Error State */}
              {error && !loading && (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <div className="text-red-500 mb-4">
                      <X className="w-12 h-12 mx-auto" />
                    </div>
                    <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Failed to Load Review Atoms</h3>
                    <p className="text-[var(--foreground-secondary)] mb-4">{error}</p>
                    <div className="flex items-center justify-center space-x-3">
                      {error.includes('log in') ? (
                        <Link href="/login">
                          <button className="bg-[var(--primary)] text-white px-4 py-2 rounded-md hover:bg-[var(--primary)]/90 transition-colors">
                            Go to Login
                          </button>
                        </Link>
                      ) : (
                        <button
                          onClick={() => window.location.reload()}
                          className="bg-[var(--primary)] text-white px-4 py-2 rounded-md hover:bg-[var(--primary)]/90 transition-colors"
                        >
                          Try Again
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Empty State */}
              {!loading && !error && reviewAtoms.length === 0 && (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <div className="text-[var(--foreground-secondary)] mb-4">
                      <Target className="w-12 h-12 mx-auto" />
                    </div>
                    <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">No Review Atoms Due</h3>
                    <p className="text-[var(--foreground-secondary)]">Great job! You&apos;re all caught up with your reviews.</p>
                  </div>
                </div>
              )}

              {/* Atoms Grid */}
              {!loading && !error && reviewAtoms.length > 0 && (
                <div className="flex-1 overflow-hidden">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 h-full">
                {currentAtoms.map((atom) => (
                  <div
                    key={atom.id}
                    onClick={() => router.push(`/atoms/${atom.id}`)}
                    className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 hover:shadow-lg transition-all duration-200 cursor-pointer group"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 rounded-md text-xs font-medium ${getCategoryColor(atom.category)}`}>
                          {atom.category}
                        </span>
                        <span className={`px-2 py-1 rounded-md text-xs font-medium border ${getReviewLevelColor(atom.reviewLevel)}`}>
                          Level {atom.reviewLevel}
                        </span>
                        {atom.nextReview === 'Overdue' && (
                          <span className="px-2 py-1 rounded-md text-xs font-medium bg-red-100 text-red-700">
                            Overdue
                          </span>
                        )}
                      </div>
                      <div className={`text-sm font-semibold px-2 py-1 rounded-md ${getMasteryColorClass(atom.masteryLevel)}`}>
                        {atom.masteryLevel}%
                      </div>
                    </div>

                    {/* Content */}
                    <div className="mb-4">
                      <h3 className="text-lg font-bold text-[var(--foreground)] mb-2 line-clamp-2 leading-tight group-hover:text-[var(--primary)] transition-colors">
                        {atom.title}
                      </h3>
                      <p className="text-sm text-[var(--foreground-secondary)] line-clamp-2 mb-3">
                        {atom.preview}
                      </p>
                      <div className="flex items-center space-x-1 text-xs text-[var(--muted)]">
                        <BookOpen className="w-3 h-3" />
                        <span>{atom.source}</span>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-between text-sm text-[var(--foreground-secondary)]">
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-1">
                          <Clock className="w-4 h-4" />
                          <span>{atom.details.estimatedStudyTime}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Target className="w-4 h-4" />
                          <span>Level {atom.difficulty}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <BarChart3 className="w-4 h-4" />
                          <span>{atom.reviewCount} reviews</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--muted)] group-hover:text-[var(--primary)] transition-colors" />
                    </div>
                  </div>
                ))}
                  </div>
                </div>
              )}

              {/* Pagination Controls */}
              {!loading && !error && reviewAtoms.length > 0 && (
              <div className="flex items-center justify-between mt-2.5">
                <div className="text-sm text-[var(--foreground-secondary)]">
                  Showing {startIndex + 1}-{Math.min(endIndex, totalAtoms)} of {totalAtoms} atoms
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="flex items-center space-x-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`px-3 py-1 rounded-md text-sm transition-colors ${
                          currentPage === page
                            ? 'bg-[var(--primary)] text-white'
                            : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)]'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              )}
            </div>
          </div>

        </main>
    </div>
  )
}