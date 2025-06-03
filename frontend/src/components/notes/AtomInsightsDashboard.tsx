"use client";

import { useState, useEffect } from 'react';
import { 
  BarChart3, Brain, Target, Star, 
  Network, Award, Activity,
  Download, RefreshCw
} from 'lucide-react';

interface Atom {
  id: string;
  content: string;
  importance: number;
  difficulty: number;
  tags?: string[];
  createdAt?: Date;
  lastReviewed?: Date;
  reviewCount?: number;
}

interface Link {
  source: string;
  target: string;
  strength: number;
  type: 'new-old' | 'new-new';
}

interface AtomInsightsDashboardProps {
  atoms: Atom[];
  links: Link[];
  className?: string;
}

interface InsightMetric {
  label: string;
  value: string | number;
  change?: number;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  color: string;
}

interface LearningPattern {
  day: string;
  atomsCreated: number;
  atomsReviewed: number;
  avgImportance: number;
}

export default function AtomInsightsDashboard({
  atoms,
  links,
  className = ""
}: AtomInsightsDashboardProps) {
  const [timeRange, setTimeRange] = useState<'week' | 'month' | 'all'>('week');
  const [insights, setInsights] = useState<InsightMetric[]>([]);
  const [learningPatterns, setLearningPatterns] = useState<LearningPattern[]>([]);
  const [topTags, setTopTags] = useState<{tag: string; count: number; avgImportance: number}[]>([]);

  useEffect(() => {
    // Calculate insights
    const totalAtoms = atoms.length;
    const avgImportance = atoms.length > 0 
      ? (atoms.reduce((sum, atom) => sum + atom.importance, 0) / atoms.length).toFixed(1)
      : 0;
    const avgDifficulty = atoms.length > 0 
      ? (atoms.reduce((sum, atom) => sum + atom.difficulty, 0) / atoms.length).toFixed(1)
      : 0;
    const totalConnections = links.length;
    const connectivityRatio = totalAtoms > 0 ? (totalConnections / totalAtoms).toFixed(1) : 0;
    
    // High importance atoms (4-5 stars)
    const highImportanceAtoms = atoms.filter(atom => atom.importance >= 4).length;
    const highImportancePercentage = totalAtoms > 0 
      ? Math.round((highImportanceAtoms / totalAtoms) * 100)
      : 0;

    // Most connected atoms
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const atomConnections = atoms.map(atom => ({
      ...atom,
      connections: links.filter(link => link.source === atom.id || link.target === atom.id).length
    }));
    // Commenting out unused variable
    // const mostConnected = atomConnections.sort((a, b) => b.connections - a.connections)[0];

    setInsights([
      {
        label: 'Total Atoms',
        value: totalAtoms,
        change: 12, // Mock change percentage
        icon: Brain,
        color: 'text-blue-600'
      },
      {
        label: 'Avg Importance',
        value: avgImportance,
        change: 5,
        icon: Star,
        color: 'text-yellow-600'
      },
      {
        label: 'Avg Difficulty',
        value: avgDifficulty,
        change: -3,
        icon: Target,
        color: 'text-red-600'
      },
      {
        label: 'Connections',
        value: totalConnections,
        change: 8,
        icon: Network,
        color: 'text-purple-600'
      },
      {
        label: 'Connectivity',
        value: `${connectivityRatio}/atom`,
        change: 15,
        icon: Activity,
        color: 'text-green-600'
      },
      {
        label: 'High Priority',
        value: `${highImportancePercentage}%`,
        change: 7,
        icon: Award,
        color: 'text-orange-600'
      }
    ]);

    // Generate learning patterns (mock data for demo)
    const patterns: LearningPattern[] = [];
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    days.forEach(day => {
      patterns.push({
        day,
        atomsCreated: Math.floor(Math.random() * 10) + 1,
        atomsReviewed: Math.floor(Math.random() * 15) + 5,
        avgImportance: Math.random() * 2 + 3 // 3-5 range
      });
    });
    setLearningPatterns(patterns);

    // Calculate top tags
    const tagCounts: Record<string, {count: number; totalImportance: number}> = {};
    atoms.forEach(atom => {
      atom.tags?.forEach(tag => {
        if (!tagCounts[tag]) {
          tagCounts[tag] = { count: 0, totalImportance: 0 };
        }
        tagCounts[tag].count++;
        tagCounts[tag].totalImportance += atom.importance;
      });
    });

    const topTagsData = Object.entries(tagCounts)
      .map(([tag, data]) => ({
        tag,
        count: data.count,
        avgImportance: data.totalImportance / data.count
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    setTopTags(topTagsData);
  }, [atoms, links, timeRange]);

  const getChangeColor = (change?: number) => {
    if (!change) return 'text-gray-500';
    return change > 0 ? 'text-green-600' : 'text-red-600';
  };

  const getChangeIcon = (change?: number) => {
    if (!change) return null;
    return change > 0 ? '↗' : '↘';
  };

  return (
    <div className={`bg-white border border-gray-200 rounded-lg shadow-sm ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-800">Learning Insights</h3>
          </div>
          
          <div className="flex items-center space-x-2">
            {/* Time Range Selector */}
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as 'week' | 'month' | 'all')}
              className="text-sm border border-gray-300 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="all">All Time</option>
            </select>
            
            <button className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md">
              <RefreshCw className="w-4 h-4" />
            </button>
            
            <button className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md">
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-6">
        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {insights.map((insight, index) => (
            <div key={index} className="p-3 bg-gray-50 rounded-lg border border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <insight.icon className={`w-5 h-5 ${insight.color}`} />
                {insight.change && (
                  <span className={`text-xs font-medium ${getChangeColor(insight.change)}`}>
                    {getChangeIcon(insight.change)} {Math.abs(insight.change)}%
                  </span>
                )}
              </div>
              <div className="text-2xl font-bold text-gray-800">{insight.value}</div>
              <div className="text-sm text-gray-600">{insight.label}</div>
            </div>
          ))}
        </div>

        {/* Learning Patterns Chart */}
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-3">Weekly Learning Pattern</h4>
          <div className="space-y-2">
            {learningPatterns.map((pattern, index) => (
              <div key={index} className="flex items-center space-x-3">
                <div className="w-8 text-xs text-gray-600 font-medium">{pattern.day}</div>
                <div className="flex-1 flex items-center space-x-2">
                  {/* Atoms Created Bar */}
                  <div className="flex-1 bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-500 h-2 rounded-full"
                      style={{ width: `${(pattern.atomsCreated / 10) * 100}%` }}
                    />
                  </div>
                  <div className="text-xs text-gray-600 w-8">{pattern.atomsCreated}</div>
                  
                  {/* Atoms Reviewed Bar */}
                  <div className="flex-1 bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-green-500 h-2 rounded-full"
                      style={{ width: `${(pattern.atomsReviewed / 20) * 100}%` }}
                    />
                  </div>
                  <div className="text-xs text-gray-600 w-8">{pattern.atomsReviewed}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center space-x-4 mt-3 text-xs text-gray-600">
            <div className="flex items-center space-x-1">
              <div className="w-3 h-2 bg-blue-500 rounded"></div>
              <span>Created</span>
            </div>
            <div className="flex items-center space-x-1">
              <div className="w-3 h-2 bg-green-500 rounded"></div>
              <span>Reviewed</span>
            </div>
          </div>
        </div>

        {/* Top Tags */}
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-3">Most Used Tags</h4>
          <div className="space-y-2">
            {topTags.map((tagData, index) => (
              <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-md">
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">
                    {index + 1}
                  </div>
                  <span className="text-sm font-medium text-gray-800">{tagData.tag}</span>
                </div>
                <div className="flex items-center space-x-3 text-xs text-gray-600">
                  <span>{tagData.count} atoms</span>
                  <div className="flex items-center space-x-1">
                    <Star className="w-3 h-3 text-yellow-500" />
                    <span>{tagData.avgImportance.toFixed(1)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Insights */}
        <div className="p-3 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-200">
          <h4 className="text-sm font-medium text-blue-800 mb-2">💡 Quick Insights</h4>
          <div className="space-y-1 text-sm text-blue-700">
            <p>• You&apos;re most productive on {learningPatterns.sort((a, b) => b.atomsCreated - a.atomsCreated)[0]?.day}s</p>
            <p>• {Math.round((atoms.filter(a => a.importance >= 4).length / atoms.length) * 100)}% of your atoms are high priority</p>
            <p>• Average {(links.length / Math.max(atoms.length, 1)).toFixed(1)} connections per atom</p>
          </div>
        </div>
      </div>
    </div>
  );
}
