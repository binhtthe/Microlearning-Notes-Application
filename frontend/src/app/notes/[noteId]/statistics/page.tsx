"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Brain,
  CheckCircle,
  XCircle,
  Clock,
  BarChart3,
  Target,
  TrendingUp,
  Filter,
  Download,
  RefreshCw,
  PieChart,
  LineChart,
  Users,
  Zap,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { noteService, NoteStatisticsResponse } from "@/services/noteService";
import * as d3 from "d3";

// Chart Components
const ProgressChart = ({ data }: { data: NoteStatisticsResponse }) => {
  const chartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!chartRef.current || !data) return;

    const svg = d3.select(chartRef.current);
    svg.selectAll("*").remove();

    const width = 200;
    const height = 200;
    const radius = Math.min(width, height) / 2 - 8;

    const g = svg
      .attr("width", width)
      .attr("height", height)
      .append("g")
      .attr("transform", `translate(${width / 2}, ${height / 2})`);

    const pie = d3.pie<any>().value((d: any) => d.value);
    const arc = d3.arc<any>().innerRadius(radius * 0.6).outerRadius(radius);

    const pieData = [
      { label: "Completed", value: data.completedAtoms, color: "#10b981" },
      { label: "Failed", value: data.failedAtoms, color: "#ef4444" },
      { label: "Not Started", value: data.notReviewedAtoms, color: "#6b7280" },
    ];

    const arcs = g.selectAll(".arc").data(pie(pieData)).enter().append("g").attr("class", "arc");

    arcs
      .append("path")
      .attr("d", arc)
      .attr("fill", (d: any) => d.data.color)
      .attr("stroke", "white")
      .attr("stroke-width", 2);

    // Center text
    g.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "-0.3em")
      .style("font-size", "18px")
      .style("font-weight", "bold")
      .style("fill", "var(--foreground)")
      .text(`${Math.round((data.reviewedAtoms / data.totalAtoms) * 100)}%`);

    g.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "0.8em")
      .style("font-size", "10px")
      .style("fill", "var(--foreground-secondary)")
      .text("Progress");
  }, [data]);

  return <svg ref={chartRef}></svg>;
};

const ScoreDistributionChart = ({ atoms }: { atoms: any[] }) => {
  const chartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!chartRef.current || !atoms.length) return;

    const svg = d3.select(chartRef.current);
    svg.selectAll("*").remove();

    const margin = { top: 15, right: 20, bottom: 30, left: 30 };
    const width = 300 - margin.left - margin.right;
    const height = 150 - margin.bottom - margin.top;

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

    if (allScores.length === 0) return;

    // Create histogram bins
    const bins = d3.histogram().domain([0, 100]).thresholds(10)(allScores);

    const x = d3.scaleLinear().domain([0, 100]).range([0, width]);
    const y = d3.scaleLinear().domain([0, d3.max(bins, d => d.length) || 0]).range([height, 0]);

    // Add bars
    g.selectAll(".bar")
      .data(bins)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", d => x(d.x0 || 0))
      .attr("width", d => x(d.x1 || 0) - x(d.x0 || 0) - 1)
      .attr("y", d => y(d.length))
      .attr("height", d => height - y(d.length))
      .attr("fill", "var(--primary)")
      .attr("opacity", 0.7);

    // Add axes
    g.append("g")
      .attr("transform", `translate(0, ${height})`)
      .call(d3.axisBottom(x));

    g.append("g").call(d3.axisLeft(y));
  }, [atoms]);

  return <svg ref={chartRef}></svg>;
};

