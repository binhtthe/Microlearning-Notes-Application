"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AttemptDetail } from "@/services/noteService";
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  BookOpen,
  Play,
  Trophy,
  Compass,
  Hash,
  Target,
  Eye,
  Lightbulb,
  Rocket,
  ChevronDown,
  ChevronUp,
  Award,
  TrendingUp,
  Activity,
  FileText,
  Layers,
  Clock,
  Zap,
  BarChart3,
  Calendar,
  Flame,
  Shield,
  Sparkles,
  Timer,
  Users,
  Gauge,
  Hexagon,
  Atom,
  Microscope,
  FlaskConical,
  Beaker,
  Dna,
  Orbit,
  Cpu,
  Network,
  GitBranch,
  Workflow,
  Puzzle,
  Gem,
  Crown,
  Medal,
  Bookmark,
  Filter,
  Search,
  MoreHorizontal,
  ExternalLink,
  Share2,
  Download,
  RefreshCw,
  Settings,
  Info,
  HelpCircle,
  Edit3,
  Archive,
  Trash2,
  ChevronRight,
  ChevronLeft,
  Maximize2,
  Minimize2,
  RotateCcw,
  FastForward,
  Rewind,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Palette,
  Grid,
  List,
  BarChart,
  PieChart,
  LineChart,
  Map,
  Navigation,
  Radar,
  Focus,
  Scan,
  Telescope,
  Binoculars,
  Fingerprint,
  Key,
  Lock,
  Unlock,
  Database,
  Server,
  Cloud,
  Wifi,
  Signal,
  Battery,
  Power,
  Plug,
  Cable,
  Bluetooth,
  Radio,
  Satellite,
  Globe,
  MapPin,
  Route,
  Car,
  Plane,
  Ship,
  Train,
  Bike,
  Home,
  Building,
  Factory,
  Store,
  School,
  Hospital,
  Church,
  Mountain,
  Trees,
  Flower,
  Leaf,
  Snowflake,
  Droplets,
  Wind,
  Thermometer,
  Umbrella,
  CloudRain,
  CloudSnow,
  CloudLightning,
  Rainbow,
  Sunrise,
  Sunset,
  Stars,
  TestTube,
  Pill,
  Syringe,
  Stethoscope,
  Heart,
  Bolt,
  Diamond,
  Crosshair,
  Brain,
  Star,
} from "lucide-react";

// Clean interfaces for scientific atom detail display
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

// Difficulty indicator component with single brain icon divided into 5 parts
function DifficultyIndicator({ level }: { level: number }) {
  const fillPercentage = (level / 5) * 100;
  const displayLevel = Number(level.toFixed(1));

  return (
    <div className="flex items-center space-x-1">
      <div className="relative">
        {/* Background brain (unfilled) */}
        <Brain
          size={16}
          className="text-gray-300"
          fill="none"
          stroke="currentColor"
        />
        {/* Filled portion */}
        <div
          className="absolute top-0 left-0 overflow-hidden"
          style={{ width: `${fillPercentage}%` }}
        >
          <Brain
            size={16}
            className="text-purple-600"
            fill="currentColor"
          />
        </div>
      </div>
      <span className="text-xs text-[var(--foreground-secondary)]">
        {displayLevel}/5
      </span>
    </div>
  )
}

