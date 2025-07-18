/**
 * Unified Review Session Types
 * 
 * Type definitions for the unified review system that supports
 * 3-level learning (Recognition, Expression, Application)
 */

// Review session state management
export interface ReviewSessionState {
  currentAtomIndex: number;
  totalAtoms: number;
  sessionStartTime: Date;
  completedAtoms: string[];
  sessionResults: AtomReviewResult[];
}

// Individual level result
export interface LevelResult {
  level: number; // 1, 2, or 3
  score: number; // 0-100 percentage
  timeSpent: number; // in seconds
  passed: boolean;
  gaveUp: boolean;
  attempts?: number;
  feedback?: string;
}

// Complete atom review result
export interface AtomReviewResult {
  atomId: string;
  completed: boolean;
  finalScore: number;
  timeSpent: number;
  levelResults: LevelResult[];
}

// Self-evaluation data for Level 2
export interface SelfEvaluationData {
  understanding: number; // 1-5 scale
  difficulty: number; // 1-5 scale
  confidence: number; // 1-5 scale
  feedback?: string;
}

// Review atom with unified system data
export interface UnifiedReviewAtom {
  id: string;
  title: string;
  content: string;
  difficulty: number;
  importance: number;
  
  // Current review state
  currentLevel: number; // 1, 2, or 3
  masteryLevel: number; // 0-100 percentage
  
  // Level-specific data (calculated by backend)
  level1Unlocked: boolean;
  level2Unlocked: boolean;
  level3Unlocked: boolean;
  
  level1Mastery: number; // 0-1 (0-100%)
  level2Mastery: number; // 0-1 (0-100%)
  level3Mastery: number; // 0-1 (0-100%)
  
  // Timestamps (calculated by backend)
  lastLevel1Date?: string;
  lastLevel2Date?: string;
  lastLevel3Date?: string;
  
  // Priority for review scheduling
  priority: number;
  
  // Metadata
  category: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

// Review session configuration
export interface ReviewSessionConfig {
  maxAtoms: number;
  timeLimit?: number; // in minutes
  levelPreference?: number; // 1, 2, 3, or null for mixed
  difficultyRange?: [number, number]; // [min, max] difficulty
}

// Session statistics
export interface SessionStats {
  totalAtoms: number;
  completedAtoms: number;
  averageScore: number;
  totalTimeSpent: number; // in seconds
  level1Completed: number;
  level2Completed: number;
  level3Completed: number;
  masteryGained: number; // total mastery points gained
}