export default function NoteStatisticsPage() {
  const { noteId } = useParams();
  const [statisticsData, setStatisticsData] = useState<NoteStatisticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'completed' | 'failed' | 'in_progress'>('all');
  const [sortBy, setSortBy] = useState<'title' | 'level' | 'attempts' | 'score'>('title');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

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
      case 'completed': return 'text-green-600';
      case 'in_progress': return 'text-blue-600';
      case 'failed': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4" />;
      case 'in_progress': return <Clock className="w-4 h-4" />;
      case 'failed': return <XCircle className="w-4 h-4" />;
      default: return <Brain className="w-4 h-4" />;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const calculateProgress = () => {
    if (!statisticsData) return 0;
    return Math.round((statisticsData.reviewedAtoms / statisticsData.totalAtoms) * 100);
  };

  const getFilteredAtoms = () => {
    if (!statisticsData) return [];
    let filtered = statisticsData.atoms;

    if (selectedFilter !== 'all') {
      filtered = filtered.filter(atom => atom.reviewStatus === selectedFilter);
    }

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case 'title': return a.title.localeCompare(b.title);
        case 'level': return b.currentLevel - a.currentLevel;
        case 'attempts': return b.totalAttempts - a.totalAttempts;
        case 'score': {
          const aAvg = [...a.scores.level1, ...a.scores.level2, ...a.scores.level3]
            .reduce((sum, score) => sum + score, 0) /
            ([...a.scores.level1, ...a.scores.level2, ...a.scores.level3].length || 1);
          const bAvg = [...b.scores.level1, ...b.scores.level2, ...b.scores.level3]
            .reduce((sum, score) => sum + score, 0) /
            ([...b.scores.level1, ...b.scores.level2, ...b.scores.level3].length || 1);
          return bAvg - aAvg;
        }
        default: return 0;
      }
    });
  };

  const calculateSuccessRate = () => {
    if (!statisticsData || statisticsData.totalAtoms === 0) return 0;
    return Math.round((statisticsData.completedAtoms / statisticsData.totalAtoms) * 100);
  };

  const getAverageAttempts = () => {
    if (!statisticsData || statisticsData.atoms.length === 0) return 0;
    const totalAttempts = statisticsData.atoms.reduce((sum, atom) => sum + atom.totalAttempts, 0);
    return Math.round(totalAttempts / statisticsData.atoms.length * 10) / 10;
  };

  // Pagination logic
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleItemsPerPageChange = (items: number) => {
    setItemsPerPage(items);
    setCurrentPage(1);
  };

  const getPaginatedAtoms = () => {
    const filtered = getFilteredAtoms();
    const totalPages = Math.ceil(filtered.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const currentAtoms = filtered.slice(startIndex, endIndex);

    return {
      atoms: currentAtoms,
      totalPages,
      totalItems: filtered.length,
      startIndex,
      endIndex: Math.min(endIndex, filtered.length)
    };
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Main Content */}
      <main className="w-full bg-[var(--background-secondary)]">
        {/* Header */}
        <header className="w-full bg-[var(--background-secondary)] border-b border-[var(--border)] px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link
                href={`/notes/${noteId}`}
                className="flex items-center text-sm text-[var(--primary)] hover:underline transition-colors"
              >
                <ArrowLeft className="w-4 h-4 mr-1" />
                Back to Note
              </Link>
              <div className="flex items-center space-x-3">
                <div className="p-1.5 bg-[var(--primary)]/10 rounded-md">
                  <BarChart3 className="w-5 h-5 text-[var(--primary)]" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold text-[var(--foreground)]">Learning Analytics</h1>
                  {statisticsData && (
                    <p className="text-xs text-[var(--foreground-secondary)]">{statisticsData.noteTitle}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => window.location.reload()}
                className="flex items-center space-x-1.5 px-2.5 py-1.5 text-xs bg-[var(--card)] border border-[var(--border)] rounded-md hover:bg-[var(--accent)] transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
              <button className="flex items-center space-x-1.5 px-2.5 py-1.5 text-xs bg-[var(--primary)] text-white rounded-md hover:bg-[var(--primary-hover)] transition-colors">
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-[var(--primary)]"></div>
              <p className="mt-6 text-lg text-[var(--foreground-secondary)]">Analyzing learning data...</p>
              <p className="mt-2 text-sm text-[var(--foreground-secondary)]">This may take a moment</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-full mb-6">
                <XCircle className="w-12 h-12 text-red-500" />
              </div>
              <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Failed to Load Statistics</h3>
              <p className="text-red-600 mb-6 text-center max-w-md">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="flex items-center space-x-2 px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Try Again</span>
              </button>
            </div>
          ) : statisticsData ? (
            <div className="space-y-4">
              {/* Key Metrics Overview */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 border border-blue-200 dark:border-blue-800">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-blue-600 dark:text-blue-400">Total Atoms</p>
                        <p className="text-2xl font-bold text-blue-900 dark:text-blue-100 mt-0.5">{statisticsData.totalAtoms}</p>
                        <p className="text-xs text-blue-600 dark:text-blue-400 mt-0.5">Learning units</p>
                      </div>
                      <div className="p-2 bg-blue-500 rounded-full">
                        <Brain className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 border border-green-200 dark:border-green-800">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-green-600 dark:text-green-400">Success Rate</p>
                        <p className="text-2xl font-bold text-green-900 dark:text-green-100 mt-0.5">{calculateSuccessRate()}%</p>
                        <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">{statisticsData.completedAtoms} completed</p>
                      </div>
                      <div className="p-2 bg-green-500 rounded-full">
                        <CheckCircle className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20 border border-purple-200 dark:border-purple-800">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-purple-600 dark:text-purple-400">Average Score</p>
                        <p className="text-2xl font-bold text-purple-900 dark:text-purple-100 mt-0.5">{statisticsData.averageScore.toFixed(1)}%</p>
                        <p className="text-xs text-purple-600 dark:text-purple-400 mt-0.5">Performance</p>
                      </div>
                      <div className="p-2 bg-purple-500 rounded-full">
                        <Target className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-900/20 dark:to-orange-800/20 border border-orange-200 dark:border-orange-800">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-orange-600 dark:text-orange-400">Avg Attempts</p>
                        <p className="text-2xl font-bold text-orange-900 dark:text-orange-100 mt-0.5">{getAverageAttempts()}</p>
                        <p className="text-xs text-orange-600 dark:text-orange-400 mt-0.5">Per atom</p>
                      </div>
                      <div className="p-2 bg-orange-500 rounded-full">
                        <Zap className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Charts and Analytics */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Progress Visualization */}
                <Card className="bg-[var(--card)] border border-[var(--border)]">
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center space-x-2 text-sm">
                      <PieChart className="w-4 h-4 text-[var(--primary)]" />
                      <span>Learning Progress</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col items-center pt-2">
                    <ProgressChart data={statisticsData} />
                    <div className="grid grid-cols-3 gap-2 mt-2 w-full">
                      <div className="text-center">
                        <div className="flex items-center justify-center space-x-1 mb-1">
                          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                          <span className="text-xs font-medium">Completed</span>
                        </div>
                        <p className="text-sm font-bold text-green-600">{statisticsData.completedAtoms}</p>
                      </div>
                      <div className="text-center">
                        <div className="flex items-center justify-center space-x-1 mb-1">
                          <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                          <span className="text-xs font-medium">Failed</span>
                        </div>
                        <p className="text-sm font-bold text-red-600">{statisticsData.failedAtoms}</p>
                      </div>
                      <div className="text-center">
                        <div className="flex items-center justify-center space-x-1 mb-1">
                          <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
                          <span className="text-xs font-medium">Pending</span>
                        </div>
                        <p className="text-sm font-bold text-gray-600">{statisticsData.notReviewedAtoms}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Score Distribution */}
                <Card className="bg-[var(--card)] border border-[var(--border)]">
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center space-x-2 text-sm">
                      <LineChart className="w-4 h-4 text-[var(--primary)]" />
                      <span>Score Distribution</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col items-center pt-2">
                    <ScoreDistributionChart atoms={statisticsData.atoms} />
                    <div className="mt-2 text-center">
                      <p className="text-xs text-[var(--foreground-secondary)]">
                        Distribution of all review scores across all levels
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Performance Insights */}
              <Card className="bg-[var(--card)] border border-[var(--border)]">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center space-x-2 text-sm">
                    <TrendingUp className="w-4 h-4 text-[var(--primary)]" />
                    <span>Performance Insights</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-2">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="text-center p-3 bg-[var(--accent)] rounded-md">
                      <div className="text-lg font-bold text-[var(--primary)] mb-1">{calculateProgress()}%</div>
                      <div className="text-xs text-[var(--foreground-secondary)]">Overall Progress</div>
                      <div className="w-full bg-[var(--border)] rounded-full h-1.5 mt-1.5">
                        <div
                          className="bg-gradient-to-r from-green-500 to-[var(--primary)] h-1.5 rounded-full transition-all duration-300"
                          style={{ width: `${calculateProgress()}%` }}
                        ></div>
                      </div>
                    </div>
                    <div className="text-center p-3 bg-[var(--accent)] rounded-md">
                      <div className="text-lg font-bold text-green-600 mb-1">{statisticsData.reviewedAtoms}</div>
                      <div className="text-xs text-[var(--foreground-secondary)]">Atoms Reviewed</div>
                      <div className="text-xs text-[var(--foreground-secondary)] mt-0.5">
                        {statisticsData.notReviewedAtoms} remaining
                      </div>
                    </div>
                    <div className="text-center p-3 bg-[var(--accent)] rounded-md">
                      <div className="text-lg font-bold text-[var(--primary)] mb-1">{statisticsData.averageScore.toFixed(1)}%</div>
                      <div className="text-xs text-[var(--foreground-secondary)]">Average Score</div>
                      <div className="text-xs text-[var(--foreground-secondary)] mt-0.5">
                        Across all levels
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Detailed Atom Analysis */}
              <Card className="bg-[var(--card)] border border-[var(--border)]">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center space-x-2 text-sm">
                      <Users className="w-4 h-4 text-[var(--primary)]" />
                      <span>Detailed Atom Analysis</span>
                    </CardTitle>
                    <div className="flex items-center space-x-3">
                      <div className="flex items-center space-x-2">
                        <Filter className="w-3.5 h-3.5 text-[var(--foreground-secondary)]" />
                        <select
                          value={selectedFilter}
                          onChange={(e) => setSelectedFilter(e.target.value as any)}
                          className="text-xs bg-[var(--background)] border border-[var(--border)] rounded px-2 py-1"
                        >
                          <option value="all">All Status</option>
                          <option value="completed">Completed</option>
                          <option value="failed">Failed</option>
                          <option value="in_progress">In Progress</option>
                        </select>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs text-[var(--foreground-secondary)]">Sort:</span>
                        <select
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as any)}
                          className="text-xs bg-[var(--background)] border border-[var(--border)] rounded px-2 py-1"
                        >
                          <option value="title">Title</option>
                          <option value="level">Level</option>
                          <option value="attempts">Attempts</option>
                          <option value="score">Score</option>
                        </select>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs text-[var(--foreground-secondary)]">Show:</span>
                        <select
                          value={itemsPerPage}
                          onChange={(e) => handleItemsPerPageChange(Number(e.target.value))}
                          className="text-xs bg-[var(--background)] border border-[var(--border)] rounded px-2 py-1"
                        >
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-3">
                  {(() => {
                    const paginatedData = getPaginatedAtoms();
                    return (
                      <>
                        <div className="overflow-x-auto">
                          <table className="w-full">
                            <thead>
                              <tr className="border-b border-[var(--border)]">
                                <th className="text-left py-2 px-3 text-xs font-semibold text-[var(--foreground)]">Atom</th>
                                <th className="text-left py-2 px-3 text-xs font-semibold text-[var(--foreground)]">Status</th>
                                <th className="text-left py-2 px-3 text-xs font-semibold text-[var(--foreground)]">Level</th>
                                <th className="text-left py-2 px-3 text-xs font-semibold text-[var(--foreground)]">Attempts</th>
                                <th className="text-left py-2 px-3 text-xs font-semibold text-[var(--foreground)]">Scores</th>
                                <th className="text-left py-2 px-3 text-xs font-semibold text-[var(--foreground)]">Performance</th>
                                <th className="text-left py-2 px-3 text-xs font-semibold text-[var(--foreground)]">Last Review</th>
                              </tr>
                            </thead>
                            <tbody>
                              {paginatedData.atoms.map((atom) => {
                                const allScores = [...atom.scores.level1, ...atom.scores.level2, ...atom.scores.level3];
                                const avgScore = allScores.length > 0 ? allScores.reduce((sum, score) => sum + score, 0) / allScores.length : 0;

                                return (
                                  <tr key={atom.atomId} className="border-b border-[var(--border)] hover:bg-[var(--accent)] transition-colors">
                                    <td className="py-3 px-3">
                                      <div>
                                        <h4 className="text-sm font-medium text-[var(--foreground)] mb-1">{atom.title}</h4>
                                        <p className="text-xs text-[var(--foreground-secondary)] line-clamp-2 max-w-xs">
                                          {atom.content}
                                        </p>
                                      </div>
                                    </td>
                                    <td className="py-3 px-3">
                                      <div className={`flex items-center space-x-1 ${getStatusColor(atom.reviewStatus)}`}>
                                        {getStatusIcon(atom.reviewStatus)}
                                        <span className="text-xs capitalize font-medium">
                                          {atom.reviewStatus.replace('_', ' ')}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-3">
                                      <div className="flex items-center space-x-1">
                                        <span className="text-xs font-medium">L{atom.currentLevel}</span>
                                        <span className="text-xs text-[var(--foreground-secondary)]">
                                          → L{atom.nextReviewLevel}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-3">
                                      <div className="text-xs">
                                        <span className="font-medium text-green-600">{atom.successfulAttempts}</span>
                                        <span className="text-[var(--foreground-secondary)]">/{atom.totalAttempts}</span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-3">
                                      <div className="space-y-1">
                                        {avgScore > 0 && (
                                          <div className="text-xs font-medium text-[var(--primary)]">
                                            Avg: {avgScore.toFixed(1)}%
                                          </div>
                                        )}
                                        <div className="flex space-x-1 text-xs">
                                          {atom.scores.level1.length > 0 && (
                                            <span className="bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 px-1.5 py-0.5 rounded text-xs">
                                              L1: {atom.scores.level1.slice(-1)[0]}%
                                            </span>
                                          )}
                                          {atom.scores.level2.length > 0 && (
                                            <span className="bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 px-1.5 py-0.5 rounded text-xs">
                                              L2: {atom.scores.level2.slice(-1)[0]}%
                                            </span>
                                          )}
                                          {atom.scores.level3.length > 0 && (
                                            <span className="bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200 px-1.5 py-0.5 rounded text-xs">
                                              L3: {atom.scores.level3.slice(-1)[0]}%
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-3 px-3">
                                      <div className="space-y-1">
                                        {atom.performance && (
                                          <>
                                            <div className="text-xs font-medium text-[var(--primary)]">
                                              Accuracy: {atom.performance.accuracyRate.toFixed(1)}%
                                            </div>
                                            <div className="text-xs text-[var(--foreground-secondary)]">
                                              Avg Time: {(atom.performance.averageResponseTime / 1000).toFixed(1)}s
                                            </div>
                                            {atom.performance.longestStreak > 0 && (
                                              <div className="text-xs text-green-600">
                                                Streak: {atom.performance.longestStreak}
                                              </div>
                                            )}
                                          </>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-3 px-3">
                                      <div className="text-xs text-[var(--foreground-secondary)]">
                                        {atom.lastReviewDate ? formatDate(atom.lastReviewDate) : 'Never'}
                                      </div>
                                      {atom.failureDetails && (
                                        <div className="mt-1 text-xs text-red-600 dark:text-red-400">
                                          Failed at L{atom.failureDetails.level}
                                        </div>
                                      )}
                                      {atom.performance && atom.performance.totalReviewSessions > 0 && (
                                        <div className="mt-1 text-xs text-[var(--foreground-secondary)]">
                                          {atom.performance.totalReviewSessions} sessions
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* Pagination Controls */}
                        {paginatedData.totalPages > 1 && (
                          <div className="flex items-center justify-between mt-4 pt-3 border-t border-[var(--border)]">
                            {/* Pagination Info */}
                            <div className="text-xs text-[var(--foreground-secondary)]">
                              Showing {paginatedData.startIndex + 1}-{paginatedData.endIndex} of {paginatedData.totalItems} atoms
                            </div>
                            {/* Pagination Controls */}
                            <div className="flex items-center space-x-1">
                              {/* Previous Button */}
                              <button
                                onClick={() => handlePageChange(currentPage - 1)}
                                disabled={currentPage === 1}
                                className={`p-1.5 rounded-md border border-[var(--border)] transition-colors ${
                                  currentPage === 1
                                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                    : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                                }`}
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              {/* Page Numbers */}
                              {(() => {
                                const pages = [];
                                const maxVisiblePages = 3;
                                if (paginatedData.totalPages <= maxVisiblePages) {
                                  for (let i = 1; i <= paginatedData.totalPages; i++) pages.push(i);
                                } else {
                                  if (currentPage <= 2) {
                                    pages.push(1, 2, 3);
                                  } else if (currentPage >= paginatedData.totalPages - 1) {
                                    pages.push(paginatedData.totalPages - 2, paginatedData.totalPages - 1, paginatedData.totalPages);
                                  } else {
                                    pages.push(currentPage - 1, currentPage, currentPage + 1);
                                  }
                                }
                                return pages.map((pageNum) => (
                                  <button
                                    key={pageNum}
                                    onClick={() => handlePageChange(pageNum)}
                                    className={`px-2.5 py-1 text-xs rounded-md border border-[var(--border)] transition-colors ${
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
                                disabled={currentPage === paginatedData.totalPages}
                                className={`p-1.5 rounded-md border border-[var(--border)] transition-colors ${
                                  currentPage === paginatedData.totalPages
                                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                    : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]'
                                }`}
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}

                        {paginatedData.totalItems === 0 && (
                          <div className="text-center py-8">
                            <p className="text-xs text-[var(--foreground-secondary)]">No atoms match the current filter.</p>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </CardContent>
              </Card>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
