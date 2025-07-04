/**
 * Utility functions for validating and handling importance and difficulty scores
 * Supports decimal values with 0.1 precision in the 1.0-5.0 range
 */

export interface ScoreValidationResult {
  isValid: boolean;
  value: number;
  errors: string[];
  warnings: string[];
}

/**
 * Validate a decimal score for importance or difficulty
 * @param score - The score to validate
 * @param fieldName - Name of the field for error messages (e.g., "importance", "difficulty")
 * @returns Validation result with corrected value
 */
export function validateDecimalScore(score: number, fieldName: string = "score"): ScoreValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let validatedScore = score;

  // Check if score is a number
  if (typeof score !== 'number' || isNaN(score)) {
    errors.push(`${fieldName} must be a valid number`);
    validatedScore = 3.0; // Default to medium
  } else {
    // Check range
    if (score < 1.0) {
      errors.push(`${fieldName} cannot be less than 1.0`);
      validatedScore = 1.0;
    } else if (score > 5.0) {
      errors.push(`${fieldName} cannot be greater than 5.0`);
      validatedScore = 5.0;
    } else {
      // Round to 0.1 precision
      validatedScore = Math.round(score * 10) / 10;
      
      // Check if rounding was needed
      if (Math.abs(score - validatedScore) > 0.001) {
        warnings.push(`${fieldName} rounded to ${validatedScore.toFixed(1)} for 0.1 precision`);
      }
    }
  }

  return {
    isValid: errors.length === 0,
    value: validatedScore,
    errors,
    warnings
  };
}

/**
 * Validate both importance and difficulty scores
 * @param importance - Importance score to validate
 * @param difficulty - Difficulty score to validate
 * @returns Combined validation result
 */
export function validateAtomScores(importance: number, difficulty: number): {
  importance: ScoreValidationResult;
  difficulty: ScoreValidationResult;
  isValid: boolean;
} {
  const importanceResult = validateDecimalScore(importance, "importance");
  const difficultyResult = validateDecimalScore(difficulty, "difficulty");

  return {
    importance: importanceResult,
    difficulty: difficultyResult,
    isValid: importanceResult.isValid && difficultyResult.isValid
  };
}

/**
 * Clamp and round a score to valid range and precision
 * @param score - Score to normalize
 * @returns Normalized score (1.0-5.0 with 0.1 precision)
 */
export function normalizeScore(score: number): number {
  if (typeof score !== 'number' || isNaN(score)) {
    return 3.0; // Default to medium
  }
  
  // Clamp to valid range
  const clamped = Math.max(1.0, Math.min(5.0, score));
  
  // Round to 0.1 precision
  return Math.round(clamped * 10) / 10;
}

/**
 * Check if a score is valid without modification
 * @param score - Score to check
 * @returns True if score is valid as-is
 */
export function isValidScore(score: number): boolean {
  if (typeof score !== 'number' || isNaN(score)) {
    return false;
  }
  
  // Check range
  if (score < 1.0 || score > 5.0) {
    return false;
  }
  
  // Check precision (should have at most 1 decimal place)
  const rounded = Math.round(score * 10) / 10;
  return Math.abs(score - rounded) < 0.001;
}

/**
 * Format a score for display with proper decimal places
 * @param score - Score to format
 * @returns Formatted score string (e.g., "3.0", "4.5")
 */
export function formatScore(score: number): string {
  const normalized = normalizeScore(score);
  return normalized.toFixed(1);
}

/**
 * Get a descriptive label for a score value
 * @param score - Score to describe
 * @param type - Type of score ("importance" or "difficulty")
 * @returns Descriptive label
 */
export function getScoreLabel(score: number, type: 'importance' | 'difficulty'): string {
  const normalized = normalizeScore(score);
  
  if (type === 'importance') {
    if (normalized <= 1.5) return 'Very Low';
    if (normalized <= 2.5) return 'Low';
    if (normalized <= 3.5) return 'Medium';
    if (normalized <= 4.5) return 'High';
    return 'Very High';
  } else {
    if (normalized <= 1.5) return 'Very Easy';
    if (normalized <= 2.5) return 'Easy';
    if (normalized <= 3.5) return 'Medium';
    if (normalized <= 4.5) return 'Hard';
    return 'Very Hard';
  }
}

/**
 * Get color class for a score value
 * @param score - Score to get color for
 * @param type - Type of score ("importance" or "difficulty")
 * @returns CSS color class
 */
export function getScoreColor(score: number, type: 'importance' | 'difficulty'): string {
  const normalized = normalizeScore(score);
  
  if (type === 'importance') {
    if (normalized <= 2.0) return 'text-gray-500';
    if (normalized <= 3.0) return 'text-blue-500';
    if (normalized <= 4.0) return 'text-yellow-500';
    return 'text-orange-500';
  } else {
    if (normalized <= 2.0) return 'text-green-500';
    if (normalized <= 3.0) return 'text-blue-500';
    if (normalized <= 4.0) return 'text-yellow-500';
    return 'text-red-500';
  }
}

/**
 * Generate score options for dropdowns/selectors
 * @param step - Step size (default: 0.1)
 * @returns Array of score options with labels
 */
export function generateScoreOptions(step: number = 0.1): Array<{ value: number; label: string }> {
  const options: Array<{ value: number; label: string }> = [];
  
  for (let i = 1.0; i <= 5.0; i += step) {
    const value = Math.round(i * 10) / 10; // Ensure proper precision
    options.push({
      value,
      label: value.toFixed(1)
    });
  }
  
  return options;
}

/**
 * Constants for score validation
 */
export const SCORE_CONSTANTS = {
  MIN_VALUE: 1.0,
  MAX_VALUE: 5.0,
  DEFAULT_VALUE: 3.0,
  PRECISION: 0.1,
  STEP: 0.1
} as const;
