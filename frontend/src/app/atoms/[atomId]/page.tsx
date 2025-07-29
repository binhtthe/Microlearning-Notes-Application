"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AttemptDetail, SessionQuestionHistoryItem } from "@/services/noteService";
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  Play,
  Eye,
  Lightbulb,
  Rocket,
  Clock,
  BarChart3,
  ChevronRight,
  ChevronLeft,
  Brain,
  Star,
  Compass,
  BookOpen,
  Hash,
  Edit3,
  Archive,
  Trash2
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
  questionHistory?: SessionQuestionHistoryItem[];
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

interface Level3EvaluationResult {
  ConceptualUnderstanding?: number;
  AppliedThinking?: number;
  DepthAndQuality?: number;
  Communication?: number;
  DetailedFeedback?: string;
  CorrectAspects?: string[];
  Improvements?: string[];
  Score?: number;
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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  atom: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  reviewData: any
): AtomData | null => {
  if (!atom) return null;

  // Group attempts by level
  const level1Attempts = reviewData?.detailedAttempts?.filter((a: AttemptDetail) => a.level === 1) || [];
  const level2Attempts = reviewData?.detailedAttempts?.filter((a: AttemptDetail) => a.level === 2) || [];
  const level3Attempts = reviewData?.detailedAttempts?.filter((a: AttemptDetail) => a.level === 3) || [];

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
    scores: reviewData?.scores || { level1: [], level2: [], level3: [] },
    questionHistory: reviewData?.questionHistory || []
  };
};



