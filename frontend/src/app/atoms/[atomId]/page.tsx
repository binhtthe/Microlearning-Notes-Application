"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  AlertCircle,
  BarChart3,
  Target,
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Activity,
  BookOpen,
  Clock,
  User,
  MessageSquare,
  HelpCircle,
  Lightbulb,
  Star,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Filter,
  Search,
  Layers,
  Zap,
  Brain,
  Eye,
  Play,
  Pause,
  RotateCcw,
  Settings,
  Tag,
  Map,
  Timer,
  Grid,
  List,
  PieChart,
  BarChart,
  LineChart,
  Sparkles,
  Flame,
  Trophy,
  Medal,
  Award,
  Gem,
  Rocket,
  Compass,
  Navigation,
} from "lucide-react";
import { atomService } from "@/services/atomService";
import { reviewService, ReviewAtom } from "@/services/unifiedReviewService";
import { noteService, Note, AtomStatisticsResponse } from "@/services/noteService";
import { getCurrentUserId } from "@/utils/auth";

// Enhanced interfaces for ultimate atom detail page
interface UltimateAtomData {
  // Basic atom info (from general atom page)
  id: string;
  title: string;
  content: string;
  source: string;
  difficulty: number;
  importance: number;
  masteryLevel: number;
  category: string;
  nextReview: string;
  tags: string[];
  noteId: string;
  noteTitle: string;
  noteCreatedAt: string;
  estimatedStudyTime: string;
  
  // Comprehensive review data (from note-specific page)
  currentLevel: number;
  reviewStatus: string;
  totalAttempts: number;
  successfulAttempts: number;
  lastReviewDate?: string;
  nextReviewLevel: number;
  scores: {
    level1: number[];
    level2: number[];
    level3: number[];
  };
  detailedAttempts: EnhancedAttemptDetail[];
  performance?: {
    accuracyRate: number;
    averageResponseTime: number;
    totalReviewSessions: number;
    longestStreak: number;
  };
  recentSessions: any[];
}

interface EnhancedAttemptDetail {
  attemptId: string;
  sessionId: string;
  attemptNumber: number;
  level: number;
  timestamp: string;
  questionType: string;
  userAnswer: string;
  isCorrect: boolean;
  score: number;
  responseTimeMs: number;
  questionContent: string;
  correctAnswer: string;
  questionData?: {
    options?: string[];
    hints?: string[];
    pairs?: Array<{ term: string; description: string }>;
    front?: string;
    back?: string;
    keyConcepts?: string[];
    scenario?: string;
    evaluationCriteria?: Array<{
      criterion: string;
      description: string;
      maxPoints: number;
      weight: number;
    }>;
    sampleAnswers?: Array<{
      answerText: string;
      expectedScore: number;
      scoreLevel: string;
      description: string;
    }>;
  };
}

// Panel configuration for the dashboard
interface PanelConfig {
  id: string;
  title: string;
  icon: React.ComponentType<any>;
  isCollapsed: boolean;
  size: 'small' | 'medium' | 'large' | 'full';
  position: { x: number; y: number };
}

// View modes for different data presentations
type ViewMode = 'dashboard' | 'timeline' | 'analytics' | 'explorer' | 'focus';