// Importance indicator component with single star icon divided into 5 parts
function ImportanceIndicator({ level }: { level: number }) {
  const fillPercentage = (level / 5) * 100;
  const displayLevel = Number(level.toFixed(1));

  return (
    <div className="flex items-center space-x-1">
      <div className="relative">
        {/* Background star (unfilled) */}
        <Star
          size={16}
          className="text-gray-300"
          fill="none"
          stroke="currentColor"
        />
        {/* Filled portion */}
        <div
          className="absolute top-0 left-0 overflow-hidden"
          style={{ width: `${fillPercentage}%` }}
        >
          <Star
            size={16}
            className="text-yellow-500"
            fill="currentColor"
          />
        </div>
      </div>
      <span className="text-xs text-[var(--foreground-secondary)]">
        {displayLevel}/5
      </span>
    </div>
  )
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



export default function ProfessionalAtomDetailPage() {
  const params = useParams();
  const router = useRouter();
  const atomId = params.atomId as string;

  // Core data state
  const [atomData, setAtomData] = useState<AtomData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Navigation state
  const [noteAtoms, setNoteAtoms] = useState<Array<{id: string, title: string}>>([]);
  const [currentAtomIndex, setCurrentAtomIndex] = useState<number>(-1);
  const [isLoadingNavigation, setIsLoadingNavigation] = useState<boolean>(false);

  // UI state management
  const [expandedLevel, setExpandedLevel] = useState<number | null>(null);

  // Function to load note atoms for navigation
  const loadNoteAtoms = async (noteId: string) => {
    try {
      setIsLoadingNavigation(true);

      // Import API_URL from the correct location
      const { API_URL } = await import('@/API/URIB');

      // Use the correct endpoint with query parameter
      const response = await fetch(`${API_URL}/atoms?noteId=${noteId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        // Fix: Use lowercase 'data' instead of 'Data'
        const atoms = data.data?.atoms || [];

        // Extract basic info for navigation
        const atomList = atoms.map((atom: any) => ({
          id: atom.atomId,
          title: atom.title
        }));

        setNoteAtoms(atomList);

        // Find current atom index
        const currentIndex = atomList.findIndex((atom: any) => atom.id === atomId);
        setCurrentAtomIndex(currentIndex);

        console.log(`✅ Loaded ${atomList.length} atoms from note, current index: ${currentIndex}`);
        console.log(`📋 Atoms in note:`, atomList.map(a => `${a.title} (${a.id})`));
      } else {
        console.error('❌ Failed to load note atoms:', response.status, response.statusText);
        // Set empty state on error
        setNoteAtoms([]);
        setCurrentAtomIndex(-1);
      }
    } catch (error) {
      console.error('❌ Error loading note atoms:', error);
      // Set empty state on error
      setNoteAtoms([]);
      setCurrentAtomIndex(-1);
    } finally {
      setIsLoadingNavigation(false);
    }
  };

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

        // Load note atoms for navigation if we have a noteId
        if (result.atom.noteId) {
          await loadNoteAtoms(result.atom.noteId);
        }

      } catch (err) {
        console.error("Error loading atom data:", err);
        setError("Failed to load atom data");
      } finally {
        setIsLoading(false);
      }
    };

    loadAtomData();
  }, [atomId]);

  // Navigation functions
  const navigateToPrevious = () => {
    if (currentAtomIndex > 0) {
      const previousAtom = noteAtoms[currentAtomIndex - 1];
      router.push(`/atoms/${previousAtom.id}`);
    }
  };

  const navigateToNext = () => {
    if (currentAtomIndex < noteAtoms.length - 1) {
      const nextAtom = noteAtoms[currentAtomIndex + 1];
      router.push(`/atoms/${nextAtom.id}`);
    }
  };

  // Update current atom index when atomId changes (for direct URL navigation)
  useEffect(() => {
    if (noteAtoms.length > 0) {
      const newIndex = noteAtoms.findIndex((atom: any) => atom.id === atomId);
      if (newIndex !== currentAtomIndex) {
        setCurrentAtomIndex(newIndex);
        console.log(`🔄 Updated current atom index to: ${newIndex}`);
      }
    }
  }, [atomId, noteAtoms]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      // Only handle navigation if no input/textarea is focused
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'h') {
        event.preventDefault();
        navigateToPrevious();
      } else if (event.key === 'ArrowRight' || event.key === 'l') {
        event.preventDefault();
        navigateToNext();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [currentAtomIndex, noteAtoms]);

  const getLevelConfig = (level: number) => {
    const configs = {
      1: { name: 'Recognition', icon: Eye, color: 'blue', description: 'Identify and recall key concepts' },
      2: { name: 'Understanding', icon: Lightbulb, color: 'purple', description: 'Comprehend and explain relationships' },
      3: { name: 'Application', icon: Rocket, color: 'indigo', description: 'Apply knowledge in real scenarios' }
    };
    return configs[level as keyof typeof configs] || configs[1];
  };

  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const parseQuestionData = (questionData?: string) => {
    try {
      if (!questionData) return {};
      const parsed = JSON.parse(questionData);

      // Handle different question data structures
      return {
        question: parsed.question || parsed.questionText || parsed.Question || '',
        options: parsed.options || parsed.Options || [],
        correctAnswer: parsed.correctAnswer || parsed.CorrectAnswer || '',
        explanation: parsed.explanation || parsed.guidance || parsed.Explanation || parsed.Guidance || '',
        questionType: parsed.questionType || parsed.QuestionType || '',
        scenario: parsed.scenario || parsed.Scenario || '',
        hints: parsed.hints || parsed.Hints || [],
        // Additional fields that might be present
        metadata: parsed.metadata || parsed.Metadata || {},
        evaluationCriteria: parsed.evaluationCriteria || [],
        sampleAnswers: parsed.sampleAnswers || []
      };
    } catch (error) {
      console.warn('Failed to parse question data:', error);
      return {};
    }
  };



  // Clean loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-[var(--foreground-secondary)]">Loading atom details...</p>
        </div>
      </div>
    );
  }

  if (error || !atomData) {
    return (
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6 bg-[var(--card)] rounded-lg border border-[var(--border)]">
          <XCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-[var(--foreground)] mb-2">Atom Not Found</h1>
          <p className="text-sm text-[var(--foreground-secondary)] mb-4">{error || 'The requested atom could not be loaded.'}</p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => router.push('/notes')}
              className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm"
            >
              <ArrowLeft className="w-4 h-4 mr-1 inline" />
              Go Back
            </button>
            <Link
              href="/reviews"
              className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
            >
              <Compass className="w-4 h-4 mr-1 inline" />
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Compact Information-Focused Layout
  return (
    <div className="min-h-screen bg-[var(--background-secondary)]">
      {/* Compact Header - Following Note Statistics Pattern */}
      <header className="bg-[var(--card)] border-b border-[var(--border)] sticky top-0 z-10">
        <div className="w-full px-7 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => router.push(`/notes/${atomData.noteId}/statistics`)}
                className="p-1.5 hover:bg-[var(--accent)] rounded-lg transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--foreground-secondary)]" />
              </button>
              <div>
                <h1 className="text-lg font-semibold text-[var(--foreground)]">
                  Atom Review Data Statistics
                </h1>
                <div className="flex items-center space-x-3 text-xs text-[var(--foreground-secondary)] mt-0.5">
                  <span>{atomData.title}</span>
                  <span>•</span>
                  <span>Level {atomData.currentLevel}</span>
                  <span>•</span>
                  {atomData.reviewStatus === 'failed' ? (
                    <span className="px-2 py-1 bg-red-100 text-red-700 rounded-md font-medium">
                      Failed
                    </span>
                  ) : (
                    <span className="capitalize">{atomData.reviewStatus.replace('_', ' ')}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Navigation Buttons */}
            <div className="flex items-center space-x-2">
              <button
                onClick={navigateToPrevious}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed group"
                title={currentAtomIndex > 0 ? `Previous: ${noteAtoms[currentAtomIndex - 1]?.title} (← or H)` : "No previous atom"}
                disabled={currentAtomIndex <= 0 || noteAtoms.length === 0}
              >
                <ChevronLeft className="w-4 h-4 text-gray-600 group-hover:text-gray-800" />
              </button>

              <div className="inline-flex items-center px-3 py-1 bg-blue-50 border border-blue-200 rounded-full">
                <div className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-2"></div>
                <span className="text-xs font-semibold text-blue-800">
                  {isLoadingNavigation ? '...' :
                   noteAtoms.length > 0 ? `${currentAtomIndex + 1} / ${noteAtoms.length}` : '- / -'}
                </span>
              </div>

              <button
                onClick={navigateToNext}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed group"
                title={currentAtomIndex < noteAtoms.length - 1 ? `Next: ${noteAtoms[currentAtomIndex + 1]?.title} (→ or L)` : "No next atom"}
                disabled={currentAtomIndex >= noteAtoms.length - 1 || noteAtoms.length === 0}
              >
                <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-gray-800" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content - Compact Layout */}
      <main className="w-full px-7 py-3">
        <div className="space-y-4">

          {/* Atom Status Overview */}
          <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] shadow-sm">
            <div className="px-4 py-3 border-b border-[var(--border)] bg-gradient-to-r from-blue-50 to-indigo-50">
              <h2 className="text-sm font-semibold text-[var(--foreground)] flex items-center space-x-2">
                <Target className="w-4 h-4 text-blue-600" />
                <span>Atom Learning Progress Overview</span>
              </h2>
            </div>
            <div className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Overall Status */}
                <div className="text-center">
                  <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-2 ${
                    atomData.reviewStatus === 'completed' ? 'bg-green-100' :
                    atomData.reviewStatus === 'failed' ? 'bg-red-100' :
                    atomData.reviewStatus === 'in_progress' ? 'bg-blue-100' : 'bg-gray-100'
                  }`}>
                    {atomData.reviewStatus === 'completed' ? <Trophy className="w-8 h-8 text-green-600" /> :
                     atomData.reviewStatus === 'failed' ? <XCircle className="w-8 h-8 text-red-600" /> :
                     atomData.reviewStatus === 'in_progress' ? <Clock className="w-8 h-8 text-blue-600" /> :
                     <Play className="w-8 h-8 text-gray-600" />}
                  </div>
                  <div className="text-sm font-semibold text-[var(--foreground)]">
                    {atomData.reviewStatus === 'completed' ? 'Completed All Levels' :
                     atomData.reviewStatus === 'failed' ? `Failed at Level ${atomData.currentLevel}` :
                     atomData.reviewStatus === 'in_progress' ? `In Progress - Level ${atomData.currentLevel}` :
                     'Not Started'}
                  </div>
                  <div className="text-xs text-[var(--foreground-secondary)] mt-1">
                    {atomData.totalAttempts} total attempts
                  </div>
                </div>

                {/* Level Progress */}
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto rounded-full bg-purple-100 flex items-center justify-center mb-2">
                    <Layers className="w-8 h-8 text-purple-600" />
                  </div>
                  <div className="text-sm font-semibold text-[var(--foreground)]">
                    Level Progress
                  </div>
                  <div className="text-xs text-[var(--foreground-secondary)] mt-1">
                    Current: Level {atomData.currentLevel}/3
                  </div>
                  <div className="flex justify-center space-x-1 mt-2">
                    {[1, 2, 3].map(level => (
                      <div key={level} className={`w-3 h-3 rounded-full ${
                        level < atomData.currentLevel ? 'bg-green-500' :
                        level === atomData.currentLevel ? 'bg-blue-500' : 'bg-gray-300'
                      }`} />
                    ))}
                  </div>
                </div>

                {/* Performance */}
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto rounded-full bg-orange-100 flex items-center justify-center mb-2">
                    <BarChart3 className="w-8 h-8 text-orange-600" />
                  </div>
                  <div className="text-sm font-semibold text-[var(--foreground)]">
                    Accuracy Rate
                  </div>
                  <div className="text-xs text-[var(--foreground-secondary)] mt-1">
                    {atomData.performance.accuracyRate.toFixed(1)}% correct
                  </div>
                  <div className="text-xs text-[var(--foreground-secondary)]">
                    Avg: {formatTime(atomData.performance.averageResponseTime)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Compact Professional Atom Information */}
          <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] shadow-sm hover:shadow-md transition-shadow duration-200">
            {/* Clean Header with Orange Theme */}
            <div className="px-4 py-2.5 bg-gradient-to-r from-orange-50 to-amber-50 border-b border-[var(--border)] rounded-t-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 bg-gradient-to-br from-orange-500 to-amber-600 rounded-md flex items-center justify-center">
                    <BookOpen className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--foreground)]">Atom Information</h2>
                  </div>
                </div>

                {/* Difficulty and Importance Indicators */}
                <div className="flex items-center space-x-4">
                  {/* Difficulty Indicator */}
                  <DifficultyIndicator level={atomData.difficulty} />

                  {/* Importance Indicator */}
                  <ImportanceIndicator level={atomData.importance} />
                </div>
              </div>
            </div>

            {/* Main Content - Single Column Layout */}
            <div className="p-6">
              {/* Content Section */}
              <div className="rounded-lg border border-gray-200">
                <div className="prose prose-sm max-w-none text-gray-900 leading-relaxed">
                  <div dangerouslySetInnerHTML={{ __html: atomData.content }} />
                </div>
              </div>

              {/* Tags Section */}
              {atomData.tags && atomData.tags.length > 0 && (
                <div className="mt-4">
                  <div className="flex flex-wrap gap-2">
                    {atomData.tags.map((tag, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full border border-blue-200 hover:bg-blue-200 transition-colors"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Failure Status Indicator */}
          {/* {atomData.reviewStatus === 'failed' && (
            <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
              <div className="flex items-center space-x-3 mb-3">
                <div className="p-2 bg-red-100 rounded-lg">
                  <XCircle className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-red-800">Atom Failed</h3>
                  <p className="text-xs text-red-600">This atom failed at Level {atomData.currentLevel}</p>
                </div>
              </div>
              <div className="bg-red-100 rounded-lg p-3">
                <p className="text-xs text-red-700">
                  Review the attempt details below to understand what went wrong and focus on the areas that need improvement.
                </p>
              </div>
            </div>
          )} */}

          {/* Detailed Level-by-Level Attempt History */}
          <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] bg-gray-50">
              <h2 className="text-sm font-semibold text-[var(--foreground)] flex items-center space-x-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                <span>Detailed Attempt History by Level</span>
              </h2>
            </div>

            <div className="p-4 space-y-4">
              {[1, 2, 3].map((level) => {
                const levelConfig = getLevelConfig(level);
                const attempts = level === 1 ? atomData.level1Attempts :
                               level === 2 ? atomData.level2Attempts : atomData.level3Attempts;
                const isUnlocked = level === 1 || (level === 2 && atomData.currentLevel >= 2) || (level === 3 && atomData.currentLevel >= 3);
                const isCurrent = level === atomData.currentLevel;
                const isCompleted = level < atomData.currentLevel;
                const LevelIcon = levelConfig.icon;
                const isExpanded = expandedLevel === level;

                // Check if this level has failed attempts
                const hasFailed = attempts.some(a => !a.isCorrect);
                const allFailed = attempts.length > 0 && attempts.every(a => !a.isCorrect);

                return (
                  <div key={level} className={`border-2 rounded-lg ${
                    allFailed ? 'border-red-500 bg-red-50' :
                    isCurrent ? 'border-blue-500 bg-blue-50' :
                    isCompleted ? 'border-green-200 bg-green-50' :
                    hasFailed ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-gray-50'
                  } ${!isUnlocked ? 'opacity-60' : ''}`}>

                    {/* Level Header */}
                    <div className={`p-3 border-b ${allFailed ? 'border-red-300 bg-red-100' : 'border-gray-200'}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`p-2 rounded-lg ${
                            allFailed ? 'bg-red-200' :
                            isCurrent ? 'bg-blue-100' :
                            isCompleted ? 'bg-green-100' :
                            hasFailed ? 'bg-red-100' : 'bg-gray-100'
                          }`}>
                            <LevelIcon className={`w-4 h-4 ${
                              allFailed ? 'text-red-700' :
                              isCurrent ? 'text-blue-600' :
                              isCompleted ? 'text-green-600' :
                              hasFailed ? 'text-red-600' : 'text-gray-500'
                            }`} />
                          </div>
                          <div>
                            <h3 className={`text-sm font-semibold ${allFailed ? 'text-red-800' : 'text-[var(--foreground)]'}`}>
                              Level {level}: {levelConfig.name}
                              {allFailed && <span className="ml-2 px-2 py-0.5 bg-red-200 text-red-800 rounded-full text-xs font-bold">FAILED</span>}
                              {isCompleted && <span className="ml-2 px-2 py-0.5 bg-green-200 text-green-800 rounded-full text-xs font-bold">PASSED</span>}
                            </h3>
                            <p className={`text-xs ${allFailed ? 'text-red-700' : 'text-[var(--foreground-secondary)]'}`}>
                              {attempts.length} attempts • {levelConfig.description}
                            </p>
                            {/* Level Performance Summary */}
                            {attempts.length > 0 && (
                              <div className="flex items-center space-x-3 mt-1">
                                <span className="text-xs text-gray-600">
                                  Success Rate: {attempts.length > 0 ? Math.round((attempts.filter(a => a.isCorrect).length / attempts.length) * 100) : 0}%
                                </span>
                                <span className="text-xs text-gray-600">
                                  Avg Score: {attempts.length > 0 ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length) : 0}%
                                </span>
                                {attempts.length > 0 && (
                                  <span className="text-xs text-gray-600">
                                    Avg Time: {formatTime(Math.round(attempts.reduce((sum, a) => sum + a.responseTimeMs, 0) / attempts.length))}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          {/* Status Indicator */}
                          {allFailed && <XCircle className="w-5 h-5 text-red-600" />}
                          {!allFailed && isCompleted && <CheckCircle className="w-4 h-4 text-green-600" />}
                          {!allFailed && isCurrent && <Clock className="w-4 h-4 text-blue-600" />}
                          {!allFailed && hasFailed && <XCircle className="w-4 h-4 text-red-600" />}
                          {!isUnlocked && <Lock className="w-4 h-4 text-gray-400" />}

                          {/* Expand Button - Hide for failed levels since they're always expanded */}
                          {attempts.length > 0 && !allFailed && (
                            <button
                              onClick={() => setExpandedLevel(isExpanded ? null : level)}
                              className="p-1 hover:bg-white/60 rounded transition-colors"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          )}
                          {allFailed && attempts.length > 0 && (
                            <div className="px-2 py-1 bg-red-200 text-red-800 rounded text-xs font-bold">
                              AUTO-EXPANDED
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Detailed Attempt List - Always show for failed levels */}
                    {(isExpanded || allFailed) && attempts.length > 0 && (
                      <div className="p-3">
                        <div className="space-y-3">
                          {attempts.map((attempt) => {
                            const questionData = parseQuestionData(attempt.questionData);

                            return (
                              <div key={attempt.attemptId} className={`rounded-lg border-2 p-4 ${
                                attempt.isCorrect ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-300'
                              }`}>
                                {/* Attempt Header */}
                                <div className="flex items-center justify-between mb-3">
                                  <div className="flex items-center space-x-3">
                                    {attempt.isCorrect ?
                                      <CheckCircle className="w-5 h-5 text-green-600" /> :
                                      <XCircle className="w-5 h-5 text-red-600" />
                                    }
                                    <div>
                                      <span className={`text-sm font-bold ${attempt.isCorrect ? 'text-green-800' : 'text-red-800'}`}>
                                        Attempt #{attempt.attemptNumber} - {attempt.score}%
                                      </span>
                                      <div className="text-xs text-gray-600 mt-0.5">
                                        {new Date(attempt.timestamp).toLocaleString()} • Response time: {formatTime(attempt.responseTimeMs)}
                                      </div>
                                    </div>
                                  </div>
                                  <div className={`px-3 py-1 rounded-full text-xs font-bold ${
                                    attempt.isCorrect ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'
                                  }`}>
                                    {attempt.isCorrect ? 'CORRECT' : 'INCORRECT'}
                                  </div>
                                </div>

                                {/* Question and Answer Details */}
                                <div className="space-y-4">
                                  {/* Question */}
                                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                                    <div className="text-sm font-bold text-blue-800 mb-2 flex items-center space-x-2">
                                      <HelpCircle className="w-4 h-4" />
                                      <span>Question:</span>
                                    </div>
                                    <div className="text-sm text-blue-900 leading-relaxed">
                                      {questionData.question || attempt.questionContent || 'Question not available'}
                                    </div>

                                    {/* Question Type */}
                                    <div className="mt-2 flex items-center space-x-2">
                                      <span className="text-xs text-blue-700 bg-blue-100 px-2 py-1 rounded-full">
                                        {questionData.questionType || attempt.questionType || 'Unknown Type'}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Multiple Choice Options */}
                                  {questionData.options && questionData.options.length > 0 && (
                                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                                      <div className="text-sm font-bold text-gray-800 mb-2 flex items-center space-x-2">
                                        <List className="w-4 h-4" />
                                        <span>Available Options:</span>
                                      </div>
                                      <div className="space-y-1">
                                        {questionData.options.map((option: string, index: number) => (
                                          <div key={index} className={`text-sm p-2 rounded border ${
                                            option === attempt.userAnswer
                                              ? attempt.isCorrect
                                                ? 'bg-green-100 border-green-300 text-green-800'
                                                : 'bg-red-100 border-red-300 text-red-800'
                                              : option === questionData.correctAnswer
                                                ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                                                : 'bg-white border-gray-200 text-gray-700'
                                          }`}>
                                            <span className="font-medium">{String.fromCharCode(65 + index)}.</span> {option}
                                            {option === attempt.userAnswer && (
                                              <span className="ml-2 text-xs font-bold">
                                                {attempt.isCorrect ? '✓ Your Choice' : '✗ Your Choice'}
                                              </span>
                                            )}
                                            {option === questionData.correctAnswer && option !== attempt.userAnswer && (
                                              <span className="ml-2 text-xs font-bold text-emerald-600">✓ Correct</span>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Scenario (for Level 3 questions) */}
                                  {questionData.scenario && (
                                    <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3">
                                      <div className="text-sm font-bold text-indigo-800 mb-2 flex items-center space-x-2">
                                        <FileText className="w-4 h-4" />
                                        <span>Scenario:</span>
                                      </div>
                                      <div className="text-sm text-indigo-900 leading-relaxed">
                                        {questionData.scenario}
                                      </div>
                                    </div>
                                  )}

                                  {/* User Answer */}
                                  <div className={`border-2 rounded-lg p-3 ${
                                    attempt.isCorrect
                                      ? 'bg-green-50 border-green-300'
                                      : 'bg-red-50 border-red-300'
                                  }`}>
                                    <div className={`text-sm font-bold mb-2 flex items-center space-x-2 ${
                                      attempt.isCorrect ? 'text-green-800' : 'text-red-800'
                                    }`}>
                                      <Users className="w-4 h-4" />
                                      <span>Your Answer:</span>
                                    </div>
                                    <div className={`text-sm leading-relaxed font-medium ${
                                      attempt.isCorrect ? 'text-green-900' : 'text-red-900'
                                    }`}>
                                      {attempt.userAnswer}
                                    </div>
                                  </div>

                                  {/* Correct Answer */}
                                  {(questionData.correctAnswer || attempt.correctAnswer) && (
                                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                                      <div className="text-sm font-bold text-emerald-800 mb-2 flex items-center space-x-2">
                                        <CheckCircle className="w-4 h-4" />
                                        <span>Correct Answer:</span>
                                      </div>
                                      <div className="text-sm text-emerald-900 leading-relaxed font-medium">
                                        {questionData.correctAnswer || attempt.correctAnswer}
                                      </div>
                                    </div>
                                  )}

                                  {/* Explanation/Feedback */}
                                  {questionData.explanation && (
                                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                                      <div className="text-sm font-bold text-purple-800 mb-2 flex items-center space-x-2">
                                        <Lightbulb className="w-4 h-4" />
                                        <span>Explanation & Feedback:</span>
                                      </div>
                                      <div className="text-sm text-purple-900 leading-relaxed">
                                        {questionData.explanation}
                                      </div>
                                    </div>
                                  )}

                                  {/* Hints (if available) */}
                                  {questionData.hints && questionData.hints.length > 0 && (
                                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                                      <div className="text-sm font-bold text-yellow-800 mb-2 flex items-center space-x-2">
                                        <Info className="w-4 h-4" />
                                        <span>Available Hints:</span>
                                      </div>
                                      <div className="space-y-1">
                                        {questionData.hints.map((hint: string, index: number) => (
                                          <div key={index} className="text-sm text-yellow-900 leading-relaxed">
                                            <span className="font-medium">Hint {index + 1}:</span> {hint}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>







        </div>
      </main>
    </div>
  );
}