export default function ProfessionalAtomDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const atomId = params.atomId as string;
  
  // Get sessionType from URL parameters
  const sessionType = searchParams.get('sessionType') || 'daily';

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

  // Function to handle back navigation based on sessionType
  const handleBackNavigation = () => {
    if (sessionType === 'daily') {
      // Navigate to daily review page
      router.push('/reviews/unified/atomDueReview');
    } else if (sessionType === 'note-specific' && atomData?.noteId) {
      // Navigate to note statistics page
      router.push(`/notes/${atomData.noteId}/statistics`);
    } else {
      // Fallback to notes page if no noteId or unknown sessionType
      router.push('/notes');
    }
  };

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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const atomList = atoms.map((atom: any) => ({
          id: atom.atomId,
          title: atom.title
        }));

        setNoteAtoms(atomList);

        // Find current atom index
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const currentIndex = atomList.findIndex((atom: any) => atom.id === atomId);
        setCurrentAtomIndex(currentIndex);

        console.log(`✅ Loaded ${atomList.length} atoms from note, current index: ${currentIndex}`);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        console.log(`📋 Atoms in note:`, atomList.map((a: any) => `${a.title} (${a.id})`));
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
      const url = `/atoms/${previousAtom.id}${sessionType ? `?sessionType=${sessionType}` : ''}`;
      router.push(url);
    }
  };

  const navigateToNext = () => {
    if (currentAtomIndex < noteAtoms.length - 1) {
      const nextAtom = noteAtoms[currentAtomIndex + 1];
      const url = `/atoms/${nextAtom.id}${sessionType ? `?sessionType=${sessionType}` : ''}`;
      router.push(url);
    }
  };

  // Update current atom index when atomId changes (for direct URL navigation)
  useEffect(() => {
    if (noteAtoms.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
        pairs: parsed.pairs || parsed.Pairs || [],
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

  const formatLevel2Feedback = (feedbackText: string) => {
    // For Level 2, the backend now puts the evaluation feedback in the correctAnswer field
    const feedback = feedbackText || 'Your response has been evaluated. Please review the content and try to provide more comprehensive answers in future attempts.';

    return (
      <div className="text-xs text-gray-700">
        {feedback}
      </div>
    );
  };

  const formatLevel3Feedback = (attempt: AttemptDetail) => {
    try {
      // For Level 3, we need to get the evaluation result from the backend
      // The rich feedback should be in the attempt's evaluation data
      // Let's first try to parse questionData, then fall back to correctAnswer
      let evaluationResult: Level3EvaluationResult = {};

      // Try to parse questionData first (might contain evaluation result)
      if (attempt.questionData) {
        try {
          const questionData = JSON.parse(attempt.questionData);
          evaluationResult = questionData;
        } catch (e) {
          console.warn('Failed to parse questionData:', e);
        }
      }

      // Check if we have rich Level 3 feedback data
      if (!evaluationResult.CorrectAspects && !evaluationResult.Improvements && !evaluationResult.DetailedFeedback) {
        // Fallback to basic feedback if no rich data
        return (
          <div className="text-xs text-gray-700">
            {attempt.correctAnswer || 'Your response has been evaluated.'}
          </div>
        );
      }

      return (
        <div className="text-xs space-y-2">
          {/* Score and Performance Metrics */}
          <div className="flex items-center space-x-4 text-xs">
            <span className="font-medium text-gray-800">Score: {attempt.score}/100</span>
            {evaluationResult.ConceptualUnderstanding && (
              <span className="text-blue-600">Understanding: {evaluationResult.ConceptualUnderstanding}%</span>
            )}
            {evaluationResult.AppliedThinking && (
              <span className="text-purple-600">Application: {evaluationResult.AppliedThinking}%</span>
            )}
          </div>

          {/* Main Feedback */}
          {evaluationResult.DetailedFeedback && (
            <div className="mb-2">
              <div className="font-medium text-gray-800 mb-1">Detailed Feedback:</div>
              <div className="text-gray-700">{evaluationResult.DetailedFeedback}</div>
            </div>
          )}

          {/* Strengths */}
          {evaluationResult.CorrectAspects && evaluationResult.CorrectAspects.length > 0 && (
            <div className="mb-2">
              <div className="font-medium text-gray-800 mb-1">Strengths:</div>
              <ul className="text-gray-700 space-y-1">
                {evaluationResult.CorrectAspects.map((aspect: string, index: number) => (
                  <li key={index} className="text-xs">• {aspect}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Areas for Improvement */}
          {evaluationResult.Improvements && evaluationResult.Improvements.length > 0 && (
            <div className="mb-2">
              <div className="font-medium text-gray-800 mb-1">Areas for Improvement:</div>
              <ul className="text-gray-700 space-y-1">
                {evaluationResult.Improvements.map((improvement: string, index: number) => (
                  <li key={index} className="text-xs">• {improvement}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    } catch (error) {
      console.warn('Failed to parse Level 3 evaluation result:', error);
      return (
        <div className="text-xs text-gray-700">
          {attempt.correctAnswer || 'Your response has been evaluated.'}
        </div>
      );
    }
  };

  const formatCorrectAnswer = (correctAnswer: string, questionType: string) => {
    // Handle matching questions - format with line breaks instead of semicolons
    if (questionType === 'matching' && correctAnswer.includes('→')) {
      const pairs = correctAnswer.split(';').map(pair => pair.trim()).filter(pair => pair.length > 0);
      return (
        <div className="space-y-1">
          {pairs.map((pair, index) => (
            <div key={index} className="text-xs">
              {pair}
            </div>
          ))}
        </div>
      );
    }

    // Handle true/false questions - capitalize the answer
    if (questionType === 'true_false') {
      const capitalizedAnswer = correctAnswer.toLowerCase() === 'true' ? 'True' :
                               correctAnswer.toLowerCase() === 'false' ? 'False' : correctAnswer;
      return capitalizedAnswer;
    }

    // For other question types, return as-is
    return correctAnswer;
  };

  const formatUserAnswer = (userAnswer: string, questionType: string) => {
    try {
      // Handle matching questions with JSON answers
      if (questionType === 'matching' && userAnswer.startsWith('{')) {
        const matchingData = JSON.parse(userAnswer);
        if (matchingData.matches && Array.isArray(matchingData.matches)) {
          return (
            <div className="space-y-2">
              <div className="text-xs font-medium text-gray-600">
                {matchingData.summary || `${matchingData.correctMatches || 0}/${matchingData.totalPairs || 0} pairs matched correctly`}
              </div>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {matchingData.matches.map((match: any, index: number) => (
                <div key={index} className="bg-gray-50 rounded p-2 text-xs border-l-4 border-gray-300">
                  <div className="font-medium text-gray-800 mb-2">{match.term}</div>
                  <div className="space-y-1">
                    <div className="text-gray-600">
                      <span className="font-medium text-blue-600">Your choice:</span> {match.selectedDescription}
                    </div>
                    <div className="text-gray-600">
                      <span className="font-medium text-green-600">Correct:</span> {match.correctDescription}
                    </div>
                    {match.isCorrect && (
                      <div className="text-green-500 text-xs font-medium">✓ Correct match</div>
                    )}
                    {!match.isCorrect && (
                      <div className="text-red-500 text-xs font-medium">✗ Incorrect match</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          );
        }
      }

      // Handle true/false questions - capitalize the answer
      if (questionType === 'true_false') {
        const capitalizedAnswer = userAnswer.toLowerCase() === 'true' ? 'True' :
                                 userAnswer.toLowerCase() === 'false' ? 'False' : userAnswer;
        return <div className="text-xs text-gray-700">{capitalizedAnswer}</div>;
      }

      // For all other question types, return the raw answer
      return <div className="text-xs text-gray-700">{userAnswer}</div>;
    } catch {
      // If parsing fails, return the raw answer
      return <div className="text-xs text-gray-700">{userAnswer}</div>;
    }
  };

  const generateQuestionTextByType = (questionType: string, atomContent: string) => {
    switch (questionType?.toLowerCase()) {
      case 'multiple_choice':
        return `What is the main concept in: ${atomContent}?`;
      case 'fill_in_blank':
        return `Complete the following statement based on: ${atomContent}`;
      case 'matching':
        return 'Match the following terms with their descriptions';
      case 'expression':
        return `In your own words, explain what you understand about: ${atomContent}`;
      case 'application':
        return `Apply your knowledge in a practical scenario based on: ${atomContent}`;
      case 'true_false':
        return `True or False: Based on the concept: ${atomContent}`;
      default:
        return `Question about: ${atomContent}`;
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
              onClick={handleBackNavigation}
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

  // Professional Horizontal Layout
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Clean Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="w-full px-7 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={handleBackNavigation}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-gray-600" />
              </button>
                              <div>
                  <h1 className="text-base font-semibold text-gray-900">
                    {atomData.title}
                  </h1>
                <div className="flex items-center space-x-3 text-xs text-gray-600 mt-0.5">
                  <span>Level {atomData.currentLevel}/3</span>
                  <span>•</span>
                  {atomData.reviewStatus === 'failed' ? (
                    <span className="px-2 py-1 bg-red-50 text-red-700 rounded-md text-xs font-medium">
                      Failed
                    </span>
                  ) : atomData.reviewStatus === 'completed' ? (
                    <span className="px-2 py-1 bg-green-50 text-green-700 rounded-md text-xs font-medium">
                      Completed
                    </span>
                  ) : (
                    <span className="capitalize">{atomData.reviewStatus.replace('_', ' ')}</span>
                  )}
                </div>
              </div>
            </div>

                         {/* Professional Navigation */}
             <div className="flex items-center space-x-3">
               {/* Previous Button */}
               <button
                 onClick={navigateToPrevious}
                 className="flex items-center space-x-2 px-3 py-1.5 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed group"
                 title={currentAtomIndex > 0 ? `Previous: ${noteAtoms[currentAtomIndex - 1]?.title}` : "No previous atom"}
                 disabled={currentAtomIndex <= 0 || noteAtoms.length === 0}
               >
                 <ChevronLeft className="w-4 h-4 text-gray-600 group-hover:text-gray-800" />
                 <span className="text-xs font-medium text-gray-600 group-hover:text-gray-800 hidden sm:inline">
                   Previous
                 </span>
               </button>

               {/* Counter with enhanced styling */}
               <div className="flex items-center space-x-2 px-3 py-1.5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg">
                 <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                 <span className="text-xs font-semibold text-blue-800">
                   {isLoadingNavigation ? (
                     <div className="flex items-center space-x-1">
                       <div className="w-3 h-3 border border-blue-400 border-t-transparent rounded-full animate-spin"></div>
                       <span>Loading...</span>
                     </div>
                   ) : noteAtoms.length > 0 ? (
                     `${currentAtomIndex + 1} of ${noteAtoms.length}`
                   ) : (
                     '- of -'
                   )}
                 </span>
               </div>

               {/* Next Button */}
               <button
                 onClick={navigateToNext}
                 className="flex items-center space-x-2 px-3 py-1.5 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed group"
                 title={currentAtomIndex < noteAtoms.length - 1 ? `Next: ${noteAtoms[currentAtomIndex + 1]?.title}` : "No next atom"}
                 disabled={currentAtomIndex >= noteAtoms.length - 1 || noteAtoms.length === 0}
               >
                 <span className="text-xs font-medium text-gray-600 group-hover:text-gray-800 hidden sm:inline">
                   Next
                 </span>
                 <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-gray-800" />
               </button>
             </div>
          </div>
        </div>
      </header>

      {/* Main Content - Two Column Layout */}
      <main className="w-full px-7 py-3">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Left Column - Main Content */}
          <div className="lg:col-span-2">
            {/* Atom Content */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm h-[280px]">
              <div className="p-4 flex-1 flex flex-col">
                {/* Header with title and indicators */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-blue-100 rounded-md flex items-center justify-center">
                      <BookOpen className="w-3 h-3 text-blue-600" />
                    </div>
                    <h2 className="text-sm font-semibold text-gray-900">Atom Content</h2>
                  </div>
                  <div className="flex items-center space-x-3">
                    <DifficultyIndicator level={atomData.difficulty} />
                    <ImportanceIndicator level={atomData.importance} />
                  </div>
                </div>

                {/* Main content */}
                <div className="prose prose-base max-w-none text-gray-800 leading-relaxed text-base flex-1 mb-3">
                  <div dangerouslySetInnerHTML={{ __html: atomData.content }} />
                </div>

                {/* Additional information section */}
                <div className="space-y-3">
                  {/* Action buttons */}
                  <div className="flex items-center space-x-2">
                    <Link
                      href={`/atoms/edit/${atomData.id}`}
                      className="flex items-center space-x-1 px-3 py-1.5 bg-blue-50 text-blue-700 text-xs font-medium rounded-md hover:bg-blue-100 transition-colors"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </Link>
                    <button
                      onClick={() => {
                        // TODO: Implement archive functionality
                        console.log('Archive atom:', atomData.id);
                      }}
                      className="flex items-center space-x-1 px-3 py-1.5 bg-orange-50 text-orange-700 text-xs font-medium rounded-md hover:bg-orange-100 transition-colors"
                    >
                      <Archive className="w-3 h-3" />
                      <span>Archive</span>
                    </button>
                    <button
                      onClick={() => {
                        // TODO: Implement delete functionality with confirmation
                        if (confirm('Are you sure you want to delete this atom? This action cannot be undone.')) {
                          console.log('Delete atom:', atomData.id);
                        }
                      }}
                      className="flex items-center space-x-1 px-3 py-1.5 bg-red-50 text-red-700 text-xs font-medium rounded-md hover:bg-red-100 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </div>

                  {/* Last updated info */}
                  <div className="flex justify-between items-center text-xs text-gray-500">
                    <span>
                      {(() => {
                        const createdDate = atomData.performance.firstReviewDate ? new Date(atomData.performance.firstReviewDate) : null;
                        const updatedDate = atomData.lastReviewDate ? new Date(atomData.lastReviewDate) : null;
                        
                        let displayDate = null;
                        let label = '';
                        
                        if (updatedDate && createdDate) {
                          // Compare dates and use the newer one
                          if (updatedDate > createdDate) {
                            displayDate = updatedDate;
                            label = 'Updated';
                          } else {
                            displayDate = createdDate;
                            label = 'Created';
                          }
                        } else if (updatedDate) {
                          displayDate = updatedDate;
                          label = 'Updated';
                        } else if (createdDate) {
                          displayDate = createdDate;
                          label = 'Created';
                        }
                        
                        if (displayDate) {
                          const now = new Date();
                          const diffMs = now.getTime() - displayDate.getTime();
                          const diffMins = Math.floor(diffMs / (1000 * 60));
                          const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                          const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                          
                          if (diffMins < 1) {
                            return `${label} just now`;
                          } else if (diffMins < 60) {
                            return `${label} ${diffMins} minutes ago`;
                          } else if (diffHours < 24) {
                            return `${label} ${diffHours} hours ago`;
                          } else {
                            return `${label} ${diffDays} days ago`;
                          }
                        }
                        
                        return 'No date available';
                      })()}
                    </span>
                  </div>

                  {/* Atom metadata - Only unique information */}
                  {/* <div className="grid grid-cols-1 gap-3 text-xs">
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Source Note:</span>
                        <span className="font-medium text-gray-900">{atomData.noteTitle}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Last Review:</span>
                        <span className="font-medium text-gray-900">
                          {atomData.lastReviewDate ? new Date(atomData.lastReviewDate).toLocaleDateString() : 'Never'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Next Review Level:</span>
                        <span className="font-medium text-gray-900">{atomData.nextReviewLevel}/3</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Created:</span>
                        <span className="font-medium text-gray-900">
                          {atomData.performance.firstReviewDate ? new Date(atomData.performance.firstReviewDate).toLocaleDateString() : 'Unknown'}
                        </span>
                      </div>
                    </div>
                  </div> */}

                  {/* Performance highlights */}
                  {/* <div className="pt-3 border-t border-gray-200">
                    <div className="flex items-center space-x-2 mb-2">
                      <TrendingUp className="w-3 h-3 text-gray-500" />
                      <span className="text-xs font-medium text-gray-700">Performance Highlights</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="bg-gray-50 rounded-md p-2">
                        <div className="text-gray-600 mb-1">Longest Streak</div>
                        <div className="font-semibold text-gray-900">{atomData.performance.longestStreak} correct</div>
                      </div>
                      <div className="bg-gray-50 rounded-md p-2">
                        <div className="text-gray-600 mb-1">Consecutive Correct</div>
                        <div className="font-semibold text-gray-900">{atomData.performance.consecutiveCorrectAnswers} answers</div>
                      </div>
                    </div>
                  </div> */}

                  {/* Tags section */}
                  {atomData.tags && atomData.tags.length > 0 && (
                    <div className="pt-3 border-t border-gray-200">
                      <div className="flex items-center space-x-2 mb-2">
                        <Hash className="w-3 h-3 text-gray-500" />
                        <span className="text-xs font-medium text-gray-700">Tags</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {atomData.tags.map((tag, index) => (
                          <span
                            key={index}
                            className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-md hover:bg-gray-200 transition-colors"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Performance & Status */}
          <div className="">
            {/* Status Overview */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm h-[280px]">
              <div className="px-4 py-2.5 border-b border-gray-200">
                <h3 className="text-xs font-semibold text-gray-900">Status Overview</h3>
              </div>
              <div className="p-3">
                <div className="text-center mb-3">
                  <div className={`w-10 h-10 mx-auto rounded-full flex items-center justify-center mb-2 ${
                    atomData.reviewStatus === 'completed' ? 'bg-green-50' :
                    atomData.reviewStatus === 'failed' ? 'bg-red-50' :
                    atomData.reviewStatus === 'in_progress' ? 'bg-blue-50' : 'bg-gray-50'
                  }`}>
                    {atomData.reviewStatus === 'completed' ? <CheckCircle className="w-4 h-4 text-green-600" /> :
                     atomData.reviewStatus === 'failed' ? <XCircle className="w-4 h-4 text-red-600" /> :
                     atomData.reviewStatus === 'in_progress' ? <Clock className="w-4 h-4 text-blue-600" /> :
                     <Play className="w-4 h-4 text-gray-400" />}
                  </div>
                  <div className="text-xs font-medium text-gray-900">
                    {atomData.reviewStatus === 'completed' ? 'Completed' :
                     atomData.reviewStatus === 'failed' ? 'Failed' :
                     atomData.reviewStatus === 'in_progress' ? 'In Progress' :
                     'Not Started'}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {atomData.totalAttempts} attempts
                  </div>
                </div>

                {/* Level Progress */}
                <div className="mb-3">
                  <div className="flex justify-between text-xs text-gray-600 mb-1.5">
                    <span>Level Progress</span>
                    <span>{atomData.currentLevel}/3</span>
                  </div>
                  <div className="flex space-x-1">
                    {[1, 2, 3].map(level => {
                      // Check if this level is completed
                      const isLevelCompleted = level < atomData.currentLevel ||
                        (level === atomData.currentLevel && atomData.reviewStatus === 'completed');

                      return (
                        <div key={level} className={`flex-1 h-1.5 rounded-full ${
                          isLevelCompleted ? 'bg-green-500' :
                          level === atomData.currentLevel ? 'bg-blue-500' : 'bg-gray-200'
                        }`} />
                      );
                    })}
                  </div>
                </div>

                {/* Performance Metrics */}
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-xs text-gray-600">Success Rate</span>
                    <span className="text-xs font-medium text-gray-900">
                      {atomData.performance.accuracyRate.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-xs text-gray-600">Avg Time</span>
                    <span className="text-xs font-medium text-gray-900">
                      {formatTime(atomData.performance.averageResponseTime)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-xs text-gray-600">Sessions</span>
                    <span className="text-xs font-medium text-gray-900">
                      {atomData.performance.totalReviewSessions}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Level Details Section */}
        <div className="mt-6">
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
            <div className="px-4 py-3 border-b border-gray-200">
              <h2 className="text-sm font-semibold text-gray-900 flex items-center space-x-2">
                <BarChart3 className="w-4 h-4 text-gray-600" />
                <span>Level Performance Details</span>
              </h2>
            </div>
            <div className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[1, 2, 3].map((level) => {
                  const levelConfig = getLevelConfig(level);
                  const attempts = level === 1 ? atomData.level1Attempts :
                                 level === 2 ? atomData.level2Attempts : atomData.level3Attempts;
                  const isUnlocked = level === 1 || (level === 2 && atomData.currentLevel >= 2) || (level === 3 && atomData.currentLevel >= 3);

                  // Check if level is completed by looking at attempts and success
                  // For Level 3, check score >= 50 instead of just isCorrect
                  const hasSuccessfulAttempt = level === 3
                    ? attempts.some(a => a.score >= 50)
                    : attempts.some(a => a.isCorrect);

                  // Check if level is completed - consider nextReviewLevel for true completion
                  const isCompleted = level < atomData.currentLevel ||
                                    (level === atomData.currentLevel && atomData.reviewStatus === 'completed' && hasSuccessfulAttempt) ||
                                    (level === 3 && atomData.nextReviewLevel > 3 && hasSuccessfulAttempt);

                  // A level is current if it's the current level and not yet completed
                  const isCurrent = level === atomData.currentLevel && !isCompleted;

                  const LevelIcon = levelConfig.icon;
                  // For Level 3, check if all attempts have score < 50, otherwise use isCorrect
                  const allFailed = attempts.length > 0 && (level === 3
                    ? attempts.every(a => a.score < 50)
                    : attempts.every(a => !a.isCorrect));

                  // Debug logging for all levels to understand the issue
                  console.log(`Level ${level} Debug:`, {
                    level,
                    currentLevel: atomData.currentLevel,
                    nextReviewLevel: atomData.nextReviewLevel,
                    reviewStatus: atomData.reviewStatus,
                    attempts: attempts.length,
                    attemptScores: attempts.map(a => ({ score: a.score, isCorrect: a.isCorrect })),
                    hasSuccessfulAttempt,
                    isCompleted,
                    isCurrent,
                    allFailed,
                    condition1: level < atomData.currentLevel,
                    condition2: level === atomData.currentLevel,
                    condition3: atomData.reviewStatus === 'completed',
                    condition4: hasSuccessfulAttempt
                  });

                  // Determine the CSS classes explicitly
                  let borderClass, bgClass, iconBgClass, iconColorClass;

                  if (allFailed) {
                    borderClass = 'border-red-200';
                    bgClass = 'bg-red-50';
                    iconBgClass = 'bg-red-100';
                    iconColorClass = 'text-red-600';
                  } else if (isCompleted) {
                    borderClass = 'border-green-200';
                    bgClass = 'bg-green-50';
                    iconBgClass = 'bg-green-100';
                    iconColorClass = 'text-green-600';
                  } else if (isCurrent) {
                    borderClass = 'border-blue-200';
                    bgClass = 'bg-blue-50';
                    iconBgClass = 'bg-blue-100';
                    iconColorClass = 'text-blue-600';
                  } else {
                    borderClass = 'border-gray-200';
                    bgClass = 'bg-gray-50';
                    iconBgClass = 'bg-gray-100';
                    iconColorClass = 'text-gray-500';
                  }

                  // Debug the CSS classes being applied
                  if (level === 3) {
                    console.log(`Level 3 CSS Debug:`, {
                      allFailed,
                      isCompleted,
                      isCurrent,
                      borderClass,
                      bgClass,
                      iconBgClass,
                      iconColorClass
                    });
                  }

                  return (
                    <div
                      key={level}
                      className={`border rounded-lg p-3 ${borderClass} ${bgClass} ${!isUnlocked ? 'opacity-60' : ''}`}

                    >

                      {/* Level Header */}
                      <div className="flex items-center space-x-2 mb-2">
                        <div
                          className={`p-1.5 rounded-md ${iconBgClass}`}
                          style={level === 3 && isCompleted ? { backgroundColor: '#dcfce7' } : {}}
                        >
                          <LevelIcon
                            className={`w-3 h-3 ${iconColorClass}`}
                            style={level === 3 && isCompleted ? { color: '#16a34a' } : {}}
                          />
                        </div>
                        <div>
                          <h3 className="text-xs font-semibold text-gray-900">
                            Level {level}: {levelConfig.name}
                          </h3>
                          <p className="text-xs text-gray-500">{attempts.length} attempts</p>
                        </div>
                      </div>

                      {/* Status Badge */}
                      <div className="mb-2">
                        {allFailed && (
                          <span className="px-2 py-0.5 bg-red-100 text-red-800 rounded-md text-xs font-medium">
                            FAILED
                          </span>
                        )}
                        {isCompleted && !allFailed && (
                          <span className="px-2 py-0.5 bg-green-100 text-green-800 rounded-md text-xs font-medium">
                            PASSED
                          </span>
                        )}
                        {isCurrent && !allFailed && !isCompleted && (
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded-md text-xs font-medium">
                            CURRENT
                          </span>
                        )}
                        {!isUnlocked && (
                          <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-md text-xs font-medium">
                            LOCKED
                          </span>
                        )}
                      </div>

                      {/* Performance Metrics */}
                      {attempts.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-xs">
                            <span className="text-gray-600">Success Rate:</span>
                            <span className="font-medium text-gray-900">
                              {Math.round((attempts.filter(a => a.isCorrect).length / attempts.length) * 100)}%
                            </span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-gray-600">Avg Score:</span>
                            <span className="font-medium text-gray-900">
                              {Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)}%
                            </span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-gray-600">Avg Time:</span>
                            <span className="font-medium text-gray-900">
                              {formatTime(Math.round(attempts.reduce((sum, a) => sum + a.responseTimeMs, 0) / attempts.length))}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Expand Button - Show for all levels with attempts */}
                      {attempts.length > 0 && (
                        <button
                          onClick={() => setExpandedLevel(expandedLevel === level ? null : level)}
                          className="mt-2 w-full text-xs text-gray-600 hover:text-gray-800 transition-colors py-1 border-t border-gray-200"
                        >
                          {expandedLevel === level ? 'Hide Details' : 'Show Details'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Expanded Attempt Details */}
        {expandedLevel && (
          <div className="mt-4">
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
              <div className="px-4 py-3 border-b border-gray-200">
                <h3 className="text-sm font-semibold text-gray-900">
                  Level {expandedLevel} - Detailed Attempt History
                </h3>
              </div>
              <div className="p-4">
                <div className="space-y-3">
                  {(() => {
                    const attempts = expandedLevel === 1 ? atomData.level1Attempts :
                                   expandedLevel === 2 ? atomData.level2Attempts : atomData.level3Attempts;

                    return attempts.map((attempt) => {
                      const questionData = parseQuestionData(attempt.questionData);

                      return (
                        <div key={attempt.attemptId} className={`rounded-lg border p-3 ${
                          attempt.isCorrect ? 'bg-gray-50 border-gray-200' : 'bg-gray-50 border-gray-300'
                        }`}>
                          {/* Attempt Header */}
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center space-x-2">
                              {attempt.isCorrect ?
                                <CheckCircle className="w-4 h-4 text-green-600" /> :
                                <XCircle className="w-4 h-4 text-red-600" />
                              }
                              <div>
                                <span className="text-xs font-semibold text-gray-900">
                                  Attempt #{attempt.attemptNumber} - {attempt.score}%
                                </span>
                                <div className="text-xs text-gray-500 mt-0.5">
                                  {new Date(attempt.timestamp).toLocaleString()} • {formatTime(attempt.responseTimeMs)}
                                </div>
                              </div>
                            </div>
                            <div className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                              attempt.isCorrect ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {attempt.isCorrect ? 'CORRECT' : 'INCORRECT'}
                            </div>
                          </div>

                          {/* Question Details */}
                          <div className="space-y-2">
                            <div className="bg-white border border-gray-200 rounded-md p-2">
                              <div className="text-xs font-medium text-gray-800 mb-1">Question:</div>
                              <div className="text-xs text-gray-700">
                                {(() => {
                                  // If we have parsed question data with a different question, use it
                                  if (questionData.question && questionData.question !== attempt.questionContent) {
                                    return questionData.question;
                                  }

                                  // If the backend returned generic "Match the following..." but this isn't a matching question,
                                  // generate appropriate question text based on the question type
                                  if (attempt.questionContent === "Match the following terms with their descriptions" &&
                                      attempt.questionType !== "matching") {
                                    return generateQuestionTextByType(attempt.questionType, atomData?.content || "this concept");
                                  }

                                  // Otherwise use the original question content
                                  return attempt.questionContent || 'Question not available';
                                })()}
                              </div>

                              {/* Show options for multiple choice questions */}
                              {questionData.options && questionData.options.length > 0 && (
                                <div className="mt-2">
                                  <div className="text-xs font-medium text-gray-600 mb-1">Options:</div>
                                  <ul className="text-xs text-gray-600 space-y-1">
                                    {questionData.options.map((option: string, index: number) => (
                                      <li key={index} className="flex items-start">
                                        <span className="mr-2 text-gray-400">•</span>
                                        <span>{option}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {/* Show pairs for matching questions */}
                              {questionData.pairs && questionData.pairs.length > 0 && (
                                <div className="mt-2">
                                  <div className="text-xs font-medium text-gray-600 mb-1">Terms to match:</div>
                                  <div className="text-xs text-gray-600 space-y-1">
                                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                                    {questionData.pairs.map((pair: any, index: number) => (
                                      <div key={index} className="bg-gray-50 rounded p-1">
                                        <span className="font-medium">{pair.Term || pair.term}:</span> {pair.Description || pair.description}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              <div className="bg-white border border-gray-200 rounded-md p-2">
                                <div className="text-xs font-medium text-gray-800 mb-1">Your Answer:</div>
                                {formatUserAnswer(attempt.userAnswer, attempt.questionType)}
                              </div>

                              {/* Show Feedback for Level 2 and 3, Correct Answer for Level 1 */}
                              {attempt.level === 2 ? (
                                // Level 2: Show Level 2 Feedback
                                <div className="bg-white border border-gray-200 rounded-md p-2">
                                  <div className="text-xs font-medium text-gray-800 mb-1">Feedback:</div>
                                  <div className="text-xs text-gray-700">
                                    {formatLevel2Feedback(attempt.correctAnswer)}
                                  </div>
                                </div>
                              ) : attempt.level === 3 ? (
                                // Level 3: Show Rich Level 3 Feedback
                                <div className="bg-white border border-gray-200 rounded-md p-2">
                                  <div className="text-xs font-medium text-gray-800 mb-1">Feedback:</div>
                                  {formatLevel3Feedback(attempt)}
                                </div>
                              ) : (
                                // Level 1: Show Correct Answer
                                (questionData.correctAnswer || attempt.correctAnswer) && (
                                  <div className="bg-white border border-gray-200 rounded-md p-2">
                                    <div className="text-xs font-medium text-gray-800 mb-1">Correct Answer:</div>
                                    <div className="text-xs text-gray-700">
                                      {formatCorrectAnswer(questionData.correctAnswer || attempt.correctAnswer, attempt.questionType)}
                                    </div>
                                  </div>
                                )
                              )}
                            </div>

                            {questionData.explanation && (
                              <div className="bg-white border border-gray-200 rounded-md p-2">
                                <div className="text-xs font-medium text-gray-800 mb-1">Explanation:</div>
                                <div className="text-xs text-gray-700">{questionData.explanation}</div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Question History Section - Show all questions including swapped ones for Level 3 */}
        {atomData?.questionHistory && atomData.questionHistory.some((q: SessionQuestionHistoryItem) => q.level === 3) && (
          <div className="mt-4 border border-gray-200 rounded-lg">
            <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
              <h3 className="text-sm font-medium text-gray-900">Question History</h3>
              <p className="text-xs text-gray-600 mt-1">
                All questions generated for this atom, including swapped questions that weren&apos;t answered
              </p>
            </div>
            <div className="p-4">
              <div className="space-y-3">
                {atomData.questionHistory
                  .filter((q: SessionQuestionHistoryItem) => q.level === 3)
                  .sort((a: SessionQuestionHistoryItem, b: SessionQuestionHistoryItem) => new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime())
                  .map((question: SessionQuestionHistoryItem) => {

                    return (
                      <div key={question.questionId} className={`border rounded-lg p-3 ${
                        question.isAnswered ? 'border-green-200 bg-green-50' : 'border-orange-200 bg-orange-50'
                      }`}>
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center space-x-2">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              question.isAnswered ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
                            }`}>
                              {question.isAnswered ? '✅ Answered' : '🔄 Swapped'}
                            </span>
                            <span className="text-xs text-gray-500">
                              {question.questionType}
                            </span>
                            <span className="text-xs text-gray-500">
                              #{question.questionSequence}
                            </span>
                          </div>
                          <span className="text-xs text-gray-500">
                            {new Date(question.generatedAt).toLocaleString()}
                          </span>
                        </div>

                        <div className="mb-3">
                          <div className="text-sm font-medium text-gray-900 mb-2">Question:</div>
                          <div className="text-sm text-gray-700 bg-white border border-gray-200 rounded-md p-2">
                            {question.questionContent}
                          </div>
                        </div>

                        {question.isAnswered && (
                          <div className="space-y-2 mb-2">
                            <div className="bg-white border border-gray-200 rounded-md p-2">
                              <div className="text-xs font-medium text-gray-800 mb-1">Your Answer:</div>
                              <div className="text-xs text-gray-700">
                                {formatUserAnswer(question.userAnswer || '', question.questionType)}
                              </div>
                            </div>
                            <div className="bg-white border border-gray-200 rounded-md p-2">
                              <div className="text-xs font-medium text-gray-800 mb-1">Feedback:</div>
                              {(() => {
                                // Find the corresponding attempt to get rich feedback data
                                const correspondingAttempt = atomData.level3Attempts.find(
                                  (attempt: AttemptDetail) => attempt.questionId === question.questionId
                                );

                                if (correspondingAttempt) {
                                  return formatLevel3Feedback(correspondingAttempt);
                                } else {
                                  // Fallback to basic feedback if no attempt found
                                  return (
                                    <div className="text-xs text-gray-700">
                                      {question.correctAnswer || 'Your response has been evaluated.'}
                                    </div>
                                  );
                                }
                              })()}
                            </div>
                          </div>
                        )}

                        {question.isAnswered && (
                          <div className="flex items-center justify-between text-xs text-gray-600">
                            <div className="flex items-center space-x-4">
                              <span className={`font-medium ${question.isCorrect ? 'text-green-600' : 'text-red-600'}`}>
                                {question.isCorrect ? '✓ Correct' : '✗ Incorrect'}
                              </span>
                              <span>Score: {question.score}/100</span>
                              <span>Time: {Math.round((question.responseTimeMs || 0) / 1000)}s</span>
                            </div>
                            <span>
                              Answered: {question.answeredAt ? new Date(question.answeredAt).toLocaleString() : 'Unknown'}
                            </span>
                          </div>
                        )}

                        {!question.isAnswered && (
                          <div className="text-xs text-gray-600">
                            This question was generated but swapped out before being answered.
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>




  );
}
