// Unified Session Types for Flexible Level Progression
import { LevelQuestionData, Level1SessionState, SubmitLevel1ResponseResponse, Level1QuestionResponse } from './level1Session';
import { Level2QuestionResponse, Level2SessionState, Level2FeedbackData } from './level2Session';

export type ReviewLevel = 1 | 2 | 3;

// Union type for atom data that can come from different level services
export interface UnifiedAtomData {
  atomId: string;
  title: string;
  content: string;
  currentLevel?: number; // Keep as number for compatibility
  level1Status?: string;
  level2Status?: string;
  level3Status?: string;
  level1AttemptCount?: number;
  level1CorrectCount?: number;
  level2AttemptCount?: number;
  level2CorrectCount?: number;
  level3AttemptCount?: number;
  level3CorrectCount?: number;
}

export interface AtomLevelProgression {
  atomId: string;
  title: string;
  content: string;
  
  // Current state
  currentLevel: ReviewLevel;
  startingLevel: ReviewLevel; // Which level this atom should start at
  targetLevel: ReviewLevel;   // Which level this atom should reach
  
  // Level status
  level1Status: 'not_started' | 'in_progress' | 'completed' | 'skipped';
  level2Status: 'not_started' | 'in_progress' | 'completed' | 'skipped' | 'locked';
  level3Status: 'not_started' | 'in_progress' | 'completed' | 'skipped' | 'locked';
  
  // Progress tracking
  level1AttemptCount: number;
  level1CorrectCount: number;
  level2AttemptCount: number;
  level2CorrectCount: number;
  level3AttemptCount: number;
  level3CorrectCount: number;
  
  // Progression requirements
  requiresLevel1: boolean;
  requiresLevel2: boolean;
  requiresLevel3: boolean;
  
  // Completion tracking
  isCompleted: boolean;
  completedLevels: ReviewLevel[];
  remainingLevels: ReviewLevel[];
}

export interface UnifiedSessionState {
  // Session identification
  sessionId: string;
  userId: string;
  sessionType: 'mixed_levels' | 'level_specific';
  status: 'active' | 'completed' | 'paused' | 'ended';
  
  // Atoms and progression
  atoms: AtomLevelProgression[];
  currentAtomIndex: number;
  currentAtom: AtomLevelProgression | null;
  currentLevel: ReviewLevel;
  
  // Session progress
  totalAtoms: number;
  completedAtoms: number;
  totalLevelsRequired: number;
  completedLevels: number;
  
  // Current question state
  currentQuestion: LevelQuestionData | Level1QuestionResponse | Level2QuestionResponse | null;
  userAnswer: string;
  hasAnswered: boolean;
  feedback: SubmitLevel1ResponseResponse | Level2FeedbackData | null;
  
  // UI state
  isLoading: boolean;
  error: string | null;
  showFeedback: boolean;
  showNextButton: boolean;
  isSubmitting: boolean;
  
  // Level-specific states
  level1State: Level1SessionState | null;
  level2State: Level2SessionState | null;
  level3State: unknown | null; // Level 3 types not yet defined
  
  // Timing
  questionStartTime: number;
  sessionStartTime: number;
  estimatedTimeMinutes: number;
}

export interface LevelTransitionResult {
  action: 'continue_same_level' | 'next_level' | 'next_atom' | 'session_complete';
  nextLevel?: ReviewLevel;
  nextAtomIndex?: number;
  message: string;
  unlockLevel3?: boolean;
}

export interface UnifiedSessionProgress {
  // Overall progress
  totalAtoms: number;
  completedAtoms: number;
  currentAtomIndex: number;
  
  // Level distribution
  atomsStartingAtLevel1: number;
  atomsStartingAtLevel2: number;
  atomsStartingAtLevel3: number;
  
  // Completion tracking
  level1Completions: number;
  level2Completions: number;
  level3Completions: number;
  
  // Performance metrics
  totalCorrectAnswers: number;
  totalAttempts: number;
  averageScore: number;
  
  // Time tracking
  totalTimeSpent: number;
  averageTimePerLevel: number;
  estimatedTimeRemaining: number;
}

// Helper functions for atom progression logic
export function determineStartingLevel(atom: AtomLevelProgression): ReviewLevel {
  // Determine which level this atom should start at based on its current status
  if (atom.level1Status !== 'completed' && atom.requiresLevel1) {
    return 1;
  } else if (atom.level2Status !== 'completed' && atom.requiresLevel2) {
    return 2;
  } else if (atom.level3Status !== 'completed' && atom.requiresLevel3) {
    return 3;
  }
  
  // If all required levels are completed, start at the highest required level
  if (atom.requiresLevel3) return 3;
  if (atom.requiresLevel2) return 2;
  return 1;
}

