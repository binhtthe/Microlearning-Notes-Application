"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  Clock,
  Play,
  Eye,
  AlertCircle,
  BarChart3,
  PieChart,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { noteService, NoteStatisticsResponse, AtomStatisticsResponse } from "@/services/noteService";
import { reviewService } from "@/services/unifiedReviewService";
import { getCurrentUserId } from "@/utils/auth";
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
      { label: "Failed", value: data.failedAtoms, color: "#ef4444" },
      { label: "Not Started", value: data.notReviewedAtoms, color: "#e5e7eb" },
    ];

    const pie = d3.pie<any>()
      .value((d: any) => d.value)
      .sort(null)
      .padAngle(0.02);

    const arc = d3.arc<any>()
      .innerRadius(radius * 0.6)
      .outerRadius(radius)
      .cornerRadius(4);

    const arcs = g.selectAll(".arc").data(pie(pieData)).enter().append("g").attr("class", "arc");

    // Add paths with animation
    arcs
      .append("path")
      .attr("d", arc)
      .attr("fill", (d: any) => d.data.color)
      .attr("stroke", "white")
      .attr("stroke-width", 2)
      .style("opacity", 0)
      .transition()
      .duration(800)
      .delay((d, i) => i * 200)
      .style("opacity", 1);

    // Center content
    const centerGroup = g.append("g").attr("class", "center-content");

    // Progress percentage
    const progressPercentage = Math.round((data.reviewedAtoms / data.totalAtoms) * 100);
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
    const bins = d3.histogram().domain([0, 100]).thresholds(8)(allScores);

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
      .delay((d, i) => i * 100)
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

  useEffect(() => {
    const fetchStatistics = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (typeof noteId === 'string') {
          const data = await noteService.getNoteStatistics(noteId);
          setStatisticsData(data);
        }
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
  }, [noteId]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600 bg-green-50 border-green-200';
      case 'in_progress': return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'failed': return 'text-red-600 bg-red-50 border-red-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4" />;
      case 'in_progress': return <Clock className="w-4 h-4" />;
      case 'failed': return <XCircle className="w-4 h-4" />;
      default: return <AlertCircle className="w-4 h-4" />;
    }
  };

  const handleStartReview = async () => {
    if (!statisticsData || statisticsData.notReviewedAtoms === 0) return;

    setIsStartingReview(true);
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      // Check for existing session first
      const existingSessionCheck = await reviewService.checkForExistingSession(userId);

      if (existingSessionCheck.hasSession && existingSessionCheck.sessionData) {
        // Resume existing session
        const unifiedSessionUrl = `/reviews/unified/sessions?sessionId=${existingSessionCheck.sessionData.sessionId}`;
        router.push(unifiedSessionUrl);
        return;
      }

      // Start new session with today's atoms
      const sessionResponse = await reviewService.getTodaysSession(userId, 15);
      const unifiedSessionUrl = `/reviews/unified/sessions?sessionId=${sessionResponse.sessionId}`;
      router.push(unifiedSessionUrl);

    } catch (error) {
      console.error('Error starting review session:', error);
      // Fallback to general review page
      router.push('/reviews/unified/atomDueReview');
    } finally {
      setIsStartingReview(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Compact Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link
                href={`/notes/${noteId}`}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </Link>
              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  {statisticsData?.noteTitle || 'Note Statistics'}
                </h1>
                {statisticsData && (
                  <div className="flex items-center space-x-4 text-sm text-gray-600 mt-1">
                    <span>{statisticsData.totalAtoms} atoms</span>
                    <span className="text-orange-600 font-medium">
                      {statisticsData.notReviewedAtoms} unreviewed
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Start Review Button */}
            {statisticsData && statisticsData.notReviewedAtoms > 0 && (
              <button
                onClick={handleStartReview}
                disabled={isStartingReview}
                className="flex items-center space-x-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-all duration-200 shadow-sm hover:shadow-md font-medium"
              >
                {isStartingReview ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Starting...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Start Review</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent mx-auto mb-4"></div>
              <p className="text-gray-600">Loading statistics...</p>
            </div>
          </div>
        ) : error ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Error Loading Data</h3>
              <p className="text-gray-600 mb-4">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Try Again
              </button>
            </div>
          </div>
        ) : statisticsData ? (
          <div className="space-y-6">
            {/* Visual Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Progress Overview Chart */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-3">
                    <div className="flex items-center justify-center w-8 h-8 bg-blue-100 rounded-lg">
                      <PieChart className="w-4 h-4 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">Progress Overview</h3>
                      <p className="text-sm text-gray-600">Completion status breakdown</p>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col items-center">
                  <ProgressRingChart data={statisticsData} />
                  <div className="grid grid-cols-3 gap-4 mt-4 w-full">
                    <div className="text-center p-3 bg-green-50 rounded-lg">
                      <div className="flex items-center justify-center space-x-2 mb-1">
                        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                        <span className="text-xs font-medium text-green-700">Completed</span>
                      </div>
                      <p className="text-lg font-bold text-green-600">{statisticsData.completedAtoms}</p>
                    </div>
                    <div className="text-center p-3 bg-red-50 rounded-lg">
                      <div className="flex items-center justify-center space-x-2 mb-1">
                        <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                        <span className="text-xs font-medium text-red-700">Failed</span>
                      </div>
                      <p className="text-lg font-bold text-red-600">{statisticsData.failedAtoms}</p>
                    </div>
                    <div className="text-center p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-center space-x-2 mb-1">
                        <div className="w-3 h-3 bg-gray-500 rounded-full"></div>
                        <span className="text-xs font-medium text-gray-700">Unreviewed</span>
                      </div>
                      <p className="text-lg font-bold text-gray-600">{statisticsData.notReviewedAtoms}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Score Distribution Chart */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-3">
                    <div className="flex items-center justify-center w-8 h-8 bg-purple-100 rounded-lg">
                      <BarChart3 className="w-4 h-4 text-purple-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">Score Distribution</h3>
                      <p className="text-sm text-gray-600">Performance frequency across all levels</p>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col items-center">
                  <ScoreDistributionChart atoms={statisticsData.atoms} />
                  <div className="mt-4 grid grid-cols-2 gap-4 w-full">
                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                      <div className="text-lg font-bold text-blue-600">
                        {statisticsData.averageScore.toFixed(1)}%
                      </div>
                      <div className="text-xs text-blue-600">Average Score</div>
                    </div>
                    <div className="text-center p-3 bg-green-50 rounded-lg">
                      <div className="text-lg font-bold text-green-600">{statisticsData.totalAtoms}</div>
                      <div className="text-xs text-green-600">Total Atoms</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Atoms List */}
            <Card>
              <CardContent className="p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">All Atoms</h2>
                <div className="space-y-3">
                  {statisticsData.atoms.map((atom) => (
                    <Link
                      key={atom.atomId}
                      href={`/notes/${noteId}/atoms/${atom.atomId}`}
                      className="block"
                    >
                      <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:border-blue-300 hover:bg-blue-50/50 transition-all duration-200 cursor-pointer group">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-3 mb-2">
                            <h3 className="font-medium text-gray-900 truncate group-hover:text-blue-700">{atom.title}</h3>
                            <div className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(atom.reviewStatus)}`}>
                              {getStatusIcon(atom.reviewStatus)}
                              <span className="capitalize">{atom.reviewStatus.replace('_', ' ')}</span>
                            </div>
                          </div>
                          <div className="flex items-center space-x-4 text-sm text-gray-600">
                            <span>Level {atom.currentLevel}</span>
                            <span>{atom.successfulAttempts}/{atom.totalAttempts} attempts</span>
                            {atom.performance && (
                              <span>{atom.performance.accuracyRate.toFixed(1)}% accuracy</span>
                            )}
                            {atom.lastReviewDate && (
                              <span>Last: {new Date(atom.lastReviewDate).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="p-2 text-gray-400 group-hover:text-blue-600 transition-colors">
                            <Eye className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </main>

    </div>
  );
}