export default function UltimateAtomDetailPage() {
  const params = useParams();
  const router = useRouter();
  const atomId = params.atomId as string;
  
  // Check if we're in note-specific context from URL params
  const [searchParams, setSearchParams] = useState<URLSearchParams | null>(null);
  
  useEffect(() => {
    // Get URL search params on client side
    if (typeof window !== 'undefined') {
      setSearchParams(new URLSearchParams(window.location.search));
    }
  }, []);
  
  const noteIdFromQuery = searchParams?.get('noteId') || undefined;
  const contextFromQuery = searchParams?.get('context') || undefined;
  const noteId = noteIdFromQuery;
  const isNoteSpecific = !!noteId || contextFromQuery === 'note';

  // State management
  const [atomData, setAtomData] = useState<UltimateAtomData | null>(null);
  const [allAtoms, setAllAtoms] = useState<AtomStatisticsResponse[]>([]);
  const [note, setNote] = useState<Note | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // UI state for the innovative interface
  const [viewMode, setViewMode] = useState<ViewMode>('dashboard');
  const [panels, setPanels] = useState<PanelConfig[]>([
    { id: 'overview', title: 'Overview', icon: Eye, isCollapsed: false, size: 'medium', position: { x: 0, y: 0 } },
    { id: 'content', title: 'Content', icon: BookOpen, isCollapsed: false, size: 'large', position: { x: 1, y: 0 } },
    { id: 'progress', title: 'Progress', icon: TrendingUp, isCollapsed: false, size: 'medium', position: { x: 2, y: 0 } },
    { id: 'timeline', title: 'Timeline', icon: Timer, isCollapsed: false, size: 'large', position: { x: 0, y: 1 } },
    { id: 'analytics', title: 'Analytics', icon: BarChart3, isCollapsed: false, size: 'medium', position: { x: 1, y: 1 } },
    { id: 'metadata', title: 'Metadata', icon: Tag, isCollapsed: false, size: 'small', position: { x: 2, y: 1 } },
  ]);
  
  // Interactive features
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterOptions, setFilterOptions] = useState({
    showCorrectOnly: false,
    showIncorrectOnly: false,
    levelFilter: 'all',
    dateRange: 'all'
  });
  
  // Animation and interaction state
  const [isAnimating, setIsAnimating] = useState(false);
  const [hoveredElement, setHoveredElement] = useState<string | null>(null);
  const [expandedAttempts, setExpandedAttempts] = useState<Set<string>>(new Set());

  // Real data fetching logic
  useEffect(() => {
    const fetchUltimateAtomData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const userId = getCurrentUserId();
        if (!userId) {
          setError('User not authenticated');
          return;
        }

        console.log('Fetching real atom data for:', atomId, 'noteId:', noteId, 'isNoteSpecific:', isNoteSpecific);

        let ultimateData: UltimateAtomData | null = null;

        if (isNoteSpecific && noteId) {
          // Note-specific context: Get comprehensive review data
          console.log('Fetching note statistics for noteId:', noteId);
          try {
            const noteStats = await noteService.getNoteStatistics(noteId);
            if (noteStats && noteStats.atoms) {
              setAllAtoms(noteStats.atoms);
              console.log('Found atoms in note:', noteStats.atoms.length, 'Looking for atomId:', atomId);

              const atomStats = noteStats.atoms.find(a => a.atomId === atomId);
              if (atomStats) {
                // Also get general atom data for additional metadata
                const generalAtomData = await fetchGeneralAtomData(userId);
                ultimateData = mergeAtomData(atomStats, generalAtomData);
                console.log('Successfully merged atom data from note statistics');
              } else {
                console.log('Atom not found in note statistics, trying general approach');
                // Fallback to general context if atom not found in note
                const generalAtomData = await fetchGeneralAtomData(userId);
                if (generalAtomData) {
                  ultimateData = await tryEnhanceWithReviewData(generalAtomData, userId);
                }
              }
            } else {
              console.log('No note statistics found, trying general approach');
              // Fallback to general context if note stats fail
              const generalAtomData = await fetchGeneralAtomData(userId);
              if (generalAtomData) {
                ultimateData = await tryEnhanceWithReviewData(generalAtomData, userId);
              }
            }
          } catch (noteError) {
            console.error('Error fetching note statistics:', noteError);
            // Fallback to general approach
            const generalAtomData = await fetchGeneralAtomData(userId);
            if (generalAtomData) {
              ultimateData = await tryEnhanceWithReviewData(generalAtomData, userId);
            }
          }
        } else {
          // General context: Get basic atom data and try to enhance with review data
          console.log('Fetching general atom data for atomId:', atomId);
          const generalAtomData = await fetchGeneralAtomData(userId);
          if (generalAtomData) {
            // Try to get comprehensive review data if available
            ultimateData = await tryEnhanceWithReviewData(generalAtomData, userId);
            console.log('Successfully fetched general atom data');
          }
        }

        if (ultimateData) {
          console.log('Setting atom data:', ultimateData);
          setAtomData(ultimateData);

          // Fetch note details if available
          if (ultimateData.noteId) {
            await fetchNoteDetails(ultimateData.noteId);
          }
        } else {
          console.log('No ultimate data found, setting error');
          setError("Atom not found or failed to load data");
        }

      } catch (err) {
        console.error("Error fetching ultimate atom data:", err);
        setError("Failed to load atom data");
      } finally {
        setIsLoading(false);
      }
    };

    fetchUltimateAtomData();
  }, [atomId, noteId, isNoteSpecific]);

  // Helper functions for data fetching and merging
  const fetchGeneralAtomData = async (userId: string) => {
    try {
      // Try to get from due atoms first
      const metadata = await reviewService.getDueReviewsWithMetadata(userId);
      if (metadata && metadata.dueAtoms) {
        const targetAtom = metadata.dueAtoms.find(atom => atom.atomId === atomId);
        if (targetAtom) {
          return convertReviewAtomToDetail(targetAtom);
        }
      }

      // Fallback to direct fetch
      const directAtom = await atomService.getAtomById(atomId);
      if (directAtom) {
        return convertDirectAtomToDetail(directAtom);
      }

      return null;
    } catch (err) {
      console.error('Error fetching general atom data:', err);
      return null;
    }
  };

  const mergeAtomData = (atomStats: AtomStatisticsResponse, generalData: any): UltimateAtomData => {
    // Convert AttemptDetail to EnhancedAttemptDetail by parsing questionData JSON
    const enhancedAttempts: EnhancedAttemptDetail[] = (atomStats.detailedAttempts || []).map(attempt => {
      let parsedQuestionData = undefined;

      if (attempt.questionData) {
        try {
          parsedQuestionData = JSON.parse(attempt.questionData);
        } catch (error) {
          console.warn('Failed to parse question data JSON:', error);
        }
      }

      return {
        attemptId: attempt.attemptId,
        sessionId: attempt.sessionId,
        attemptNumber: attempt.attemptNumber,
        level: attempt.level,
        timestamp: attempt.timestamp,
        questionType: attempt.questionType,
        userAnswer: attempt.userAnswer,
        isCorrect: attempt.isCorrect,
        score: attempt.score,
        responseTimeMs: attempt.responseTimeMs,
        questionContent: attempt.questionContent,
        correctAnswer: attempt.correctAnswer,
        questionData: parsedQuestionData
      };
    });

    return {
      // Basic info from general data
      id: atomStats.atomId,
      title: atomStats.title,
      content: atomStats.content,
      source: generalData?.source || `Note ${atomStats.atomId}`,
      difficulty: generalData?.difficulty || 3,
      importance: generalData?.importance || 3,
      masteryLevel: generalData?.masteryLevel || 50,
      category: generalData?.category || 'concept',
      nextReview: generalData?.nextReview || 'Based on priority',
      tags: generalData?.tags || [],
      noteId: generalData?.noteId || '',
      noteTitle: generalData?.noteTitle || 'Unknown Note',
      noteCreatedAt: generalData?.noteCreatedAt || 'Unknown',
      estimatedStudyTime: generalData?.estimatedStudyTime || '5 min',

      // Comprehensive review data from note statistics
      currentLevel: atomStats.currentLevel,
      reviewStatus: atomStats.reviewStatus,
      totalAttempts: atomStats.totalAttempts,
      successfulAttempts: atomStats.successfulAttempts,
      lastReviewDate: atomStats.lastReviewDate,
      nextReviewLevel: atomStats.nextReviewLevel,
      scores: atomStats.scores,
      detailedAttempts: enhancedAttempts,
      performance: atomStats.performance,
      recentSessions: atomStats.recentSessions || []
    };
  };

  const tryEnhanceWithReviewData = async (generalData: any, userId: string): Promise<UltimateAtomData> => {
    // For general context, we have basic data but limited review data
    // Try to enhance with any available review information
    console.log('Enhancing general data with review data:', generalData);

    return {
      ...generalData,
      currentLevel: generalData.masteryLevel > 80 ? 3 : generalData.masteryLevel > 50 ? 2 : 1,
      reviewStatus: generalData.nextReview === 'Overdue' ? 'overdue' : 'current',
      totalAttempts: 0,
      successfulAttempts: 0,
      nextReviewLevel: 1,
      scores: { level1: [], level2: [], level3: [] },
      detailedAttempts: [],
      performance: {
        accuracyRate: 0,
        averageResponseTime: 0,
        totalReviewSessions: 0,
        longestStreak: 0
      },
      recentSessions: []
    };
  };

  const fetchNoteDetails = async (noteId: string) => {
    try {
      const noteData = await noteService.getNoteById(noteId);
      if (noteData) {
        setNote(noteData);
      }
    } catch (err) {
      console.error('Error fetching note details:', err);
    }
  };

  // Conversion helpers
  const convertReviewAtomToDetail = (reviewAtom: ReviewAtom) => {
    const masteryLevel = 50;
    let difficulty = reviewAtom.difficultyScore || 0.5;
    let importance = reviewAtom.importanceScore || 0.5;

    if (difficulty < 1 || difficulty > 5) {
      difficulty = Math.max(1, Math.min(5, difficulty * 5));
    }
    if (importance < 1 || importance > 5) {
      importance = Math.max(1, Math.min(5, importance * 5));
    }

    const getTitle = (): string => {
      if (reviewAtom.title && reviewAtom.title.trim()) {
        return reviewAtom.title.trim();
      }
      const content = reviewAtom.content || 'No content available';
      const firstSentence = content.match(/^[^.!?]*[.!?]/);
      if (firstSentence && firstSentence[0].length > 10 && firstSentence[0].length <= 100) {
        return firstSentence[0].trim().replace(/[.!?]+$/, '');
      }
      return content.length <= 80 ? content : content.substring(0, 80) + '...';
    };

    return {
      id: reviewAtom.atomId,
      title: getTitle(),
      content: reviewAtom.content || 'No content available',
      source: `Note ${reviewAtom.noteId || 'Unknown'}`,
      difficulty,
      importance,
      masteryLevel,
      category: reviewAtom.type || 'General',
      nextReview: 'Based on priority',
      tags: Array.isArray(reviewAtom.tags) ? reviewAtom.tags : [],
      noteId: reviewAtom.noteId || '',
      noteTitle: `Note ${reviewAtom.noteId || 'Unknown'}`,
      noteCreatedAt: reviewAtom.createdAt ? new Date(reviewAtom.createdAt).toLocaleDateString() : 'Unknown',
      estimatedStudyTime: '5 min'
    };
  };

  const convertDirectAtomToDetail = (directAtom: any) => {
    let difficulty = directAtom.difficulty || 3;
    let importance = directAtom.importance || 3;

    if (difficulty < 1 || difficulty > 5) {
      difficulty = Math.max(1, Math.min(5, difficulty * 5));
    }
    if (importance < 1 || importance > 5) {
      importance = Math.max(1, Math.min(5, importance * 5));
    }

    return {
      id: directAtom.id,
      title: directAtom.title,
      content: directAtom.content,
      source: `Note ${directAtom.noteId || 'Unknown'}`,
      difficulty,
      importance,
      masteryLevel: 50,
      category: 'concept',
      nextReview: 'Based on priority',
      tags: directAtom.tags || [],
      noteId: directAtom.noteId || '',
      noteTitle: `Note ${directAtom.noteId || 'Unknown'}`,
      noteCreatedAt: directAtom.createdAt ? new Date(directAtom.createdAt).toLocaleDateString() : 'Unknown',
      estimatedStudyTime: '5 min'
    };
  };

  // Loading and error states
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Brain className="w-6 h-6 text-blue-600 animate-pulse" />
            </div>
          </div>
          <p className="text-sm text-[var(--foreground-secondary)]">
            Loading ultimate atom analysis...
          </p>
        </div>
      </div>
    );
  }

  if (error || !atomData) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <XCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-[var(--foreground)] mb-2">Error Loading Atom</h1>
          <p className="text-sm text-[var(--foreground-secondary)] mb-4">{error}</p>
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

  // Main render - Stunning Modern Interface
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-900">
      {/* Glassmorphism Header */}
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border-b border-white/20 dark:border-slate-700/50 shadow-lg">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.back()}
                className="group p-3 hover:bg-white/60 dark:hover:bg-slate-800/60 rounded-xl transition-all duration-300 hover:scale-105"
              >
                <ArrowLeft className="w-5 h-5 text-slate-600 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
              </button>
              <div className="flex items-center space-x-4">
                <div className="relative">
                  <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg blur opacity-25"></div>
                  <div className="relative bg-white dark:bg-slate-800 rounded-lg p-3">
                    <Brain className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
                <div>
                  <h1 className="text-2xl font-bold bg-gradient-to-r from-slate-900 to-slate-600 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                    {atomData.title}
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center space-x-2">
                    <span>{isNoteSpecific ? `From ${atomData.noteTitle}` : 'General atom view'}</span>
                    <span className="w-1 h-1 bg-slate-400 rounded-full"></span>
                    <span>Level {atomData.currentLevel}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Enhanced Metrics Pills */}
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-2 px-4 py-2 bg-gradient-to-r from-red-500/10 to-orange-500/10 dark:from-red-500/20 dark:to-orange-500/20 rounded-full border border-red-200/50 dark:border-red-500/30">
                <div className={`w-3 h-3 rounded-full ${
                  atomData.difficulty >= 4 ? 'bg-red-500 shadow-lg shadow-red-500/50' :
                  atomData.difficulty >= 3 ? 'bg-yellow-500 shadow-lg shadow-yellow-500/50' :
                  'bg-green-500 shadow-lg shadow-green-500/50'
                }`}></div>
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Difficulty {atomData.difficulty.toFixed(1)}/5
                </span>
              </div>
              <div className="flex items-center space-x-2 px-4 py-2 bg-gradient-to-r from-yellow-500/10 to-amber-500/10 dark:from-yellow-500/20 dark:to-amber-500/20 rounded-full border border-yellow-200/50 dark:border-yellow-500/30">
                <Star className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {atomData.importance.toFixed(1)}/5
                </span>
              </div>
              <div className="flex items-center space-x-2 px-4 py-2 bg-gradient-to-r from-blue-500/10 to-purple-500/10 dark:from-blue-500/20 dark:to-purple-500/20 rounded-full border border-blue-200/50 dark:border-blue-500/30">
                <Trophy className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {atomData.totalAttempts} attempts
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Revolutionary Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">

          {/* Primary Content Area - Spans 8 columns */}
          <div className="xl:col-span-8 space-y-8">

            {/* Content Card with Glassmorphism */}
            <div className="group relative">
              <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 rounded-2xl blur opacity-20 group-hover:opacity-30 transition duration-1000"></div>
              <div className="relative backdrop-blur-xl bg-white/90 dark:bg-slate-800/90 rounded-2xl p-8 border border-white/20 dark:border-slate-700/50 shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg">
                      <BookOpen className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">Atom Content</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Core knowledge material</p>
                    </div>
                  </div>
                  {atomData.tags && atomData.tags.length > 0 && (
                    <div className="flex items-center space-x-2 px-3 py-1 bg-blue-50 dark:bg-blue-900/30 rounded-full">
                      <Tag className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
                        {atomData.tags.length} tags
                      </span>
                    </div>
                  )}
                </div>

                {/* Enhanced Content Display */}
                <div className="relative">
                  <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-blue-500 to-purple-600 rounded-full"></div>
                  <div className="pl-6 prose prose-lg max-w-none text-slate-700 dark:text-slate-300 leading-relaxed">
                    <div dangerouslySetInnerHTML={{ __html: atomData.content }} />
                  </div>
                </div>

                {/* Tags Display */}
                {atomData.tags && atomData.tags.length > 0 && (
                  <div className="mt-8 pt-6 border-t border-slate-200/50 dark:border-slate-700/50">
                    <div className="flex flex-wrap gap-2">
                      {atomData.tags.map((tag, index) => (
                        <span
                          key={index}
                          className="group/tag px-3 py-1 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/30 dark:to-indigo-900/30 text-blue-700 dark:text-blue-300 rounded-full text-sm font-medium border border-blue-200/50 dark:border-blue-500/30 hover:scale-105 transition-transform cursor-pointer"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Detailed Attempts Section - NEW! */}
            {atomData.detailedAttempts && atomData.detailedAttempts.length > 0 && (
              <div className="group relative">
                <div className="absolute -inset-1 bg-gradient-to-r from-green-600 via-emerald-600 to-teal-600 rounded-2xl blur opacity-20 group-hover:opacity-30 transition duration-1000"></div>
                <div className="relative backdrop-blur-xl bg-white/90 dark:bg-slate-800/90 rounded-2xl p-8 border border-white/20 dark:border-slate-700/50 shadow-2xl">
                  <div className="flex items-center space-x-3 mb-6">
                    <div className="p-2 bg-gradient-to-r from-green-500 to-emerald-600 rounded-lg">
                      <Activity className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">Review History</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {atomData.detailedAttempts.length} attempts with questions & answers
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4 max-h-96 overflow-y-auto">
                    {atomData.detailedAttempts.slice(0, 10).map((attempt, index) => (
                      <div
                        key={attempt.attemptId}
                        className={`p-4 rounded-xl border-l-4 ${
                          attempt.isCorrect
                            ? 'bg-green-50 dark:bg-green-900/20 border-green-500'
                            : 'bg-red-50 dark:bg-red-900/20 border-red-500'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center space-x-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold ${
                              attempt.level === 1 ? 'bg-blue-500' :
                              attempt.level === 2 ? 'bg-purple-500' : 'bg-indigo-500'
                            }`}>
                              L{attempt.level}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                {attempt.questionType.replace('_', ' ').toUpperCase()}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {new Date(attempt.timestamp).toLocaleDateString()} • {attempt.responseTimeMs}ms
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              attempt.isCorrect
                                ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                                : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                            }`}>
                              {attempt.score}%
                            </span>
                            {attempt.isCorrect ? (
                              <CheckCircle className="w-5 h-5 text-green-500" />
                            ) : (
                              <XCircle className="w-5 h-5 text-red-500" />
                            )}
                          </div>
                        </div>

                        {/* Enhanced Question & Answer Display */}
                        <div className="space-y-3">
                          <div className="p-3 bg-white/50 dark:bg-slate-700/50 rounded-lg">
                            <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">Question:</p>
                            <p className="text-sm text-slate-800 dark:text-slate-200">{attempt.questionContent}</p>

                            {/* Display question options if available */}
                            {attempt.questionData?.options && (
                              <div className="mt-2">
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Options:</p>
                                <div className="grid grid-cols-2 gap-1">
                                  {attempt.questionData.options.map((option, idx) => (
                                    <span key={idx} className="text-xs text-slate-600 dark:text-slate-400 px-2 py-1 bg-slate-100 dark:bg-slate-600 rounded">
                                      {String.fromCharCode(65 + idx)}. {option}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Display hints if available */}
                            {attempt.questionData?.hints && attempt.questionData.hints.length > 0 && (
                              <div className="mt-2">
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Hints:</p>
                                <div className="space-y-1">
                                  {attempt.questionData.hints.map((hint, idx) => (
                                    <p key={idx} className="text-xs text-slate-600 dark:text-slate-400 italic">
                                      💡 {hint}
                                    </p>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                              <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mb-1">Your Answer:</p>
                              <p className="text-sm text-slate-800 dark:text-slate-200">{attempt.userAnswer}</p>
                            </div>
                            <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                              <p className="text-sm font-medium text-green-600 dark:text-green-400 mb-1">Correct Answer:</p>
                              <p className="text-sm text-slate-800 dark:text-slate-200">{attempt.correctAnswer}</p>
                            </div>
                          </div>

                          {/* Display key concepts if available */}
                          {attempt.questionData?.keyConcepts && attempt.questionData.keyConcepts.length > 0 && (
                            <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                              <p className="text-sm font-medium text-purple-600 dark:text-purple-400 mb-2">Key Concepts:</p>
                              <div className="flex flex-wrap gap-1">
                                {attempt.questionData.keyConcepts.map((concept, idx) => (
                                  <span key={idx} className="text-xs px-2 py-1 bg-purple-100 dark:bg-purple-800/50 text-purple-700 dark:text-purple-300 rounded-full">
                                    {concept}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Revolutionary Sidebar - Spans 4 columns */}
          <div className="xl:col-span-4 space-y-8">

            {/* Mastery Progress Card */}
            <div className="group relative">
              <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 via-pink-600 to-red-600 rounded-2xl blur opacity-20 group-hover:opacity-30 transition duration-1000"></div>
              <div className="relative backdrop-blur-xl bg-white/90 dark:bg-slate-800/90 rounded-2xl p-6 border border-white/20 dark:border-slate-700/50 shadow-2xl">
                <div className="flex items-center space-x-3 mb-6">
                  <div className="p-2 bg-gradient-to-r from-purple-500 to-pink-600 rounded-lg">
                    <TrendingUp className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">Mastery Progress</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Level-based learning</p>
                  </div>
                </div>

                <div className="space-y-6">
                  {[1, 2, 3].map(level => {
                    const levelScores = atomData.scores[`level${level}` as keyof typeof atomData.scores] || [];
                    const hasAttempts = levelScores.length > 0;
                    const avgScore = hasAttempts ? levelScores.reduce((sum, score) => sum + score, 0) / levelScores.length : 0;
                    const isUnlocked = level === 1 || (level === 2 && atomData.currentLevel >= 2) || (level === 3 && atomData.currentLevel >= 3);
                    const isCurrent = level === atomData.currentLevel;

                    return (
                      <div key={level} className={`relative p-4 rounded-xl transition-all duration-300 ${
                        isCurrent ? 'bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/30 dark:to-purple-900/30 ring-2 ring-blue-500/50' :
                        'bg-slate-50 dark:bg-slate-700/50'
                      }`}>
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center space-x-3">
                            <div className={`relative w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg ${
                              level === 1 ? 'bg-gradient-to-r from-blue-500 to-blue-600' :
                              level === 2 ? 'bg-gradient-to-r from-purple-500 to-purple-600' :
                              'bg-gradient-to-r from-indigo-500 to-indigo-600'
                            } ${!isUnlocked ? 'opacity-50 grayscale' : 'shadow-lg'}`}>
                              {level}
                              {isCurrent && (
                                <div className="absolute -top-1 -right-1 w-4 h-4 bg-yellow-400 rounded-full flex items-center justify-center">
                                  <Sparkles className="w-2 h-2 text-yellow-800" />
                                </div>
                              )}
                            </div>
                            <div>
                              <h4 className="font-semibold text-slate-800 dark:text-slate-200">
                                Level {level}
                              </h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {level === 1 ? 'Recognition' : level === 2 ? 'Understanding' : 'Application'}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            {hasAttempts ? (
                              <div className="text-lg font-bold text-slate-800 dark:text-slate-200">
                                {avgScore.toFixed(1)}%
                              </div>
                            ) : (
                              <div className="text-sm text-slate-500 dark:text-slate-400">
                                {isUnlocked ? 'Not attempted' : '🔒 Locked'}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Enhanced Progress Bar */}
                        <div className="relative">
                          <div className="w-full bg-slate-200 dark:bg-slate-600 rounded-full h-3 overflow-hidden">
                            <div
                              className={`h-3 rounded-full transition-all duration-1000 ease-out relative ${
                                level === 1 ? 'bg-gradient-to-r from-blue-400 to-blue-600' :
                                level === 2 ? 'bg-gradient-to-r from-purple-400 to-purple-600' :
                                'bg-gradient-to-r from-indigo-400 to-indigo-600'
                              } ${!isUnlocked ? 'opacity-50' : ''}`}
                              style={{ width: `${isUnlocked ? avgScore : 0}%` }}
                            >
                              {avgScore > 10 && (
                                <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                              )}
                            </div>
                          </div>
                          {avgScore >= 80 && (
                            <div className="absolute -top-1 right-0 transform translate-x-2">
                              <Medal className="w-5 h-5 text-yellow-500" />
                            </div>
                          )}
                        </div>

                        {/* Attempt Statistics */}
                        {hasAttempts && (
                          <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mt-2">
                            <span className="flex items-center space-x-1">
                              <Activity className="w-3 h-3" />
                              <span>{levelScores.length} attempt{levelScores.length > 1 ? 's' : ''}</span>
                            </span>
                            <span className="flex items-center space-x-1">
                              <Trophy className="w-3 h-3" />
                              <span>Best: {Math.max(...levelScores)}%</span>
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Performance Analytics Card */}
            <div className="group relative">
              <div className="absolute -inset-1 bg-gradient-to-r from-orange-600 via-red-600 to-pink-600 rounded-2xl blur opacity-20 group-hover:opacity-30 transition duration-1000"></div>
              <div className="relative backdrop-blur-xl bg-white/90 dark:bg-slate-800/90 rounded-2xl p-6 border border-white/20 dark:border-slate-700/50 shadow-2xl">
                <div className="flex items-center space-x-3 mb-6">
                  <div className="p-2 bg-gradient-to-r from-orange-500 to-red-600 rounded-lg">
                    <BarChart3 className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">Performance</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Key metrics</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Success Rate */}
                  <div className="p-4 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-xl border border-green-200/50 dark:border-green-500/30">
                    <div className="flex items-center space-x-2 mb-2">
                      <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
                      <span className="text-sm font-medium text-green-700 dark:text-green-300">Success Rate</span>
                    </div>
                    <div className="text-2xl font-bold text-green-800 dark:text-green-200">
                      {atomData.performance ? `${atomData.performance.accuracyRate.toFixed(1)}%` : 'N/A'}
                    </div>
                  </div>

                  {/* Total Sessions */}
                  <div className="p-4 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl border border-blue-200/50 dark:border-blue-500/30">
                    <div className="flex items-center space-x-2 mb-2">
                      <Play className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      <span className="text-sm font-medium text-blue-700 dark:text-blue-300">Sessions</span>
                    </div>
                    <div className="text-2xl font-bold text-blue-800 dark:text-blue-200">
                      {atomData.performance ? atomData.performance.totalReviewSessions : atomData.totalAttempts || 0}
                    </div>
                  </div>

                  {/* Best Streak */}
                  <div className="p-4 bg-gradient-to-br from-orange-50 to-yellow-50 dark:from-orange-900/20 dark:to-yellow-900/20 rounded-xl border border-orange-200/50 dark:border-orange-500/30">
                    <div className="flex items-center space-x-2 mb-2">
                      <Flame className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                      <span className="text-sm font-medium text-orange-700 dark:text-orange-300">Best Streak</span>
                    </div>
                    <div className="text-2xl font-bold text-orange-800 dark:text-orange-200">
                      {atomData.performance ? atomData.performance.longestStreak : 0}
                    </div>
                  </div>

                  {/* Response Time */}
                  <div className="p-4 bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-xl border border-purple-200/50 dark:border-purple-500/30">
                    <div className="flex items-center space-x-2 mb-2">
                      <Clock className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                      <span className="text-sm font-medium text-purple-700 dark:text-purple-300">Avg Time</span>
                    </div>
                    <div className="text-2xl font-bold text-purple-800 dark:text-purple-200">
                      {atomData.performance ? `${(atomData.performance.averageResponseTime / 1000).toFixed(1)}s` : 'N/A'}
                    </div>
                  </div>
                </div>

                {/* Status Badge */}
                <div className="mt-6 flex justify-center">
                  <div className={`px-4 py-2 rounded-full text-sm font-medium ${
                    atomData.reviewStatus === 'completed' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' :
                    atomData.reviewStatus === 'failed' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300' :
                    'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                  }`}>
                    {atomData.reviewStatus === 'completed' ? '✅ Mastered' :
                     atomData.reviewStatus === 'failed' ? '❌ Needs Review' :
                     '🔄 In Progress'}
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
