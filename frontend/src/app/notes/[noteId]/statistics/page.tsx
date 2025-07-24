"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import {
  ArrowLeft,
  Brain,
  CheckCircle,
  XCircle,
  Clock,
  BarChart3,
  Target,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { noteService, NoteStatisticsResponse } from "@/services/noteService";

export default function NoteStatisticsPage() {
  const { noteId } = useParams();
  const [statisticsData, setStatisticsData] = useState<NoteStatisticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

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

  return (
    <div className="flex min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Sidebar */}
      <div
        className={`hidden lg:block transition-all duration-300 ${sidebarCollapsed ? 'w-8' : 'w-24'} border-r border-[var(--border)] bg-[var(--card)]`}
      >
        <Sidebar sidebarCollapsed={sidebarCollapsed} setSidebarCollapsed={setSidebarCollapsed} />
      </div>

      {/* Main Content */}
      <main className={`flex-1 bg-[var(--background-secondary)] transition-all duration-500 ${sidebarCollapsed ? 'ml-12' : 'ml-36'} pl-2 pr-4 sm:pr-6 lg:pr-8`}>
        {/* Header */}
        <header className="w-full bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10 px-2 sm:px-4 lg:px-6 py-1 pb-8">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-4">
              <Link
                href={`/notes/${noteId}`}
                className="flex items-center text-sm text-[var(--primary)] hover:underline"
              >
                <ArrowLeft className="w-4 h-4 mr-1 text-[var(--primary)]" />
                Back to Note
              </Link>
              <div className="flex items-center space-x-3">
                <BarChart3 className="w-6 h-6 text-[var(--primary)]" />
                <div>
                  <h1 className="text-xl font-semibold text-[var(--foreground)]">Review Statistics</h1>
                  {statisticsData && (
                    <p className="text-sm text-[var(--foreground-secondary)]">{statisticsData.noteTitle}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)]"></div>
              <p className="mt-4 text-[var(--foreground-secondary)]">Loading statistics...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-12">
              <XCircle className="w-12 h-12 text-red-500 mb-4" />
              <p className="text-red-600 mb-4">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-[var(--primary)] text-white rounded-md hover:bg-[var(--primary-hover)] transition-colors"
              >
                Retry
              </button>
            </div>
          ) : statisticsData ? (
            <div className="space-y-6">
              {/* Overview Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="bg-[var(--card)] border border-[var(--border)]">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-[var(--foreground-secondary)]">Total Atoms</p>
                        <p className="text-2xl font-semibold text-[var(--foreground)]">{statisticsData.totalAtoms}</p>
                      </div>
                      <Brain className="w-8 h-8 text-[var(--primary)]" />
                    </div>
                  </CardContent>
                </Card>
                
                <Card className="bg-[var(--card)] border border-[var(--border)]">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-[var(--foreground-secondary)]">Completed</p>
                        <p className="text-2xl font-semibold text-green-600">{statisticsData.completedAtoms}</p>
                      </div>
                      <CheckCircle className="w-8 h-8 text-green-600" />
                    </div>
                  </CardContent>
                </Card>
                
                <Card className="bg-[var(--card)] border border-[var(--border)]">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-[var(--foreground-secondary)]">Failed</p>
                        <p className="text-2xl font-semibold text-red-600">{statisticsData.failedAtoms}</p>
                      </div>
                      <XCircle className="w-8 h-8 text-red-600" />
                    </div>
                  </CardContent>
                </Card>
                
                <Card className="bg-[var(--card)] border border-[var(--border)]">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-[var(--foreground-secondary)]">Avg Score</p>
                        <p className="text-2xl font-semibold text-[var(--primary)]">{statisticsData.averageScore.toFixed(1)}%</p>
                      </div>
                      <Target className="w-8 h-8 text-[var(--primary)]" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Progress Section */}
              <Card className="bg-[var(--card)] border border-[var(--border)]">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <TrendingUp className="w-5 h-5 text-[var(--primary)]" />
                    <span>Overall Progress</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-[var(--foreground-secondary)]">Progress</span>
                    <span className="text-sm font-medium text-[var(--foreground)]">{calculateProgress()}%</span>
                  </div>
                  <div className="w-full bg-[var(--border)] rounded-full h-3 mb-4">
                    <div 
                      className="bg-gradient-to-r from-green-500 to-[var(--primary)] h-3 rounded-full transition-all duration-300"
                      style={{ width: `${calculateProgress()}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between text-sm text-[var(--foreground-secondary)]">
                    <span>{statisticsData.reviewedAtoms} reviewed</span>
                    <span>{statisticsData.notReviewedAtoms} remaining</span>
                  </div>
                </CardContent>
              </Card>

              {/* Individual Atom Details */}
              <Card className="bg-[var(--card)] border border-[var(--border)]">
                <CardHeader>
                  <CardTitle>Individual Atom Details</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {statisticsData.atoms.map((atom) => (
                      <div key={atom.atomId} className="bg-[var(--accent)] p-4 rounded-lg border border-[var(--border)]">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-2">
                              <h4 className="font-medium text-[var(--foreground)]">{atom.title}</h4>
                              <div className={`flex items-center space-x-1 ${getStatusColor(atom.reviewStatus)}`}>
                                {getStatusIcon(atom.reviewStatus)}
                                <span className="text-sm capitalize">{atom.reviewStatus.replace('_', ' ')}</span>
                              </div>
                            </div>
                            <p className="text-sm text-[var(--foreground-secondary)] mb-3 line-clamp-2">
                              {atom.content}
                            </p>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                              <div>
                                <span className="text-[var(--foreground-secondary)]">Current Level:</span>
                                <span className="ml-1 font-medium text-[var(--foreground)]">{atom.currentLevel}</span>
                              </div>
                              <div>
                                <span className="text-[var(--foreground-secondary)]">Next Level:</span>
                                <span className="ml-1 font-medium text-[var(--foreground)]">{atom.nextReviewLevel}</span>
                              </div>
                              <div>
                                <span className="text-[var(--foreground-secondary)]">Attempts:</span>
                                <span className="ml-1 font-medium text-[var(--foreground)]">{atom.successfulAttempts}/{atom.totalAttempts}</span>
                              </div>
                              {atom.lastReviewDate && (
                                <div>
                                  <span className="text-[var(--foreground-secondary)]">Last Review:</span>
                                  <span className="ml-1 font-medium text-[var(--foreground)]">{formatDate(atom.lastReviewDate)}</span>
                                </div>
                              )}
                            </div>
                            
                            {/* Score History */}
                            <div className="mt-3">
                              <div className="flex space-x-4 text-xs">
                                {atom.scores.level1.length > 0 && (
                                  <div>
                                    <span className="text-[var(--foreground-secondary)]">L1:</span>
                                    <span className="ml-1 text-[var(--foreground)]">{atom.scores.level1.join(', ')}</span>
                                  </div>
                                )}
                                {atom.scores.level2.length > 0 && (
                                  <div>
                                    <span className="text-[var(--foreground-secondary)]">L2:</span>
                                    <span className="ml-1 text-[var(--foreground)]">{atom.scores.level2.join(', ')}</span>
                                  </div>
                                )}
                                {atom.scores.level3.length > 0 && (
                                  <div>
                                    <span className="text-[var(--foreground-secondary)]">L3:</span>
                                    <span className="ml-1 text-[var(--foreground)]">{atom.scores.level3.join(', ')}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Failure Details */}
                            {atom.failureDetails && (
                              <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/20 rounded border-l-4 border-red-500">
                                <p className="text-sm text-red-600 dark:text-red-400">
                                  <strong>Failed at Level {atom.failureDetails.level}:</strong> {atom.failureDetails.reason}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
