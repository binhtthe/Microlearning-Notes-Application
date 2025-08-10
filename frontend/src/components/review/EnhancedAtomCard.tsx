import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Clock, TrendingUp, BarChart3, Brain, Star } from 'lucide-react';
import { ReviewAtom, AtomLevelStatistics } from '@/services/unifiedReviewService';
import { levelStatisticsService } from '@/services/levelStatisticsService';

interface EnhancedAtomCardProps {
  atom: ReviewAtom;
  onStartReview?: (atomId: string) => void;
  showReviewButton?: boolean;
  className?: string;
}

// Level Progress Indicator Component
function LevelProgressIndicator({ stats }: { stats: AtomLevelStatistics }) {
  const levels = [
    {
      level: 1,
      status: stats.level1Status,
      mastery: stats.level1Mastery,
      attempts: stats.level1AttemptCount,
      isUnlocked: true
    },
    {
      level: 2,
      status: stats.level2Status,
      mastery: stats.level2Mastery,
      attempts: 0, // Not tracked separately
      isUnlocked: stats.level3Unlocked || stats.level1Mastery >= 0.8
    },
    {
      level: 3,
      status: stats.level3Status,
      mastery: stats.level3Mastery,
      attempts: 0, // Not tracked separately
      isUnlocked: stats.level3Unlocked
    }
  ];

  return (
    <div className="flex items-center space-x-2">
      {levels.map((level) => (
        <div key={level.level} className="flex flex-col items-center">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
              level.status === 'completed'
                ? 'bg-green-100 border-green-500 text-green-700'
                : level.status === 'in_progress'
                ? 'bg-blue-100 border-blue-500 text-blue-700'
                : level.status === 'failed'
                ? 'bg-red-100 border-red-500 text-red-700'
                : level.isUnlocked
                ? 'bg-gray-100 border-gray-400 text-gray-600'
                : 'bg-gray-50 border-gray-300 text-gray-400'
            }`}
          >
            {level.status === 'completed' ? '✓' : level.level}
          </div>
          <div className="text-xs mt-1 text-center">
            <div className={`font-medium ${levelStatisticsService.getMasteryColor(level.mastery)}`}>
              {Math.round(level.mastery * 100)}%
            </div>
            {level.attempts > 0 && (
              <div className="text-gray-500">{level.attempts} tries</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// Mastery Progress Bar Component
function MasteryProgressBar({ stats }: { stats: AtomLevelStatistics }) {
  const overallMastery = (stats.level1Mastery + stats.level2Mastery + stats.level3Mastery) / 3;
  const percentage = Math.round(overallMastery * 100);

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs font-medium text-gray-700">Overall Mastery</span>
        <span className={`text-xs font-bold ${levelStatisticsService.getMasteryColor(overallMastery)}`}>
          {percentage}%
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all duration-300 ${
            percentage >= 90
              ? 'bg-green-500'
              : percentage >= 70
              ? 'bg-blue-500'
              : percentage >= 50
              ? 'bg-yellow-500'
              : percentage >= 30
              ? 'bg-orange-500'
              : 'bg-red-500'
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

// Difficulty and Importance Indicators
function DifficultyIndicator({ score }: { score?: number }) {
  if (!score) return null;
  const level = Math.round(score * 5); // Convert 0-1 to 1-5
  const fillPercentage = (level / 5) * 100;

  return (
    <div className="flex items-center space-x-1">
      <div className="relative">
        <Brain size={14} className="text-gray-300" fill="none" stroke="currentColor" />
        <div
          className="absolute top-0 left-0 overflow-hidden"
          style={{ width: `${fillPercentage}%` }}
        >
          <Brain size={14} className="text-purple-600" fill="currentColor" />
        </div>
      </div>
      <span className="text-xs text-gray-600">{level}/5</span>
    </div>
  );
}

function ImportanceIndicator({ score }: { score?: number }) {
  if (!score) return null;
  const level = Math.round(score * 5); // Convert 0-1 to 1-5
  const fillPercentage = (level / 5) * 100;

  return (
    <div className="flex items-center space-x-1">
      <div className="relative">
        <Star size={14} className="text-gray-300" fill="none" stroke="currentColor" />
        <div
          className="absolute top-0 left-0 overflow-hidden"
          style={{ width: `${fillPercentage}%` }}
        >
          <Star size={14} className="text-yellow-500" fill="currentColor" />
        </div>
      </div>
      <span className="text-xs text-gray-600">{level}/5</span>
    </div>
  );
}

export default function EnhancedAtomCard({ 
  atom, 
  onStartReview, 
  showReviewButton = true, 
  className = "" 
}: EnhancedAtomCardProps) {
  const stats = atom.levelStatistics;
  
  // Fallback for atoms without level statistics
  if (!stats) {
    return (
      <Card className={`hover:shadow-lg transition-shadow ${className}`}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <Badge variant="secondary">Level {atom.reviewLevel || 1}</Badge>
            <Badge variant="secondary">{atom.type || 'concept'}</Badge>
          </div>
          <CardTitle className="text-lg line-clamp-2">
            {atom.title || 'Untitled Atom'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-600 line-clamp-3 mb-4">
            {atom.content}
          </p>
          {showReviewButton && onStartReview && (
            <Button 
              onClick={() => onStartReview(atom.atomId)}
              className="w-full"
            >
              Start Review
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  const currentLevelInfo = levelStatisticsService.getLevelProgress(stats, stats.currentLevel);

  return (
    <Card className={`hover:shadow-lg transition-shadow ${className}`}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            {/* Next Review Level Badge - Prominently displayed */}
            <Badge className={`font-bold ${levelStatisticsService.getNextReviewLevelColor(stats)}`}>
              {levelStatisticsService.getNextReviewLevelIcon(stats)} {stats.nextReviewLevelText}
            </Badge>
            <Badge variant="secondary">{atom.type || 'concept'}</Badge>
            {levelStatisticsService.isHighPriorityReview(stats) && (
              <Badge className="bg-red-100 text-red-800 border-red-300 animate-pulse">
                ⚡ Priority
              </Badge>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <DifficultyIndicator score={atom.difficultyScore} />
            <ImportanceIndicator score={atom.importanceScore} />
          </div>
        </div>
        <CardTitle className="text-lg line-clamp-2">
          {atom.title || 'Untitled Atom'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-gray-600 line-clamp-3 mb-4">
          {atom.content}
        </p>

        {/* Level Progress Indicators */}
        <div className="mb-4">
          <div className="text-xs font-medium text-gray-700 mb-2">Level Progress</div>
          <LevelProgressIndicator stats={stats} />
        </div>

        {/* Overall Mastery Progress */}
        <div className="mb-4">
          <MasteryProgressBar stats={stats} />
        </div>

        {/* Next Review Level Information */}
        <div className="mb-4 p-3 bg-gray-50 rounded-lg border">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium text-gray-700">Next Review:</span>
              <span className={`text-sm font-bold ${levelStatisticsService.getNextReviewLevelColor(stats).replace('bg-', 'text-').replace('-100', '-700')}`}>
                {stats.nextReviewLevelText}
              </span>
            </div>
            {!stats.isFullyCompleted && (
              <span className="text-xs text-gray-500">
                {levelStatisticsService.getNextReviewDescription(stats)}
              </span>
            )}
          </div>
          <div className="text-xs text-gray-600">
            {stats.nextReviewStatusReason}
          </div>
        </div>

        {/* Additional Stats */}
        <div className="flex items-center justify-between text-xs text-gray-500 mb-4">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1">
              <BarChart3 className="w-3 h-3" />
              <span>{stats.level1AttemptCount} attempts</span>
            </div>
            {stats.lastReviewDate && (
              <div className="flex items-center space-x-1">
                <Clock className="w-3 h-3" />
                <span>Last: {new Date(stats.lastReviewDate).toLocaleDateString()}</span>
              </div>
            )}
          </div>
          <div className={`font-medium ${levelStatisticsService.getStatusColor(currentLevelInfo.status)}`}>
            {currentLevelInfo.status.replace('_', ' ')}
          </div>
        </div>

        {/* Tags */}
        {atom.tags && atom.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-4">
            {atom.tags.slice(0, 3).map((tag, index) => (
              <Badge key={index} variant="secondary" className="text-xs">
                {tag}
              </Badge>
            ))}
            {atom.tags.length > 3 && (
              <Badge variant="secondary" className="text-xs">
                +{atom.tags.length - 3} more
              </Badge>
            )}
          </div>
        )}

        {/* Action Button */}
        {showReviewButton && onStartReview && (
          <Button
            onClick={() => onStartReview(atom.atomId)}
            className="w-full"
            variant={stats.isFullyCompleted ? "outline" : "primary"}
          >
            <TrendingUp className="w-4 h-4 mr-2" />
            {stats.isFullyCompleted
              ? 'Review Again'
              : `Start ${stats.nextReviewLevelText}`
            }
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
