'use client'
import { useState } from 'react'
import { ArrowLeft, Clock, Brain, Play, ChevronRight, X } from 'lucide-react'
import Link from 'next/link'

interface Atom {
  id: number
  content: string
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

  // Mock data for review atoms with detailed information
  const reviewAtoms: Atom[] = [
    {
      id: 1,
      content: "React hooks allow functional components to use state",
      difficulty: 3,
      lastReview: "2 days ago",
      masteryLevel: 60,
      category: "React",
      reviewCount: 8,
      nextReview: "Today",
      details: {
        fullContent: "React hooks are functions that let you use state and other React features in functional components. The useState hook allows you to add state to functional components, while useEffect lets you perform side effects.",
        examples: [
          "const [count, setCount] = useState(0)",
          "useEffect(() => { document.title = count }, [count])",
          "Custom hooks for reusable stateful logic"
        ],
        relatedNote: {
          title: "React Fundamentals - State Management",
          createdAt: "March 15, 2024",
          id: 101
        },
        tags: ["React", "Hooks", "State", "Frontend"],
        studyHistory: [
          { date: "March 20, 2024", performance: 85 },
          { date: "March 18, 2024", performance: 70 },
          { date: "March 15, 2024", performance: 60 }
        ],
        estimatedStudyTime: "5 min"
      }
    },
    {
      id: 2,
      content: "Spaced repetition improves long-term retention",
      difficulty: 2,
      lastReview: "5 days ago",
      masteryLevel: 85,
      category: "Learning Theory",
      reviewCount: 12,
      nextReview: "Today",
      details: {
        fullContent: "Spaced repetition is a learning technique that involves reviewing information at increasing intervals. This method leverages the psychological spacing effect to improve long-term retention and reduce forgetting.",
        examples: [
          "Review after 1 day, then 3 days, then 1 week",
          "Anki flashcard system implementation",
          "Forgetting curve optimization"
        ],
        relatedNote: {
          title: "Effective Learning Strategies",
          createdAt: "March 10, 2024",
          id: 102
        },
        tags: ["Learning", "Memory", "Retention", "Psychology"],
        studyHistory: [
          { date: "March 19, 2024", performance: 95 },
          { date: "March 16, 2024", performance: 88 },
          { date: "March 12, 2024", performance: 80 }
        ],
        estimatedStudyTime: "3 min"
      }
    },
    {
      id: 3,
      content: "Knowledge graphs visualize relationships between concepts",
      difficulty: 4,
      lastReview: "1 week ago",
      masteryLevel: 35,
      category: "Data Visualization",
      reviewCount: 4,
      nextReview: "Overdue",
      details: {
        fullContent: "Knowledge graphs are structured representations of information that show relationships between entities. They use nodes to represent concepts and edges to represent relationships, making complex information networks more understandable.",
        examples: [
          "Google Knowledge Graph for search results",
          "Neo4j graph database implementation",
          "Semantic web and linked data"
        ],
        relatedNote: {
          title: "Data Structures and Visualization",
          createdAt: "March 8, 2024",
          id: 103
        },
        tags: ["Graphs", "Visualization", "Data", "Relationships"],
        studyHistory: [
          { date: "March 14, 2024", performance: 45 },
          { date: "March 10, 2024", performance: 30 },
          { date: "March 6, 2024", performance: 25 }
        ],
        estimatedStudyTime: "8 min"
      }
    },
    {
      id: 4,
      content: "CSS Grid provides two-dimensional layout control",
      difficulty: 3,
      lastReview: "3 days ago",
      masteryLevel: 70,
      category: "CSS",
      reviewCount: 6,
      nextReview: "Today",
      details: {
        fullContent: "CSS Grid Layout is a two-dimensional layout system for the web. It lets you lay content out in rows and columns, and has many features that make building complex layouts straightforward.",
        examples: [
          "display: grid; grid-template-columns: 1fr 2fr 1fr",
          "grid-area for named grid areas",
          "Responsive layouts with grid-template-areas"
        ],
        relatedNote: {
          title: "Modern CSS Layout Techniques",
          createdAt: "March 12, 2024",
          id: 104
        },
        tags: ["CSS", "Layout", "Grid", "Frontend"],
        studyHistory: [
          { date: "March 18, 2024", performance: 80 },
          { date: "March 15, 2024", performance: 65 },
          { date: "March 11, 2024", performance: 55 }
        ],
        estimatedStudyTime: "6 min"
      }
    }
  ]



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
      'Machine Learning': 'bg-indigo-100 text-indigo-700 border-indigo-200'
    }
    return colors[category as keyof typeof colors] || 'bg-gray-100 text-gray-700 border-gray-200'
  }



  return (
    <div className="h-screen bg-gray-50 overflow-hidden">
      {/* Compact Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Link href="/home">
              <button className="p-1.5 hover:bg-gray-100 rounded-md transition-colors">
                <ArrowLeft className="w-4 h-4 text-gray-600" />
              </button>
            </Link>
            <div className="flex items-center space-x-6">
              <div>
                <h1 className="text-lg font-semibold text-gray-900">Review Session</h1>
              </div>
              <div className="flex items-center space-x-4 text-sm text-gray-600">
                <span className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-indigo-500 rounded-full"></div>
                  <span>{reviewAtoms.length} items</span>
                </span>
                <span className="flex items-center space-x-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{reviewAtoms.reduce((total, atom) => total + parseInt(atom.details.estimatedStudyTime), 0)} min total</span>
                </span>
                <div className="h-4 border-l border-gray-300"></div>
                
              </div>
            </div>
          </div>

          <button className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 px-4 rounded-lg transition-colors flex items-center space-x-2">
            <Play className="w-4 h-4" />
            <span>Start Session</span>
          </button>
        </div>
      </header>

      {/* Main Content - Two Column Layout */}
      <div className="flex h-[calc(100vh-57px)]">
        {/* Left Panel - Optimized Card List */}
        <div className="w-72 bg-white border-r border-gray-200 flex flex-col">
          {/* Scrollable Card List */}
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <div className="p-2 space-y-1.5">
              {reviewAtoms.map((atom) => (
                <div
                  key={atom.id}
                  onClick={() => setSelectedAtom(atom)}
                  className={`
                    group relative p-2.5 rounded-md border cursor-pointer transition-all duration-200
                    ${selectedAtom?.id === atom.id
                      ? 'bg-indigo-50 border-indigo-200 shadow-sm'
                      : 'bg-white border-gray-200 hover:border-gray-300 hover:shadow-sm'
                    }
                  `}
                >
                  <div className="flex items-start space-x-2.5">
                    {/* Status Indicator */}
                    <div className={`w-0.5 h-8 rounded-full flex-shrink-0 ${
                      atom.nextReview === 'Overdue' ? 'bg-red-400' :
                      atom.masteryLevel < 40 ? 'bg-amber-400' : 'bg-green-400'
                    }`} />

                    <div className="flex-1 min-w-0">
                      {/* Top Row: Category + Progress */}
                      <div className="flex items-center justify-between mb-1.5">
                        <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${getCategoryColor(atom.category)}`}>
                          {atom.category}
                        </span>
                        <div className={`text-xs font-semibold px-1.5 py-0.5 rounded ${getMasteryColorClass(atom.masteryLevel)}`}>
                          {atom.masteryLevel}%
                        </div>
                      </div>

                      {/* Content */}
                      <h3 className="text-sm font-medium text-gray-900 mb-1.5 line-clamp-2 leading-tight">
                        {atom.content}
                      </h3>

                      {/* Bottom Row: Stats */}
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <div className="flex items-center space-x-2">
                          <span>{atom.details.estimatedStudyTime}</span>
                          <span>•</span>
                          <span>{atom.reviewCount} reviews</span>
                        </div>
                        {atom.nextReview === 'Overdue' && (
                          <span className="text-red-600 font-medium">
                            Overdue
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Panel - Details Sidebar */}
        <div className="flex-1 bg-white overflow-hidden">
          {selectedAtom ? (
            <div className="h-full overflow-y-auto">
              {/* Streamlined Header */}
              <div className="border-b border-gray-100 p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-3">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${getCategoryColor(selectedAtom.category)}`}>
                        {selectedAtom.category}
                      </span>
                      <span className="px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-600">
                        {selectedAtom.details.estimatedStudyTime}
                      </span>
                      {selectedAtom.nextReview === 'Overdue' && (
                        <span className="px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-600">
                          Overdue
                        </span>
                      )}
                    </div>
                    <h1 className="text-xl font-semibold text-gray-900 mb-3 leading-tight">
                      {selectedAtom.content}
                    </h1>
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <span>{selectedAtom.reviewCount} reviews</span>
                      <span>•</span>
                      <span>Level {selectedAtom.difficulty}</span>
                      <span>•</span>
                      <span>Last: {selectedAtom.lastReview}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedAtom(null)}
                    className="p-1.5 hover:bg-gray-100 rounded-md transition-colors"
                  >
                    <X className="w-4 h-4 text-gray-400" />
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-5">

                {/* Progress */}
                <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-lg p-4 border border-indigo-100">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-medium text-gray-900">Mastery Progress</h3>
                    <span className="text-2xl font-bold text-indigo-600">{selectedAtom.masteryLevel}%</span>
                  </div>
                  <div className="w-full bg-white rounded-full h-3 mb-3 shadow-inner">
                    <div
                      className="bg-gradient-to-r from-indigo-500 to-blue-500 h-3 rounded-full transition-all duration-500 shadow-sm"
                      style={{ width: `${selectedAtom.masteryLevel}%` }}
                    ></div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="bg-white/60 rounded-md p-2">
                      <div className="text-sm font-semibold text-gray-900">{selectedAtom.reviewCount}</div>
                      <div className="text-xs text-gray-600">Reviews</div>
                    </div>
                    <div className="bg-white/60 rounded-md p-2">
                      <div className="text-sm font-semibold text-gray-900">Level {selectedAtom.difficulty}</div>
                      <div className="text-xs text-gray-600">Difficulty</div>
                    </div>
                    <div className="bg-white/60 rounded-md p-2">
                      <div className="text-sm font-semibold text-gray-900">{selectedAtom.lastReview}</div>
                      <div className="text-xs text-gray-600">Last Review</div>
                    </div>
                  </div>
                </div>

                {/* Content */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-2">Description</h3>
                    <p className="text-sm text-gray-700 leading-relaxed bg-gray-50 rounded-lg p-3">
                      {selectedAtom.details.fullContent}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-2">Examples</h3>
                    <div className="space-y-2">
                      {selectedAtom.details.examples.map((example, index) => (
                        <div key={index} className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                          <code className="text-sm text-slate-700 font-mono">{example}</code>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Related Note */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-2">Related Note</h3>
                  <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer">
                    <div>
                      <div className="text-sm font-medium text-blue-900">{selectedAtom.details.relatedNote.title}</div>
                      <div className="text-xs text-blue-600">{selectedAtom.details.relatedNote.createdAt}</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-blue-600" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Tags */}
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-2">Tags</h3>
                    <div className="flex flex-wrap gap-1">
                      {selectedAtom.details.tags.map((tag, index) => (
                        <span key={index} className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Performance Trend */}
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-2">Performance</h3>
                    <div className="space-y-1">
                      {selectedAtom.details.studyHistory.slice(0, 3).map((entry, index) => (
                        <div key={index} className="flex items-center justify-between text-xs">
                          <span className="text-gray-600">{entry.date.split(',')[0]}</span>
                          <span className={`font-medium px-1.5 py-0.5 rounded ${entry.performance >= 80 ? 'bg-green-100 text-green-700' : entry.performance >= 60 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                            {entry.performance}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center max-w-sm">
                <div className="w-16 h-16 bg-gradient-to-br from-indigo-100 to-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Brain className="w-8 h-8 text-indigo-600" />
                </div>
                <h2 className="text-lg font-semibold text-gray-700 mb-2">Ready to start reviewing?</h2>
                <p className="text-sm text-gray-500 mb-4">Select an item from the list to begin your study session</p>
                <button className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 px-4 rounded-lg transition-colors flex items-center space-x-2 mx-auto">
                  <Play className="w-4 h-4" />
                  <span>Start Session</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}