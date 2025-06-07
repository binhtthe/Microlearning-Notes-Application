'use client'
import { useState } from 'react'
import { Clock, Play, ChevronRight, X, BookOpen, Target, BarChart3, ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import NotionSidebar from '@/components/NotionSidebar'

interface Atom {
  id: number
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
  const atomsPerPage = 4
  const totalAtoms = 15
  const learnedToday = 12

  // Mock data for review atoms with detailed information
  const reviewAtoms: Atom[] = [
    {
      id: 1,
      content: "React hooks allow functional components to use state",
      preview: "React hooks are functions that let you use state and other React features in functional components...",
      source: "React Fundamentals - State Management",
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
      preview: "Spaced repetition is a learning technique that involves reviewing information at increasing intervals...",
      source: "Effective Learning Strategies",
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
      preview: "Knowledge graphs are structured representations of information that show relationships between entities...",
      source: "Data Structures and Visualization",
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
      preview: "CSS Grid Layout is a two-dimensional layout system for the web. It lets you lay content out in rows and columns...",
      source: "Modern CSS Layout Techniques",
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
    },
    {
      id: 5,
      content: "Binary search has O(log n) time complexity",
      preview: "Binary search is an efficient algorithm for finding an item from a sorted list of items...",
      source: "Algorithm Analysis",
      difficulty: 4,
      lastReview: "1 week ago",
      masteryLevel: 45,
      category: "Algorithms",
      reviewCount: 5,
      nextReview: "Today",
      details: {
        fullContent: "Binary search is a search algorithm that finds the position of a target value within a sorted array. It compares the target value to the middle element of the array.",
        examples: [
          "function binarySearch(arr, target) { ... }",
          "Time complexity: O(log n)",
          "Space complexity: O(1) iterative, O(log n) recursive"
        ],
        relatedNote: {
          title: "Data Structures and Algorithms",
          createdAt: "March 5, 2024",
          id: 105
        },
        tags: ["Algorithms", "Search", "Complexity", "Binary"],
        studyHistory: [
          { date: "March 17, 2024", performance: 50 },
          { date: "March 13, 2024", performance: 40 },
          { date: "March 9, 2024", performance: 35 }
        ],
        estimatedStudyTime: "7 min"
      }
    },
    {
      id: 6,
      content: "REST APIs follow stateless communication principles",
      preview: "REST (Representational State Transfer) is an architectural style for designing networked applications...",
      source: "Web Development Fundamentals",
      difficulty: 3,
      lastReview: "4 days ago",
      masteryLevel: 75,
      category: "Web Development",
      reviewCount: 9,
      nextReview: "Today",
      details: {
        fullContent: "REST APIs are stateless, meaning each request from client to server must contain all information needed to understand the request.",
        examples: [
          "GET /api/users - Retrieve users",
          "POST /api/users - Create user",
          "PUT /api/users/123 - Update user"
        ],
        relatedNote: {
          title: "API Design Patterns",
          createdAt: "March 7, 2024",
          id: 106
        },
        tags: ["REST", "API", "HTTP", "Stateless"],
        studyHistory: [
          { date: "March 19, 2024", performance: 80 },
          { date: "March 15, 2024", performance: 70 },
          { date: "March 11, 2024", performance: 65 }
        ],
        estimatedStudyTime: "4 min"
      }
    },
    {
      id: 7,
      content: "Machine learning models require feature engineering",
      preview: "Feature engineering is the process of selecting, modifying, or creating features from raw data...",
      source: "Machine Learning Basics",
      difficulty: 5,
      lastReview: "2 weeks ago",
      masteryLevel: 25,
      category: "Machine Learning",
      reviewCount: 3,
      nextReview: "Overdue",
      details: {
        fullContent: "Feature engineering involves transforming raw data into features that better represent the underlying problem to predictive models.",
        examples: [
          "Normalization: (x - mean) / std",
          "One-hot encoding for categorical variables",
          "Feature scaling and dimensionality reduction"
        ],
        relatedNote: {
          title: "ML Pipeline Design",
          createdAt: "February 28, 2024",
          id: 107
        },
        tags: ["ML", "Features", "Data", "Preprocessing"],
        studyHistory: [
          { date: "March 8, 2024", performance: 30 },
          { date: "March 1, 2024", performance: 20 },
          { date: "February 25, 2024", performance: 15 }
        ],
        estimatedStudyTime: "10 min"
      }
    },
    {
      id: 8,
      content: "Git branching enables parallel development workflows",
      preview: "Git branches allow developers to diverge from the main line of development and work on features...",
      source: "Version Control Best Practices",
      difficulty: 2,
      lastReview: "1 day ago",
      masteryLevel: 90,
      category: "Version Control",
      reviewCount: 15,
      nextReview: "Today",
      details: {
        fullContent: "Git branching allows multiple developers to work on different features simultaneously without interfering with each other's work.",
        examples: [
          "git checkout -b feature/new-feature",
          "git merge feature/new-feature",
          "git rebase main"
        ],
        relatedNote: {
          title: "Git Workflow Strategies",
          createdAt: "March 20, 2024",
          id: 108
        },
        tags: ["Git", "Branching", "Workflow", "Collaboration"],
        studyHistory: [
          { date: "March 21, 2024", performance: 95 },
          { date: "March 18, 2024", performance: 88 },
          { date: "March 15, 2024", performance: 85 }
        ],
        estimatedStudyTime: "3 min"
      }
    },
    {
      id: 9,
      content: "Database normalization reduces data redundancy",
      preview: "Database normalization is the process of structuring a database to reduce redundancy and improve data integrity...",
      source: "Database Design Principles",
      difficulty: 4,
      lastReview: "6 days ago",
      masteryLevel: 55,
      category: "Database",
      reviewCount: 7,
      nextReview: "Today",
      details: {
        fullContent: "Database normalization involves organizing data to minimize redundancy and dependency by dividing large tables into smaller ones.",
        examples: [
          "1NF: Eliminate repeating groups",
          "2NF: Remove partial dependencies",
          "3NF: Remove transitive dependencies"
        ],
        relatedNote: {
          title: "Database Architecture",
          createdAt: "March 3, 2024",
          id: 109
        },
        tags: ["Database", "Normalization", "Design", "SQL"],
        studyHistory: [
          { date: "March 16, 2024", performance: 60 },
          { date: "March 10, 2024", performance: 50 },
          { date: "March 4, 2024", performance: 45 }
        ],
        estimatedStudyTime: "8 min"
      }
    },
    {
      id: 10,
      content: "Microservices architecture promotes service independence",
      preview: "Microservices is an architectural approach that structures an application as a collection of loosely coupled services...",
      source: "System Architecture Patterns",
      difficulty: 5,
      lastReview: "10 days ago",
      masteryLevel: 40,
      category: "Architecture",
      reviewCount: 4,
      nextReview: "Overdue",
      details: {
        fullContent: "Microservices architecture decomposes applications into small, independent services that communicate over well-defined APIs.",
        examples: [
          "Service discovery patterns",
          "API Gateway implementation",
          "Circuit breaker pattern"
        ],
        relatedNote: {
          title: "Distributed Systems Design",
          createdAt: "February 25, 2024",
          id: 110
        },
        tags: ["Microservices", "Architecture", "Distributed", "APIs"],
        studyHistory: [
          { date: "March 12, 2024", performance: 45 },
          { date: "March 5, 2024", performance: 35 },
          { date: "February 28, 2024", performance: 30 }
        ],
        estimatedStudyTime: "12 min"
      }
    },
    {
      id: 11,
      content: "Async/await simplifies asynchronous JavaScript code",
      preview: "Async/await is syntactic sugar built on top of promises, making asynchronous code easier to write and read...",
      source: "Modern JavaScript Patterns",
      difficulty: 3,
      lastReview: "2 days ago",
      masteryLevel: 80,
      category: "JavaScript",
      reviewCount: 11,
      nextReview: "Today",
      details: {
        fullContent: "Async/await allows you to write asynchronous code that looks and behaves more like synchronous code.",
        examples: [
          "async function fetchData() { ... }",
          "const result = await apiCall()",
          "try/catch for error handling"
        ],
        relatedNote: {
          title: "JavaScript Asynchronous Programming",
          createdAt: "March 18, 2024",
          id: 111
        },
        tags: ["JavaScript", "Async", "Promises", "ES2017"],
        studyHistory: [
          { date: "March 20, 2024", performance: 85 },
          { date: "March 17, 2024", performance: 75 },
          { date: "March 14, 2024", performance: 70 }
        ],
        estimatedStudyTime: "5 min"
      }
    },
    {
      id: 12,
      content: "Docker containers provide application isolation",
      preview: "Docker containers package applications with their dependencies into lightweight, portable units...",
      source: "DevOps and Containerization",
      difficulty: 3,
      lastReview: "5 days ago",
      masteryLevel: 65,
      category: "DevOps",
      reviewCount: 8,
      nextReview: "Today",
      details: {
        fullContent: "Docker containers encapsulate applications and their dependencies, ensuring consistent execution across different environments.",
        examples: [
          "FROM node:16-alpine",
          "COPY . /app",
          "docker run -p 3000:3000 myapp"
        ],
        relatedNote: {
          title: "Container Orchestration",
          createdAt: "March 13, 2024",
          id: 112
        },
        tags: ["Docker", "Containers", "DevOps", "Deployment"],
        studyHistory: [
          { date: "March 17, 2024", performance: 70 },
          { date: "March 12, 2024", performance: 60 },
          { date: "March 8, 2024", performance: 55 }
        ],
        estimatedStudyTime: "6 min"
      }
    },
    {
      id: 13,
      content: "Big O notation describes algorithm efficiency",
      preview: "Big O notation is a mathematical notation that describes the limiting behavior of a function...",
      source: "Computer Science Fundamentals",
      difficulty: 4,
      lastReview: "1 week ago",
      masteryLevel: 50,
      category: "Algorithms",
      reviewCount: 6,
      nextReview: "Today",
      details: {
        fullContent: "Big O notation characterizes functions according to their growth rates, helping analyze algorithm performance.",
        examples: [
          "O(1) - Constant time",
          "O(n) - Linear time",
          "O(n²) - Quadratic time"
        ],
        relatedNote: {
          title: "Algorithm Complexity Analysis",
          createdAt: "March 1, 2024",
          id: 113
        },
        tags: ["BigO", "Complexity", "Algorithms", "Performance"],
        studyHistory: [
          { date: "March 15, 2024", performance: 55 },
          { date: "March 8, 2024", performance: 45 },
          { date: "March 2, 2024", performance: 40 }
        ],
        estimatedStudyTime: "7 min"
      }
    },
    {
      id: 14,
      content: "SOLID principles guide object-oriented design",
      preview: "SOLID is an acronym for five design principles intended to make software designs more understandable...",
      source: "Software Design Patterns",
      difficulty: 4,
      lastReview: "8 days ago",
      masteryLevel: 60,
      category: "Design Patterns",
      reviewCount: 7,
      nextReview: "Today",
      details: {
        fullContent: "SOLID principles help create maintainable, understandable, and flexible software through better object-oriented design.",
        examples: [
          "Single Responsibility Principle",
          "Open/Closed Principle",
          "Liskov Substitution Principle"
        ],
        relatedNote: {
          title: "Object-Oriented Design",
          createdAt: "February 20, 2024",
          id: 114
        },
        tags: ["SOLID", "OOP", "Design", "Principles"],
        studyHistory: [
          { date: "March 14, 2024", performance: 65 },
          { date: "March 6, 2024", performance: 55 },
          { date: "February 28, 2024", performance: 50 }
        ],
        estimatedStudyTime: "9 min"
      }
    },
    {
      id: 15,
      content: "GraphQL provides flexible API query language",
      preview: "GraphQL is a query language for APIs and a runtime for fulfilling those queries with existing data...",
      source: "Modern API Development",
      difficulty: 4,
      lastReview: "3 days ago",
      masteryLevel: 70,
      category: "Web Development",
      reviewCount: 9,
      nextReview: "Today",
      details: {
        fullContent: "GraphQL allows clients to request exactly the data they need, making APIs more efficient and flexible.",
        examples: [
          "query { user(id: 1) { name email } }",
          "mutation { createUser(input: {...}) }",
          "subscription { messageAdded }"
        ],
        relatedNote: {
          title: "API Design Evolution",
          createdAt: "March 16, 2024",
          id: 115
        },
        tags: ["GraphQL", "API", "Query", "Flexible"],
        studyHistory: [
          { date: "March 19, 2024", performance: 75 },
          { date: "March 13, 2024", performance: 65 },
          { date: "March 9, 2024", performance: 60 }
        ],
        estimatedStudyTime: "8 min"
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
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <div className="flex relative">
        {/* Notion-style Sidebar */}
        <NotionSidebar todayReviewCount={totalAtoms - learnedToday} />

        {/* Main Content */}
        <main className="flex-1 bg-[var(--background-secondary)]">
          {/* Header */}
          <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] sticky top-0 z-10">
            <div className="px-6 py-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-6">
                  <div>
                    <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">Today's Learning</h1>
                    <p className="text-sm text-[var(--foreground-secondary)]">
                      {totalAtoms - learnedToday} atoms remaining • {reviewAtoms.reduce((total, atom) => total + parseInt(atom.details.estimatedStudyTime), 0)} min total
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
                    {learnedToday}/{totalAtoms}
                  </span>
                </div>
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <div className="p-6">
            <div className="max-w-7xl mx-auto">
              {/* Atoms Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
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
                      <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2 line-clamp-2 leading-tight group-hover:text-[var(--primary)] transition-colors">
                        {atom.content}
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

              {/* Pagination Controls */}
              <div className="flex items-center justify-between">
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
            </div>
          </div>

        </main>
      </div>

      {/* Atom Detail Modal */}
      {selectedAtom && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--card)] rounded-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="border-b border-[var(--border)] p-6">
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
                    {selectedAtom.content}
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
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              <div className="space-y-6">
                {/* Progress */}
                <div className="bg-gradient-to-r from-[var(--primary-light)] to-[var(--accent)] rounded-lg p-6 border border-[var(--border)]">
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
                    <div className="bg-[var(--card)]/60 rounded-lg p-3">
                      <div className="text-lg font-bold text-[var(--foreground)]">{selectedAtom.reviewCount}</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Reviews</div>
                    </div>
                    <div className="bg-[var(--card)]/60 rounded-lg p-3">
                      <div className="text-lg font-bold text-[var(--foreground)]">Level {selectedAtom.difficulty}</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Difficulty</div>
                    </div>
                    <div className="bg-[var(--card)]/60 rounded-lg p-3">
                      <div className="text-lg font-bold text-[var(--foreground)]">{selectedAtom.lastReview}</div>
                      <div className="text-sm text-[var(--foreground-secondary)]">Last Review</div>
                    </div>
                  </div>
                </div>

                {/* Content */}
                <div className="space-y-6">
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