"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AttemptDetail } from "@/services/noteService";
import {
  ArrowLeft,
  ArrowRight,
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

// Enhanced interfaces for atom detail page with real data structure
interface AtomData {
  id: string;
  title: string;
  content: string;
  difficulty: number;
  importance: number;
  tags: string[];
  noteId: string;
  noteTitle: string;
  reviewStatus: 'not_started' | 'in_progress' | 'completed' | 'failed';
  currentLevel: number;
  totalAttempts: number;
  successfulAttempts: number;
  lastReviewDate?: string;
  nextReviewLevel: number;
  level1Attempts: AttemptDetail[];
  level2Attempts: AttemptDetail[];
  level3Attempts: AttemptDetail[];
  recentSessions: SessionSummary[];
  performance: {
    accuracyRate: number;
    averageResponseTime: number;
    totalReviewSessions: number;
    longestStreak: number;
    firstReviewDate?: string;
    lastReviewDate?: string;
    consecutiveCorrectAnswers: number;
    levelPerformance: Record<number, number>;
  };
  failureDetails?: {
    level: number;
    reason: string;
    timestamp: string;
  };
  scores: {
    level1: number[];
    level2: number[];
    level3: number[];
  };
}

interface SessionSummary {
  sessionId: string;
  startTime: string;
  endTime?: string;
  status: string;
  totalQuestions: number;
  correctAnswers: number;
  averageScore: number;
  totalResponseTime: number;
}

// Helper function to convert real data to AtomData interface
const convertToAtomData = (
  atom: any,
  reviewData: any
): AtomData | null => {
  if (!atom) return null;

  // Group attempts by level
  const level1Attempts = reviewData?.detailedAttempts?.filter((a: any) => a.level === 1) || [];
  const level2Attempts = reviewData?.detailedAttempts?.filter((a: any) => a.level === 2) || [];
  const level3Attempts = reviewData?.detailedAttempts?.filter((a: any) => a.level === 3) || [];

  return {
    id: atom.id,
    title: atom.title,
    content: atom.content,
    difficulty: atom.difficulty || 3,
    importance: atom.importance || 3,
    tags: atom.tags || [],
    noteId: atom.noteId || '',
    noteTitle: atom.noteTitle || 'Unknown Note',
    reviewStatus: reviewData?.reviewStatus || 'not_started',
    currentLevel: reviewData?.currentLevel || 1,
    totalAttempts: reviewData?.totalAttempts || 0,
    successfulAttempts: reviewData?.successfulAttempts || 0,
    lastReviewDate: reviewData?.lastReviewDate,
    nextReviewLevel: reviewData?.nextReviewLevel || 1,
    level1Attempts,
    level2Attempts,
    level3Attempts,
    recentSessions: reviewData?.recentSessions || [],
    performance: {
      accuracyRate: reviewData?.performance?.accuracyRate || 0,
      averageResponseTime: reviewData?.performance?.averageResponseTime || 0,
      totalReviewSessions: reviewData?.performance?.totalReviewSessions || 0,
      longestStreak: reviewData?.performance?.longestStreak || 0,
      firstReviewDate: reviewData?.performance?.firstReviewDate,
      lastReviewDate: reviewData?.performance?.lastReviewDate,
      consecutiveCorrectAnswers: reviewData?.performance?.consecutiveCorrectAnswers || 0,
      levelPerformance: reviewData?.performance?.levelPerformance || {}
    },
    failureDetails: reviewData?.failureDetails,
    scores: reviewData?.scores || { level1: [], level2: [], level3: [] }
  };
};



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

  // Load real atom data with review information
  useEffect(() => {
    const loadAtomData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Import atomService dynamically to avoid circular dependencies
        const { atomService } = await import('@/services/atomService');

        // Get comprehensive atom data including review statistics
        const result = await atomService.getAtomDetailWithReviewData(atomId);

        if (!result.atom) {
          setError("Atom not found");
          return;
        }

        // Convert to AtomData interface
        const atomData = convertToAtomData(result.atom, result.reviewData);

        // Handle case where atom exists but has no review data
        if (atomData && !result.reviewData) {
          console.warn(`Atom ${atomId} found but no review data available`);
        }

        setAtomData(atomData);

      } catch (err) {
        console.error("Error loading atom data:", err);
        setError("Failed to load atom data");
      } finally {
        setIsLoading(false);
      }
    };

    loadAtomData();
  }, [atomId]);

  // Helper functions for rendering
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300';
      case 'failed': return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300';
      case 'in_progress': return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300';
      default: return 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return '✅';
      case 'failed': return '❌';
      case 'in_progress': return '🔄';
      default: return '⏳';
    }
  };

  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  // Helper function to parse question data JSON
  const parseQuestionData = (questionData?: string) => {
    try {
      return questionData ? JSON.parse(questionData) : {};
    } catch {
      return {};
    }
  };

  // Helper function to get question options from questionData
  const getQuestionOptions = (attempt: AttemptDetail): string[] => {
    const questionData = parseQuestionData(attempt.questionData);
    return questionData.options || [];
  };

  // Loading and error states
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto mb-4"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Brain className="w-6 h-6 text-[var(--primary)] animate-pulse" />
            </div>
          </div>
          <p className="text-sm text-[var(--foreground-secondary)]">
            Loading atom details...
          </p>
        </div>
      </div>
    );
  }

  if (error || !atomData) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <XCircle className="w-12 h-12 text-[var(--error)] mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-[var(--foreground)] mb-2">Error Loading Atom</h1>
          <p className="text-sm text-[var(--foreground-secondary)] mb-4">{error}</p>
          <div className="space-x-2">
            <button
              onClick={() => router.back()}
              className="inline-flex items-center px-3 py-2 bg-[var(--muted)] text-[var(--foreground)] rounded-lg hover:bg-[var(--accent)] transition-colors text-sm"
            >
              <ArrowLeft className="w-3 h-3 mr-2" />
              Go Back
            </button>
            <Link
              href="/reviews"
              className="inline-flex items-center px-3 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors text-sm"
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
    <div className="min-h-screen bg-[var(--background-secondary)]">
      {/* Compact Header */}
      <div className="sticky top-0 z-50 bg-[var(--card)] border-b border-[var(--border)] shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => router.back()}
                className="p-2 hover:bg-[var(--accent)] rounded-lg transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--foreground-secondary)]" />
              </button>
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-[var(--primary)] rounded-lg">
                  <Brain className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold text-[var(--foreground)] line-clamp-1">
                    {atomData.title}
                  </h1>
                  <p className="text-xs text-[var(--foreground-secondary)] flex items-center space-x-2">
                    <span>From {atomData.noteTitle}</span>
                    <span className="w-1 h-1 bg-[var(--muted)] rounded-full"></span>
                    <span>Level {atomData.currentLevel}</span>
                    <span className="w-1 h-1 bg-[var(--muted)] rounded-full"></span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(atomData.reviewStatus)}`}>
                      {getStatusIcon(atomData.reviewStatus)} {atomData.reviewStatus.replace('_', ' ')}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Compact Metrics */}
            <div className="flex items-center space-x-2">
              <div className="flex items-center space-x-1 px-2 py-1 bg-[var(--error-light)] rounded-full text-xs">
                <div className={`w-2 h-2 rounded-full ${
                  atomData.difficulty >= 4 ? 'bg-[var(--error)]' :
                  atomData.difficulty >= 3 ? 'bg-[var(--warning)]' : 'bg-[var(--success)]'
                }`}></div>
                <span className="font-medium text-[var(--foreground)]">
                  D{atomData.difficulty.toFixed(1)}
                </span>
              </div>
              <div className="flex items-center space-x-1 px-2 py-1 bg-[var(--warning-light)] rounded-full text-xs">
                <Star className="w-3 h-3 text-[var(--warning)]" />
                <span className="font-medium text-[var(--foreground)]">
                  {atomData.importance.toFixed(1)}
                </span>
              </div>
              <div className="flex items-center space-x-1 px-2 py-1 bg-[var(--primary-light)] rounded-full text-xs">
                <Trophy className="w-3 h-3 text-[var(--primary)]" />
                <span className="font-medium text-[var(--foreground)]">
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
            <div className="bg-[var(--card)] rounded-xl p-4 border border-[var(--border)] shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setShowContent(!showContent)}
                    className="flex items-center space-x-2 p-2 hover:bg-[var(--accent)] rounded-lg transition-colors"
                  >
                    <BookOpen className="w-4 h-4 text-[var(--primary)]" />
                    <h2 className="text-sm font-semibold text-[var(--foreground)]">Content</h2>
                    {showContent ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
                {atomData.tags && atomData.tags.length > 0 && (
                  <div className="flex items-center space-x-1 px-2 py-1 bg-[var(--primary-light)] rounded-full">
                    <Hash className="w-3 h-3 text-[var(--primary)]" />
                    <span className="text-xs font-medium text-[var(--primary)]">
                      {atomData.tags.length}
                    </span>
                  </div>
                )}
              </div>

              {showContent && (
                <div className="space-y-3">
                  <div className="prose prose-sm max-w-none text-[var(--foreground)] leading-relaxed">
                    <div dangerouslySetInnerHTML={{ __html: atomData.content }} />
                  </div>

                  {/* Tags */}
                  {atomData.tags && atomData.tags.length > 0 && (
                    <div className="pt-3 border-t border-[var(--border)]">
                      <div className="flex flex-wrap gap-1">
                        {atomData.tags.map((tag, index) => (
                          <span
                            key={index}
                            className="px-2 py-1 bg-[var(--primary-light)] text-[var(--primary)] rounded-full text-xs font-medium"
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
            <div className="bg-[var(--card)] rounded-xl p-4 border border-[var(--border)] shadow-sm">
              <button
                onClick={() => setShowLevel1Details(!showLevel1Details)}
                className="flex items-center justify-between w-full p-2 hover:bg-[var(--accent)] rounded-lg transition-colors"
              >
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-[var(--primary)] flex items-center justify-center text-white text-xs font-bold">
                    L1
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">
                    Level 1 - Recognition ({atomData.level1Attempts.length} attempts)
                  </h3>
                </div>
                {showLevel1Details ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showLevel1Details && (
                <div className="mt-3 space-y-3">
                  {atomData.level1Attempts.length === 0 ? (
                    <div className="p-4 bg-[var(--accent)] rounded-lg text-center">
                      <div className="flex flex-col items-center space-y-2">
                        <div className="w-12 h-12 rounded-full bg-[var(--primary-light)] flex items-center justify-center">
                          <Play className="w-6 h-6 text-[var(--primary)]" />
                        </div>
                        <h4 className="text-sm font-medium text-[var(--foreground)]">No Level 1 Attempts Yet</h4>
                        <p className="text-xs text-[var(--foreground-secondary)] max-w-xs">
                          Start your first review session to begin practicing recognition questions for this atom.
                        </p>
                        <Link
                          href={`/review/atom/${atomData.id}`}
                          className="mt-2 px-3 py-1 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors text-xs"
                        >
                          Start Review
                        </Link>
                      </div>
                    </div>
                  ) : (
                    atomData.level1Attempts.map((attempt) => {
                    const options = getQuestionOptions(attempt);
                    return (
                      <div
                        key={attempt.attemptId}
                        className={`p-3 rounded-lg border-l-4 ${
                          attempt.isCorrect
                            ? 'bg-[var(--success-light)] border-[var(--success)]'
                            : 'bg-[var(--error-light)] border-[var(--error)]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-medium text-[var(--foreground-secondary)]">
                              {attempt.questionType.replace('_', ' ').toUpperCase()}
                            </span>
                            <span className="text-xs text-[var(--muted)]">
                              {new Date(attempt.timestamp).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              attempt.isCorrect
                                ? 'bg-[var(--success-light)] text-[var(--success)]'
                                : 'bg-[var(--error-light)] text-[var(--error)]'
                            }`}>
                              {attempt.score}%
                            </span>
                            <span className="text-xs text-[var(--muted)]">
                              {formatTime(attempt.responseTimeMs)}
                            </span>
                            {attempt.isCorrect ? (
                              <CheckCircle className="w-4 h-4 text-[var(--success)]" />
                            ) : (
                              <XCircle className="w-4 h-4 text-[var(--error)]" />
                            )}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="p-2 bg-[var(--accent)] rounded">
                            <p className="text-xs font-medium text-[var(--foreground-secondary)] mb-1">Question:</p>
                            <p className="text-xs text-[var(--foreground)]">{attempt.questionContent}</p>

                            {options.length > 0 && (
                              <div className="mt-2 grid grid-cols-2 gap-1">
                                {options.map((option: string, idx: number) => (
                                  <span key={idx} className="text-xs px-2 py-1 bg-[var(--card)] rounded">
                                    {String.fromCharCode(65 + idx)}. {option}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div className="p-2 bg-[var(--primary-light)] rounded">
                              <p className="text-xs font-medium text-[var(--primary)] mb-1">Your Answer:</p>
                              <p className="text-xs text-[var(--foreground)]">{attempt.userAnswer}</p>
                            </div>
                            <div className="p-2 bg-[var(--success-light)] rounded">
                              <p className="text-xs font-medium text-[var(--success)] mb-1">Correct:</p>
                              <p className="text-xs text-[var(--foreground)]">{attempt.correctAnswer}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }))}
                </div>
              )}
            </div>

            {/* Level 2 Review Details */}
            <div className="bg-[var(--card)] rounded-xl p-4 border border-[var(--border)] shadow-sm">
              <button
                onClick={() => setShowLevel2Details(!showLevel2Details)}
                className="flex items-center justify-between w-full p-2 hover:bg-[var(--accent)] rounded-lg transition-colors"
              >
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-[var(--secondary)] flex items-center justify-center text-white text-xs font-bold">
                    L2
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">
                    Level 2 - Understanding ({atomData.level2Attempts.length} attempts)
                  </h3>
                </div>
                {showLevel2Details ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showLevel2Details && (
                <div className="mt-3 space-y-3">
                  {atomData.level2Attempts.length === 0 ? (
                    <div className="p-4 bg-[var(--accent)] rounded-lg text-center">
                      <div className="flex flex-col items-center space-y-2">
                        <div className="w-12 h-12 rounded-full bg-[var(--secondary-light)] flex items-center justify-center">
                          {atomData.currentLevel >= 2 ? (
                            <Play className="w-6 h-6 text-[var(--secondary)]" />
                          ) : (
                            <span className="text-lg">🔒</span>
                          )}
                        </div>
                        <h4 className="text-sm font-medium text-[var(--foreground)]">
                          {atomData.currentLevel >= 2 ? 'No Level 2 Attempts Yet' : 'Level 2 Locked'}
                        </h4>
                        <p className="text-xs text-[var(--foreground-secondary)] max-w-xs">
                          {atomData.currentLevel >= 2
                            ? 'Complete Level 1 successfully to unlock understanding questions for this atom.'
                            : 'Complete Level 1 first to unlock Level 2 understanding questions.'
                          }
                        </p>
                        {atomData.currentLevel >= 2 && (
                          <Link
                            href={`/review/atom/${atomData.id}`}
                            className="mt-2 px-3 py-1 bg-[var(--secondary)] text-white rounded-lg hover:bg-[var(--secondary-hover)] transition-colors text-xs"
                          >
                            Start Level 2
                          </Link>
                        )}
                      </div>
                    </div>
                  ) : (
                    atomData.level2Attempts.map((attempt) => {
                    const questionData = parseQuestionData(attempt.questionData);
                    return (
                      <div
                        key={attempt.attemptId}
                        className={`p-3 rounded-lg border-l-4 ${
                          attempt.isCorrect
                            ? 'bg-[var(--success-light)] border-[var(--success)]'
                            : 'bg-[var(--error-light)] border-[var(--error)]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-medium text-[var(--foreground-secondary)]">
                              {attempt.questionType.replace('_', ' ').toUpperCase()}
                            </span>
                            <span className="text-xs text-[var(--muted)]">
                              {new Date(attempt.timestamp).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              attempt.isCorrect
                                ? 'bg-[var(--success-light)] text-[var(--success)]'
                                : 'bg-[var(--error-light)] text-[var(--error)]'
                            }`}>
                              {attempt.score}%
                            </span>
                            <span className="text-xs text-[var(--muted)]">
                              {formatTime(attempt.responseTimeMs)}
                            </span>
                            {attempt.isCorrect ? (
                              <CheckCircle className="w-4 h-4 text-[var(--success)]" />
                            ) : (
                              <XCircle className="w-4 h-4 text-[var(--error)]" />
                            )}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="p-2 bg-[var(--accent)] rounded">
                            <p className="text-xs font-medium text-[var(--foreground-secondary)] mb-1">Question:</p>
                            <p className="text-xs text-[var(--foreground)]">{attempt.questionContent}</p>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div className="p-2 bg-[var(--primary-light)] rounded">
                              <p className="text-xs font-medium text-[var(--primary)] mb-1">Your Answer:</p>
                              <p className="text-xs text-[var(--foreground)]">{attempt.userAnswer}</p>
                            </div>
                            <div className="p-2 bg-[var(--success-light)] rounded">
                              <p className="text-xs font-medium text-[var(--success)] mb-1">Correct:</p>
                              <p className="text-xs text-[var(--foreground)]">{attempt.correctAnswer}</p>
                            </div>
                          </div>

                          {questionData.feedback && (
                            <div className="p-2 bg-[var(--warning-light)] rounded">
                              <p className="text-xs font-medium text-[var(--warning)] mb-1">Feedback:</p>
                              <p className="text-xs text-[var(--foreground)]">{questionData.feedback}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }))}
                </div>
              )}
            </div>

            {/* Level 3 Review Details */}
            <div className="bg-[var(--card)] rounded-xl p-4 border border-[var(--border)] shadow-sm">
              <button
                onClick={() => setShowLevel3Details(!showLevel3Details)}
                className="flex items-center justify-between w-full p-2 hover:bg-[var(--accent)] rounded-lg transition-colors"
              >
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-[var(--secondary-hover)] flex items-center justify-center text-white text-xs font-bold">
                    L3
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">
                    Level 3 - Application ({atomData.level3Attempts.length} attempts)
                  </h3>
                </div>
                {showLevel3Details ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showLevel3Details && (
                <div className="mt-3 space-y-3">
                  {atomData.level3Attempts.length === 0 ? (
                    <div className="p-4 bg-[var(--accent)] rounded-lg text-center">
                      <div className="flex flex-col items-center space-y-2">
                        <div className="w-12 h-12 rounded-full bg-[var(--secondary-light)] flex items-center justify-center">
                          {atomData.currentLevel >= 3 ? (
                            <Play className="w-6 h-6 text-[var(--secondary-hover)]" />
                          ) : (
                            <span className="text-lg">🔒</span>
                          )}
                        </div>
                        <h4 className="text-sm font-medium text-[var(--foreground)]">
                          {atomData.currentLevel >= 3 ? 'No Level 3 Attempts Yet' : 'Level 3 Locked'}
                        </h4>
                        <p className="text-xs text-[var(--foreground-secondary)] max-w-xs">
                          {atomData.currentLevel >= 3
                            ? 'Ready for application questions! Test your ability to apply this knowledge in real scenarios.'
                            : 'Complete Levels 1 and 2 first to unlock Level 3 application questions.'
                          }
                        </p>
                        {atomData.currentLevel >= 3 && (
                          <Link
                            href={`/review/atom/${atomData.id}`}
                            className="mt-2 px-3 py-1 bg-[var(--secondary-hover)] text-white rounded-lg hover:opacity-90 transition-opacity text-xs"
                          >
                            Start Level 3
                          </Link>
                        )}
                      </div>
                    </div>
                  ) : (
                    atomData.level3Attempts.map((attempt) => {
                    const questionData = parseQuestionData(attempt.questionData);
                    return (
                      <div
                        key={attempt.attemptId}
                        className={`p-3 rounded-lg border-l-4 ${
                          attempt.isCorrect
                            ? 'bg-[var(--success-light)] border-[var(--success)]'
                            : 'bg-[var(--error-light)] border-[var(--error)]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-medium text-[var(--foreground-secondary)]">
                              {attempt.questionType.replace('_', ' ').toUpperCase()}
                            </span>
                            <span className="text-xs text-[var(--muted)]">
                              {new Date(attempt.timestamp).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              attempt.isCorrect
                                ? 'bg-[var(--success-light)] text-[var(--success)]'
                                : 'bg-[var(--error-light)] text-[var(--error)]'
                            }`}>
                              {attempt.score}%
                            </span>
                            <span className="text-xs text-[var(--muted)]">
                              {formatTime(attempt.responseTimeMs)}
                            </span>
                            {attempt.isCorrect ? (
                              <CheckCircle className="w-4 h-4 text-[var(--success)]" />
                            ) : (
                              <XCircle className="w-4 h-4 text-[var(--error)]" />
                            )}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="p-2 bg-[var(--accent)] rounded">
                            <p className="text-xs font-medium text-[var(--foreground-secondary)] mb-1">Question:</p>
                            <p className="text-xs text-[var(--foreground)]">{attempt.questionContent}</p>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div className="p-2 bg-[var(--primary-light)] rounded">
                              <p className="text-xs font-medium text-[var(--primary)] mb-1">Your Answer:</p>
                              <p className="text-xs text-[var(--foreground)]">{attempt.userAnswer}</p>
                            </div>
                            <div className="p-2 bg-[var(--success-light)] rounded">
                              <p className="text-xs font-medium text-[var(--success)] mb-1">Correct:</p>
                              <p className="text-xs text-[var(--foreground)]">{attempt.correctAnswer}</p>
                            </div>
                          </div>

                          {questionData.feedback && (
                            <div className="p-2 bg-[var(--warning-light)] rounded">
                              <p className="text-xs font-medium text-[var(--warning)] mb-1">Feedback:</p>
                              <p className="text-xs text-[var(--foreground)]">{questionData.feedback}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column - Statistics & Progress */}
          <div className="lg:col-span-1 space-y-4">

            {/* Level Progress Overview */}
            <div className="bg-[var(--card)] rounded-xl p-4 border border-[var(--border)] shadow-sm">
              <div className="flex items-center space-x-2 mb-3">
                <TrendingUp className="w-4 h-4 text-[var(--primary)]" />
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Level Progress</h3>
              </div>

              <div className="space-y-3">
                {[
                  { level: 1, name: 'Recognition', attempts: atomData.level1Attempts, color: 'primary' },
                  { level: 2, name: 'Understanding', attempts: atomData.level2Attempts, color: 'secondary' },
                  { level: 3, name: 'Application', attempts: atomData.level3Attempts, color: 'secondary-hover' }
                ].map(({ level, name, attempts, color }) => {
                  const avgScore = attempts.length > 0
                    ? attempts.reduce((sum, attempt) => sum + attempt.score, 0) / attempts.length
                    : 0;
                  const isUnlocked = level === 1 || (level === 2 && atomData.currentLevel >= 2) || (level === 3 && atomData.currentLevel >= 3);
                  const isCurrent = level === atomData.currentLevel;

                  return (
                    <div key={level} className={`p-3 rounded-lg transition-all ${
                      isCurrent ? 'bg-[var(--primary-light)] ring-1 ring-[var(--primary)]' :
                      'bg-[var(--accent)]'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold ${
                            color === 'primary' ? 'bg-[var(--primary)]' :
                            color === 'secondary' ? 'bg-[var(--secondary)]' : 'bg-[var(--secondary-hover)]'
                          } ${!isUnlocked ? 'opacity-50 grayscale' : ''}`}>
                            {level}
                          </div>
                          <div>
                            <h4 className="text-xs font-semibold text-[var(--foreground)]">
                              {name}
                            </h4>
                            <p className="text-xs text-[var(--foreground-secondary)]">
                              {attempts.length} attempts
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          {attempts.length > 0 ? (
                            <div className="text-sm font-semibold text-[var(--foreground)]">
                              {avgScore.toFixed(1)}%
                            </div>
                          ) : (
                            <div className="text-xs text-[var(--muted)]">
                              {isUnlocked ? 'Not attempted' : '🔒'}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="w-full bg-[var(--border)] rounded-full h-2">
                        <div
                          className={`h-2 rounded-full transition-all duration-500 ${
                            color === 'primary' ? 'bg-[var(--primary)]' :
                            color === 'secondary' ? 'bg-[var(--secondary)]' : 'bg-[var(--secondary-hover)]'
                          } ${!isUnlocked ? 'opacity-50' : ''}`}
                          style={{ width: `${isUnlocked ? avgScore : 0}%` }}
                        />
                      </div>

                      {attempts.length > 0 && (
                        <div className="flex justify-between text-xs text-[var(--foreground-secondary)] mt-1">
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
            <div className="bg-[var(--card)] rounded-xl p-4 border border-[var(--border)] shadow-sm">
              <div className="flex items-center space-x-2 mb-3">
                <BarChart3 className="w-4 h-4 text-[var(--warning)]" />
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Performance</h3>
              </div>

              {atomData.totalAttempts === 0 ? (
                <div className="p-4 bg-[var(--accent)] rounded-lg text-center">
                  <div className="flex flex-col items-center space-y-2">
                    <div className="w-12 h-12 rounded-full bg-[var(--primary-light)] flex items-center justify-center">
                      <BarChart3 className="w-6 h-6 text-[var(--primary)]" />
                    </div>
                    <h4 className="text-sm font-medium text-[var(--foreground)]">No Performance Data</h4>
                    <p className="text-xs text-[var(--foreground-secondary)] max-w-xs">
                      Start reviewing this atom to see your performance metrics and progress tracking.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {/* Success Rate */}
                  <div className="p-3 bg-[var(--success-light)] rounded-lg">
                    <div className="flex items-center space-x-1 mb-1">
                      <CheckCircle className="w-3 h-3 text-[var(--success)]" />
                      <span className="text-xs font-medium text-[var(--success)]">Success</span>
                    </div>
                    <div className="text-lg font-semibold text-[var(--foreground)]">
                      {atomData.performance.accuracyRate.toFixed(1)}%
                    </div>
                  </div>

                  {/* Total Sessions */}
                  <div className="p-3 bg-[var(--primary-light)] rounded-lg">
                    <div className="flex items-center space-x-1 mb-1">
                      <Play className="w-3 h-3 text-[var(--primary)]" />
                      <span className="text-xs font-medium text-[var(--primary)]">Sessions</span>
                    </div>
                    <div className="text-lg font-semibold text-[var(--foreground)]">
                      {atomData.performance.totalReviewSessions}
                    </div>
                  </div>

                  {/* Best Streak */}
                  <div className="p-3 bg-[var(--warning-light)] rounded-lg">
                    <div className="flex items-center space-x-1 mb-1">
                      <Flame className="w-3 h-3 text-[var(--warning)]" />
                      <span className="text-xs font-medium text-[var(--warning)]">Streak</span>
                    </div>
                    <div className="text-lg font-semibold text-[var(--foreground)]">
                      {atomData.performance.longestStreak}
                    </div>
                  </div>

                  {/* Response Time */}
                  <div className="p-3 bg-[var(--secondary-light)] rounded-lg">
                    <div className="flex items-center space-x-1 mb-1">
                      <Clock className="w-3 h-3 text-[var(--secondary)]" />
                      <span className="text-xs font-medium text-[var(--secondary)]">Avg Time</span>
                    </div>
                    <div className="text-lg font-semibold text-[var(--foreground)]">
                      {(atomData.performance.averageResponseTime / 1000).toFixed(1)}s
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Atom Info */}
            <div className="bg-[var(--card)] rounded-xl p-4 border border-[var(--border)] shadow-sm">
              <div className="flex items-center space-x-2 mb-3">
                <FileText className="w-4 h-4 text-[var(--foreground-secondary)]" />
                <h3 className="text-sm font-semibold text-[var(--foreground)]">Details</h3>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-[var(--foreground-secondary)]">Source Note:</span>
                  <span className="text-xs font-medium text-[var(--foreground)]">{atomData.noteTitle}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs text-[var(--foreground-secondary)]">Current Level:</span>
                  <span className="text-xs font-medium text-[var(--foreground)]">Level {atomData.currentLevel}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs text-[var(--foreground-secondary)]">Total Attempts:</span>
                  <span className="text-xs font-medium text-[var(--foreground)]">{atomData.totalAttempts}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs text-[var(--foreground-secondary)]">Successful:</span>
                  <span className="text-xs font-medium text-[var(--foreground)]">{atomData.successfulAttempts}</span>
                </div>

                {atomData.lastReviewDate && (
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-[var(--foreground-secondary)]">Last Review:</span>
                    <span className="text-xs font-medium text-[var(--foreground)]">
                      {new Date(atomData.lastReviewDate).toLocaleDateString()}
                    </span>
                  </div>
                )}

                {/* Status Badge */}
                <div className="pt-2 border-t border-[var(--border)]">
                  <div className={`w-full text-center px-3 py-2 rounded-lg text-xs font-medium ${getStatusColor(atomData.reviewStatus)}`}>
                    {getStatusIcon(atomData.reviewStatus)} {atomData.reviewStatus.replace('_', ' ')}
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="pt-2 border-t border-[var(--border)] space-y-2">
                  <Link
                    href={`/review/atom/${atomData.id}`}
                    className="flex items-center justify-between w-full p-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors text-xs"
                  >
                    <div className="flex items-center space-x-2">
                      <Play className="w-3 h-3" />
                      <span className="font-medium">Start Review</span>
                    </div>
                    <ArrowRight className="w-3 h-3" />
                  </Link>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`/notes/${atomData.noteId}`}
                      className="flex items-center justify-center p-2 bg-[var(--accent)] text-[var(--foreground)] rounded-lg hover:bg-[var(--muted)] transition-colors text-xs"
                    >
                      <BookOpen className="w-3 h-3 mr-1" />
                      <span>Note</span>
                    </Link>
                    <Link
                      href="/reviews"
                      className="flex items-center justify-center p-2 bg-[var(--accent)] text-[var(--foreground)] rounded-lg hover:bg-[var(--muted)] transition-colors text-xs"
                    >
                      <Compass className="w-3 h-3 mr-1" />
                      <span>Dashboard</span>
                    </Link>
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
