"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  BarChart3,
  TrendingUp,
  BookOpen,
  Clock,
  Star,
  Brain,
  Play,
  Flame,
  Trophy,
  Compass,
  ChevronDown,
  ChevronUp,
  FileText,
  Hash,
} from "lucide-react";
// Note: Using test data instead of real services

// Enhanced interfaces for ultimate atom detail page
interface AtomData {
  id: string;
  title: string;
  content: string;
  difficulty: number;
  importance: number;
  tags: string[];
  noteId: string;
  noteTitle: string;
  reviewStatus: 'Not Started' | 'Failed' | 'Completed';
  currentLevel: number;
  totalAttempts: number;
  successfulAttempts: number;
  lastReviewDate?: string;
  level1Attempts: AttemptDetail[];
  level2Attempts: AttemptDetail[];
  level3Attempts: AttemptDetail[];
  performance: {
    accuracyRate: number;
    averageResponseTime: number;
    totalReviewSessions: number;
    longestStreak: number;
  };
}

interface AttemptDetail {
  id: string;
  timestamp: string;
  questionType: string;
  question: string;
  options?: string[];
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  score: number;
  responseTimeMs: number;
  feedback?: string;
}

// Test data
const getTestAtomData = (atomId: string): AtomData => ({
  id: atomId,
  title: "Understanding React Hooks and State Management",
  content: `
    <h3>React Hooks Overview</h3>
    <p>React Hooks are functions that let you "hook into" React state and lifecycle features from function components. They were introduced in React 16.8 and provide a more direct API to the React concepts you already know.</p>

    <h4>Key Concepts:</h4>
    <ul>
      <li><strong>useState:</strong> Manages local state in functional components</li>
      <li><strong>useEffect:</strong> Performs side effects in functional components</li>
      <li><strong>useContext:</strong> Consumes context values without nesting</li>
      <li><strong>useReducer:</strong> Alternative to useState for complex state logic</li>
    </ul>

    <h4>Rules of Hooks:</h4>
    <ol>
      <li>Only call Hooks at the top level of your React function</li>
      <li>Only call Hooks from React function components or custom Hooks</li>
    </ol>

    <p>Hooks enable you to reuse stateful logic between components without changing your component hierarchy.</p>
  `,
  difficulty: 3.5,
  importance: 4.2,
  tags: ["React", "JavaScript", "Frontend", "State Management", "Hooks"],
  noteId: "note-123",
  noteTitle: "Advanced React Concepts",
  reviewStatus: "Completed",
  currentLevel: 2,
  totalAttempts: 12,
  successfulAttempts: 9,
  lastReviewDate: "2024-01-15T10:30:00Z",
  level1Attempts: [
    {
      id: "attempt-1",
      timestamp: "2024-01-10T09:15:00Z",
      questionType: "multiple_choice",
      question: "Which Hook is used to manage local state in functional components?",
      options: ["useState", "useEffect", "useContext", "useReducer"],
      userAnswer: "useState",
      correctAnswer: "useState",
      isCorrect: true,
      score: 100,
      responseTimeMs: 3200,
    },
    {
      id: "attempt-2",
      timestamp: "2024-01-10T09:18:00Z",
      questionType: "multiple_choice",
      question: "What is the first rule of Hooks?",
      options: [
        "Only call Hooks from class components",
        "Only call Hooks at the top level",
        "Hooks can be called conditionally",
        "Hooks must be imported"
      ],
      userAnswer: "Only call Hooks at the top level",
      correctAnswer: "Only call Hooks at the top level",
      isCorrect: true,
      score: 100,
      responseTimeMs: 4100,
    },
    {
      id: "attempt-3",
      timestamp: "2024-01-12T14:22:00Z",
      questionType: "multiple_choice",
      question: "Which Hook is best for complex state logic?",
      options: ["useState", "useEffect", "useContext", "useReducer"],
      userAnswer: "useState",
      correctAnswer: "useReducer",
      isCorrect: false,
      score: 0,
      responseTimeMs: 2800,
    }
  ],
  level2Attempts: [
    {
      id: "attempt-4",
      timestamp: "2024-01-13T11:45:00Z",
      questionType: "short_answer",
      question: "Explain the difference between useState and useReducer. When would you use each?",
      userAnswer: "useState is for simple state, useReducer is for complex state with multiple sub-values or when state logic is complex",
      correctAnswer: "useState is ideal for simple state values, while useReducer is better for complex state logic involving multiple sub-values or when the next state depends on the previous one",
      isCorrect: true,
      score: 85,
      responseTimeMs: 45000,
      feedback: "Good understanding! You correctly identified the key differences. Consider mentioning that useReducer is also useful when state updates are complex."
    },
    {
      id: "attempt-5",
      timestamp: "2024-01-14T16:30:00Z",
      questionType: "short_answer",
      question: "What are the benefits of using Hooks over class components?",
      userAnswer: "Hooks allow reusing stateful logic, simpler code, better performance",
      correctAnswer: "Hooks enable reusing stateful logic between components, eliminate wrapper hell, provide simpler mental model, better tree shaking, and easier testing",
      isCorrect: true,
      score: 75,
      responseTimeMs: 38000,
      feedback: "Correct main points! You could also mention elimination of wrapper hell and easier testing as additional benefits."
    }
  ],
  level3Attempts: [
    {
      id: "attempt-6",
      timestamp: "2024-01-15T10:30:00Z",
      questionType: "essay",
      question: "Design a custom Hook for managing form state with validation. Explain your approach and provide a basic implementation structure.",
      userAnswer: "I would create useForm hook that takes initial values and validation rules. It would return form state, errors, and handlers for input changes and form submission.",
      correctAnswer: "A custom useForm hook should manage form state, validation, error handling, and provide clean API for form interactions. It should handle async validation, field-level validation, and form submission states.",
      isCorrect: true,
      score: 78,
      responseTimeMs: 180000,
      feedback: "Excellent approach! Your understanding of custom Hook design is solid. Consider adding details about handling async validation and optimizing re-renders."
    }
  ],
  performance: {
    accuracyRate: 75.0,
    averageResponseTime: 32500,
    totalReviewSessions: 8,
    longestStreak: 4
  }
});



