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
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { noteService, AtomStatisticsResponse } from "@/services/noteService";
import { getCurrentUserId } from "@/utils/auth";
import * as d3 from "d3";

// Performance Timeline Chart Component
interface PerformanceTimelineProps {
  attempts: any[];
}

const PerformanceTimelineChart = ({ attempts }: PerformanceTimelineProps) => {
  const chartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!chartRef.current || !attempts.length) return;

    const svg = d3.select(chartRef.current);
    svg.selectAll("*").remove();

    const margin = { top: 20, right: 20, bottom: 40, left: 40 };
    const width = 400 - margin.left - margin.right;
    const height = 200 - margin.bottom - margin.top;

    const g = svg
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    // Process data
    const timelineData = attempts.map((attempt, index) => ({
      index,
      score: attempt.score,
      isCorrect: attempt.isCorrect,
      date: new Date(attempt.timestamp),
      level: attempt.level,
    }));

    const xScale = d3.scaleLinear().domain([0, timelineData.length - 1]).range([0, width]);
    const yScale = d3.scaleLinear().domain([0, 100]).range([height, 0]);

    // Add line
    const line = d3.line<any>()
      .x(d => xScale(d.index))
      .y(d => yScale(d.score))
      .curve(d3.curveCardinal);

    g.append("path")
      .datum(timelineData)
      .attr("fill", "none")
      .attr("stroke", "#3b82f6")
      .attr("stroke-width", 2)
      .attr("d", line);

    // Add points
    g.selectAll(".dot")
      .data(timelineData)
      .enter()
      .append("circle")
      .attr("class", "dot")
      .attr("cx", d => xScale(d.index))
      .attr("cy", d => yScale(d.score))
      .attr("r", 4)
      .attr("fill", d => d.isCorrect ? "#10b981" : "#ef4444")
      .attr("stroke", "white")
      .attr("stroke-width", 2);

    // Add axes
    g.append("g")
      .attr("transform", `translate(0, ${height})`)
      .call(d3.axisBottom(xScale).tickFormat(d => `#${d + 1}`))
      .style("font-size", "10px");

    g.append("g")
      .call(d3.axisLeft(yScale).tickFormat(d => d + "%"))
      .style("font-size", "10px");

  }, [attempts]);

  return <svg ref={chartRef} className="drop-shadow-sm"></svg>;
};