export function determineNextLevel(atom: AtomLevelProgression, currentLevel: ReviewLevel): LevelTransitionResult {
  const completedLevels = [...atom.completedLevels];
  if (!completedLevels.includes(currentLevel)) {
    completedLevels.push(currentLevel);
  }
  
  // Check what levels are still required
  const remainingLevels = [];
  
  if (atom.requiresLevel1 && !completedLevels.includes(1)) {
    remainingLevels.push(1);
  }
  if (atom.requiresLevel2 && !completedLevels.includes(2)) {
    remainingLevels.push(2);
  }
  if (atom.requiresLevel3 && !completedLevels.includes(3)) {
    remainingLevels.push(3);
  }
  
  // Sort remaining levels
  remainingLevels.sort();
  
  if (remainingLevels.length === 0) {
    // All required levels completed for this atom
    return {
      action: 'next_atom',
      message: `Atom completed! All required levels (${completedLevels.join(', ')}) finished.`
    };
  }
  
  // Find next level to complete
  const nextLevel = remainingLevels[0] as ReviewLevel;
  
  return {
    action: 'next_level',
    nextLevel,
    message: `Moving to Level ${nextLevel} for this atom.`
  };
}

export function calculateSessionProgress(atoms: AtomLevelProgression[]): UnifiedSessionProgress {
  const totalAtoms = atoms.length;
  const completedAtoms = atoms.filter(atom => atom.isCompleted).length;
  
  // Count atoms by starting level
  const atomsStartingAtLevel1 = atoms.filter(atom => atom.startingLevel === 1).length;
  const atomsStartingAtLevel2 = atoms.filter(atom => atom.startingLevel === 2).length;
  const atomsStartingAtLevel3 = atoms.filter(atom => atom.startingLevel === 3).length;
  
  // Count completions by level
  const level1Completions = atoms.filter(atom => atom.completedLevels.includes(1)).length;
  const level2Completions = atoms.filter(atom => atom.completedLevels.includes(2)).length;
  const level3Completions = atoms.filter(atom => atom.completedLevels.includes(3)).length;
  
  // Calculate performance metrics
  const totalCorrectAnswers = atoms.reduce((sum, atom) => 
    sum + atom.level1CorrectCount + atom.level2CorrectCount + atom.level3CorrectCount, 0);
  const totalAttempts = atoms.reduce((sum, atom) => 
    sum + atom.level1AttemptCount + atom.level2AttemptCount + atom.level3AttemptCount, 0);
  const averageScore = totalAttempts > 0 ? (totalCorrectAnswers / totalAttempts) * 100 : 0;
  
  return {
    totalAtoms,
    completedAtoms,
    currentAtomIndex: 0, // Will be set by session state
    atomsStartingAtLevel1,
    atomsStartingAtLevel2,
    atomsStartingAtLevel3,
    level1Completions,
    level2Completions,
    level3Completions,
    totalCorrectAnswers,
    totalAttempts,
    averageScore,
    totalTimeSpent: 0, // Will be calculated from session timing
    averageTimePerLevel: 0,
    estimatedTimeRemaining: 0
  };
}

export function createAtomProgression(atomData: UnifiedAtomData): AtomLevelProgression {
  // Determine which levels are required based on atom status
  const requiresLevel1 = atomData.level1Status !== 'completed';
  const requiresLevel2 = atomData.level2Status !== 'completed' && 
                        (atomData.level1Status === 'completed' || !requiresLevel1);
  const requiresLevel3 = atomData.level3Status !== 'completed' && 
                        (atomData.level2Status === 'completed' || !requiresLevel2);
  
  const atom: AtomLevelProgression = {
    atomId: atomData.atomId,
    title: atomData.title,
    content: atomData.content,
    currentLevel: (atomData.currentLevel as ReviewLevel) || 1,
    startingLevel: 1, // Will be determined
    targetLevel: 3,   // Will be determined
    level1Status: (atomData.level1Status as 'not_started' | 'in_progress' | 'completed' | 'skipped') || 'not_started',
    level2Status: (atomData.level2Status as 'not_started' | 'in_progress' | 'completed' | 'skipped' | 'locked') || 'locked',
    level3Status: (atomData.level3Status as 'not_started' | 'in_progress' | 'completed' | 'skipped' | 'locked') || 'locked',
    level1AttemptCount: atomData.level1AttemptCount || 0,
    level1CorrectCount: atomData.level1CorrectCount || 0,
    level2AttemptCount: atomData.level2AttemptCount || 0,
    level2CorrectCount: atomData.level2CorrectCount || 0,
    level3AttemptCount: atomData.level3AttemptCount || 0,
    level3CorrectCount: atomData.level3CorrectCount || 0,
    requiresLevel1,
    requiresLevel2,
    requiresLevel3,
    isCompleted: false,
    completedLevels: [],
    remainingLevels: []
  };
  
  // Determine starting and target levels
  atom.startingLevel = determineStartingLevel(atom);
  atom.targetLevel = requiresLevel3 ? 3 : (requiresLevel2 ? 2 : 1);
  
  // Set completed levels
  if (atomData.level1Status === 'completed') atom.completedLevels.push(1);
  if (atomData.level2Status === 'completed') atom.completedLevels.push(2);
  if (atomData.level3Status === 'completed') atom.completedLevels.push(3);
  
  // Set remaining levels
  if (requiresLevel1) atom.remainingLevels.push(1);
  if (requiresLevel2) atom.remainingLevels.push(2);
  if (requiresLevel3) atom.remainingLevels.push(3);
  
  // Check if completed
  atom.isCompleted = atom.remainingLevels.length === 0;
  
  return atom;
}
