'use client'
import { useState, useEffect } from 'react'
import { Clock, Play, ChevronRight, X, BookOpen, Target, BarChart3, ChevronLeft } from 'lucide-react'

import NotionSidebar from '@/components/NotionSidebar'
import { reviewService, GetDueReviewsResponse, ReviewAtom } from '@/services/reviewService'
import { getCurrentUserId } from '@/utils/auth'
import { formatRelativeTime, isOverdue, debugTimezone } from '@/utils/timezone'

interface Atom {
  id: number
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
  details: {
    fullContent: string
    examples: string[]
    relatedNote: {
      title: string
      createdAt: string
      id: number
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
  const [selectedAtom, setSelectedAtom] = useState<Atom | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [reviewAtoms, setReviewAtoms] = useState<Atom[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reviewMetadata, setReviewMetadata] = useState<GetDueReviewsResponse | null>(null)

  const atomsPerPage = 4
  const totalAtoms = reviewMetadata?.TotalCount || reviewAtoms.length
  const learnedToday = Math.max(0, totalAtoms - reviewAtoms.length) // Atoms completed today

  // Function to convert ReviewAtom to Atom interface
  const convertReviewAtomToAtom = (reviewAtom: ReviewAtom, index: number): Atom => {
    const masteryLevel = Math.round((reviewAtom.EaseFactor || 2.5) * 20); // Convert ease factor to percentage
    const difficulty = Math.round((reviewAtom.DifficultyScore || 0.5) * 5); // Convert to 1-5 scale

    const content = reviewAtom.Content || 'No content available';

    // Use Title field if available, otherwise extract from content
    const getTitle = (): string => {
      if (reviewAtom.Title && reviewAtom.Title.trim()) {
        console.log('🔍 Using provided title:', reviewAtom.Title.trim());
        return reviewAtom.Title.trim();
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
      id: index + 1,
      title: getTitle(),
      content: content,
      preview: content.length > 150 ? content.substring(0, 150) + '...' : content,
      source: `Note ${reviewAtom.NoteId || 'Unknown'}`,
      difficulty,
      lastReview: reviewAtom.LastReviewDate ? formatRelativeTime(reviewAtom.LastReviewDate) : 'Never',
      masteryLevel,
      category: reviewAtom.Type || 'General',
      reviewCount: reviewAtom.ReviewCount || 0,
      nextReview: reviewAtom.NextReviewDate ? (isOverdue(reviewAtom.NextReviewDate) ? 'Overdue' : 'Today') : 'Today',
      details: {
        fullContent: content,
        examples: [], // We don't have examples in ReviewAtom, so empty array
        relatedNote: {
          title: `Note ${reviewAtom.NoteId || 'Unknown'}`,
          createdAt: reviewAtom.CreatedAt ? new Date(reviewAtom.CreatedAt).toLocaleDateString() : 'Unknown',
          id: parseInt(reviewAtom.NoteId || '0') || index + 100
        },
        tags: reviewAtom.Tags || [],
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
        setLoading(true);
        setError(null);

        const userId = getCurrentUserId();
        console.log('Fetching review atoms for user:', userId);

        // Get both the atoms and metadata
        const metadata = await reviewService.getDueReviewsWithMetadata(userId);

        if (metadata) {
          setReviewMetadata(metadata);

          // Debug timezone information
          console.log('🕐 Server Time (UTC):', metadata.ServerTimeUtc);
          console.log('🌍 User Timezone:', metadata.UserTimezone);
          if (metadata.DueAtoms.length > 0) {
            debugTimezone(metadata.DueAtoms[0].NextReviewDate || '');
          }

          // Debug: Check if Title field is present in the API response
          if (metadata.DueAtoms.length > 0) {
            console.log('🔍 Sample ReviewAtom from API:', metadata.DueAtoms[0]);
            console.log('🔍 Title field present:', !!metadata.DueAtoms[0].Title);
            console.log('🔍 Title value:', metadata.DueAtoms[0].Title);
            console.log('🔍 Content preview:', metadata.DueAtoms[0].Content?.substring(0, 100));
          }

          // Convert ReviewAtom[] to Atom[]
          const convertedAtoms = metadata.DueAtoms.map(convertReviewAtomToAtom);
          setReviewAtoms(convertedAtoms);

          console.log('Successfully loaded review atoms:', convertedAtoms.length);
          if (convertedAtoms.length > 0) {
            console.log('🔍 Sample converted atom title:', convertedAtoms[0]?.title);
            console.log('🔍 Sample converted atom content preview:', convertedAtoms[0]?.content?.substring(0, 100));
          }
        } else {
          // No data available from API
          console.warn('No review atoms data received from API');
          setReviewAtoms([]);
        }
      } catch (err) {
        console.error('Error fetching review atoms:', err);
        setError('Failed to load review atoms. Please try again.');
        setReviewAtoms([]);
      } finally {
        setLoading(false);
      }
    };

    fetchReviewAtoms();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps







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

  // Pagination logic
  const totalPages = Math.ceil(totalAtoms / atomsPerPage)
  const startIndex = (currentPage - 1) * atomsPerPage
  const endIndex = startIndex + atomsPerPage
  const currentAtoms = reviewAtoms.slice(startIndex, endIndex)
  const progressPercentage = (learnedToday / totalAtoms) * 100



  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)]">
      <div className="flex relative h-full">
        {/* Notion-style Sidebar */}
        <NotionSidebar todayReviewCount={totalAtoms - learnedToday} />

        {/* Main Content */}
        <main className="flex-1 bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden">
          {/* Header */}
          <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10">
            <div className="px-6 py-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-6">
                  <div>
                    <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">Today&apos;s Learning</h1>
                    <p className="text-sm text-[var(--foreground-secondary)]">
                      {totalAtoms - learnedToday} atoms remaining • {reviewMetadata?.EstimatedReviewTimeMinutes || reviewAtoms.reduce((total, atom) => total + parseInt(atom.details.estimatedStudyTime), 0)} min total
                    </p>
                  </div>
                </div>

                <button className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-medium py-2 px-4 rounded-md transition-all duration-200 flex items-center space-x-2 text-sm shadow-sm">
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Review</span>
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
                    <button
                      onClick={() => window.location.reload()}
                      className="bg-[var(--primary)] text-white px-4 py-2 rounded-md hover:bg-[var(--primary)]/90 transition-colors"
                    >
                      Try Again
                    </button>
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
                    onClick={() => setSelectedAtom(atom)}
                    className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 hover:shadow-lg transition-all duration-200 cursor-pointer group"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 rounded-md text-xs font-medium ${getCategoryColor(atom.category)}`}>
                          {atom.category}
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

      {/* Atom Detail Modal */}
      {selectedAtom && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--card)] rounded-xl max-w-4xl w-full h-[90vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="border-b border-[var(--border)] p-6 flex-shrink-0">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${getCategoryColor(selectedAtom.category)}`}>
                      {selectedAtom.category}
                    </span>
                    <span className="px-2 py-1 rounded text-xs font-medium bg-[var(--accent)] text-[var(--foreground-secondary)]">
                      {selectedAtom.details.estimatedStudyTime}
                    </span>
                    {selectedAtom.nextReview === 'Overdue' && (
                      <span className="px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-700">
                        Overdue
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl font-bold text-[var(--foreground)] mb-3 leading-tight">
                    {selectedAtom.title}
                  </h1>
                  <div className="flex items-center gap-4 text-sm text-[var(--foreground-secondary)]">
                    <span>{selectedAtom.reviewCount} reviews</span>
                    <span>•</span>
                    <span>Level {selectedAtom.difficulty}</span>
                    <span>•</span>
                    <span>Last: {selectedAtom.lastReview}</span>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedAtom(null)}
                  className="p-2 hover:bg-[var(--accent)] rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-[var(--foreground-secondary)]" />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-6 flex-1 overflow-hidden">
              <div className="space-y-4 h-full overflow-hidden flex flex-col">
                {/* Progress */}
                <div className="bg-gradient-to-r from-[var(--primary-light)] to-[var(--accent)] rounded-lg p-4 border border-[var(--border)] flex-shrink-0">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-[var(--foreground)]">Mastery Progress</h3>
                    <span className="text-3xl font-bold text-[var(--primary)]">{selectedAtom.masteryLevel}%</span>
                  </div>
                  <div className="w-full bg-[var(--background)] rounded-full h-4 mb-4 shadow-inner">
                    <div
                      className="bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] h-4 rounded-full transition-all duration-500 shadow-sm"
                      style={{ width: `${selectedAtom.masteryLevel}%` }}
                    ></div>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div className="bg-[var(--card)]/60 rounded-lg p-2">
                      <div className="text-lg font-bold text-[var(--foreground)]">{selectedAtom.reviewCount}</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Reviews</div>
                    </div>
                    <div className="bg-[var(--card)]/60 rounded-lg p-2">
                      <div className="text-lg font-bold text-[var(--foreground)]">Level {selectedAtom.difficulty}</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Difficulty</div>
                    </div>
                    <div className="bg-[var(--card)]/60 rounded-lg p-2">
                      <div className="text-lg font-bold text-[var(--foreground)]">{selectedAtom.lastReview}</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Last Review</div>
                    </div>
                  </div>
                </div>

                {/* Content */}
                <div className="space-y-4 flex-1 overflow-hidden">
                  <div>
                    <h3 className="text-lg font-semibold text-[var(--foreground)] mb-3">Description</h3>
                    <p className="text-[var(--foreground-secondary)] leading-relaxed bg-[var(--accent)] rounded-lg p-4">
                      {selectedAtom.details.fullContent}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-[var(--foreground)] mb-3">Examples</h3>
                    <div className="space-y-3">
                      {selectedAtom.details.examples.map((example, index) => (
                        <div key={index} className="bg-[var(--background)] border border-[var(--border)] rounded-lg p-4">
                          <code className="text-sm text-[var(--foreground)] font-mono">{example}</code>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Related Note */}
                <div>
                  <h3 className="text-lg font-semibold text-[var(--foreground)] mb-3">Related Note</h3>
                  <div className="flex items-center justify-between p-4 bg-[var(--primary-light)] border border-[var(--border)] rounded-lg hover:bg-[var(--accent)] transition-colors cursor-pointer">
                    <div>
                      <div className="font-medium text-[var(--foreground)]">{selectedAtom.details.relatedNote.title}</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">{selectedAtom.details.relatedNote.createdAt}</div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[var(--primary)]" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Tags */}
                  <div>
                    <h3 className="text-lg font-semibold text-[var(--foreground)] mb-3">Tags</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedAtom.details.tags.map((tag, index) => (
                        <span key={index} className="px-3 py-1 bg-[var(--accent)] text-[var(--foreground)] text-sm rounded-full">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Performance Trend */}
                  <div>
                    <h3 className="text-lg font-semibold text-[var(--foreground)] mb-3">Performance</h3>
                    <div className="space-y-2">
                      {selectedAtom.details.studyHistory.slice(0, 3).map((entry, index) => (
                        <div key={index} className="flex items-center justify-between text-sm">
                          <span className="text-[var(--foreground-secondary)]">{entry.date.split(',')[0]}</span>
                          <span className={`font-medium px-2 py-1 rounded ${entry.performance >= 80 ? 'bg-green-100 text-green-700' : entry.performance >= 60 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                            {entry.performance}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}