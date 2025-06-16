'use client'
import { jwtDecode } from 'jwt-decode'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { reviewService, type ReviewAtom, type GetDueReviewsResponse } from '@/services/reviewService'


import { useEffect, useState, useCallback } from 'react'
import {
  Brain,
  BookOpen,
  Target,
  TrendingUp,
  Calendar,
  Clock,
  Zap,
  BarChart3,
  Plus,
  ChevronRight,
  Network,
  Loader2,
  AlertCircle
} from 'lucide-react'

// UI-friendly atom interface for the dashboard
interface UIReviewAtom {
  id: string
  title: string
  content: string
  difficulty: number
  lastReview: string
  masteryLevel: number
  category: string
  tags: string[]
  reviewCount: number
  nextReview: string
}

export default function Dashboard() {
  const router = useRouter()

  interface JwtPayload {
  email: string
  firstname?: string
  lastname?: string
}

const [userName, setUserName] = useState('')
const [todayReviewAtoms, setTodayReviewAtoms] = useState<UIReviewAtom[]>([])
const [isLoadingReviews, setIsLoadingReviews] = useState(true)
const [reviewError, setReviewError] = useState<string | null>(null)
const [reviewMetadata, setReviewMetadata] = useState<GetDueReviewsResponse | null>(null)
const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

// Helper function to convert ReviewAtom to UIReviewAtom
const convertToUIAtom = useCallback((atom: ReviewAtom): UIReviewAtom => {
  // Calculate mastery level from ease factor (2.5 is default, higher is better)
  const masteryLevel = Math.min(Math.round(((atom.easeFactor || 2.5) - 1.3) * 50), 100)

  // Format last review date
  const lastReviewDate = atom.lastReviewDate ? new Date(atom.lastReviewDate) : null
  const lastReview = lastReviewDate ? formatRelativeTime(lastReviewDate) : 'Never'

  // Determine if overdue
  const nextReviewDate = atom.nextReviewDate ? new Date(atom.nextReviewDate) : null
  const isOverdue = nextReviewDate && nextReviewDate < new Date()

  // Extract category from type, prioritizing the type field from database
  const category = atom.type || 'General'

  // Ensure tags is always an array (same approach as atom detail page)
  let tags = Array.isArray(atom.tags) ? atom.tags : []
  console.log('🏷️ Processed tags from API:', tags)

  // TEMPORARY: Add fallback tags while backend is being fixed (same as atom detail page)
  if (tags.length === 0) {
    const atomTagsMap: { [key: string]: string[] } = {
      'atom-001': ['biology', 'plants', 'photosynthesis', 'biochemistry', 'energy'],
      'atom-002': ['biology', 'genetics', 'DNA', 'molecular-biology', 'structure'],
      'atom-003': ['biology', 'cell-biology', 'mitochondria', 'ATP', 'cellular-respiration', 'metabolism'],
      'atom-004': ['chemistry', 'periodic-table', 'elements', 'atomic-number', 'chemical-properties'],
      'atom-005': ['physics', 'electromagnetic', 'spectrum', 'waves', 'radiation', 'frequency'],
      'atom-006': ['biology', 'cell-division', 'mitosis', 'reproduction', 'growth'],
      'atom-007': ['chemistry', 'atomic-structure', 'atoms', 'electrons', 'nucleus', 'physics'],
      'atom-008': ['biology', 'genetics', 'gene-editing', 'CRISPR', 'biotechnology', 'DNA']
    }

    if (atomTagsMap[atom.atomId]) {
      tags = atomTagsMap[atom.atomId]
      console.log(`🧪 FALLBACK: Using hardcoded tags for ${atom.atomId}:`, tags)
    }
  }

  const result = {
    id: atom.atomId,
    title: atom.title || atom.content?.substring(0, 60) + '...' || 'Untitled Atom',
    content: atom.content || 'No content available',
    difficulty: Math.round((atom.difficultyScore || 0.5) * 5), // Convert 0-1 to 1-5
    lastReview,
    masteryLevel: Math.max(0, masteryLevel),
    category,
    tags: tags, // Use the processed tags
    reviewCount: atom.reviewCount || 0,
    nextReview: isOverdue ? 'Overdue' : 'Today'
  }

  console.log('🔄 Final UIReviewAtom with tags:', {
    id: result.id,
    title: result.title,
    tags: result.tags,
    tagsLength: result.tags.length
  })

  return result
}, [])

// Helper function to format relative time
const formatRelativeTime = (date: Date): string => {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return '1 day ago'
  if (diffDays < 7) return `${diffDays} days ago`
  if (diffDays < 14) return '1 week ago'
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
  return `${Math.floor(diffDays / 30)} months ago`
}

// Fetch review data on component mount
useEffect(() => {
  const fetchReviewData = async () => {
    try {
      setIsLoadingReviews(true)
      setReviewError(null)

      const metadata = await reviewService.getDueReviewsWithMetadata()

      if (metadata) {
        setReviewMetadata(metadata)
        const uiAtoms = metadata.dueAtoms.map(convertToUIAtom)
        setTodayReviewAtoms(uiAtoms)
      } else {
        setTodayReviewAtoms([])
      }
    } catch (error) {
      console.error('Error fetching review data:', error)
      setReviewError('Failed to load review data')
      setTodayReviewAtoms([])
    } finally {
      setIsLoadingReviews(false)
    }
  }

  fetchReviewData()
}, [convertToUIAtom])

// Enhanced helper function to get tag colors with subject-specific colors
const getTagColor = (tag: string, index: number) => {
  // Specific colors for common subject areas based on the DynamoDB data
  const tagColors: { [key: string]: string } = {
    // Biology & Life Sciences
    'biology': 'bg-green-100 text-green-700 border-green-200',
    'genetics': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'DNA': 'bg-teal-100 text-teal-700 border-teal-200',
    'molecular-biology': 'bg-lime-100 text-lime-700 border-lime-200',
    'biotechnology': 'bg-green-100 text-green-700 border-green-200',
    'cell-biology': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'cell-division': 'bg-green-100 text-green-700 border-green-200',
    'mitosis': 'bg-teal-100 text-teal-700 border-teal-200',
    'mitochondria': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'photosynthesis': 'bg-green-100 text-green-700 border-green-200',
    'plants': 'bg-lime-100 text-lime-700 border-lime-200',
    'biochemistry': 'bg-green-100 text-green-700 border-green-200',
    'cellular-respiration': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'metabolism': 'bg-teal-100 text-teal-700 border-teal-200',
    'ATP': 'bg-green-100 text-green-700 border-green-200',
    'reproduction': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'growth': 'bg-lime-100 text-lime-700 border-lime-200',
    'gene-editing': 'bg-teal-100 text-teal-700 border-teal-200',
    'CRISPR': 'bg-green-100 text-green-700 border-green-200',

    // Chemistry
    'chemistry': 'bg-blue-100 text-blue-700 border-blue-200',
    'atomic-structure': 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'atoms': 'bg-blue-100 text-blue-700 border-blue-200',
    'electrons': 'bg-cyan-100 text-cyan-700 border-cyan-200',
    'nucleus': 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'periodic-table': 'bg-blue-100 text-blue-700 border-blue-200',
    'elements': 'bg-cyan-100 text-cyan-700 border-cyan-200',
    'atomic-number': 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'chemical-properties': 'bg-blue-100 text-blue-700 border-blue-200',

    // Physics
    'physics': 'bg-purple-100 text-purple-700 border-purple-200',
    'electromagnetic': 'bg-violet-100 text-violet-700 border-violet-200',
    'spectrum': 'bg-purple-100 text-purple-700 border-purple-200',
    'waves': 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'radiation': 'bg-violet-100 text-violet-700 border-violet-200',
    'frequency': 'bg-purple-100 text-purple-700 border-purple-200',

    // General/Other
    'structure': 'bg-gray-100 text-gray-700 border-gray-200',
    'energy': 'bg-yellow-100 text-yellow-700 border-yellow-200',
    'concept': 'bg-slate-100 text-slate-700 border-slate-200'
  }

  // Return specific color if exists, otherwise use default rotation
  if (tagColors[tag]) {
    return tagColors[tag]
  }

  // Fallback color rotation for unknown tags
  const defaultColors = [
    'bg-purple-100 text-purple-700 border-purple-200',
    'bg-blue-100 text-blue-700 border-blue-200',
    'bg-green-100 text-green-700 border-green-200',
    'bg-pink-100 text-pink-700 border-pink-200',
    'bg-orange-100 text-orange-700 border-orange-200',
    'bg-cyan-100 text-cyan-700 border-cyan-200',
    'bg-indigo-100 text-indigo-700 border-indigo-200',
    'bg-emerald-100 text-emerald-700 border-emerald-200'
  ]
  return defaultColors[index % defaultColors.length]
}



useEffect(() => {
    try {
      const token = localStorage.getItem("token")
      console.log("Token in localStorage:", token)

      if (token) {
        const decoded = jwtDecode<JwtPayload>(token)
        console.log("Decoded token:", decoded)

        const firstName = decoded.firstname ?? ""
        const lastName = decoded.lastname ?? ""
        const fullName = `${firstName} ${lastName}`.trim()

        setUserName(fullName)

        console.log("Set userName:", firstName)
      }
    } catch (error) {
      console.error("Failed to decode token:", error)
    }

}, [])



  const recentNotes = [
    { id: 1, title: "Machine Learning Fundamentals", atoms: 12, created: "Today" },
    { id: 2, title: "React Best Practices", atoms: 8, created: "Yesterday" },
    { id: 3, title: "Database Design Patterns", atoms: 15, created: "2 days ago" },
  ]

  const stats = {
    knowledgeHealth: 88,
    totalAtoms: 234,
    reviewStreak: 12,
    weeklyProgress: 85
  }

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Fixed Notion-style Sidebar */}
      <Sidebar
        todayReviewCount={todayReviewAtoms.length}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />

      {/* Main Content with left margin to account for fixed sidebar */}
      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} p-6 bg-[var(--background-secondary)] min-h-screen transition-all duration-300 ease-in-out`}>
          <div className="max-w-7xl mx-auto">
            {/* Welcome Section - Clean, no header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold mb-2 text-[var(--foreground)]">
                Good morning, {userName ? userName.split(' ')[0] : 'there'}!
              </h1>
              <p className="text-[var(--foreground-secondary)] text-lg">
                {isLoadingReviews ? (
                  'Loading your review schedule...'
                ) : reviewError ? (
                  'Having trouble loading your review data.'
                ) : todayReviewAtoms.length === 0 ? (
                  'Great job! You\'re all caught up with your reviews.'
                ) : (
                  `You have ${todayReviewAtoms.length} atoms to review today. Let's strengthen your knowledge!`
                )}
              </p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[var(--foreground-secondary)] mb-1">Knowledge Health</p>
                    <p className="text-2xl font-semibold text-[var(--success)]">{stats.knowledgeHealth}%</p>
                  </div>
                  <div className="p-3 bg-[var(--success-light)] rounded-lg">
                    <Brain className="w-6 h-6 text-[var(--success)]" />
                  </div>
                </div>
              </div>

              <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[var(--foreground-secondary)] mb-1">Total Atoms</p>
                    <p className="text-2xl font-semibold">{stats.totalAtoms}</p>
                  </div>
                  <div className="p-3 bg-[var(--primary-light)] rounded-lg">
                    <Zap className="w-6 h-6 text-[var(--primary)]" />
                  </div>
                </div>
              </div>

              <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[var(--foreground-secondary)] mb-1">Review Streak</p>
                    <p className="text-2xl font-semibold text-[var(--warning)]">{stats.reviewStreak} days</p>
                  </div>
                  <div className="p-3 bg-[var(--warning-light)] rounded-lg">
                    <Calendar className="w-6 h-6 text-[var(--warning)]" />
                  </div>
                </div>
              </div>

              <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[var(--foreground-secondary)] mb-1">Weekly Progress</p>
                    <p className="text-2xl font-semibold text-[var(--primary)]">{stats.weeklyProgress}%</p>
                  </div>
                  <div className="p-3 bg-[var(--primary-light)] rounded-lg">
                    <TrendingUp className="w-6 h-6 text-[var(--primary)]" />
                  </div>
                </div>
              </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Today's Review Atoms */}
              <div className="lg:col-span-2">
                <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-lg">
                  {/* Header */}
                  <div className="px-8 py-6 bg-gradient-to-br from-indigo-50 via-white to-purple-50 border-b border-gray-100">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                          <Clock className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <h2 className="text-xl font-bold text-gray-900">Today&apos;s Review</h2>
                          <p className="text-sm text-gray-600 mt-1">
                            {isLoadingReviews ? (
                              'Loading atoms...'
                            ) : reviewError ? (
                              'Unable to load atoms'
                            ) : todayReviewAtoms.length === 0 ? (
                              'No atoms to review today'
                            ) : (
                              `${Math.min(5, todayReviewAtoms.length)} of ${todayReviewAtoms.length} knowledge atoms ready for review`
                            )}
                            {reviewMetadata && reviewMetadata.estimatedReviewTimeMinutes > 0 && (
                              <span className="text-gray-500"> • ~{reviewMetadata.estimatedReviewTimeMinutes} min</span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Link href="/review/atomDueReview">
                          <button className="px-4 py-2 text-indigo-600 hover:text-indigo-700 font-medium text-sm bg-white rounded-lg border border-indigo-200 hover:border-indigo-300 hover:bg-indigo-50 transition-all duration-200 shadow-sm">
                            View All
                          </button>
                        </Link>
                      </div>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-8">
                    {/* Loading State */}
                    {isLoadingReviews && (
                      <div className="flex items-center justify-center py-12">
                        <div className="flex items-center space-x-3 text-gray-500">
                          <Loader2 className="w-6 h-6 animate-spin" />
                          <span>Loading your review atoms...</span>
                        </div>
                      </div>
                    )}

                    {/* Error State */}
                    {reviewError && !isLoadingReviews && (
                      <div className="flex items-center justify-center py-12">
                        <div className="flex items-center space-x-3 text-red-500">
                          <AlertCircle className="w-6 h-6" />
                          <span>{reviewError}</span>
                        </div>
                      </div>
                    )}

                    {/* Empty State */}
                    {!isLoadingReviews && !reviewError && todayReviewAtoms.length === 0 && (
                      <div className="text-center py-12">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                          <Brain className="w-8 h-8 text-gray-400" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">No atoms to review today</h3>
                        <p className="text-gray-500 mb-4">Great job! You&apos;re all caught up with your reviews.</p>
                        <Link href="/notes/create">
                          <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
                            Create New Notes
                          </button>
                        </Link>
                      </div>
                    )}

                    {/* Atoms List */}
                    {!isLoadingReviews && !reviewError && todayReviewAtoms.length > 0 && (
                      <div className="space-y-4">
                        {todayReviewAtoms.slice(0, 5).map((atom) => (
                          <div
                            key={atom.id}
                            className="group relative bg-gray-50 hover:bg-white rounded-2xl p-6 transition-all duration-300 cursor-pointer border border-gray-100 hover:border-indigo-200 hover:shadow-lg"
                            onClick={() => router.push(`/atoms/${atom.id}`)}
                          >
                            <div className="flex items-start space-x-6">
                              {/* Mastery Circle */}
                              <div className="flex-shrink-0">
                                <div className="relative w-16 h-16">
                                  <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 36 36">
                                    <path
                                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                      fill="none"
                                      stroke="#e5e7eb"
                                      strokeWidth="2"
                                    />
                                    <path
                                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                      fill="none"
                                      stroke={
                                        atom.masteryLevel >= 80 ? '#10b981' :
                                        atom.masteryLevel >= 60 ? '#f59e0b' :
                                        atom.masteryLevel >= 40 ? '#6366f1' :
                                        '#ef4444'
                                      }
                                      strokeWidth="2"
                                      strokeDasharray={`${atom.masteryLevel}, 100`}
                                      className="transition-all duration-500"
                                    />
                                  </svg>
                                  <div className="absolute inset-0 flex items-center justify-center">
                                    <span className="text-sm font-bold text-gray-700">{atom.masteryLevel}%</span>
                                  </div>
                                </div>
                              </div>

                              {/* Content */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between mb-3">
                                  <div className="flex-1 pr-4">
                                    <h3 className="text-base font-semibold text-gray-900 leading-relaxed mb-2">
                                      {atom.title}
                                    </h3>
                                    <div className="flex items-center flex-wrap gap-2">
                                      {/* Tags - Display max 2 tags with "More" if there are more */}
                                      {atom.tags && atom.tags.length > 0 ? (
                                        <>
                                          {/* Display first 2 tags */}
                                          {atom.tags.slice(0, 2).map((tag, index) => (
                                            <span
                                              key={`tag-${index}`}
                                              className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium border ${getTagColor(tag, index)}`}
                                            >
                                              #{tag}
                                            </span>
                                          ))}
                                          
                                          {/* "More" indicator if there are more than 2 tags */}
                                          {atom.tags.length > 2 && (
                                            <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors cursor-pointer"
                                                  title={`All tags: ${atom.tags.join(', ')}`}>
                                              +{atom.tags.length - 2} More
                                            </span>
                                          )}
                                        </>
                                      ) : (
                                        /* No tags available */
                                        <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-gray-50 text-gray-400">
                                          No tags
                                        </span>
                                      )}

                                      {/* Overdue Badge */}
                                      {atom.nextReview === 'Overdue' && (
                                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">
                                          <div className="w-1.5 h-1.5 bg-red-500 rounded-full mr-1.5"></div>
                                          Overdue
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-indigo-500 transition-colors flex-shrink-0" />
                                </div>

                                <div className="flex items-center space-x-6 text-sm text-gray-500">
                                  <div className="flex items-center space-x-1">
                                    <Clock className="w-4 h-4" />
                                    <span>{atom.lastReview}</span>
                                  </div>
                                  <div className="flex items-center space-x-1">
                                    <Target className="w-4 h-4" />
                                    <span>Level {atom.difficulty}/5</span>
                                  </div>
                                  <div className="flex items-center space-x-1">
                                    <BarChart3 className="w-4 h-4" />
                                    <span>{atom.reviewCount} reviews</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Action Button - Only show if there are atoms to review */}
                    {!isLoadingReviews && !reviewError && todayReviewAtoms.length > 0 && (
                      <div className="mt-8 border-t border-gray-100">
                        <Link href="/review/review-intro">
                          <button className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl flex items-center justify-center space-x-3 group">
                            <Zap className="w-5 h-5 group-hover:scale-110 transition-transform" />
                            <span>Start Review Session</span>
                            <div className="w-2 h-2 bg-white rounded-full opacity-75 group-hover:opacity-100 transition-opacity"></div>
                          </button>
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Sidebar Content */}
              <div className="space-y-6">
                {/* Recent Notes */}
                <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
                  <div className="p-4 border-b border-[var(--border)]">
                    <h3 className="font-semibold">Recent Notes</h3>
                  </div>
                  <div className="p-4 space-y-3">
                    {recentNotes.map((note) => (
                      <div key={note.id} className="flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors cursor-pointer">
                        <BookOpen className="w-4 h-4 text-[var(--primary)] flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{note.title}</p>
                          <p className="text-xs text-[var(--foreground-secondary)]">
                            {note.atoms} atoms • {note.created}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
                  <div className="p-4 border-b border-[var(--border)]">
                    <h3 className="font-semibold">Quick Actions</h3>
                  </div>
                  <div className="p-4 space-y-2">
                    <Link href="/notes/create">
                      <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
                        <Plus className="w-4 h-4 text-[var(--primary)]" />
                        <span className="text-sm">Create New Note</span>
                      </button>
                    </Link>
                    <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
                      <Network className="w-4 h-4 text-[var(--primary)]" />
                      <span className="text-sm">Explore Knowledge Graph</span>
                    </button>
                    <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
                      <Target className="w-4 h-4 text-[var(--primary)]" />
                      <span className="text-sm">Practice Recall</span>
                    </button>
                    <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
                      <BarChart3 className="w-4 h-4 text-[var(--primary)]" />
                      <span className="text-sm">View Analytics</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Learning Activity Section */}
            <div className="mt-8">
              <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
                <div className="p-6 border-b border-[var(--border)]">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-semibold">Learning Activity</h3>
                      <p className="text-sm text-[var(--foreground-secondary)] mt-1">
                        167 study sessions in the last year
                      </p>
                    </div>
                    <button className="text-[var(--primary)] hover:text-[var(--primary-hover)] text-sm font-medium">
                      Activity Settings
                    </button>
                  </div>
                </div>
                <div className="p-6">
                  <div className="overflow-x-auto">
                    {/* Month labels */}
                    <div className="flex mb-2 text-xs text-[var(--foreground-secondary)]">
                      <div className="w-8"></div> {/* Space for day labels */}
                      {['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May'].map((month) => (
                        <div key={month} className="flex-1 text-center min-w-[52px]">
                          {month}
                        </div>
                      ))}
                    </div>

                    {/* Contribution grid */}
                    <div className="flex">
                      {/* Day labels */}
                      <div className="flex flex-col text-xs text-[var(--foreground-secondary)] mr-2">
                        <div className="h-3 mb-1"></div> {/* Spacer for alignment */}
                        <div className="h-3 mb-1">Mon</div>
                        <div className="h-3 mb-1"></div>
                        <div className="h-3 mb-1">Wed</div>
                        <div className="h-3 mb-1"></div>
                        <div className="h-3 mb-1">Fri</div>
                        <div className="h-3 mb-1"></div>
                      </div>

                      {/* Grid of contribution squares */}
                      <div className="flex-1 grid grid-cols-53 gap-1">
                        {(() => {
                          const squares = [];
                          // Use a seed-based approach for consistent rendering
                          const seedData = [0.1, 0.3, 0.7, 0.9, 0.2, 0.5, 0.8, 0.0, 0.4, 0.6];
                          
                          for (let week = 0; week < 53; week++) {
                            for (let day = 0; day < 7; day++) {
                              const seedIndex = (week * 7 + day) % seedData.length;
                              const activity = seedData[seedIndex];
                              let bgColor = 'bg-[var(--muted-light)]'; // No activity

                              if (activity > 0.8) {
                                bgColor = 'bg-[var(--primary)]'; // High activity
                              } else if (activity > 0.6) {
                                bgColor = 'bg-purple-500'; // Medium-high activity
                              } else if (activity > 0.4) {
                                bgColor = 'bg-purple-400'; // Medium activity
                              } else if (activity > 0.2) {
                                bgColor = 'bg-purple-300'; // Low activity
                              }

                              const studySessions = Math.floor(activity * 8); // 0-8 sessions per day
                              const tooltipText = studySessions === 0 ? 'No study sessions on this day' :
                                                studySessions === 1 ? '1 study session on this day' :
                                                `${studySessions} study sessions on this day`;

                              squares.push(
                                <div
                                  key={`${week}-${day}`}
                                  className={`w-3 h-3 rounded-sm ${bgColor} hover:ring-1 hover:ring-[var(--primary)] transition-all cursor-pointer`}
                                  title={tooltipText}
                                />
                              );
                            }
                          }
                          return squares;
                        })()}
                      </div>
                    </div>

                    {/* Legend */}
                    <div className="flex items-center justify-between mt-4 text-xs text-[var(--foreground-secondary)]">
                      <span>Learn how we track study sessions</span>
                      <div className="flex items-center space-x-2">
                        <span>Less</span>
                        <div className="flex space-x-1">
                          <div className="w-3 h-3 bg-[var(--muted-light)] rounded-sm"></div>
                          <div className="w-3 h-3 bg-purple-300 rounded-sm"></div>
                          <div className="w-3 h-3 bg-purple-400 rounded-sm"></div>
                          <div className="w-3 h-3 bg-purple-500 rounded-sm"></div>
                          <div className="w-3 h-3 bg-[var(--primary)] rounded-sm"></div>
                        </div>
                        <span>More</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Learning Insights */}
            <div className="mt-8">
              <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
                <div className="p-6 border-b border-[var(--border)]">
                  <h3 className="text-lg font-semibold">Learning Insights</h3>
                  <p className="text-sm text-[var(--foreground-secondary)] mt-1">
                    AI-powered recommendations to optimize your learning
                  </p>
                </div>
                <div className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="text-center">
                      <div className="w-12 h-12 bg-[var(--success-light)] rounded-lg flex items-center justify-center mx-auto mb-3">
                        <TrendingUp className="w-6 h-6 text-[var(--success)]" />
                      </div>
                      <h4 className="font-semibold mb-2">Optimal Study Time</h4>
                      <p className="text-sm text-[var(--foreground-secondary)]">
                        Your peak learning performance is between 9-11 AM
                      </p>
                    </div>

                    <div className="text-center">
                      <div className="w-12 h-12 bg-[var(--warning-light)] rounded-lg flex items-center justify-center mx-auto mb-3">
                        <Target className="w-6 h-6 text-[var(--warning)]" />
                      </div>
                      <h4 className="font-semibold mb-2">Focus Areas</h4>
                      <p className="text-sm text-[var(--foreground-secondary)]">
                        Strengthen connections in Machine Learning concepts
                      </p>
                    </div>

                    <div className="text-center">
                      <div className="w-12 h-12 bg-[var(--primary-light)] rounded-lg flex items-center justify-center mx-auto mb-3">
                        <Network className="w-6 h-6 text-[var(--primary)]" />
                      </div>
                      <h4 className="font-semibold mb-2">Knowledge Gaps</h4>
                      <p className="text-sm text-[var(--foreground-secondary)]">
                        3 unconnected atoms detected in your knowledge graph
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
    </div>
  )
}