export default function AtomDetailPage() {
  const params = useParams();
  const router = useRouter();
  const noteId = params.noteId as string;
  const atomId = params.atomId as string;

  const [atomData, setAtomData] = useState<AtomStatisticsResponse | null>(null);
  const [allAtoms, setAllAtoms] = useState<AtomStatisticsResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAtomData = async () => {
      try {
        setIsLoading(true);
        const userId = getCurrentUserId();
        if (!userId) {
          setError("User not authenticated");
          return;
        }

        // Fetch note statistics to get all atoms
        const noteStats = await noteService.getNoteStatistics(noteId, userId);
        setAllAtoms(noteStats.atoms);

        // Find the specific atom
        const atom = noteStats.atoms.find(a => a.atomId === atomId);
        if (!atom) {
          setError("Atom not found");
          return;
        }

        setAtomData(atom);
      } catch (err) {
        console.error("Error fetching atom data:", err);
        setError("Failed to load atom data");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAtomData();
  }, [noteId, atomId]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-700 bg-green-100 border-green-300';
      case 'failed': return 'text-red-700 bg-red-100 border-red-300';
      default: return 'text-gray-600 bg-gray-100 border-gray-300';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-5 h-5" />;
      case 'failed': return <XCircle className="w-5 h-5" />;
      default: return <div className="w-5 h-5 rounded-full border-2 border-gray-400" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed': return 'Mastered';
      case 'failed': return 'Failed';
      case 'not_started': return 'Not Started';
      default: return status.replace('_', ' ');
    }
  };

  const getCurrentAtomIndex = () => {
    return allAtoms.findIndex(atom => atom.atomId === atomId);
  };

  const navigateToAtom = (direction: 'prev' | 'next') => {
    const currentIndex = getCurrentAtomIndex();
    let newIndex;
    
    if (direction === 'prev') {
      newIndex = currentIndex > 0 ? currentIndex - 1 : allAtoms.length - 1;
    } else {
      newIndex = currentIndex < allAtoms.length - 1 ? currentIndex + 1 : 0;
    }
    
    const newAtomId = allAtoms[newIndex].atomId;
    router.push(`/notes/${noteId}/atoms/${newAtomId}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading atom details...</p>
        </div>
      </div>
    );
  }

  if (error || !atomData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Atom</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <Link
            href={`/notes/${noteId}/statistics`}
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Statistics
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            {/* Left: Back button and title */}
            <div className="flex items-center space-x-4">
              <Link
                href={`/notes/${noteId}/statistics`}
                className="flex items-center justify-center w-10 h-10 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </Link>
              
              <div>
                <h1 className="text-xl font-bold text-gray-900">{atomData.title}</h1>
                <div className="flex items-center space-x-3 mt-1">
                  <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-full text-sm font-medium border ${getStatusColor(atomData.reviewStatus)}`}>
                    {getStatusIcon(atomData.reviewStatus)}
                    <span>{getStatusText(atomData.reviewStatus)}</span>
                  </div>
                  <span className="text-sm text-gray-500">Level {atomData.currentLevel}</span>
                </div>
              </div>
            </div>

            {/* Right: Navigation */}
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-500">
                {getCurrentAtomIndex() + 1} of {allAtoms.length}
              </span>
              <button
                onClick={() => navigateToAtom('prev')}
                className="flex items-center justify-center w-8 h-8 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-gray-600" />
              </button>
              <button
                onClick={() => navigateToAtom('next')}
                className="flex items-center justify-center w-8 h-8 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <ChevronRight className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Content and Performance */}
          <div className="lg:col-span-2 space-y-6">
            {/* Atom Content */}
            <Card>
              <CardHeader>
                <CardTitle>Content</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="bg-gray-50 rounded-lg p-4 text-gray-700 leading-relaxed">
                  {atomData.content}
                </div>
              </CardContent>
            </Card>

            {/* Level Questions and Performance */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5" />
                  <span>Level Performance</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {[1, 2, 3].map(level => {
                    const scores = atomData.scores[`level${level}` as keyof typeof atomData.scores];
                    const hasScores = scores && scores.length > 0;
                    const avgScore = hasScores ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0;

                    return (
                      <div key={level} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center space-x-3">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white font-semibold ${
                              level === 1 ? 'bg-blue-500' : level === 2 ? 'bg-green-500' : 'bg-purple-500'
                            }`}>
                              {level}
                            </div>
                            <div>
                              <h4 className="font-medium text-gray-900">Level {level}</h4>
                              <p className="text-sm text-gray-500">
                                {hasScores ? `${scores.length} attempt${scores.length > 1 ? 's' : ''}` : 'Not attempted'}
                              </p>
                            </div>
                          </div>
                          {hasScores && (
                            <div className="text-right">
                              <div className="text-lg font-bold text-gray-900">{avgScore.toFixed(1)}%</div>
                              <div className="text-sm text-gray-500">Average</div>
                            </div>
                          )}
                        </div>

                        {hasScores ? (
                          <div className="space-y-3">
                            {/* Score badges */}
                            <div className="flex flex-wrap gap-2">
                              {scores.map((score, index) => (
                                <span
                                  key={index}
                                  className={`px-3 py-1 rounded-full text-sm font-medium ${
                                    score >= 80 ? 'bg-green-100 text-green-800' :
                                    score >= 60 ? 'bg-yellow-100 text-yellow-800' :
                                    'bg-red-100 text-red-800'
                                  }`}
                                >
                                  #{index + 1}: {score}%
                                </span>
                              ))}
                            </div>

                            {/* Progress bar */}
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className={`h-2 rounded-full ${
                                  avgScore >= 80 ? 'bg-green-500' :
                                  avgScore >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                                }`}
                                style={{ width: `${avgScore}%` }}
                              ></div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-center py-8 text-gray-500">
                            <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">No attempts yet</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Detailed Attempts History */}
            {atomData.detailedAttempts && atomData.detailedAttempts.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Activity className="w-5 h-5" />
                    <span>Attempt History</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {atomData.detailedAttempts.slice().reverse().map((attempt, index) => (
                      <div key={attempt.attemptId} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                        <div className="flex items-center space-x-4">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-semibold ${
                            attempt.level === 1 ? 'bg-blue-500' : attempt.level === 2 ? 'bg-green-500' : 'bg-purple-500'
                          }`}>
                            {attempt.level}
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                attempt.isCorrect ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                              }`}>
                                {attempt.isCorrect ? 'Correct' : 'Incorrect'}
                              </span>
                              <span className="text-sm font-medium text-gray-900">{attempt.score}%</span>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              {new Date(attempt.timestamp).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <div className="text-sm text-gray-500">
                          Attempt #{atomData.detailedAttempts.length - index}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column: Summary and Analytics */}
          <div className="space-y-6">
            {/* Performance Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Target className="w-5 h-5" />
                  <span>Performance Summary</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-blue-50 rounded-lg p-3 text-center">
                      <div className="text-sm text-blue-600 font-medium">Current Level</div>
                      <div className="text-2xl font-bold text-blue-700">L{atomData.currentLevel}</div>
                    </div>
                    <div className="bg-green-50 rounded-lg p-3 text-center">
                      <div className="text-sm text-green-600 font-medium">Success Rate</div>
                      <div className="text-2xl font-bold text-green-700">
                        {atomData.performance ? `${atomData.performance.accuracyRate.toFixed(1)}%` : 'N/A'}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-purple-50 rounded-lg p-3 text-center">
                      <div className="text-sm text-purple-600 font-medium">Attempts</div>
                      <div className="text-2xl font-bold text-purple-700">
                        {atomData.successfulAttempts}/{atomData.totalAttempts}
                      </div>
                    </div>
                    <div className="bg-orange-50 rounded-lg p-3 text-center">
                      <div className="text-sm text-orange-600 font-medium">Next Level</div>
                      <div className="text-2xl font-bold text-orange-700">L{atomData.nextReviewLevel}</div>
                    </div>
                  </div>

                  {atomData.performance && (
                    <div className="pt-4 border-t">
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Total Sessions</span>
                          <span className="font-medium">{atomData.performance.totalReviewSessions}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Avg Response Time</span>
                          <span className="font-medium">{(atomData.performance.averageResponseTime / 1000).toFixed(1)}s</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Best Streak</span>
                          <span className="font-medium">{atomData.performance.longestStreak}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Performance Timeline */}
            {atomData.detailedAttempts && atomData.detailedAttempts.length > 1 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <TrendingUp className="w-5 h-5" />
                    <span>Performance Timeline</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex justify-center">
                  <PerformanceTimelineChart attempts={atomData.detailedAttempts} />
                </CardContent>
              </Card>
            )}

            {/* Last Review Info */}
            {atomData.lastReviewDate && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Calendar className="w-5 h-5" />
                    <span>Last Review</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-center">
                    <div className="text-lg font-semibold text-gray-900">
                      {new Date(atomData.lastReviewDate).toLocaleDateString()}
                    </div>
                    <div className="text-sm text-gray-500 mt-1">
                      {new Date(atomData.lastReviewDate).toLocaleTimeString()}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
