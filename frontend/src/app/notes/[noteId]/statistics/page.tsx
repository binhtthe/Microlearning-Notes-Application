"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  Play,
  Eye,
  AlertCircle,
  BarChart3,
  PieChart,
  BookOpen,
  Edit3,
  ChevronLeft,
  ChevronRight,
  Circle,
} from "lucide-react";
// Removed unused Card imports
import { noteService, NoteStatisticsResponse, AtomStatisticsResponse } from "@/services/noteService";
import { reviewService } from "@/services/unifiedReviewService";
import { getCurrentUserId } from "@/utils/auth";
import { usePauseSessionNotification } from "@/components/review/PauseSessionNotification";
import RestartReviewConfirmationModal from "@/components/notes/RestartReviewConfirmationModal";
import { NotificationSystem, useNotifications } from "@/components/notes/NotificationSystem";
import * as d3 from "d3";

// Progress Ring Chart Component
interface ProgressRingProps {
  data: NoteStatisticsResponse;
}

const ProgressRingChart = ({ data }: ProgressRingProps) => {
  const chartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!chartRef.current || !data) return;

    const svg = d3.select(chartRef.current);
    svg.selectAll("*").remove();

    const width = 200;
    const height = 200;
    const radius = Math.min(width, height) / 2 - 20;

    const g = svg
      .attr("width", width)
      .attr("height", height)
      .append("g")
      .attr("transform", `translate(${width / 2}, ${height / 2})`);

    // Create pie data
    const pieData = [
      { label: "Completed", value: data.completedAtoms, color: "#10b981" },
      { label: "In Progress", value: data.inProgressAtoms, color: "#f59e0b" },
      { label: "Failed", value: data.failedAtoms, color: "#ef4444" },
      { label: "Not Started", value: data.notReviewedAtoms, color: "#e5e7eb" },
    ];

    interface PieData {
      label: string;
      value: number;
      color: string;
    }

    const pie = d3.pie<PieData>()
      .value((d: PieData) => d.value)
      .sort(null)
      .padAngle(0.02);

    const arc = d3.arc<d3.PieArcDatum<PieData>>()
      .innerRadius(radius * 0.6)
      .outerRadius(radius)
      .cornerRadius(4);

    const arcs = g.selectAll(".arc").data(pie(pieData)).enter().append("g").attr("class", "arc");

    // Add paths with animation
    arcs
      .append("path")
      .attr("d", arc)
      .attr("fill", (d: d3.PieArcDatum<PieData>) => d.data.color)
      .attr("stroke", "white")
      .attr("stroke-width", 2)
      .style("opacity", 0)
      .transition()
      .duration(800)
      .delay((_d, i) => i * 200)
      .style("opacity", 1);

    // Center content
    const centerGroup = g.append("g").attr("class", "center-content");

    // Progress percentage
    const progressPercentage = data.totalAtoms > 0 ? Math.round((data.reviewedAtoms / data.totalAtoms) * 100) : 0;
    centerGroup.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "-0.2em")
      .style("font-size", "24px")
      .style("font-weight", "bold")
      .style("fill", "#374151")
      .text(`${progressPercentage}%`)
      .style("opacity", 0)
      .transition()
      .duration(1000)
      .delay(600)
      .style("opacity", 1);

    centerGroup.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "1em")
      .style("font-size", "12px")
      .style("font-weight", "500")
      .style("fill", "#6b7280")
      .text("Complete")
      .style("opacity", 0)
      .transition()
      .duration(1000)
      .delay(800)
      .style("opacity", 1);

  }, [data]);

  return <svg ref={chartRef} className="drop-shadow-sm"></svg>;
};

// Score Distribution Bar Chart Component
interface ScoreDistributionProps {
  atoms: AtomStatisticsResponse[];
}

