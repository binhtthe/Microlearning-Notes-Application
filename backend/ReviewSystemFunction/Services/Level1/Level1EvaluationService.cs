using Amazon.Lambda.Core;
using Common.Responses;
using System;
using System.Text;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level1
{
    /// <summary>
    /// Implementation of Level 1 (Basic Recognition) evaluation service
    /// Based on Level1Idea: Simple, accurate evaluation for recognition questions
    /// </summary>
    public class Level1EvaluationService : ILevel1EvaluationService
    {
        public async Task<Level1EvaluationResult> EvaluateLevel1ResponseAsync(
            LevelQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Evaluating response for question type: {question.QuestionType}");
            context.Logger.LogInformation($"[Level1] Question: '{question.Question}'");
            context.Logger.LogInformation($"[Level1] User answer: '{userAnswer}', Correct answer: '{question.CorrectAnswer}'");

            // Additional debug logging for true/false questions
            if (question.QuestionType == "true_false")
            {
                context.Logger.LogInformation($"[Level1] TRUE/FALSE DEBUG - Question: '{question.Question}'");
                context.Logger.LogInformation($"[Level1] TRUE/FALSE DEBUG - Expected: '{question.CorrectAnswer}', User: '{userAnswer}'");
            }

            var isCorrect = EvaluateAnswer(question, userAnswer, context);
            var score = CalculateLevel1Score(isCorrect);
            var feedback = GenerateLevel1Feedback(isCorrect, question.CorrectAnswer, question.QuestionType);
            var detailedExplanation = GenerateDetailedExplanation(question, userAnswer, isCorrect);

            context.Logger.LogInformation($"[Level1] Evaluation result - IsCorrect: {isCorrect}, Score: {score}");

            return new Level1EvaluationResult
            {
                IsCorrect = isCorrect,
                Score = score,
                Feedback = feedback,
                Explanation = detailedExplanation,
                CorrectAnswer = question.CorrectAnswer,
                NextAction = DetermineLevel1NextAction(isCorrect, 1, isCorrect ? 1 : 0),
                ShouldRetry = !isCorrect,
                ShouldProgress = isCorrect
            };
        }

        public int CalculateLevel1Score(bool isCorrect)
        {
            // Level 1 scoring: 100 for correct, 0 for incorrect (binary scoring)
            return isCorrect ? 100 : 0;
        }

        public string GenerateLevel1Feedback(bool isCorrect, string correctAnswer, string questionType)
        {
            if (isCorrect)
            {
                return questionType switch
                {
                    "multiple_choice" => "🎯 Excellent! You correctly identified the answer.",
                    "true_false" => "✅ Perfect! You recognized the correct statement.",
                    "fill_in_the_blank" => "💡 Great job! You remembered the key term.",
                    "matching" => "🔗 Well done! You made the correct connection.",
                    "flashcard" => "⭐ Awesome! You recognized the concept.",
                    _ => "🎉 Correct! Well done."
                };
            }
            else
            {
                return questionType switch
                {
                    "multiple_choice" => $"❌ Not quite right. The correct answer is '{correctAnswer}'. Take a moment to understand why this is the right choice.",
                    "true_false" => $"❌ Incorrect. The statement is actually {correctAnswer.ToLower()}. Review the content to understand the concept better.",
                    "fill_in_the_blank" => $"❌ Close, but not quite. The correct term is '{correctAnswer}'. This is an important concept to remember.",
                    "matching" => $"❌ That's not the right match. '{correctAnswer}' is the correct connection. Try to understand the relationship.",
                    "flashcard" => $"❌ Don't worry, this takes practice. The answer is '{correctAnswer}'. Review this concept and try again.",
                    _ => $"❌ Incorrect. The correct answer is '{correctAnswer}'. Take time to understand this concept."
                };
            }
        }

        /// <summary>
        /// Generate detailed explanation for educational purposes
        /// </summary>
        public string GenerateDetailedExplanation(LevelQuestionData question, string userAnswer, bool isCorrect)
        {
            var explanation = new StringBuilder();

            if (isCorrect)
            {
                explanation.Append("🎓 **Why this is correct:** ");
                explanation.Append(question.Guidance ?? "You successfully identified the key concept from the content.");

                if (!string.IsNullOrEmpty(question.Hint))
                {
                    explanation.Append($" 💡 **Learning tip:** {question.Hint}");
                }
            }
            else
            {
                explanation.Append("📚 **Learning opportunity:** ");

                switch (question.QuestionType)
                {
                    case "multiple_choice":
                        explanation.Append($"You selected '{userAnswer}', but the correct answer is '{question.CorrectAnswer}'. ");
                        if (question.Options != null && question.Options.Count > 1)
                        {
                            explanation.Append("Review the content and look for specific terms or concepts that match the question. ");
                        }
                        break;

                    case "true_false":
                        explanation.Append($"You answered '{userAnswer}', but the correct answer is '{question.CorrectAnswer}'. ");
                        explanation.Append("Carefully read the statement and compare it with what you learned from the content. ");
                        break;

                    case "fill_in_the_blank":
                        explanation.Append($"You entered '{userAnswer}', but the correct term is '{question.CorrectAnswer}'. ");
                        explanation.Append("This term is key to understanding the concept. ");
                        break;

                    case "flashcard":
                        explanation.Append("Take time to review this concept. ");
                        explanation.Append("Flashcards help with memorization - try reading the content again and focus on the key terms. ");
                        break;

                    default:
                        explanation.Append($"The correct answer is '{question.CorrectAnswer}'. ");
                        break;
                }

                if (!string.IsNullOrEmpty(question.Guidance))
                {
                    explanation.Append($"📖 **Remember:** {question.Guidance}");
                }

                if (!string.IsNullOrEmpty(question.Hint))
                {
                    explanation.Append($" 💡 **Hint for next time:** {question.Hint}");
                }
            }

            return explanation.ToString();
        }

        public string DetermineLevel1NextAction(bool isCorrect, int attemptCount, int correctCount)
        {
            if (isCorrect)
            {
                return "continue"; // Move to next atom or complete session
            }
            else
            {
                return attemptCount >= 3 ? "skip" : "retry"; // Allow up to 3 attempts
            }
        }

        private bool EvaluateAnswer(LevelQuestionData question, string userAnswer, ILambdaContext context)
        {
            if (string.IsNullOrWhiteSpace(userAnswer) || string.IsNullOrWhiteSpace(question.CorrectAnswer))
            {
                context.Logger.LogWarning($"[Level1] Empty answer or correct answer");
                return false;
            }

            // Normalize answers for comparison
            var normalizedUserAnswer = NormalizeAnswer(userAnswer);
            var normalizedCorrectAnswer = NormalizeAnswer(question.CorrectAnswer);

            context.Logger.LogInformation($"[Level1] Normalized user answer: '{normalizedUserAnswer}'");
            context.Logger.LogInformation($"[Level1] Normalized correct answer: '{normalizedCorrectAnswer}'");

            return question.QuestionType switch
            {
                "true_false" => EvaluateTrueFalseAnswer(normalizedUserAnswer, normalizedCorrectAnswer),
                "multiple_choice" => EvaluateMultipleChoiceAnswer(normalizedUserAnswer, normalizedCorrectAnswer),
                "fill_in_the_blank" => EvaluateFillInBlankAnswer(normalizedUserAnswer, normalizedCorrectAnswer),
                "matching" => EvaluateMatchingAnswer(normalizedUserAnswer, normalizedCorrectAnswer),
                "flashcard" => EvaluateFlashcardAnswer(normalizedUserAnswer, normalizedCorrectAnswer),
                _ => EvaluateExactMatch(normalizedUserAnswer, normalizedCorrectAnswer)
            };
        }

        private string NormalizeAnswer(string answer)
        {
            return answer?.Trim().ToLowerInvariant() ?? "";
        }

        private bool EvaluateTrueFalseAnswer(string userAnswer, string correctAnswer)
        {
            // Handle various true/false representations
            var userBool = ParseBooleanAnswer(userAnswer);
            var correctBool = ParseBooleanAnswer(correctAnswer);

            // Debug logging for true/false evaluation
            Console.WriteLine($"[DEBUG] True/False Evaluation:");
            Console.WriteLine($"[DEBUG]   User Answer: '{userAnswer}' -> {userBool}");
            Console.WriteLine($"[DEBUG]   Correct Answer: '{correctAnswer}' -> {correctBool}");
            Console.WriteLine($"[DEBUG]   Match: {userBool == correctBool}");

            return userBool == correctBool;
        }

        private bool EvaluateMultipleChoiceAnswer(string userAnswer, string correctAnswer)
        {
            // Exact match for multiple choice
            return userAnswer.Equals(correctAnswer, StringComparison.OrdinalIgnoreCase);
        }

        private bool EvaluateFillInBlankAnswer(string userAnswer, string correctAnswer)
        {
            // Allow some flexibility for fill-in-the-blank
            return userAnswer.Equals(correctAnswer, StringComparison.OrdinalIgnoreCase) ||
                   userAnswer.Contains(correctAnswer, StringComparison.OrdinalIgnoreCase) ||
                   correctAnswer.Contains(userAnswer, StringComparison.OrdinalIgnoreCase);
        }

        private bool EvaluateMatchingAnswer(string userAnswer, string correctAnswer)
        {
            // For matching questions, expect exact match
            return userAnswer.Equals(correctAnswer, StringComparison.OrdinalIgnoreCase);
        }

        private bool EvaluateFlashcardAnswer(string userAnswer, string correctAnswer)
        {
            // For flashcard self-assessment, accept "remembered", "yes", "correct", etc.
            var positiveResponses = new[] { "remembered", "yes", "correct", "true", "1" };
            var negativeResponses = new[] { "not remembered", "no", "incorrect", "false", "0" };

            if (positiveResponses.Contains(userAnswer))
                return true;
            if (negativeResponses.Contains(userAnswer))
                return false;

            // Fallback to exact match
            return userAnswer.Equals(correctAnswer, StringComparison.OrdinalIgnoreCase);
        }

        private bool EvaluateExactMatch(string userAnswer, string correctAnswer)
        {
            return userAnswer.Equals(correctAnswer, StringComparison.OrdinalIgnoreCase);
        }

        private bool? ParseBooleanAnswer(string answer)
        {
            return answer switch
            {
                "true" or "t" or "yes" or "y" or "1" => true,
                "false" or "f" or "no" or "n" or "0" => false,
                _ => null
            };
        }
    }
}