export default function AtomDetailPage() {
  const params = useParams();
  const router = useRouter();
  const atomId = params.atomId as string;

  // State management
  const [atomData, setAtomData] = useState<AtomData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // UI state for collapsible sections
  const [showLevel1Details, setShowLevel1Details] = useState(false);
  const [showLevel2Details, setShowLevel2Details] = useState(false);
  const [showLevel3Details, setShowLevel3Details] = useState(false);
  const [showContent, setShowContent] = useState(true);

  // Load test data
  useEffect(() => {
    const loadTestData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Simulate loading delay
        await new Promise(resolve => setTimeout(resolve, 800));

        const testData = getTestAtomData(atomId);
        setAtomData(testData);

      } catch (err) {
        console.error("Error loading test data:", err);
        setError("Failed to load atom data");
      } finally {
        setIsLoading(false);
      }
    };

    loadTestData();
  }, [atomId]);

  // Helper functions for rendering
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Completed': return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300';
      case 'Failed': return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300';
      default: return 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Completed': return '✅';
      case 'Failed': return '❌';
      default: return '🔄';
    }
  };

  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  // Loading and error states
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-900 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Brain className="w-6 h-6 text-blue-600 animate-pulse" />
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Loading atom details...
          </p>
        </div>
      </div>
    );
  }

  if (error || !atomData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-900 flex items-center justify-center">
        <div className="text-center">
          <XCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">Error Loading Atom</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">{error}</p>
          <div className="space-x-2">
            <button
              onClick={() => router.back()}
              className="inline-flex items-center px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm"
            >
              <ArrowLeft className="w-3 h-3 mr-2" />
              Go Back
            </button>
            <Link
              href="/review"
              className="inline-flex items-center px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
            >
              <Compass className="w-3 h-3 mr-2" />
              Review Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Main render - Comprehensive Atom Detail Interface
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-900">
      {/* Compact Header */}
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/90 dark:bg-slate-900/90 border-b border-white/20 dark:border-slate-700/50 shadow-lg">
        <div className="max-w-6xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => router.back()}
                className="p-2 hover:bg-white/60 dark:hover:bg-slate-800/60 rounded-lg transition-all duration-200"
              >
                <ArrowLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              </button>
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg">
                  <Brain className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-slate-900 dark:text-white line-clamp-1">
                    {atomData.title}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center space-x-2">
                    <span>From {atomData.noteTitle}</span>
                    <span className="w-1 h-1 bg-slate-400 rounded-full"></span>
                    <span>Level {atomData.currentLevel}</span>
                    <span className="w-1 h-1 bg-slate-400 rounded-full"></span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(atomData.reviewStatus)}`}>
                      {getStatusIcon(atomData.reviewStatus)} {atomData.reviewStatus}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Compact Metrics */}
            <div className="flex items-center space-x-2">
              <div className="flex items-center space-x-1 px-2 py-1 bg-gradient-to-r from-red-500/10 to-orange-500/10 rounded-full text-xs">
                <div className={`w-2 h-2 rounded-full ${
                  atomData.difficulty >= 4 ? 'bg-red-500' :
                  atomData.difficulty >= 3 ? 'bg-yellow-500' : 'bg-green-500'
                }`}></div>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  D{atomData.difficulty.toFixed(1)}
                </span>
              </div>
              <div className="flex items-center space-x-1 px-2 py-1 bg-gradient-to-r from-yellow-500/10 to-amber-500/10 rounded-full text-xs">
                <Star className="w-3 h-3 text-yellow-600" />
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {atomData.importance.toFixed(1)}
                </span>
              </div>
              <div className="flex items-center space-x-1 px-2 py-1 bg-gradient-to-r from-blue-500/10 to-purple-500/10 rounded-full text-xs">
                <Trophy className="w-3 h-3 text-blue-600" />
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {atomData.totalAttempts}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Left Column - Content & Review Details */}
          <div className="lg:col-span-2 space-y-4">

            {/* Atom Content Card */}
            <div className="bg-white/90 dark:bg-slate-800/90 rounded-xl p-4 border border-white/20 dark:border-slate-700/50 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setShowContent(!showContent)}
                    className="flex items-center space-x-2 p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                  >
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">Content</h2>
                    {showContent ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
                {atomData.tags && atomData.tags.length > 0 && (
                  <div className="flex items-center space-x-1 px-2 py-1 bg-blue-50 dark:bg-blue-900/30 rounded-full">
                    <Hash className="w-3 h-3 text-blue-600" />
                    <span className="text-xs font-medium text-blue-700 dark:text-blue-300">
                      {atomData.tags.length}
                    </span>
                  </div>
                )}
              </div>

              {showContent && (
                <div className="space-y-3">
                  <div className="prose prose-sm max-w-none text-slate-700 dark:text-slate-300 leading-relaxed">
                    <div dangerouslySetInnerHTML={{ __html: atomData.content }} />
                  </div>

                  {/* Tags */}
                  {atomData.tags && atomData.tags.length > 0 && (
                    <div className="pt-3 border-t border-slate-200/50 dark:border-slate-700/50">
                      <div className="flex flex-wrap gap-1">
                        {atomData.tags.map((tag, index) => (
                          <span
                            key={index}
                            className="px-2 py-1 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full text-xs font-medium"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Level 1 Review Details */}
            <div className="bg-white/90 dark:bg-slate-800/90 rounded-xl p-4 border border-white/20 dark:border-slate-700/50 shadow-lg">
              <button
                onClick={() => setShowLevel1Details(!showLevel1Details)}
                className="flex items-center justify-between w-full p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold">
                    L1
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Level 1 - Recognition ({atomData.level1Attempts.length} attempts)
                  </h3>
                </div>
                {showLevel1Details ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showLevel1Details && (
                <div className="mt-3 space-y-3">
                  {atomData.level1Attempts.map((attempt) => (
                    <div
                      key={attempt.id}
                      className={`p-3 rounded-lg border-l-4 ${
                        attempt.isCorrect
                          ? 'bg-green-50 dark:bg-green-900/20 border-green-500'
                          : 'bg-red-50 dark:bg-red-900/20 border-red-500'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            {attempt.questionType.replace('_', ' ').toUpperCase()}
                          </span>
                          <span className="text-xs text-slate-500">
                            {new Date(attempt.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            attempt.isCorrect
                              ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                              : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                          }`}>
                            {attempt.score}%
                          </span>
                          <span className="text-xs text-slate-500">
                            {formatTime(attempt.responseTimeMs)}
                          </span>
                          {attempt.isCorrect ? (
                            <CheckCircle className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-500" />
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="p-2 bg-white/50 dark:bg-slate-700/50 rounded">
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Question:</p>
                          <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.question}</p>

                          {attempt.options && (
                            <div className="mt-2 grid grid-cols-2 gap-1">
                              {attempt.options.map((option, idx) => (
                                <span key={idx} className="text-xs px-2 py-1 bg-slate-100 dark:bg-slate-600 rounded">
                                  {String.fromCharCode(65 + idx)}. {option}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded">
                            <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-1">Your Answer:</p>
                            <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.userAnswer}</p>
                          </div>
                          <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded">
                            <p className="text-xs font-medium text-green-600 dark:text-green-400 mb-1">Correct:</p>
                            <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.correctAnswer}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Level 2 Review Details */}
            <div className="bg-white/90 dark:bg-slate-800/90 rounded-xl p-4 border border-white/20 dark:border-slate-700/50 shadow-lg">
              <button
                onClick={() => setShowLevel2Details(!showLevel2Details)}
                className="flex items-center justify-between w-full p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-purple-500 flex items-center justify-center text-white text-xs font-bold">
                    L2
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Level 2 - Understanding ({atomData.level2Attempts.length} attempts)
                  </h3>
                </div>
                {showLevel2Details ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showLevel2Details && (
                <div className="mt-3 space-y-3">
                  {atomData.level2Attempts.map((attempt) => (
                    <div
                      key={attempt.id}
                      className={`p-3 rounded-lg border-l-4 ${
                        attempt.isCorrect
                          ? 'bg-green-50 dark:bg-green-900/20 border-green-500'
                          : 'bg-red-50 dark:bg-red-900/20 border-red-500'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            {attempt.questionType.replace('_', ' ').toUpperCase()}
                          </span>
                          <span className="text-xs text-slate-500">
                            {new Date(attempt.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            attempt.isCorrect
                              ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                              : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                          }`}>
                            {attempt.score}%
                          </span>
                          <span className="text-xs text-slate-500">
                            {formatTime(attempt.responseTimeMs)}
                          </span>
                          {attempt.isCorrect ? (
                            <CheckCircle className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-500" />
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="p-2 bg-white/50 dark:bg-slate-700/50 rounded">
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Question:</p>
                          <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.question}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded">
                            <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-1">Your Answer:</p>
                            <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.userAnswer}</p>
                          </div>
                          <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded">
                            <p className="text-xs font-medium text-green-600 dark:text-green-400 mb-1">Correct:</p>
                            <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.correctAnswer}</p>
                          </div>
                        </div>

                        {attempt.feedback && (
                          <div className="p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded">
                            <p className="text-xs font-medium text-yellow-600 dark:text-yellow-400 mb-1">Feedback:</p>
                            <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.feedback}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Level 3 Review Details */}
            <div className="bg-white/90 dark:bg-slate-800/90 rounded-xl p-4 border border-white/20 dark:border-slate-700/50 shadow-lg">
              <button
                onClick={() => setShowLevel3Details(!showLevel3Details)}
                className="flex items-center justify-between w-full p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center text-white text-xs font-bold">
                    L3
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Level 3 - Application ({atomData.level3Attempts.length} attempts)
                  </h3>
                </div>
                {showLevel3Details ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showLevel3Details && (
                <div className="mt-3 space-y-3">
                  {atomData.level3Attempts.map((attempt) => (
                    <div
                      key={attempt.id}
                      className={`p-3 rounded-lg border-l-4 ${
                        attempt.isCorrect
                          ? 'bg-green-50 dark:bg-green-900/20 border-green-500'
                          : 'bg-red-50 dark:bg-red-900/20 border-red-500'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            {attempt.questionType.replace('_', ' ').toUpperCase()}
                          </span>
                          <span className="text-xs text-slate-500">
                            {new Date(attempt.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            attempt.isCorrect
                              ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                              : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                          }`}>
                            {attempt.score}%
                          </span>
                          <span className="text-xs text-slate-500">
                            {formatTime(attempt.responseTimeMs)}
                          </span>
                          {attempt.isCorrect ? (
                            <CheckCircle className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-500" />
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="p-2 bg-white/50 dark:bg-slate-700/50 rounded">
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Question:</p>
                          <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.question}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded">
                            <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-1">Your Answer:</p>
                            <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.userAnswer}</p>
                          </div>
                          <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded">
                            <p className="text-xs font-medium text-green-600 dark:text-green-400 mb-1">Correct:</p>
                            <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.correctAnswer}</p>
                          </div>
                        </div>

                        {attempt.feedback && (
                          <div className="p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded">
                            <p className="text-xs font-medium text-yellow-600 dark:text-yellow-400 mb-1">Feedback:</p>
                            <p className="text-xs text-slate-800 dark:text-slate-200">{attempt.feedback}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column - Statistics & Progress */}
          <div className="lg:col-span-1 space-y-4">

            {/* Level Progress Overview */}
            <div className="bg-white/90 dark:bg-slate-800/90 rounded-xl p-4 border border-white/20 dark:border-slate-700/50 shadow-lg">
              <div className="flex items-center space-x-2 mb-3">
                <TrendingUp className="w-4 h-4 text-purple-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Level Progress</h3>
              </div>

              <div className="space-y-3">
                {[
                  { level: 1, name: 'Recognition', attempts: atomData.level1Attempts, color: 'blue' },
                  { level: 2, name: 'Understanding', attempts: atomData.level2Attempts, color: 'purple' },
                  { level: 3, name: 'Application', attempts: atomData.level3Attempts, color: 'indigo' }
                ].map(({ level, name, attempts, color }) => {
                  const avgScore = attempts.length > 0
                    ? attempts.reduce((sum, attempt) => sum + attempt.score, 0) / attempts.length
                    : 0;
                  const isUnlocked = level === 1 || (level === 2 && atomData.currentLevel >= 2) || (level === 3 && atomData.currentLevel >= 3);
                  const isCurrent = level === atomData.currentLevel;

                  return (
                    <div key={level} className={`p-3 rounded-lg transition-all ${
                      isCurrent ? `bg-${color}-50 dark:bg-${color}-900/20 ring-1 ring-${color}-500/50` :
                      'bg-slate-50 dark:bg-slate-700/50'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold ${
                            color === 'blue' ? 'bg-blue-500' :
                            color === 'purple' ? 'bg-purple-500' : 'bg-indigo-500'
                          } ${!isUnlocked ? 'opacity-50 grayscale' : ''}`}>
                            {level}
                          </div>
                          <div>
                            <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {name}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {attempts.length} attempts
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          {attempts.length > 0 ? (
                            <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                              {avgScore.toFixed(1)}%
                            </div>
                          ) : (
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {isUnlocked ? 'Not attempted' : '🔒'}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="w-full bg-slate-200 dark:bg-slate-600 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full transition-all duration-500 ${
                            color === 'blue' ? 'bg-blue-500' :
                            color === 'purple' ? 'bg-purple-500' : 'bg-indigo-500'
                          } ${!isUnlocked ? 'opacity-50' : ''}`}
                          style={{ width: `${isUnlocked ? avgScore : 0}%` }}
                        />
                      </div>

                      {attempts.length > 0 && (
                        <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mt-1">
                          <span>Best: {Math.max(...attempts.map(a => a.score))}%</span>
                          <span>Latest: {attempts[attempts.length - 1]?.score}%</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Performance Metrics */}
            <div className="bg-white/90 dark:bg-slate-800/90 rounded-xl p-4 border border-white/20 dark:border-slate-700/50 shadow-lg">
              <div className="flex items-center space-x-2 mb-3">
                <BarChart3 className="w-4 h-4 text-orange-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Performance</h3>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Success Rate */}
                <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div className="flex items-center space-x-1 mb-1">
                    <CheckCircle className="w-3 h-3 text-green-600" />
                    <span className="text-xs font-medium text-green-700 dark:text-green-300">Success</span>
                  </div>
                  <div className="text-lg font-bold text-green-800 dark:text-green-200">
                    {atomData.performance.accuracyRate.toFixed(1)}%
                  </div>
                </div>

                {/* Total Sessions */}
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <div className="flex items-center space-x-1 mb-1">
                    <Play className="w-3 h-3 text-blue-600" />
                    <span className="text-xs font-medium text-blue-700 dark:text-blue-300">Sessions</span>
                  </div>
                  <div className="text-lg font-bold text-blue-800 dark:text-blue-200">
                    {atomData.performance.totalReviewSessions}
                  </div>
                </div>

                {/* Best Streak */}
                <div className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                  <div className="flex items-center space-x-1 mb-1">
                    <Flame className="w-3 h-3 text-orange-600" />
                    <span className="text-xs font-medium text-orange-700 dark:text-orange-300">Streak</span>
                  </div>
                  <div className="text-lg font-bold text-orange-800 dark:text-orange-200">
                    {atomData.performance.longestStreak}
                  </div>
                </div>

                {/* Response Time */}
                <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                  <div className="flex items-center space-x-1 mb-1">
                    <Clock className="w-3 h-3 text-purple-600" />
                    <span className="text-xs font-medium text-purple-700 dark:text-purple-300">Avg Time</span>
                  </div>
                  <div className="text-lg font-bold text-purple-800 dark:text-purple-200">
                    {(atomData.performance.averageResponseTime / 1000).toFixed(1)}s
                  </div>
                </div>
              </div>
            </div>

            {/* Atom Info */}
            <div className="bg-white/90 dark:bg-slate-800/90 rounded-xl p-4 border border-white/20 dark:border-slate-700/50 shadow-lg">
              <div className="flex items-center space-x-2 mb-3">
                <FileText className="w-4 h-4 text-slate-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Details</h3>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Source Note:</span>
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{atomData.noteTitle}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Current Level:</span>
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">Level {atomData.currentLevel}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Total Attempts:</span>
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{atomData.totalAttempts}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-600 dark:text-slate-400">Successful:</span>
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{atomData.successfulAttempts}</span>
                </div>

                {atomData.lastReviewDate && (
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-600 dark:text-slate-400">Last Review:</span>
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      {new Date(atomData.lastReviewDate).toLocaleDateString()}
                    </span>
                  </div>
                )}

                {/* Status Badge */}
                <div className="pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
                  <div className={`w-full text-center px-3 py-2 rounded-lg text-xs font-medium ${getStatusColor(atomData.reviewStatus)}`}>
                    {getStatusIcon(atomData.reviewStatus)} {atomData.reviewStatus}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
