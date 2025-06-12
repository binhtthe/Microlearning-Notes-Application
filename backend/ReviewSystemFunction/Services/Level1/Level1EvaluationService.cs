using Amazon.Lambda.Core;
using Common.Responses;
using System;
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
            context.Logger.LogInformation($"[Level1] User answer: '{userAnswer}', Correct answer: '{question.CorrectAnswer}'");

            var isCorrect = EvaluateAnswer(question, userAnswer, context);
            var score = CalculateLevel1Score(isCorrect);
            var feedback = GenerateLevel1Feedback(isCorrect, question.CorrectAnswer, question.QuestionType);

            context.Logger.LogInformation($"[Level1] Evaluation result - IsCorrect: {isCorrect}, Score: {score}");

            return new Level1EvaluationResult
            {
                IsCorrect = isCorrect,
                Score = score,
                Feedback = feedback,
                Explanation = question.Guidance,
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
                return $"❌ Incorrect. The correct answer is: {correctAnswer}. Try to remember this key concept!";
            }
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
