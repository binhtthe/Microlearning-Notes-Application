import React from 'react';
import { Brain, Star } from 'lucide-react';
import { 
  AtomCardBadges, 
  NextReviewInfo, 
  LevelProgressIndicator, 
  MasteryProgressBar, 
  AtomActionButton 
} from './AtomCardBadges';
import { AtomLevelStatistics } from '@/services/levelStatisticsService';

// Difficulty indicator component
function DifficultyIndicator({ score }: { score: number }) {
  const clampedScore = Math.max(0, Math.min(1, score));
  const fillPercentage = clampedScore * 100;
  const displayValue = (clampedScore * 5).toFixed(1);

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
      <span className="text-xs text-gray-500">{displayValue}/5</span>
    </div>
  );
}

// Importance indicator component
function ImportanceIndicator({ score }: { score: number }) {
  const clampedScore = Math.max(0, Math.min(1, score));
  const fillPercentage = clampedScore * 100;
  const displayValue = (clampedScore * 5).toFixed(1);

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
      <span className="text-xs text-gray-500">{displayValue}/5</span>
    </div>
  );
}

interface UniversalAtomCardProps {
  atom: {
    atomId: string;
    title: string;
    content: string;
    type?: string;
    difficultyScore?: number;
    importanceScore?: number;
    tags?: string[];
    levelStatistics?: AtomLevelStatistics;
  };
  variant?: 'compact' | 'detailed' | 'list';
  showReviewButton?: boolean;
  showViewButton?: boolean;
  showLevelProgress?: boolean;
  showMasteryBar?: boolean;
  showNextReviewInfo?: boolean;
  onStartReview?: (atomId: string) => void;
  onViewAtom?: (atomId: string) => void;
  onEdit?: (atomId: string) => void;
  onDelete?: (atomId: string) => void;
  className?: string;
}

/**
 * Universal atom card component that provides consistent display across the application
 */
export const UniversalAtomCard: React.FC<UniversalAtomCardProps> = ({
  atom,
  variant = 'detailed',
  showReviewButton = true,
  showViewButton = false,
  showLevelProgress = true,
  showMasteryBar = true,
  showNextReviewInfo = true,
  onStartReview,
  onViewAtom,
  className = ""
}) => {
  // Use default level statistics if not provided
  const stats = atom.levelStatistics || {
    level1Status: 'not_started',
    level2Status: 'locked',
    level3Status: 'locked',
    level1Mastery: 0,
    level2Mastery: 0,
    level3Mastery: 0,
    currentLevel: 1,
    maxLevel: 3,
    nextReviewLevel: 1,
    nextReviewLevelText: 'Level 1',
    nextReviewStatusReason: 'Never reviewed',
    isFullyCompleted: false,
    masteryPercentage: 0,
    level1AttemptCount: 0,
    level1CorrectCount: 0,
    bestLevel1Score: 0,
    bestLevel2Score: 0,
    lastLevel3Score: 0,
    level3Unlocked: false,
    level3Mastered: false,
    hasAchievedFullMastery: false,
    lastLevel1QuestionType: '',
    lastLevel1Date: '',
    lastLevel2QuestionType: '',
    lastLevel2Date: '',
    lastLevel3QuestionType: '',
    lastLevel3Date: '',
    lastReviewDate: ''
  };

  const difficultyScore = atom.difficultyScore || 0.5;
  const importanceScore = atom.importanceScore || 0.5;

  // Compact variant for lists and grids
  if (variant === 'compact') {
    return (
      <div className={`bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow ${className}`}>
        <div className="flex items-center justify-between mb-2">
          <AtomCardBadges 
            stats={stats} 
            atomType={atom.type} 
            showMastery={false}
          />
          <div className="flex items-center space-x-2">
            <DifficultyIndicator score={difficultyScore} />
            <ImportanceIndicator score={importanceScore} />
          </div>
        </div>
        
        <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2">{atom.title}</h3>
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{atom.content}</p>
        
        {showMasteryBar && (
          <div className="mb-3">
            <MasteryProgressBar stats={stats} showPercentage={false} />
          </div>
        )}
        
        <AtomActionButton
          stats={stats}
          atomId={atom.atomId}
          onStartReview={onStartReview}
          onViewAtom={onViewAtom}
          showReviewButton={showReviewButton}
          showViewButton={showViewButton}
        />
      </div>
    );
  }

  // List variant for table-like displays
  if (variant === 'list') {
    return (
      <div className={`bg-white rounded-lg border border-gray-200 p-4 hover:shadow-sm transition-shadow ${className}`}>
        <div className="flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-3 mb-2">
              <AtomCardBadges 
                stats={stats} 
                atomType={atom.type} 
                showMastery={true}
              />
            </div>
            <h3 className="font-semibold text-gray-900 truncate">{atom.title}</h3>
            <p className="text-sm text-gray-600 line-clamp-1">{atom.content}</p>
          </div>
          
          <div className="flex items-center space-x-4 ml-4">
            <div className="flex items-center space-x-2">
              <DifficultyIndicator score={difficultyScore} />
              <ImportanceIndicator score={importanceScore} />
            </div>
            
            {showLevelProgress && (
              <LevelProgressIndicator stats={stats} size="sm" />
            )}
            
            <AtomActionButton
              stats={stats}
              atomId={atom.atomId}
              onStartReview={onStartReview}
              onViewAtom={onViewAtom}
              showReviewButton={showReviewButton}
              showViewButton={showViewButton}
              className="w-auto"
            />
          </div>
        </div>
      </div>
    );
  }

  // Detailed variant (default) - full card with all information
  return (
    <div className={`bg-white rounded-lg border border-gray-200 p-6 hover:shadow-lg transition-shadow ${className}`}>
      {/* Header with badges and indicators */}
      <div className="flex items-center justify-between mb-4">
        <AtomCardBadges 
          stats={stats} 
          atomType={atom.type} 
          showMastery={true}
        />
        <div className="flex items-center space-x-2">
          <DifficultyIndicator score={difficultyScore} />
          <ImportanceIndicator score={importanceScore} />
        </div>
      </div>

      {/* Title and content */}
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{atom.title}</h3>
      <p className="text-gray-600 mb-4 line-clamp-3">{atom.content}</p>

      {/* Tags */}
      {atom.tags && atom.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-4">
          {atom.tags.slice(0, 3).map((tag, index) => (
            <span
              key={index}
              className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-800"
            >
              {tag}
            </span>
          ))}
          {atom.tags.length > 3 && (
            <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-500">
              +{atom.tags.length - 3} more
            </span>
          )}
        </div>
      )}

      {/* Level progression indicators */}
      {showLevelProgress && (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">Level Progress</span>
          </div>
          <LevelProgressIndicator stats={stats} />
        </div>
      )}

      {/* Overall mastery progress */}
      {showMasteryBar && (
        <div className="mb-4">
          <MasteryProgressBar stats={stats} />
        </div>
      )}

      {/* Next review level information */}
      {showNextReviewInfo && (
        <div className="mb-4">
          <NextReviewInfo stats={stats} />
        </div>
      )}

      {/* Action buttons */}
      <AtomActionButton
        stats={stats}
        atomId={atom.atomId}
        onStartReview={onStartReview}
        onViewAtom={onViewAtom}
        showReviewButton={showReviewButton}
        showViewButton={showViewButton}
      />
    </div>
  );
};

export default UniversalAtomCard;