const ScoreDistributionChart = ({ atoms }: ScoreDistributionProps) => {
  const chartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!chartRef.current || !atoms.length) return;

    const svg = d3.select(chartRef.current);
    svg.selectAll("*").remove();

    const margin = { top: 20, right: 20, bottom: 40, left: 40 };
    const width = 300 - margin.left - margin.right;
    const height = 180 - margin.bottom - margin.top;

    const g = svg
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    // Get all scores from all levels
    const allScores = atoms.flatMap(atom => [
      ...atom.scores.level1,
      ...atom.scores.level2,
      ...atom.scores.level3
    ]).filter(score => score > 0);

    if (allScores.length === 0) {
      g.append("text")
        .attr("x", width / 2)
        .attr("y", height / 2)
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .style("fill", "#6b7280")
        .text("No score data available");
      return;
    }

    // Create histogram bins
    const bins = d3.bin<number, number>().domain([0, 100]).thresholds(8)(allScores);

    const x = d3.scaleLinear().domain([0, 100]).range([0, width]);
    const y = d3.scaleLinear().domain([0, d3.max(bins, d => d.length) || 0]).range([height, 0]);

    // Add bars with animation
    g.selectAll(".bar")
      .data(bins)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", d => x(d.x0 || 0) + 1)
      .attr("width", d => Math.max(0, x(d.x1 || 0) - x(d.x0 || 0) - 2))
      .attr("y", height)
      .attr("height", 0)
      .attr("fill", "#8b5cf6")
      .attr("rx", 2)
      .transition()
      .duration(800)
      .delay((_d, i) => i * 100)
      .attr("y", d => y(d.length))
      .attr("height", d => height - y(d.length));

    // Add axes
    g.append("g")
      .attr("transform", `translate(0, ${height})`)
      .call(d3.axisBottom(x).tickFormat(d => d + "%").ticks(5))
      .style("font-size", "10px")
      .style("color", "#6b7280");

    g.append("g")
      .call(d3.axisLeft(y).ticks(4))
      .style("font-size", "10px")
      .style("color", "#6b7280");

  }, [atoms]);

  return <svg ref={chartRef} className="drop-shadow-sm"></svg>;
};



