'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Clock, Target, BarChart3, BookOpen, ChevronRight, Play, Tag } from 'lucide-react'

import { atomService } from '@/services/atomService'
import { reviewService, ReviewAtom } from '@/services/reviewService'
import { noteService, Note } from '@/services/noteService'
import { getCurrentUserId } from '@/utils/auth'
import { formatRelativeTime, isOverdue } from '@/utils/timezone'

interface AtomDetail {
  id: string
  title: string
  content: string
  source: string
  difficulty: number
  lastReview: string
  masteryLevel: number
  category: string
  reviewCount: number
  nextReview: string
  tags: string[]
  noteId: string
  noteTitle: string
  noteCreatedAt: string
  estimatedStudyTime: string
}



export default function AtomDetailPage() {
  const router = useRouter()
  const { atomId } = useParams()
  const [atom, setAtom] = useState<AtomDetail | null>(null)
  const [note, setNote] = useState<Note | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)


  // Convert ReviewAtom to AtomDetail
  const convertReviewAtomToDetail = (reviewAtom: ReviewAtom): AtomDetail => {
    const masteryLevel = Math.round((reviewAtom.easeFactor || 2.5) * 20)
    const difficulty = Math.round((reviewAtom.difficultyScore || 0.5) * 5)
    const content = reviewAtom.content || 'No content available'

    // Debug: Log the raw reviewAtom to see what we're getting
    console.log('🔍 Raw ReviewAtom data:', {
      atomId: reviewAtom.atomId,
      title: reviewAtom.title,
      tags: reviewAtom.tags,
      tagsType: typeof reviewAtom.tags,
      tagsLength: reviewAtom.tags?.length,
      content: reviewAtom.content?.substring(0, 50) + '...'
    })

    const getTitle = (): string => {
      if (reviewAtom.title && reviewAtom.title.trim()) {
        return reviewAtom.title.trim()
      }

      // Extract title from content
      const cleanText = content.trim()
      const firstSentence = cleanText.match(/^[^.!?]*[.!?]/)
      if (firstSentence && firstSentence[0].length > 10 && firstSentence[0].length <= 100) {
        return firstSentence[0].trim().replace(/[.!?]+$/, '')
      }

      const firstLine = cleanText.split('\n')[0]
      if (firstLine.length > 10 && firstLine.length <= 100) {
        return firstLine.trim()
      }

      if (cleanText.length <= 80) {
        return cleanText
      }

      const truncated = cleanText.substring(0, 80)
      const lastSpace = truncated.lastIndexOf(' ')
      if (lastSpace > 40) {
        return truncated.substring(0, lastSpace) + '...'
      }

      return truncated + '...'
    }

    // Ensure tags is always an array
    let tags = Array.isArray(reviewAtom.tags) ? reviewAtom.tags : []
    console.log('🏷️ Processed tags from API:', tags)

    // TEMPORARY: Add fallback tags while backend is being fixed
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

      if (atomTagsMap[reviewAtom.atomId]) {
        tags = atomTagsMap[reviewAtom.atomId]
        console.log(`🧪 FALLBACK: Using hardcoded tags for ${reviewAtom.atomId}:`, tags)
      }
    }

    const atomDetail = {
      id: reviewAtom.atomId,
      title: getTitle(),
      content: content,
      source: `Note ${reviewAtom.noteId || 'Unknown'}`,
      difficulty,
      lastReview: reviewAtom.lastReviewDate ? formatRelativeTime(reviewAtom.lastReviewDate) : 'Never',
      masteryLevel,
      category: reviewAtom.type || 'General',
      reviewCount: reviewAtom.reviewCount || 0,
      nextReview: 'Based on priority', // Using priority-based algorithm instead of fixed dates
      tags: tags, // Use the processed tags
      noteId: reviewAtom.noteId || '',
      noteTitle: `Note ${reviewAtom.noteId || 'Unknown'}`,
      noteCreatedAt: reviewAtom.createdAt ? new Date(reviewAtom.createdAt).toLocaleDateString() : 'Unknown',
      estimatedStudyTime: '5 min'
    }

    console.log('🔄 Final AtomDetail with tags:', {
      id: atomDetail.id,
      title: atomDetail.title,
      tags: atomDetail.tags,
      tagsLength: atomDetail.tags.length
    })

    return atomDetail
  }

  // Fetch atom details
  useEffect(() => {
    const fetchAtomDetails = async () => {
      try {
        setLoading(true)
        setError(null)

        const userId = getCurrentUserId()
        if (!userId) {
          setError('User not authenticated')
          return
        }

        // Debug: Log the atomId we're trying to fetch
        console.log('🔍 Fetching atom with ID:', atomId)

        // Try to get all due atoms first (original method)
        const metadata = await reviewService.getDueReviewsWithMetadata(userId)
        
        if (metadata && metadata.dueAtoms) {
          console.log('📋 Available atoms in due list:', metadata.dueAtoms.map(a => a.atomId))
          const targetAtom = metadata.dueAtoms.find(atom => atom.atomId === atomId)

          if (targetAtom) {
            console.log('✅ Found atom in due list:', targetAtom)
            console.log('🏷️ Tags from DynamoDB:', targetAtom.tags)
            const atomDetail = convertReviewAtomToDetail(targetAtom)
            console.log('🔄 Converted atom detail:', atomDetail)
            setAtom(atomDetail)

            // Fetch note details if noteId is available
            if (targetAtom.noteId) {
              await fetchNoteDetails(targetAtom.noteId)
            }
            return // Success, exit early
          }
        }
        
        // If not found in due list, try to fetch directly by ID
        console.log('❌ Atom not found in due list, trying direct fetch...')
        const directAtom = await atomService.getAtomById(atomId as string)
        
        if (directAtom) {
          console.log('✅ Found atom via direct fetch:', directAtom)
          console.log('🏷️ Tags from direct fetch:', directAtom.tags)
          
          // Convert UIAtom to AtomDetail
          const atomDetail: AtomDetail = {
            id: directAtom.id,
            title: directAtom.title,
            content: directAtom.content,
            source: `Note ${directAtom.noteId || 'Unknown'}`,
            difficulty: directAtom.difficulty,
            lastReview: directAtom.lastReviewDate ? formatRelativeTime(directAtom.lastReviewDate) : 'Never',
            masteryLevel: Math.round((directAtom.easeFactor || 2.5) * 20),
            category: 'concept', // Default category
            reviewCount: directAtom.reviewCount || 0,
            nextReview: directAtom.nextReviewDate ? (isOverdue(directAtom.nextReviewDate) ? 'Overdue' : 'Today') : 'Not scheduled',
            tags: directAtom.tags || [],
            noteId: directAtom.noteId || '',
            noteTitle: `Note ${directAtom.noteId || 'Unknown'}`,
            noteCreatedAt: directAtom.createdAt ? new Date(directAtom.createdAt).toLocaleDateString() : 'Unknown',
            estimatedStudyTime: '5 min'
          }
          
          console.log('🔄 Final atom detail with tags:', atomDetail)
          setAtom(atomDetail)

          // Fetch note details if noteId is available
          if (directAtom.noteId) {
            await fetchNoteDetails(directAtom.noteId)
          }
        } else {
          setError(`Atom '${atomId}' not found`)
        }
        
      } catch (err) {
        console.error('Error fetching atom details:', err)
        setError('Failed to load atom details')
      } finally {
        setLoading(false)
      }
    }

    if (atomId) {
      fetchAtomDetails()
    }
  }, [atomId])

  // Fetch note details
  const fetchNoteDetails = async (noteId: string) => {
    try {
      const noteData = await noteService.getNoteById(noteId)
      if (noteData) {
        setNote(noteData)
      }
    } catch (err) {
      console.error('Error fetching note details:', err)
    }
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

  if (loading) {
    return (
      <div className="bg-[var(--background)] text-[var(--foreground)] min-h-screen">
        <main className="bg-[var(--background-secondary)] p-6 min-h-screen">
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
              <p className="text-[var(--foreground-secondary)]">Loading atom details...</p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  if (error || !atom) {
    return (
      <div className="bg-[var(--background)] text-[var(--foreground)] min-h-screen">
        <main className="bg-[var(--background-secondary)] p-6 min-h-screen">
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Atom Not Found</h3>
              <p className="text-[var(--foreground-secondary)] mb-4">{error || 'The requested atom could not be found.'}</p>
              <button
                onClick={() => router.push('/review')}
                className="bg-[var(--primary)] text-white px-4 py-2 rounded-md hover:bg-[var(--primary)]/90 transition-colors"
              >
                Back to Review
              </button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="bg-[var(--background)] text-[var(--foreground)] min-h-screen">
      <main className="bg-[var(--background-secondary)] min-h-screen">
          {/* Header */}
          <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] sticky top-0 z-10">
            <div className="px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <button
                    onClick={() => router.push('/review')}
                    className="p-2 hover:bg-[var(--accent)] rounded-lg transition-colors"
                  >
                    <ArrowLeft className="w-5 h-5 text-[var(--foreground-secondary)]" />
                  </button>
                  <div>
                    <h1 className="text-xl font-semibold text-[var(--foreground)]">Atom Details</h1>
                    <p className="text-sm text-[var(--foreground-secondary)]">Review and study this learning atom</p>
                  </div>
                </div>

                <button className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-medium py-2 px-4 rounded-md transition-all duration-200 flex items-center space-x-2 text-sm shadow-sm">
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Review</span>
                </button>
              </div>
            </div>
          </header>

          {/* Content - Optimized Horizontal Layout */}
          <div className="p-6 max-w-7xl mx-auto">
            {/* Main Content Grid - 2/3 + 1/3 Layout */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

              {/* Left Column - Primary Content (2/3) */}
              <div className="xl:col-span-2 space-y-6">

                {/* Atom Header - Compact Horizontal Layout */}
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 mb-3">
                        <span className={`px-3 py-1 rounded-md text-sm font-medium border ${getCategoryColor(atom.category)}`}>
                          {atom.category}
                        </span>
                        {atom.nextReview === 'Overdue' && (
                          <span className="px-3 py-1 rounded-md text-sm font-medium bg-red-100 text-red-700 border border-red-200">
                            Overdue
                          </span>
                        )}
                      </div>
                      <h1 className="text-2xl font-bold text-[var(--foreground)] mb-3 leading-tight">
                        {atom.title}
                      </h1>
                    </div>
                    <div className="text-right ml-4 flex-shrink-0">
                      <div className="text-3xl font-bold text-[var(--primary)] mb-1">{atom.masteryLevel}%</div>
                      <div className="text-xs text-[var(--foreground-secondary)]">Mastery</div>
                    </div>
                  </div>

                  {/* Compact Stats Row */}
                  <div className="flex items-center space-x-6 text-sm text-[var(--foreground-secondary)]">
                    <div className="flex items-center space-x-1">
                      <Clock className="w-4 h-4" />
                      <span>{atom.estimatedStudyTime}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <Target className="w-4 h-4" />
                      <span>Level {atom.difficulty}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <BarChart3 className="w-4 h-4" />
                      <span>{atom.reviewCount} reviews</span>
                    </div>
                    <div>Last: {atom.lastReview}</div>
                  </div>
                </div>

                {/* Main Content */}
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
                  <h2 className="text-lg font-semibold text-[var(--foreground)] mb-4 flex items-center space-x-2">
                    <BookOpen className="w-5 h-5 text-[var(--primary)]" />
                    <span>Content</span>
                  </h2>
                  <div className="text-[var(--foreground)] leading-relaxed text-base bg-gradient-to-r from-[var(--accent)]/30 to-[var(--accent)]/10 rounded-lg p-6 border-l-4 border-[var(--primary)]">
                    {atom.content}
                  </div>
                </div>

                {/* Source Note - Horizontal Layout */}
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Source Note</h3>
                  <div
                    className="p-4 bg-gradient-to-r from-[var(--primary)]/10 to-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-lg hover:bg-[var(--accent)] transition-colors cursor-pointer group"
                    onClick={() => note && router.push(`/notes/${note.id}`)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors truncate">
                          {note?.title || atom.noteTitle}
                        </div>
                        <div className="text-sm text-[var(--foreground-secondary)] mt-1">
                          Created: {note?.createdAt ? new Date(note.createdAt).toLocaleDateString() : atom.noteCreatedAt}
                        </div>
                        {note?.content && (
                          <div className="text-sm text-[var(--foreground-secondary)] mt-2 line-clamp-2">
                            {note.content.substring(0, 100)}...
                          </div>
                        )}
                      </div>
                      <ChevronRight className="w-5 h-5 text-[var(--primary)] group-hover:translate-x-1 transition-transform ml-4 flex-shrink-0" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column - Metadata Sidebar (1/3) */}
              <div className="space-y-6">

                {/* Learning Progress - Compact */}
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Progress</h3>

                  {/* Progress Bar */}
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm text-[var(--foreground-secondary)]">Mastery</span>
                      <span className="text-sm font-medium text-[var(--primary)]">{atom.masteryLevel}%</span>
                    </div>
                    <div className="w-full bg-[var(--accent)] rounded-full h-2">
                      <div
                        className="bg-gradient-to-r from-purple-400 via-pink-400 to-purple-500 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${atom.masteryLevel}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Compact Stats */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 bg-[var(--accent)]/50 rounded-lg">
                      <span className="text-sm text-[var(--foreground-secondary)]">Reviews</span>
                      <span className="font-semibold text-[var(--foreground)]">{atom.reviewCount}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-[var(--accent)]/50 rounded-lg">
                      <span className="text-sm text-[var(--foreground-secondary)]">Difficulty</span>
                      <span className="font-semibold text-[var(--foreground)]">Level {atom.difficulty}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-[var(--accent)]/50 rounded-lg">
                      <span className="text-sm text-[var(--foreground-secondary)]">Last Review</span>
                      <span className="font-semibold text-[var(--foreground)] text-right">{atom.lastReview}</span>
                    </div>
                  </div>
                </div>

                {/* Tags - Compact */}
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4 flex items-center space-x-2">
                    <Tag className="w-5 h-5 text-[var(--primary)]" />
                    <span>Tags</span>
                  </h3>

                  {/* Debug: Show atom.tags info */}
                  {(() => {
                    console.log('🕵️ Rendering tags section. atom.tags:', atom.tags, 'type:', typeof atom.tags, 'length:', atom.tags?.length)
                    return null
                  })()}

                  {atom.tags && atom.tags.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {atom.tags.map((tag, index) => {
                        console.log(`🏷️ Rendering tag ${index}:`, tag, 'color:', getTagColor(tag, index))
                        return (
                          <span
                            key={index}
                            className={`px-2 py-1 rounded-full text-xs font-medium border ${getTagColor(tag, index)} hover:scale-105 transition-transform cursor-pointer shadow-sm`}
                            title={`Filter by ${tag}`}
                          >
                            #{tag}
                          </span>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-[var(--foreground-secondary)] text-sm mb-2">
                        No tags assigned
                      </p>
                      <p className="text-xs text-[var(--foreground-secondary)] opacity-70">Tags help organize atoms</p>
                    </div>
                  )}
                </div>

                {/* Quick Actions */}
                <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Actions</h3>
                  <div className="space-y-3">
                    <button className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-medium py-2 px-4 rounded-md transition-all duration-200 flex items-center justify-center space-x-2 text-sm">
                      <Play className="w-4 h-4" />
                      <span>Start Review</span>
                    </button>
                    <button
                      onClick={() => note && router.push(`/notes/${note.id}`)}
                      className="w-full bg-[var(--accent)] hover:bg-[var(--accent)]/80 text-[var(--foreground)] font-medium py-2 px-4 rounded-md transition-colors flex items-center justify-center space-x-2 text-sm border border-[var(--border)]"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>View Source</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
    </div>
  )
}
