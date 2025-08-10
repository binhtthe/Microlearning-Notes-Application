// Level Statistics Service
// Handles fetching and managing level statistics for atoms

export interface AtomLevelStatistics {
  // Level 1 Statistics
  level1AttemptCount: number;
  level1CorrectCount: number;
  lastLevel1QuestionType?: string;
  lastLevel1Date?: string;
  bestLevel1Score: number;
  level1Mastery: number; // 0.0 to 1.0

  // Level 2 Statistics
  lastLevel2QuestionType?: string;
  lastLevel2Date?: string;
  bestLevel2Score: number;
  level2Mastery: number; // 0.0 to 1.0
  level3Unlocked: boolean;

  // Level 3 Statistics
  lastLevel3QuestionType?: string;
  lastLevel3Date?: string;
  lastLevel3Score: number;
  level3Mastery: number; // 0.0 to 1.0
  level3Mastered: boolean;

  // Overall Mastery
  hasAchievedFullMastery: boolean;

  // Progression Status
  level1Status: string; // not_started, in_progress, completed, failed
  level2Status: string; // locked, not_started, in_progress, completed, failed
  level3Status: string; // locked, not_started, in_progress, completed, failed

  // Current progression state
  currentLevel: number; // 1, 2, or 3
  maxLevel: number;
  lastReviewDate?: string;

  // Calculated mastery percentage for display (0-100)
  masteryPercentage: number;
}

export interface AtomWithLevelStats {
  atomId: string;
  userId: string;
  title?: string;
  content: string;
  type: string;
  importanceScore?: number;
  difficultyScore?: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  noteId: string;
  reviewLevel: number;
  levelStatistics: AtomLevelStatistics;
}

export interface LevelProgressInfo {
  level: number;
  status: 'locked' | 'not_started' | 'in_progress' | 'completed' | 'failed';
  mastery: number; // 0.0 to 1.0
  attemptCount: number;
  bestScore: number;
  lastQuestionType?: string;
  lastDate?: string;
  isUnlocked: boolean;
  isMastered: boolean;
}

export interface AtomProgressSummary {
  atomId: string;
  currentLevel: number;
  maxLevel: number;
  overallMastery: number; // 0.0 to 1.0
  masteryPercentage: number; // 0-100
  hasAchievedFullMastery: boolean;
  levels: LevelProgressInfo[];
  lastReviewDate?: string;
  nextReviewLevel: number;
}

class LevelStatisticsService {
  private baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

  /**
   * Get level progress information for a specific level
   */
  getLevelProgress(stats: AtomLevelStatistics, level: number): LevelProgressInfo {
    switch (level) {
      case 1:
        return {
          level: 1,
          status: stats.level1Status as any,
          mastery: stats.level1Mastery,
          attemptCount: stats.level1AttemptCount,
          bestScore: stats.bestLevel1Score,
          lastQuestionType: stats.lastLevel1QuestionType,
          lastDate: stats.lastLevel1Date,
          isUnlocked: true, // Level 1 is always unlocked
          isMastered: stats.level1Mastery >= 0.8
        };
      case 2:
        return {
          level: 2,
          status: stats.level2Status as any,
          mastery: stats.level2Mastery,
          attemptCount: 0, // Not tracked separately for level 2
          bestScore: stats.bestLevel2Score,
          lastQuestionType: stats.lastLevel2QuestionType,
          lastDate: stats.lastLevel2Date,
          isUnlocked: stats.level3Unlocked || stats.level1Mastery >= 0.8,
          isMastered: stats.level2Mastery >= 0.8
        };
      case 3:
        return {
          level: 3,
          status: stats.level3Status as any,
          mastery: stats.level3Mastery,
          attemptCount: 0, // Not tracked separately for level 3
          bestScore: stats.lastLevel3Score,
          lastQuestionType: stats.lastLevel3QuestionType,
          lastDate: stats.lastLevel3Date,
          isUnlocked: stats.level3Unlocked,
          isMastered: stats.level3Mastered
        };
      default:
        throw new Error(`Invalid level: ${level}`);
    }
  }

  /**
   * Get comprehensive progress summary for an atom
   */
  getAtomProgressSummary(atom: AtomWithLevelStats): AtomProgressSummary {
    const stats = atom.levelStatistics;
    
    const levels: LevelProgressInfo[] = [
      this.getLevelProgress(stats, 1),
      this.getLevelProgress(stats, 2),
      this.getLevelProgress(stats, 3)
    ];

    const overallMastery = (stats.level1Mastery + stats.level2Mastery + stats.level3Mastery) / 3;

    return {
      atomId: atom.atomId,
      currentLevel: stats.currentLevel,
      maxLevel: stats.maxLevel,
      overallMastery,
      masteryPercentage: Math.round(overallMastery * 100),
      hasAchievedFullMastery: stats.hasAchievedFullMastery,
      levels,
      lastReviewDate: stats.lastReviewDate,
      nextReviewLevel: atom.reviewLevel
    };
  }

  /**
   * Get status color for level progression
   */
  getStatusColor(status: string): string {
    switch (status) {
      case 'completed':
        return 'text-green-600';
      case 'in_progress':
        return 'text-blue-600';
      case 'failed':
        return 'text-red-600';
      case 'not_started':
        return 'text-gray-600';
      case 'locked':
        return 'text-gray-400';
      default:
        return 'text-gray-500';
    }
  }

  /**
   * Get mastery color based on percentage
   */
  getMasteryColor(mastery: number): string {
    if (mastery >= 0.9) return 'text-green-600';
    if (mastery >= 0.7) return 'text-blue-600';
    if (mastery >= 0.5) return 'text-yellow-600';
    if (mastery >= 0.3) return 'text-orange-600';
    return 'text-red-600';
  }

  /**
   * Get background color for mastery level
   */
  getMasteryBgColor(mastery: number): string {
    if (mastery >= 0.9) return 'bg-green-100';
    if (mastery >= 0.7) return 'bg-blue-100';
    if (mastery >= 0.5) return 'bg-yellow-100';
    if (mastery >= 0.3) return 'bg-orange-100';
    return 'bg-red-100';
  }

  /**
   * Format mastery percentage for display
   */
  formatMasteryPercentage(mastery: number): string {
    return `${Math.round(mastery * 100)}%`;
  }

  /**
   * Get level icon based on status
   */
  getLevelIcon(level: number, status: string): string {
    if (status === 'completed') return '✅';
    if (status === 'in_progress') return '🔄';
    if (status === 'failed') return '❌';
    if (status === 'locked') return '🔒';
    return `${level}`;
  }

  /**
   * Calculate next review priority based on level statistics
   */
  calculateReviewPriority(stats: AtomLevelStatistics): number {
    // Higher priority for lower mastery levels
    const avgMastery = (stats.level1Mastery + stats.level2Mastery + stats.level3Mastery) / 3;
    const daysSinceLastReview = stats.lastReviewDate 
      ? Math.floor((Date.now() - new Date(stats.lastReviewDate).getTime()) / (1000 * 60 * 60 * 24))
      : 999;
    
    // Priority formula: lower mastery + more days since review = higher priority
    return Math.round((1 - avgMastery) * 100 + daysSinceLastReview * 0.5);
  }
}

export const levelStatisticsService = new LevelStatisticsService();
export default levelStatisticsService;