export default function NoteStatisticsPage() {
  const { noteId } = useParams();
  const router = useRouter();
  const [statisticsData, setStatisticsData] = useState<NoteStatisticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isStartingReview, setIsStartingReview] = useState(false);

  // Pause session notification hook
  const { showNotification, NotificationContainer } = usePauseSessionNotification();

  // Session state for existing session handling
  const [hasExistingSession, setHasExistingSession] = useState(false);
  const [existingSessionData, setExistingSessionData] = useState<{
    sessionId: string;
    noteId: string;
    currentAtomIndex: number;
    totalAtoms: number;
    sessionType: string;
  } | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(false);

  // Pagination state for atoms list
  const [currentPage, setCurrentPage] = useState(1);
  const atomsPerPage = 5;

  // Restart review confirmation state
  const [showRestartConfirmation, setShowRestartConfirmation] = useState(false);
  const [isClearingData, setIsClearingData] = useState(false);

  // Notification system
  const {
    notifications: systemNotifications,
    showNotification: showSystemNotification,
    removeNotification: removeSystemNotification
  } = useNotifications();

  // Check for existing session for this note
  const checkExistingSession = useCallback(async () => {
    if (typeof noteId !== 'string') return;

    try {
      setIsCheckingSession(true);
      const userId = getCurrentUserId();
      if (!userId) return;

      console.log('🔍 Checking for existing session on page load for note:', noteId);
      const existingSessionCheck = await reviewService.checkForExistingNoteSpecificSession(userId, noteId);

      console.log('🔍 Session check result:', {
        hasSession: existingSessionCheck.hasSession,
        sessionData: existingSessionCheck.sessionData,
        fullResponse: existingSessionCheck
      });

      if (existingSessionCheck.hasSession && existingSessionCheck.sessionData) {
        console.log('✅ Found existing session on page load:', existingSessionCheck.sessionData.sessionId);
        console.log('🔧 Setting hasExistingSession to true');
        setHasExistingSession(true);
        setExistingSessionData({
          sessionId: existingSessionCheck.sessionData.sessionId || '',
          noteId: existingSessionCheck.sessionData.noteId || '',
          currentAtomIndex: existingSessionCheck.sessionData.currentAtomIndex || 0,
          totalAtoms: existingSessionCheck.sessionData.allAtoms?.length || 0,
          sessionType: existingSessionCheck.sessionData.sessionType || 'note-specific'
        });
      } else {
        console.log('📭 No existing session found on page load');
        console.log('🔧 Setting hasExistingSession to false');
        setHasExistingSession(false);
        setExistingSessionData(null);
      }
    } catch (error) {
      console.error('❌ Error checking for existing session:', error);
      setHasExistingSession(false);
      setExistingSessionData(null);
    } finally {
      setIsCheckingSession(false);
    }
  }, [noteId]);

  // Debug render state
  useEffect(() => {
    console.log('🎨 Render state update:', { hasExistingSession, isCheckingSession, existingSessionData });
  }, [hasExistingSession, isCheckingSession, existingSessionData]);

  // Debug button condition
  useEffect(() => {
    console.log('🎯 Button condition check:', {
      statisticsData: !!statisticsData,
      totalAtoms: statisticsData?.totalAtoms,
      notReviewedAtoms: statisticsData?.notReviewedAtoms,
      hasExistingSession,
      oldCondition: statisticsData && statisticsData.totalAtoms > 0 && statisticsData.notReviewedAtoms > 0,
      newCondition: statisticsData && statisticsData.totalAtoms > 0 && (statisticsData.notReviewedAtoms > 0 || hasExistingSession)
    });
  }, [statisticsData, hasExistingSession]);

  // Check for pause session notification on page load (only once)
  useEffect(() => {
    // Only run once on mount
    const fromPause = new URLSearchParams(window.location.search).get('fromPause');
    const sessionId = new URLSearchParams(window.location.search).get('sessionId');
    const atomTitle = new URLSearchParams(window.location.search).get('atomTitle');
    const currentLevel = new URLSearchParams(window.location.search).get('currentLevel');

    if (fromPause === 'true' && sessionId && atomTitle && currentLevel) {
      console.log('🎯 Detected pause session redirect from note-specific session, showing notification');

      // Show the pause session notification
      showNotification(
        sessionId,
        decodeURIComponent(atomTitle),
        parseInt(currentLevel, 10) || 1
      );

      // Clear the URL parameters immediately to prevent showing notification on reload
      const newUrl = window.location.pathname;
      window.history.replaceState({}, '', newUrl);
    }
  }, [showNotification]); // Include showNotification in dependencies

  useEffect(() => {
    const fetchStatistics = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (typeof noteId === 'string') {
          const data = await noteService.getNoteStatistics(noteId);

          // If statistics endpoint fails or returns null, try to get basic note data
          if (!data) {
            console.log('Statistics endpoint failed, fetching basic note data...');
            const noteData = await noteService.getNoteById(noteId);

            if (noteData) {
              // Create a fallback statistics object from basic note data
              const fallbackStats: NoteStatisticsResponse = {
                noteId: noteData.id,
                noteTitle: noteData.title,
                totalAtoms: noteData.atomCount || 0,
                reviewedAtoms: 0,
                notReviewedAtoms: noteData.atomCount || 0,
                completedAtoms: 0,
                failedAtoms: 0,
                inProgressAtoms: 0,
                averageScore: 0,
                atoms: [] // Empty array since we don't have atom details from basic note data
              };
              setStatisticsData(fallbackStats);
            } else {
              setError("Note not found");
            }
          } else {
            setStatisticsData(data);
          }
        }

        // Check for existing session after loading statistics
        await checkExistingSession();
      } catch (err) {
        setError("Failed to load statistics data");
        console.error("Error fetching statistics:", err);
      } finally {
        setIsLoading(false);
      }
    };

    if (noteId) {
      fetchStatistics();
    }
  }, [noteId, checkExistingSession]);

  // Removed unused helper functions

  const handleStartReview = async () => {
    if (!statisticsData || statisticsData.totalAtoms === 0 || statisticsData.notReviewedAtoms === 0) return;

    setIsStartingReview(true);
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      if (typeof noteId !== 'string') {
        throw new Error('Invalid note ID');
      }

      if (hasExistingSession && existingSessionData?.sessionId) {
        // Continue existing session
        console.log('🔗 Continuing existing note-specific session:', existingSessionData.sessionId);
        const unifiedSessionUrl = `/reviews/unified/sessions?sessionId=${existingSessionData.sessionId}`;
        router.push(unifiedSessionUrl);
      } else {
        // Create new session
        console.log('🚀 Creating new note-specific session for note:', noteId);
        const sessionResponse = await reviewService.startNoteSpecificSession(userId, noteId);
        console.log('📋 New session response received:', sessionResponse);

        if (!sessionResponse.sessionId) {
          throw new Error('No session ID returned from startNoteSpecificSession');
        }

        // Update state to reflect new session
        setHasExistingSession(true);
        setExistingSessionData({
          sessionId: sessionResponse.sessionId,
          noteId: noteId as string,
          currentAtomIndex: 0,
          totalAtoms: statisticsData?.totalAtoms || 0,
          sessionType: 'note-specific'
        });

        const unifiedSessionUrl = `/reviews/unified/sessions?sessionId=${sessionResponse.sessionId}`;
        console.log('🔗 Routing to new note-specific session:', unifiedSessionUrl);
        router.push(unifiedSessionUrl);
      }

    } catch (error) {
      console.error('❌ Error starting note-specific review session:', error);
      // Fallback to general review page
      router.push('/reviews/unified/atomDueReview');
    } finally {
      setIsStartingReview(false);
    }
  };

  // Handle restarting review - show confirmation dialog
  const handleRestartReview = () => {
    setShowRestartConfirmation(true);
  };

  // Handle restart confirmation
  const handleRestartConfirm = async (clearAllData: boolean) => {
    if (typeof noteId !== 'string') return;

    setIsClearingData(true);
    try {
      if (clearAllData) {
        console.log('🗑️ Clearing all review data for note:', noteId);

        const result = await noteService.clearNoteReviewData(noteId);

        if (result.success) {
          console.log('✅ Review data cleared successfully:', result.data);

          // Refresh statistics to show the cleared state
          const refreshedData = await noteService.getNoteStatistics(noteId);
          if (refreshedData) {
            setStatisticsData(refreshedData);
            setCurrentPage(1);
          }

          // Clear any existing session data since progress is reset
          setHasExistingSession(false);
          setExistingSessionData(null);

          // Clear session data from localStorage to ensure clean state
          const userId = getCurrentUserId();
          if (userId) {
            // Clear note-specific session cache
            const noteSessionKey = `note_session_${userId}_${noteId}`;
            localStorage.removeItem(noteSessionKey);

            // Clear any daily session cache that might interfere
            const todayKey = `unified_session_${userId}_${new Date().toDateString()}`;
            localStorage.removeItem(todayKey);

            console.log('🧹 Cleared session cache after data clearing');
          }

          console.log('📊 Statistics refreshed after clearing review data');

          // Force re-check session state to update UI buttons
          setTimeout(() => {
            checkExistingSession();
          }, 500);

          // Show success notification and stay on statistics page
          showSystemNotification(
            'Progress Cleared Successfully',
            `All review progress for "${statisticsData?.noteTitle || 'this note'}" has been permanently cleared. You can now start fresh with this note.`,
            'success'
          );
          return; // Exit the function after handling clear data
        } else {
          console.error('❌ Failed to clear review data:', result.message);
          showSystemNotification(
            'Failed to Clear Progress',
            `Failed to clear review data: ${result.message}`,
            'error'
          );
          return;
        }
      } else if (existingSessionData?.sessionId) {
        // Just restart the existing session without clearing data
        const userId = getCurrentUserId();
        if (!userId) {
          throw new Error('User not authenticated');
        }

        console.log('🔄 Restarting note-specific session:', existingSessionData.sessionId);

        const sessionResponse = await reviewService.restartNoteSpecificSession(userId, existingSessionData.sessionId, noteId);

        if (!sessionResponse.sessionId) {
          throw new Error('No session ID returned from restartNoteSpecificSession');
        }

        setExistingSessionData({
          sessionId: sessionResponse.sessionId,
          noteId: noteId as string,
          currentAtomIndex: 0,
          totalAtoms: statisticsData?.totalAtoms || 0,
          sessionType: 'note-specific'
        });

        const unifiedSessionUrl = `/reviews/unified/sessions?sessionId=${sessionResponse.sessionId}`;
        console.log('🔗 Routing to restarted note-specific session:', unifiedSessionUrl);
        router.push(unifiedSessionUrl);
        return;
      }

      // Start a new note-specific review session
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const result = await reviewService.startNoteSpecificSession(userId, noteId);

      if (result.sessionId) {
        console.log('✅ New review session started:', result.sessionId);
        const unifiedSessionUrl = `/reviews/unified/sessions?sessionId=${result.sessionId}`;
        router.push(unifiedSessionUrl);
      } else {
        console.error('❌ Failed to start new review session');
        showSystemNotification(
          'Failed to Start Review',
          'Failed to start review session. Please try again.',
          'error'
        );
      }
    } catch (error) {
      console.error('❌ Error in restart process:', error);
      showSystemNotification(
        'Error Occurred',
        'An error occurred while processing your request. Please try again.',
        'error'
      );
    } finally {
      setIsClearingData(false);
      setShowRestartConfirmation(false);
    }
  };

  const handleRestartCancel = () => {
    setShowRestartConfirmation(false);
  };

  // Pagination calculations
  const totalAtoms = statisticsData?.atoms.length || 0;
  const totalPages = Math.ceil(totalAtoms / atomsPerPage);
  const startIndex = (currentPage - 1) * atomsPerPage;
  const endIndex = startIndex + atomsPerPage;
  const currentAtoms = statisticsData?.atoms.slice(startIndex, endIndex) || [];

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)] mx-auto mb-3"></div>
          <p className="text-sm text-[var(--foreground-secondary)]">Loading statistics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-8 h-8 text-[var(--destructive)] mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-[var(--foreground)] mb-2">Error Loading Statistics</h2>
          <p className="text-sm text-[var(--foreground-secondary)] mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-3 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors text-sm"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!statisticsData) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-8 h-8 text-[var(--foreground-secondary)] mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-[var(--foreground)] mb-2">No Statistics Available</h2>
          <p className="text-sm text-[var(--foreground-secondary)]">Unable to load statistics for this note.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background-secondary)]">
      {/* Pause Session Notification */}
      <NotificationContainer />

      {/* Compact Header */}
      <header className="bg-[var(--card)] border-b border-[var(--border)] sticky top-0 z-10">
        <div className="w-full px-7 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Link
                href={`/notes/${noteId}`}
                className="p-1.5 hover:bg-[var(--accent)] rounded-lg transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--foreground-secondary)]" />
              </Link>
              <div>
                <h1 className="text-lg font-semibold text-[var(--foreground)]">
                  Note Statistical Analysis
                </h1>
                {statisticsData && (
                  <div className="flex items-center space-x-3 text-xs text-[var(--foreground-secondary)] mt-0.5">
                    <span>{statisticsData.noteTitle}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Review Buttons */}
            {statisticsData && statisticsData.totalAtoms > 0 && (statisticsData.notReviewedAtoms > 0 || hasExistingSession) && (
              <div className="flex items-center space-x-3">
                {/* Primary Review Button */}
                <button
                  onClick={handleStartReview}
                  disabled={isStartingReview || isCheckingSession}
                  className="flex items-center space-x-2 px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors text-sm font-medium"
                >
                  {isStartingReview ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Starting...</span>
                    </>
                  ) : isCheckingSession ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Checking...</span>
                    </>
                  ) : hasExistingSession ? (
                    <>
                      <Play className="w-3 h-3" />
                      <span>Continue Review</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" />
                      <span>Start Review</span>
                    </>
                  )}
                </button>

                {/* Restart Button - only show if there's an existing session */}
                {hasExistingSession && !isCheckingSession && (
                  <button
                    onClick={handleRestartReview}
                    disabled={isStartingReview}
                    className="flex items-center space-x-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors text-sm font-medium"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>Restart Review</span>
                  </button>
                )}


              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full px-7 py-3">
        <div className="space-y-4">
          {/* Compact Overview Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-[var(--card)] p-4 rounded-lg border border-[var(--border)] hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-[var(--foreground-secondary)] mb-1">Total Atoms</p>
                  <p className="text-xl font-semibold text-[var(--foreground)]">{statisticsData.totalAtoms}</p>
                </div>
                <div className="p-2 bg-purple-100 rounded-lg">
                  <BookOpen className="w-4 h-4 text-purple-600" />
                </div>
              </div>
            </div>

            <div className="bg-[var(--card)] p-4 rounded-lg border border-[var(--border)] hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-[var(--foreground-secondary)] mb-1">Completed</p>
                  <p className="text-xl font-semibold text-green-600">{statisticsData.completedAtoms}</p>
                </div>
                <div className="p-2 bg-green-100 rounded-lg">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-[var(--card)] p-4 rounded-lg border border-[var(--border)] hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-[var(--foreground-secondary)] mb-1">Failed</p>
                  <p className="text-xl font-semibold text-red-600">{statisticsData.failedAtoms}</p>
                </div>
                <div className="p-2 bg-red-100 rounded-lg">
                  <XCircle className="w-4 h-4 text-red-600" />
                </div>
              </div>
            </div>

            <div className="bg-[var(--card)] p-4 rounded-lg border border-[var(--border)] hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-[var(--foreground-secondary)] mb-1">In Progress</p>
                  <p className="text-xl font-semibold text-amber-600">{statisticsData.inProgressAtoms}</p>
                </div>
                <div className="p-2 bg-amber-100 rounded-lg">
                  <Circle className="w-4 h-4 text-amber-600" />
                </div>
              </div>
            </div>

            <div className="bg-[var(--card)] p-4 rounded-lg border border-[var(--border)] hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-[var(--foreground-secondary)] mb-1">Average Score</p>
                  <p className="text-xl font-semibold text-blue-600">{Math.round(statisticsData.averageScore)}%</p>
                </div>
                <div className="p-2 bg-blue-100 rounded-lg">
                  <BarChart3 className="w-4 h-4 text-blue-600" />
                </div>
              </div>
            </div>
          </div>

          {/* Compact Visual Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Progress Overview Chart */}
            <div className="bg-[var(--card)] p-4 rounded-lg border border-[var(--border)] hover:shadow-md transition-shadow">
              <div className="flex items-center space-x-2 mb-3">
                <div className="p-1.5 bg-blue-100 rounded-lg">
                  <PieChart className="w-3 h-3 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">Progress Overview</h3>
                  <p className="text-xs text-[var(--foreground-secondary)]">Completion status breakdown</p>
                </div>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-48 h-48 flex items-center justify-center">
                  <ProgressRingChart data={statisticsData} />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3 w-full">
                  <div className="text-center p-2 bg-green-50 rounded-lg">
                    <div className="flex items-center justify-center space-x-1 mb-1">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span className="text-xs font-medium text-green-700">Completed</span>
                    </div>
                    <p className="text-sm font-bold text-green-600">{statisticsData.completedAtoms}</p>
                  </div>
                  <div className="text-center p-2 bg-amber-50 rounded-lg">
                    <div className="flex items-center justify-center space-x-1 mb-1">
                      <div className="w-2 h-2 bg-amber-500 rounded-full"></div>
                      <span className="text-xs font-medium text-amber-700">In Progress</span>
                    </div>
                    <p className="text-sm font-bold text-amber-600">{statisticsData.inProgressAtoms}</p>
                  </div>
                  <div className="text-center p-2 bg-red-50 rounded-lg">
                    <div className="flex items-center justify-center space-x-1 mb-1">
                      <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                      <span className="text-xs font-medium text-red-700">Failed</span>
                    </div>
                    <p className="text-sm font-bold text-red-600">{statisticsData.failedAtoms}</p>
                  </div>
                  <div className="text-center p-2 bg-gray-50 rounded-lg">
                    <div className="flex items-center justify-center space-x-1 mb-1">
                      <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
                      <span className="text-xs font-medium text-gray-700">Unreviewed</span>
                    </div>
                    <p className="text-sm font-bold text-gray-600">{statisticsData.notReviewedAtoms}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Score Distribution Chart */}
            <div className="bg-[var(--card)] p-4 rounded-lg border border-[var(--border)] hover:shadow-md transition-shadow">
              <div className="flex items-center space-x-2 mb-3">
                <div className="p-1.5 bg-purple-100 rounded-lg">
                  <BarChart3 className="w-3 h-3 text-purple-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">Score Distribution</h3>
                  <p className="text-xs text-[var(--foreground-secondary)]">Performance frequency across all levels</p>
                </div>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-full h-48 flex items-center justify-center">
                  <ScoreDistributionChart atoms={statisticsData.atoms} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 w-full">
                  <div className="text-center p-2 bg-blue-50 rounded-lg">
                    <div className="text-sm font-bold text-blue-600">
                      {(statisticsData.averageScore ?? 0).toFixed(1)}%
                    </div>
                    <div className="text-xs text-blue-600">Average Score</div>
                  </div>
                  <div className="text-center p-2 bg-green-50 rounded-lg">
                    <div className="text-sm font-bold text-green-600">{statisticsData.totalAtoms}</div>
                    <div className="text-xs text-green-600">Total Atoms</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Compact Atoms List with Pagination */}
          <div className="bg-[var(--card)] rounded-lg border border-[var(--border)] hover:shadow-md transition-shadow">
            <div className="p-4 border-b border-[var(--border)]">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--foreground)]">Atoms ({totalAtoms})</h2>
                <div className="text-xs text-[var(--foreground-secondary)]">
                  Showing {startIndex + 1}-{Math.min(endIndex, totalAtoms)} of {totalAtoms} atoms
                </div>
              </div>
            </div>

            <div className="p-4">
              {statisticsData.atoms.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-[var(--foreground-secondary)] mb-3">
                    <BookOpen className="w-8 h-8 mx-auto" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--foreground)] mb-2">No Atoms Yet</h3>
                  <p className="text-xs text-[var(--foreground-secondary)] mb-3">
                    This note doesn&apos;t have any atoms yet. Atoms are created when you break down your note content into reviewable pieces.
                  </p>
                  <Link
                    href={`/notes/${noteId}/edit`}
                    className="inline-flex items-center px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                  >
                    <Edit3 className="w-3 h-3 mr-2" />
                    Edit Note to Add Content
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {currentAtoms.map((atom) => (
                    <div
                      key={atom.atomId}
                      className="border border-[var(--border)] rounded-lg p-3 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-medium text-[var(--foreground)] truncate mb-1">{atom.title}</h3>
                          <p className="text-xs text-[var(--foreground-secondary)] mb-2 line-clamp-1">{atom.content}</p>
                          <div className="flex items-center space-x-3 text-xs text-[var(--foreground-secondary)]">
                            <span>Level {atom.currentLevel}</span>
                            <span>{atom.totalAttempts} attempts</span>
                            <span>{atom.successfulAttempts} successful</span>
                            {atom.lastReviewDate && (
                              <span>Last: {new Date(atom.lastReviewDate).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end space-y-2 ml-3">
                          {/* Status Indicator */}
                          <div className="flex items-center">
                            {atom.reviewStatus === 'completed' && (
                              <div className="flex items-center space-x-1 px-2 py-1 bg-green-100 rounded-full">
                                <CheckCircle className="w-4 h-4 text-green-700" />
                                <span className="text-xs font-medium text-green-700">Mastered</span>
                              </div>
                            )}
                            {atom.reviewStatus === 'in_progress' && (
                              <div className="flex items-center space-x-1 px-2 py-1 bg-amber-100 rounded-full">
                                <Circle className="w-4 h-4 text-amber-700" />
                                <span className="text-xs font-medium text-amber-700">In Progress</span>
                              </div>
                            )}
                            {atom.reviewStatus === 'failed' && (
                              <div className="flex items-center space-x-1 px-2 py-1 bg-red-100 rounded-full">
                                <XCircle className="w-4 h-4 text-red-700" />
                                <span className="text-xs font-medium text-red-700">Failed</span>
                              </div>
                            )}
                            {atom.reviewStatus === 'not_started' && (
                              <div className="flex items-center space-x-1 px-2 py-1 bg-gray-100 rounded-full">
                                <Circle className="w-4 h-4 text-gray-600" />
                                <span className="text-xs font-medium text-gray-600">Not Started</span>
                              </div>
                            )}
                          </div>
                          {/* Action Buttons */}
                          <div className="flex items-center space-x-1">
                            <Link
                              href={`/atoms/${atom.atomId}?noteId=${noteId}&context=note`}
                              className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
                              title="View ultimate atom analysis"
                            >
                              <Eye className="w-3 h-3" />
                            </Link>
                            <Link
                              href={`/atoms/edit/${atom.atomId}`}
                              className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
                              title="Edit atom"
                            >
                              <Edit3 className="w-3 h-3" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-3 border-t border-[var(--border)]">
                  {/* Pagination Info */}
                  <div className="text-xs text-[var(--foreground-secondary)]">
                    Showing {startIndex + 1}-{Math.min(endIndex, totalAtoms)} of {totalAtoms} atoms
                  </div>
                  {/* Pagination Controls */}
                  <div className="flex items-center space-x-1">
                    {/* Previous Button */}
                    <button
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                      className={`w-6 h-6 flex items-center justify-center rounded border border-[var(--border)] transition-colors ${
                        currentPage === 1
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                      }`}
                    >
                      <ChevronLeft className="w-3 h-3" />
                    </button>
                    {/* Page Numbers */}
                    {(() => {
                      const pages = [];
                      const maxVisiblePages = 3;
                      if (totalPages <= maxVisiblePages) {
                        for (let i = 1; i <= totalPages; i++) pages.push(i);
                      } else {
                        if (currentPage <= 2) {
                          pages.push(1, 2, 3);
                        } else if (currentPage >= totalPages - 1) {
                          pages.push(totalPages - 2, totalPages - 1, totalPages);
                        } else {
                          pages.push(currentPage - 1, currentPage, currentPage + 1);
                        }
                      }
                      return pages.map((pageNum) => (
                        <button
                          key={pageNum}
                          onClick={() => handlePageChange(pageNum)}
                          className={`w-6 h-6 flex items-center justify-center text-xs rounded border border-[var(--border)] transition-colors ${
                            currentPage === pageNum
                              ? 'bg-[var(--primary)] text-white'
                              : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)]'
                          }`}
                        >
                          {pageNum}
                        </button>
                      ));
                    })()}
                    {/* Next Button */}
                    <button
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      className={`w-6 h-6 flex items-center justify-center rounded border border-[var(--border)] transition-colors ${
                        currentPage === totalPages
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                      }`}
                    >
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Restart Review Confirmation Modal */}
      {showRestartConfirmation && (
        <RestartReviewConfirmationModal
          noteTitle={statisticsData?.noteTitle || 'Unknown Note'}
          hasReviewedAtoms={(statisticsData?.reviewedAtoms || 0) > 0}
          onConfirm={handleRestartConfirm}
          onCancel={handleRestartCancel}
          isLoading={isClearingData}
        />
      )}

      {/* Pause Session Notification Container */}
      <NotificationContainer />

      {/* System Notifications */}
      <NotificationSystem
        notifications={systemNotifications}
        onRemoveNotification={removeSystemNotification}
      />
    </div>
  );
}
