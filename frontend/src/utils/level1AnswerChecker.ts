/**
 * Utility functions for checking answer correctness in Level 1 sessions
 */

/**
 * Check if the user's answer is correct based on the question type
 */
export function checkAnswerCorrectness(userAnswer: string, correctAnswer: string, questionType: string): boolean {
  if (!userAnswer || !correctAnswer) return false;
  
  // Normalize answers for comparison
  const normalizeAnswer = (answer: string) => answer.trim().toLowerCase();
  
  switch (questionType) {
    case 'multiple_choice':
      // For multiple choice, exact match with the correct option
      return normalizeAnswer(userAnswer) === normalizeAnswer(correctAnswer);
    
    case 'true_false':
      // For true/false, normalize to true/false
      const normalizedUser = normalizeAnswer(userAnswer);
      const normalizedCorrect = normalizeAnswer(correctAnswer);
      return normalizedUser === normalizedCorrect;
    
    case 'fill_in_blank':
      // For fill in blank, allow some flexibility in matching
      const userNormalized = normalizeAnswer(userAnswer);
      const correctNormalized = normalizeAnswer(correctAnswer);
      
      // Exact match
      if (userNormalized === correctNormalized) return true;
      
      // Check if user answer is contained in correct answer or vice versa
      // This allows for partial matches in fill-in-the-blank questions
      return userNormalized.includes(correctNormalized) || correctNormalized.includes(userNormalized);
    
    default:
      // For other question types, use exact match
      return normalizeAnswer(userAnswer) === normalizeAnswer(correctAnswer);
  }
}

/**
 * Generate feedback message based on correctness and attempt number
 */
export function generateFeedbackMessage(
  isCorrect: boolean, 
  correctAnswer: string, 
  currentAttempt: number, 
  maxAttempts: number
): string {
  if (isCorrect) {
    return "Correct! Well done!";
  }
  
  const remainingAttempts = maxAttempts - currentAttempt;
  if (remainingAttempts > 0) {
    return `Incorrect. The correct answer is: ${correctAnswer}. You have ${remainingAttempts} attempt(s) left. Choose a different question type to try again!`;
  } else {
    return `Maximum attempts reached. You've used all ${maxAttempts} attempts without getting a correct answer.`;
  }
}

/**
 * Generate flashcard feedback message
 */
export function generateFlashcardFeedbackMessage(remembered: boolean): string {
  return remembered 
    ? "Great! You remembered correctly!" 
    : "Don't worry, this takes practice. Review the answer above.";
}
