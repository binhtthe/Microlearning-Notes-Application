'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Clock, Target, BarChart3, BookOpen, Tag, Star } from 'lucide-react'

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
  importance: number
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
    
    // Ensure difficulty and importance are in 1-5 range
    let difficulty = reviewAtom.difficultyScore || 0.5
    let importance = reviewAtom.importanceScore || 0.5
    
    // If values are already in 1-5 range, use them directly
    if (difficulty >= 1 && difficulty <= 5) {
      difficulty = Math.round(difficulty)
    } else {
      // If values are in 0-1 range, scale to 1-5
      difficulty = Math.max(1, Math.min(5, Math.round(difficulty * 5)))
    }
    
    if (importance >= 1 && importance <= 5) {
      importance = Math.round(importance)
    } else {
      // If values are in 0-1 range, scale to 1-5
      importance = Math.max(1, Math.min(5, Math.round(importance * 5)))
    }
    
    const content = reviewAtom.content || 'No content available'

    // Debug: Log the raw reviewAtom to see what we're getting
    console.log('🔍 Raw ReviewAtom data:', {
      atomId: reviewAtom.atomId,
      title: reviewAtom.title,
      difficultyScore: reviewAtom.difficultyScore,
      importanceScore: reviewAtom.importanceScore,
      processedDifficulty: difficulty,
      processedImportance: importance,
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
      importance,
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
          // Ensure difficulty and importance are in 1-5 range
          let difficulty = directAtom.difficulty || 3
          let importance = directAtom.importance || 3
          
          // Validate and normalize difficulty
          if (difficulty >= 1 && difficulty <= 5) {
            difficulty = Math.round(difficulty)
          } else {
            difficulty = Math.max(1, Math.min(5, Math.round(difficulty * 5)))
          }
          
          // Validate and normalize importance
          if (importance >= 1 && importance <= 5) {
            importance = Math.round(importance)
          } else {
            importance = Math.max(1, Math.min(5, Math.round(importance * 5)))
          }
          
          const atomDetail: AtomDetail = {
            id: directAtom.id,
            title: directAtom.title,
            content: directAtom.content,
            source: `Note ${directAtom.noteId || 'Unknown'}`,
            difficulty,
            importance,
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
          {/* Compact Header */}
          <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] sticky top-0 z-10">
            <div className="px-4 py-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => router.push('/review')}
                    className="p-2 hover:bg-[var(--accent)] rounded-lg transition-all group"
                  >
                    <ArrowLeft className="w-4 h-4 text-[var(--foreground-secondary)] group-hover:text-[var(--primary)] transition-colors" />
                  </button>
                  <div>
                    <h1 className="text-lg font-bold text-[var(--foreground)]">Atom Details</h1>
                    <p className="text-xs text-[var(--foreground-secondary)]">
                      Level {atom.masteryLevel > 80 ? '3' : atom.masteryLevel > 50 ? '2' : '1'} • {atom.masteryLevel}% Mastery
                    </p>
                  </div>
                </div>

              </div>
            </div>
          </header>

          {/* Compact Content Layout */}
          <div className="p-4 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[calc(100vh-120px)]">

              {/* Left Sidebar - Compact Stats & Progress */}
              <div className="lg:col-span-3 space-y-4">

                {/* Compact Learning Progress Card */}
                <div className="bg-gradient-to-br from-[var(--card)] to-[var(--accent)]/30 border border-[var(--border)] rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-bold text-[var(--foreground)]">Progress</h3>
                    <div className="w-1.5 h-1.5 bg-[var(--primary)] rounded-full animate-pulse"></div>
                  </div>

                  {/* Enhanced Mastery Circle */}
                  <div className="text-center mb-4">
                    <div className="relative w-24 h-24 mx-auto mb-3">
                      <svg className="w-24 h-24 transform -rotate-90" viewBox="0 0 36 36">
                        <path
                          d="M18 2.0845
                            a 15.9155 15.9155 0 0 1 0 31.831
                            a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M18 2.0845
                            a 15.9155 15.9155 0 0 1 0 31.831
                            a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none"
                          stroke="url(#gradient)"
                          strokeWidth="1.5"
                          strokeDasharray={`${atom.masteryLevel}, 100`}
                          strokeLinecap="round"
                          className="transition-all duration-1000 ease-out"
                        />
                        <defs>
                          <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="var(--primary)" />
                            <stop offset="100%" stopColor="var(--secondary)" />
                          </linearGradient>
                        </defs>
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-lg font-bold bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] bg-clip-text text-transparent">
                          {atom.masteryLevel}%
                        </span>
                        <span className="text-xs text-[var(--foreground-secondary)]">
                          {atom.masteryLevel >= 80 ? 'Expert' : atom.masteryLevel >= 60 ? 'Advanced' : atom.masteryLevel >= 40 ? 'Intermediate' : 'Beginner'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Compact Stats Grid */}
                  <div className="space-y-3">
                    <div className="group p-3 bg-gradient-to-r from-[var(--primary)]/5 to-[var(--primary)]/10 rounded-lg border border-[var(--primary)]/20 hover:border-[var(--primary)]/40 transition-all">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <div className="p-1.5 bg-[var(--primary)]/10 rounded-md group-hover:bg-[var(--primary)]/20 transition-colors">
                            <BarChart3 className="w-3 h-3 text-[var(--primary)]" />
                          </div>
                          <span className="text-sm font-medium text-[var(--foreground)]">Reviews</span>
                        </div>
                        <span className="text-sm font-bold text-[var(--primary)]">{atom.reviewCount}</span>
                      </div>
                    </div>

                    <div className="group p-3 bg-gradient-to-r from-[var(--secondary)]/5 to-[var(--secondary)]/10 rounded-lg border border-[var(--secondary)]/20 hover:border-[var(--secondary)]/40 transition-all">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <div className="p-1.5 bg-[var(--secondary)]/10 rounded-md group-hover:bg-[var(--secondary)]/20 transition-colors">
                            <Clock className="w-3 h-3 text-[var(--secondary)]" />
                          </div>
                          <span className="text-sm font-medium text-[var(--foreground)]">Study Time</span>
                        </div>
                        <span className="text-sm font-bold text-[var(--secondary)]">{atom.estimatedStudyTime}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Compact Classification & Metadata */}
                <div className="bg-gradient-to-br from-[var(--card)] to-[var(--accent)]/20 border border-[var(--border)] rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-bold text-[var(--foreground)]">Classification</h3>
                  </div>

                  <div className="space-y-3">
                    <div className="p-3 bg-gradient-to-r from-[var(--accent)]/30 to-[var(--accent)]/10 rounded-lg border border-[var(--border)]">
                      <label className="text-xs font-medium text-[var(--foreground-secondary)] mb-1 block">Category</label>
                      <span className={`px-3 py-1 rounded-lg text-xs font-bold border ${getCategoryColor(atom.category)} inline-flex items-center space-x-1`}>
                        <div className="w-1.5 h-1.5 bg-current rounded-full"></div>
                        <span>{atom.category}</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="p-2 bg-[var(--accent)]/30 rounded-lg">
                        <div className="text-xs text-[var(--foreground-secondary)] mb-1">Last Review</div>
                        <div className="text-xs font-medium text-[var(--foreground)]">{atom.lastReview}</div>
                      </div>
                      <div className="p-2 bg-[var(--accent)]/30 rounded-lg">
                        <div className="text-xs text-[var(--foreground-secondary)] mb-1">Status</div>
                        <div className={`text-xs font-medium ${
                          atom.nextReview === 'Overdue' ? 'text-red-600' : 'text-green-600'
                        }`}>
                          {atom.nextReview === 'Overdue' ? '⚠️ Overdue' : '✅ Current'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* Compact Main Content - Center */}
              <div className="lg:col-span-6">
                <div className="bg-gradient-to-br from-[var(--card)] via-[var(--card)] to-[var(--accent)]/20 border border-[var(--border)] rounded-xl p-5 h-full shadow-sm hover:shadow-lg transition-all duration-300">

                  {/* Compact Title Section */}
                  <div className="mb-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <div className="w-2 h-2 bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] rounded-full"></div>
                          <span className="text-xs font-medium text-[var(--primary)] uppercase tracking-wide">Learning Atom</span>
                        </div>
                        <h1 className="text-2xl font-bold text-[var(--foreground)] mb-3 leading-tight bg-gradient-to-r from-[var(--foreground)] to-[var(--foreground-secondary)] bg-clip-text">
                          {atom.title}
                        </h1>
                      </div>

                      {/* Status Badge */}
                      <div className={`px-3 py-1 rounded-full text-xs font-medium border ${
                        atom.masteryLevel >= 80
                          ? 'bg-green-50 text-green-700 border-green-200'
                          : atom.masteryLevel >= 60
                          ? 'bg-yellow-50 text-yellow-700 border-yellow-200'
                          : 'bg-orange-50 text-orange-700 border-orange-200'
                      }`}>
                        {atom.masteryLevel >= 80 ? '🎯 Mastered' : atom.masteryLevel >= 60 ? '📈 Learning' : '🌱 Beginner'}
                      </div>
                    </div>

                    {/* Compact Rating Indicators */}
                    <div className="flex items-center space-x-4 mb-4 p-3 bg-gradient-to-r from-[var(--accent)]/30 to-[var(--accent)]/10 rounded-lg border border-[var(--border)]">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 bg-orange-500/10 rounded-md">
                          <Target className="w-4 h-4 text-orange-500" />
                        </div>
                        <div>
                          <span className="text-xs font-medium text-[var(--foreground)]">Difficulty</span>
                          <div className="flex items-center space-x-1 mt-0.5">
                            <div className="flex space-x-0.5">
                              {Array.from({ length: 5 }, (_, i) => (
                                <div
                                  key={i}
                                  className={`w-3 h-3 rounded-full transition-all duration-200 ${
                                    i < atom.difficulty
                                      ? 'bg-orange-500 scale-110 shadow-sm'
                                      : 'bg-gray-200 dark:bg-gray-600'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="text-xs font-bold text-orange-500">{atom.difficulty}/5</span>
                          </div>
                        </div>
                      </div>

                      <div className="w-px h-8 bg-[var(--border)]"></div>

                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 bg-yellow-500/10 rounded-md">
                          <Star className="w-4 h-4 text-yellow-500" />
                        </div>
                        <div>
                          <span className="text-xs font-medium text-[var(--foreground)]">Importance</span>
                          <div className="flex items-center space-x-1 mt-0.5">
                            <div className="flex space-x-0.5">
                              {Array.from({ length: 5 }, (_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3 h-3 transition-all duration-200 ${
                                    i < atom.importance
                                      ? 'text-yellow-500 fill-yellow-500 scale-110'
                                      : 'text-gray-300 dark:text-gray-600'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="text-xs font-bold text-yellow-500">{atom.importance}/5</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="h-0.5 w-20 bg-gradient-to-r from-[var(--primary)] via-[var(--secondary)] to-[var(--primary)]/50 rounded-full"></div>
                  </div>

                  {/* Compact Content */}
                  <div className="flex-1">
                    <div className="relative">
                      <div className="text-[var(--foreground)] leading-relaxed text-base bg-gradient-to-br from-[var(--card)] via-[var(--accent)]/10 to-[var(--accent)]/5 rounded-xl p-5 border border-[var(--border)] min-h-[250px] flex items-start shadow-inner">
                        <div className="w-full">
                          <div className="flex items-center space-x-1.5 mb-3">
                            <div className="w-1.5 h-1.5 bg-[var(--primary)] rounded-full"></div>
                            <span className="text-xs font-medium text-[var(--primary)] uppercase tracking-wide">Content</span>
                          </div>
                          <div className="prose max-w-none text-[var(--foreground)] leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: atom.content }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Compact Right Sidebar - Tags & Actions */}
              <div className="lg:col-span-3 space-y-4">

                {/* Compact Tags Section */}
                <div className="bg-gradient-to-br from-[var(--card)] to-[var(--accent)]/20 border border-[var(--border)] rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-bold text-[var(--foreground)] flex items-center space-x-2">
                      <div className="p-1.5 bg-[var(--primary)]/10 rounded-md">
                        <Tag className="w-4 h-4 text-[var(--primary)]" />
                      </div>
                      <span>Tags</span>
                    </h3>
                    <div className="text-xs text-[var(--foreground-secondary)] bg-[var(--accent)] px-2 py-0.5 rounded-full">
                      {atom.tags?.length || 0}
                    </div>
                  </div>

                  {/* Debug: Show atom.tags info */}
                  {(() => {
                    console.log('🕵️ Rendering tags section. atom.tags:', atom.tags, 'type:', typeof atom.tags, 'length:', atom.tags?.length)
                    return null
                  })()}

                  {atom.tags && atom.tags.length > 0 ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-1.5">
                        {atom.tags.map((tag, index) => {
                          console.log(`🏷️ Rendering tag ${index}:`, tag, 'color:', getTagColor(tag, index))
                          return (
                            <span
                              key={index}
                              className={`group px-2 py-1 rounded-md text-xs font-medium border ${getTagColor(tag, index)} hover:scale-105 hover:shadow-sm transition-all duration-200 cursor-pointer relative overflow-hidden`}
                              title={`Filter by ${tag}`}
                            >
                              <span className="relative flex items-center space-x-0.5">
                                <span className="text-xs">#</span>
                                <span>{tag}</span>
                              </span>
                            </span>
                          )
                        })}
                      </div>

                    </div>
                  ) : (
                    <div className="text-center py-6">
                      <div className="w-12 h-12 bg-[var(--accent)] rounded-full flex items-center justify-center mx-auto mb-3">
                        <Tag className="w-6 h-6 text-[var(--foreground-secondary)]" />
                      </div>
                      <p className="text-[var(--foreground-secondary)] text-sm mb-1 font-medium">
                        No tags assigned
                      </p>
                      <p className="text-xs text-[var(--foreground-secondary)] opacity-70">Tags help organize atoms</p>
                    </div>
                  )}
                </div>

                {/* Compact Source Note */}
                <div className="bg-gradient-to-br from-[var(--card)] to-[var(--accent)]/20 border border-[var(--border)] rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-bold text-[var(--foreground)] flex items-center space-x-2">
                      <div className="p-1.5 bg-[var(--primary)]/10 rounded-md">
                        <BookOpen className="w-4 h-4 text-[var(--primary)]" />
                      </div>
                      <span>Source Note</span>
                    </h3>
                  </div>

                  <div
                    className="group relative p-4 bg-gradient-to-br from-[var(--primary)]/5 via-[var(--card)] to-[var(--secondary)]/5 border border-[var(--primary)]/20 rounded-lg hover:border-[var(--primary)]/40 transition-all duration-300 cursor-pointer overflow-hidden"
                    onClick={() => note && router.push(`/notes/${note.id}`)}
                  >
                    <div className="relative text-center">
                      <div className="w-12 h-12 bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] rounded-xl flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform duration-300 shadow-md">
                        <BookOpen className="w-6 h-6 text-white" />
                      </div>
                      <div className="font-bold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors mb-1 text-sm">
                        {note?.title || atom.noteTitle}
                      </div>
                      <div className="text-xs text-[var(--foreground-secondary)] mb-2">
                        {note?.createdAt ? new Date(note.createdAt).toLocaleDateString() : atom.noteCreatedAt}
                      </div>
                      <div className="text-xs text-[var(--primary)] font-medium">
                        Click to view source
                      </div>
                    </div>
                  </div>
                </div>

                {/* Compact Quick Actions */}
                <div className="bg-gradient-to-br from-[var(--card)] to-[var(--accent)]/20 border border-[var(--border)] rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-bold text-[var(--foreground)]">Actions</h3>
                    <div className="w-1.5 h-1.5 bg-[var(--success)] rounded-full animate-pulse"></div>
                  </div>

                  <div className="space-y-3">
                    <button
                      onClick={() => router.push('/review')}
                      className="group w-full bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] hover:from-[var(--primary-hover)] hover:to-[var(--secondary-hover)] text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 flex items-center justify-center space-x-2 shadow-md hover:shadow-lg hover:scale-105"
                    >
                      <div className="p-0.5 bg-white/20 rounded group-hover:bg-white/30 transition-colors">
                        <BarChart3 className="w-4 h-4" />
                      </div>
                      <span className="text-sm">Start Review</span>
                    </button>

                    <button
                      onClick={() => note && router.push(`/notes/${note.id}`)}
                      className="group w-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--foreground)] font-medium py-2 px-3 rounded-lg transition-all duration-300 flex items-center justify-center space-x-2 border border-[var(--border)] hover:border-[var(--primary)]/30 hover:scale-105"
                    >
                      <BookOpen className="w-3 h-3 group-hover:text-[var(--primary)] transition-colors" />
                      <span className="text-sm">View Source</span>
                    </button>

                    <div className="pt-3 border-t border-[var(--border)]">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="text-center p-2 bg-[var(--accent)]/50 rounded-md">
                          <div className="text-base font-bold text-[var(--primary)]">{atom.reviewCount}</div>
                          <div className="text-xs text-[var(--foreground-secondary)]">Reviews</div>
                        </div>
                        <div className="text-center p-2 bg-[var(--accent)]/50 rounded-md">
                          <div className="text-base font-bold text-[var(--secondary)]">{atom.masteryLevel}%</div>
                          <div className="text-xs text-[var(--foreground-secondary)]">Mastery</div>
                        </div>
                      </div>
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
