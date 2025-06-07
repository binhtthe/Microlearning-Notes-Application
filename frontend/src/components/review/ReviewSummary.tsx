"use client";

import { useState, useEffect } from 'react';
import { ExtractedAtom } from '../../types/atom';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { 
  Clock, 
  Target, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle, 
  Brain,
  Zap,
  Calendar
} from 'lucide-react';

interface ReviewSummaryProps {
  atoms: ExtractedAtom[];
  onStartReviewSession?: () => void;
  className?: string;
}

interface ReviewStats {
  totalDue: number;
  overdue: number;
  easy: number;
  medium: number;
  hard: number;
  averageMastery: number;
  estimatedTime: number;
}

export default function ReviewSummary({ 
  atoms, 
  onStartReviewSession, 
  className = "" 
}: ReviewSummaryProps) {
  const [stats, setStats] = useState<ReviewStats>({
    totalDue: 0,
    overdue: 0,
    easy: 0,
    medium: 0,
    hard: 0,
    averageMastery: 0,
    estimatedTime: 0
  });

  useEffect(() => {
    calculateStats();
  }, [atoms]);

  const calculateStats = () => {
    const now = new Date();
    
    const overdue = atoms.filter(atom => new Date(atom.nextReviewDate!) < now).length;
    
    // Categorize by difficulty
    const easy = atoms.filter(atom => (atom.difficultyScore || 0) < 0.4).length;
    const medium = atoms.filter(atom => {
      const diff = atom.difficultyScore || 0;
      return diff >= 0.4 && diff < 0.7;
    }).length;
    const hard = atoms.filter(atom => (atom.difficultyScore || 0) >= 0.7).length;
    
    // Calculate average mastery from ease factor
    const totalMastery = atoms.reduce((sum, atom) => {
      const mastery = Math.min(100, Math.round(((atom.easeFactor || 2.5) - 1.3) * 50));
      return sum + mastery;
    }, 0);
    const averageMastery = atoms.length > 0 ? Math.round(totalMastery / atoms.length) : 0;
    
    // Estimate time (2-5 minutes per atom based on difficulty)
    const estimatedTime = atoms.reduce((total, atom) => {
      const difficulty = atom.difficultyScore || 0.5;
      const timePerAtom = 2 + (difficulty * 3); // 2-5 minutes
      return total + timePerAtom;
    }, 0);

    setStats({
      totalDue: atoms.length,
      overdue,
      easy,
      medium,
      hard,
      averageMastery,
      estimatedTime: Math.round(estimatedTime)
    });
  };

  const formatTime = (minutes: number) => {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Target className="w-5 h-5 text-[var(--primary)]" />
          <span>Review Session Overview</span>
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Main Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-3 bg-[var(--accent)] rounded-lg">
            <div className="text-2xl font-bold text-[var(--foreground)]">
              {stats.totalDue}
            </div>
            <div className="text-sm text-[var(--muted)]">Due Today</div>
          </div>
          
          <div className="text-center p-3 bg-[var(--accent)] rounded-lg">
            <div className={`text-2xl font-bold ${stats.overdue > 0 ? 'text-[var(--error)]' : 'text-[var(--success)]'}`}>
              {stats.overdue}
            </div>
            <div className="text-sm text-[var(--muted)]">Overdue</div>
          </div>
          
          <div className="text-center p-3 bg-[var(--accent)] rounded-lg">
            <div className="text-2xl font-bold text-[var(--primary)]">
              {stats.averageMastery}%
            </div>
            <div className="text-sm text-[var(--muted)]">Avg Mastery</div>
          </div>
          
          <div className="text-center p-3 bg-[var(--accent)] rounded-lg">
            <div className="text-2xl font-bold text-[var(--foreground)]">
              {formatTime(stats.estimatedTime)}
            </div>
            <div className="text-sm text-[var(--muted)]">Est. Time</div>
          </div>
        </div>

        {/* Difficulty Breakdown */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-[var(--foreground)] flex items-center space-x-2">
            <Brain className="w-4 h-4" />
            <span>Difficulty Breakdown</span>
          </h4>
          
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-[var(--success)] rounded-full"></div>
                <span className="text-sm text-[var(--muted)]">Easy</span>
              </div>
              <span className="text-sm font-medium">{stats.easy}</span>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-[var(--warning)] rounded-full"></div>
                <span className="text-sm text-[var(--muted)]">Medium</span>
              </div>
              <span className="text-sm font-medium">{stats.medium}</span>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-[var(--error)] rounded-full"></div>
                <span className="text-sm text-[var(--muted)]">Hard</span>
              </div>
              <span className="text-sm font-medium">{stats.hard}</span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        {stats.totalDue > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[var(--muted)]">Session Progress</span>
              <span className="text-[var(--foreground)]">Ready to start</span>
            </div>
            <div className="w-full bg-[var(--accent)] rounded-full h-2">
              <div 
                className="bg-[var(--primary)] h-2 rounded-full transition-all duration-300"
                style={{ width: '0%' }}
              ></div>
            </div>
          </div>
        )}

        {/* Action Button */}
        {onStartReviewSession && stats.totalDue > 0 && (
          <Button
            onClick={onStartReviewSession}
            className={`
              w-full py-3 rounded-lg font-medium text-sm transition-all duration-200
              ${stats.overdue > 0 
                ? 'bg-[var(--error)] text-white hover:bg-[var(--error)]/90' 
                : 'bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]'
              }
              hover:shadow-md
            `}
          >
            {stats.overdue > 0 
              ? `Start Review Session (${stats.overdue} Overdue!)` 
              : 'Start Review Session'
            }
          </Button>
        )}

        {/* No atoms message */}
        {stats.totalDue === 0 && (
          <div className="text-center py-8">
            <CheckCircle className="w-12 h-12 text-[var(--success)] mx-auto mb-3" />
            <h3 className="text-lg font-medium text-[var(--foreground)] mb-2">
              All caught up!
            </h3>
            <p className="text-[var(--muted)] text-sm">
              No atoms are due for review today. Great job staying on top of your learning!
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
