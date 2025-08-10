import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Award } from 'lucide-react';
import { levelStatisticsService } from '@/services/levelStatisticsService';
import { AtomLevelStatistics } from '@/services/levelStatisticsService';

interface AtomCardBadgesProps {
  stats: AtomLevelStatistics;
  atomType?: string;
  showPriority?: boolean;
  showMastery?: boolean;
}

/**
 * Shared component for displaying consistent atom card badges across the application
 */
export const AtomCardBadges: React.FC<AtomCardBadgesProps> = ({
  stats,
  atomType = 'concept',
  showPriority = true,
  showMastery = true
}) => {
  return (
    <div className="flex items-center space-x-2">
      {/* Next Review Level Badge - Prominently displayed */}
      <Badge className={`font-bold ${levelStatisticsService.getNextReviewLevelColor(stats)}`}>
        {levelStatisticsService.getNextReviewLevelIcon(stats)} {stats.nextReviewLevelText}
      </Badge>

      {/* Atom Type Badge */}
      <Badge variant="secondary">{atomType}</Badge>

      {/* Priority Indicator */}
      {showPriority && levelStatisticsService.isHighPriorityReview(stats) && (
        <Badge className="bg-red-100 text-red-800 border-red-300 animate-pulse">
          ⚡ Priority
        </Badge>
      )}

      {/* Mastery Badge */}
      {showMastery && stats.isFullyCompleted && (
        <Badge className="bg-green-100 text-green-800 border-green-300">
          <Award className="w-3 h-3 mr-1" />
          Mastered
        </Badge>
      )}
    </div>
  );
};

interface NextReviewInfoProps {
  stats: AtomLevelStatistics;
  showDescription?: boolean;
}

/**
 * Shared component for displaying next review level information
 */
export const NextReviewInfo: React.FC<NextReviewInfoProps> = ({
  stats,
  showDescription = true
}) => {
  return (
    <div className="p-3 bg-gray-50 rounded-lg border">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-2">
          <span className="text-sm font-medium text-gray-700">Next Review:</span>
          <span className={`text-sm font-bold ${levelStatisticsService.getNextReviewLevelColor(stats).replace('bg-', 'text-').replace('-100', '-700')}`}>
            {stats.nextReviewLevelText}
          </span>
        </div>
        {showDescription && !stats.isFullyCompleted && (
          <span className="text-xs text-gray-500">
            {levelStatisticsService.getNextReviewDescription(stats)}
          </span>
        )}
      </div>
      <div className="text-xs text-gray-600">
        {stats.nextReviewStatusReason}
      </div>
    </div>
  );
};

interface LevelProgressIndicatorProps {
  stats: AtomLevelStatistics;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Shared component for displaying level progression indicators
 */
export const LevelProgressIndicator: React.FC<LevelProgressIndicatorProps> = ({
  stats,
  size = 'md'
}) => {
  const sizeClasses = {
    sm: 'w-6 h-6 text-xs',
    md: 'w-8 h-8 text-sm',
    lg: 'w-10 h-10 text-base'
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500 text-white';
      case 'in_progress':
        return 'bg-blue-500 text-white';
      case 'failed':
        return 'bg-red-500 text-white';
      case 'not_started':
        return 'bg-gray-300 text-gray-600';
      case 'locked':
      default:
        return 'bg-gray-200 text-gray-400';
    }
  };

  return (
    <div className="flex items-center space-x-2">
      {/* Level 1 */}
      <div className="flex flex-col items-center">
        <div className={`${sizeClasses[size]} rounded-full flex items-center justify-center font-bold ${getStatusColor(stats.level1Status)}`}>
          1
        </div>
        <span className="text-xs text-gray-500 mt-1">
          {Math.round(stats.level1Mastery * 100)}%
        </span>
      </div>

      {/* Level 2 */}
      <div className="flex flex-col items-center">
        <div className={`${sizeClasses[size]} rounded-full flex items-center justify-center font-bold ${getStatusColor(stats.level2Status)}`}>
          2
        </div>
        <span className="text-xs text-gray-500 mt-1">
          {Math.round(stats.level2Mastery * 100)}%
        </span>
      </div>

      {/* Level 3 */}
      <div className="flex flex-col items-center">
        <div className={`${sizeClasses[size]} rounded-full flex items-center justify-center font-bold ${getStatusColor(stats.level3Status)}`}>
          3
        </div>
        <span className="text-xs text-gray-500 mt-1">
          {Math.round(stats.level3Mastery * 100)}%
        </span>
      </div>
    </div>
  );
};

interface MasteryProgressBarProps {
  stats: AtomLevelStatistics;
  showPercentage?: boolean;
}

/**
 * Shared component for displaying overall mastery progress
 */
export const MasteryProgressBar: React.FC<MasteryProgressBarProps> = ({
  stats,
  showPercentage = true
}) => {
  const masteryPercentage = stats.masteryPercentage;
  
  const getProgressColor = (percentage: number) => {
    if (percentage >= 90) return 'bg-green-500';
    if (percentage >= 70) return 'bg-blue-500';
    if (percentage >= 50) return 'bg-yellow-500';
    if (percentage >= 30) return 'bg-orange-500';
    return 'bg-red-500';
  };

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-1">
        <span className="text-sm font-medium text-gray-700">Overall Mastery</span>
        {showPercentage && (
          <span className="text-sm text-gray-500">{masteryPercentage}%</span>
        )}
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all duration-300 ${getProgressColor(masteryPercentage)}`}
          style={{ width: `${masteryPercentage}%` }}
        />
      </div>
    </div>
  );
};

interface AtomActionButtonProps {
  stats: AtomLevelStatistics;
  atomId: string;
  onStartReview?: (atomId: string) => void;
  onViewAtom?: (atomId: string) => void;
  showReviewButton?: boolean;
  showViewButton?: boolean;
  className?: string;
}

/**
 * Shared component for atom action buttons
 */
export const AtomActionButton: React.FC<AtomActionButtonProps> = ({
  stats,
  atomId,
  onStartReview,
  onViewAtom,
  showReviewButton = true,
  showViewButton = false,
  className = "w-full"
}) => {
  return (
    <div className={`flex gap-2 ${className}`}>
      {showReviewButton && onStartReview && (
        <button
          onClick={() => onStartReview(atomId)}
          className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
            stats.isFullyCompleted
              ? 'bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {stats.isFullyCompleted 
            ? 'Review Again' 
            : `Start ${stats.nextReviewLevelText}`
          }
        </button>
      )}
      
      {showViewButton && onViewAtom && (
        <button
          onClick={() => onViewAtom(atomId)}
          className="flex-1 px-4 py-2 rounded-lg font-medium bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200 transition-colors"
        >
          View Details
        </button>
      )}
    </div>
  );
};

// Export all components for easy importing
const AtomCardComponents = {
  AtomCardBadges,
  NextReviewInfo,
  LevelProgressIndicator,
  MasteryProgressBar,
  AtomActionButton
};

export default AtomCardComponents;
