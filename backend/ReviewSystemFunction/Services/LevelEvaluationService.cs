using Amazon.Lambda.Core;
using Common.Models;
using Common.Enums;
using Common.Requests;
using Common.Responses;
using System;
using System.Linq;
using System.Threading.Tasks;
using System.Text.RegularExpressions;
using System.Collections.Generic;

namespace ReviewSystemFunction.Services;

/// <summary>
/// Implementation of level evaluation service for the 3-level review system
/// </summary>
public class LevelEvaluationService : ILevelEvaluationService
{
    private readonly ISuperMemoService _superMemoService;

    public LevelEvaluationService(ISuperMemoService superMemoService)
    {
        _superMemoService = superMemoService ?? throw new ArgumentNullException(nameof(superMemoService));
    }

    #region Level 1 Evaluation (Flashcards)

    public async Task<LevelEvaluationResult> EvaluateLevel1Async(
        string atomId, 
        LevelResponseData responseData, 
        Level1Content levelContent,
        ILambdaContext context)
    {
        context.Logger.LogInformation($"Evaluating Level 1 for atom {atomId}");

        if (responseData.GaveUp)
        {
            return new LevelEvaluationResult
            {
                IsCorrect = false,
                Score = 0,
                Feedback = "You gave up on this level. Don't worry, you can try again later.",
                Status = "gave_up",
                PassedLevel = false,
                RequiresRetry = true,
                GaveUp = true,
                TimeSpentMs = responseData.ResponseTimeMs
            };
        }

        // For Level 1, it's binary - either correct or incorrect
        bool isCorrect = false;
        string feedback = "";

        switch (levelContent.QuestionType.ToLower())
        {
            case "multiple_choice":
                isCorrect = responseData.SelectedOption?.Trim().Equals(levelContent.CorrectAnswer?.Trim(), StringComparison.OrdinalIgnoreCase) == true;
                break;
            case "true_false":
                isCorrect = responseData.UserAnswer?.Trim().Equals(levelContent.CorrectAnswer?.Trim(), StringComparison.OrdinalIgnoreCase) == true;
                break;
            case "fill_blank":
                isCorrect = responseData.UserAnswer?.Trim().Equals(levelContent.CorrectAnswer?.Trim(), StringComparison.OrdinalIgnoreCase) == true;
                break;
            default:
                isCorrect = responseData.UserAnswer?.Trim().Equals(levelContent.CorrectAnswer?.Trim(), StringComparison.OrdinalIgnoreCase) == true;
                break;
        }

        if (isCorrect)
        {
            feedback = "Great! You got it right. Moving to Level 2.";
        }
        else
        {
            feedback = $"Incorrect. The correct answer is: {levelContent.CorrectAnswer}";
            if (!string.IsNullOrEmpty(levelContent.Hint))
            {
                feedback += $"\nHint: {levelContent.Hint}";
            }
        }

        return new LevelEvaluationResult
        {
            IsCorrect = isCorrect,
            Score = isCorrect ? 100 : 0,
            Feedback = feedback,
            Status = isCorrect ? "completed" : "failed",
            PassedLevel = isCorrect,
            RequiresRetry = !isCorrect,
            RequiresSelfEvaluation = false, // Level 1 doesn't require self-evaluation
            TimeSpentMs = responseData.ResponseTimeMs
        };
    }

    #endregion

    #region Level 2 Evaluation (Rephrasing)

    public async Task<LevelEvaluationResult> EvaluateLevel2Async(
        string atomId, 
        LevelResponseData responseData, 
        Level2Content levelContent,
        ILambdaContext context)
    {
        context.Logger.LogInformation($"Evaluating Level 2 for atom {atomId}");

        if (responseData.GaveUp)
        {
            return new LevelEvaluationResult
            {
                IsCorrect = false,
                Score = 0,
                Feedback = "You gave up on this level. Review the content and try again.",
                Status = "gave_up",
                PassedLevel = false,
                RequiresRetry = true,
                GaveUp = true,
                TimeSpentMs = responseData.ResponseTimeMs
            };
        }

        var userAnswer = responseData.RephrasedContent ?? responseData.UserAnswer ?? "";
        var keywords = levelContent.Keywords ?? new List<string>();
        var minimumScore = levelContent.MinimumScore;

        // Calculate keyword-based score
        var score = CalculateKeywordScore(userAnswer, keywords);
        var missingKeywords = GetMissingKeywords(userAnswer, keywords);

        string feedback;
        string status;
        bool passedLevel;
        bool requiresRetry;
        bool requiresSelfEvaluation = false;

        if (score >= minimumScore)
        {
            feedback = "Excellent! You demonstrated good understanding. Moving to Level 3.";
            status = "completed";
            passedLevel = true;
            requiresRetry = false;
            requiresSelfEvaluation = score >= 90; // High scorers get self-evaluation option
        }
        else if (score >= 50)
        {
            feedback = $"Partially correct ({score:F0}%). You covered some key points but missed: {string.Join(", ", missingKeywords)}. Please try again.";
            status = "partially_completed";
            passedLevel = false;
            requiresRetry = true;
        }
        else
        {
            feedback = $"The answer needs improvement ({score:F0}%). Please review the content and focus on these key concepts: {string.Join(", ", keywords.Take(3))}";
            status = "failed";
            passedLevel = false;
            requiresRetry = true;
        }

        return new LevelEvaluationResult
        {
            IsCorrect = passedLevel,
            Score = score,
            Feedback = feedback,
            Status = status,
            PassedLevel = passedLevel,
            RequiresRetry = requiresRetry,
            RequiresSelfEvaluation = requiresSelfEvaluation,
            MissingKeywords = missingKeywords.ToArray(),
            TimeSpentMs = responseData.ResponseTimeMs
        };
    }

    #endregion

    #region Level 3 Evaluation (Application)

    public async Task<LevelEvaluationResult> EvaluateLevel3Async(
        string atomId, 
        LevelResponseData responseData, 
        Level3Content levelContent,
        ILambdaContext context)
    {
        context.Logger.LogInformation($"Evaluating Level 3 for atom {atomId}");

        if (responseData.GaveUp)
        {
            return new LevelEvaluationResult
            {
                IsCorrect = false,
                Score = 0,
                Feedback = "You gave up on this level. Practice the concept and try again.",
                Status = "gave_up",
                PassedLevel = false,
                RequiresRetry = true,
                GaveUp = true,
                TimeSpentMs = responseData.ResponseTimeMs
            };
        }

        // For now, implement basic evaluation. In the future, this could integrate with code execution sandboxes
        var userAnswer = responseData.CodeSubmission ?? responseData.ApplicationAnswer ?? responseData.UserAnswer ?? "";
        var expectedOutput = levelContent.ExpectedOutput ?? "";

        double score;
        string feedback;
        bool passedLevel;

        if (levelContent.EvaluationType == "output_match")
        {
            // Exact match evaluation
            bool exactMatch = userAnswer.Trim().Equals(expectedOutput.Trim(), StringComparison.OrdinalIgnoreCase);
            score = exactMatch ? 100 : 0;
            
            if (exactMatch)
            {
                feedback = "Perfect! You applied the knowledge correctly. This atom is now mastered!";
                passedLevel = true;
            }
            else
            {
                feedback = $"Not quite right. Expected: {expectedOutput}. Your answer: {userAnswer}. Review the concept and try again.";
                passedLevel = false;
            }
        }
        else if (levelContent.EvaluationType == "keyword_based")
        {
            // Use keyword-based evaluation similar to Level 2
            var keywords = levelContent.TestCases ?? new List<string>();
            score = CalculateKeywordScore(userAnswer, keywords);
            passedLevel = score >= 80;
            
            if (passedLevel)
            {
                feedback = $"Great application! ({score:F0}%) You demonstrated practical understanding.";
            }
            else
            {
                feedback = $"Good attempt ({score:F0}%), but the application needs refinement. Focus on the key requirements.";
            }
        }
        else
        {
            // Default to partial credit based on content similarity
            score = CalculateContentSimilarity(userAnswer, expectedOutput);
            passedLevel = score >= 70;
            
            if (passedLevel)
            {
                feedback = $"Well done! ({score:F0}%) You successfully applied the concept.";
            }
            else
            {
                feedback = $"The application needs work ({score:F0}%). Review the requirements and try again.";
            }
        }

        return new LevelEvaluationResult
        {
            IsCorrect = passedLevel,
            Score = score,
            Feedback = feedback,
            Status = passedLevel ? "completed" : (score >= 50 ? "partially_completed" : "failed"),
            PassedLevel = passedLevel,
            RequiresRetry = !passedLevel,
            RequiresSelfEvaluation = score >= 85, // High scorers get self-evaluation
            TimeSpentMs = responseData.ResponseTimeMs
        };
    }

    #endregion

    #region Helper Methods

    private double CalculateKeywordScore(string userAnswer, List<string> keywords)
    {
        if (keywords == null || keywords.Count == 0)
            return 0;

        var userAnswerLower = userAnswer.ToLower();
        var matchedKeywords = keywords.Count(keyword => 
            userAnswerLower.Contains(keyword.ToLower()));

        return (double)matchedKeywords / keywords.Count * 100;
    }

    private List<string> GetMissingKeywords(string userAnswer, List<string> keywords)
    {
        if (keywords == null || keywords.Count == 0)
            return new List<string>();

        var userAnswerLower = userAnswer.ToLower();
        return keywords.Where(keyword => 
            !userAnswerLower.Contains(keyword.ToLower())).ToList();
    }

    private double CalculateContentSimilarity(string userAnswer, string expectedOutput)
    {
        // Simple similarity calculation based on common words
        var userWords = Regex.Split(userAnswer.ToLower(), @"\W+").Where(w => w.Length > 2).ToHashSet();
        var expectedWords = Regex.Split(expectedOutput.ToLower(), @"\W+").Where(w => w.Length > 2).ToHashSet();

        if (expectedWords.Count == 0)
            return 0;

        var commonWords = userWords.Intersect(expectedWords).Count();
        return (double)commonWords / expectedWords.Count * 100;
    }

    #endregion

    #region Review Scheduling

    public async Task<ReviewScheduleResult> CalculateNextReviewAsync(
        string atomId,
        int level,
        LevelEvaluationResult evaluationResult,
        ReviewAtom atom,
        ILambdaContext context)
    {
        context.Logger.LogInformation($"Calculating next review for atom {atomId}, level {level}");

        var now = DateTime.UtcNow;
        var result = new ReviewScheduleResult();

        // Determine base interval based on level and performance
        int baseIntervalDays = level switch
        {
            1 => 1,  // Level 1: 1 day base
            2 => 3,  // Level 2: 3 days base
            3 => 7,  // Level 3: 7 days base
            _ => 1
        };

        if (evaluationResult.PassedLevel)
        {
            // Successful completion - use spaced repetition
            var correctCount = level switch
            {
                1 => atom.Level1CorrectCount + 1,
                2 => atom.Level2CorrectCount + 1,
                3 => atom.Level3CorrectCount + 1,
                _ => 1
            };

            var intervalDays = CalculateSpacedRepetitionInterval(correctCount, baseIntervalDays);
            result.NextReviewDate = now.AddDays(intervalDays).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            result.IntervalDays = intervalDays;
            result.NewLevelStatus = AtomLevelStatus.Completed;
            result.UnlockNextLevel = level < 3;
            result.ScheduleReason = $"Level {level} completed successfully";

            // Update mastery status
            if (level == 3)
            {
                result.NewMasteryStatus = AtomMasteryStatus.Mastered;
            }
            else
            {
                result.NewMasteryStatus = AtomMasteryStatus.InProgress;
            }
        }
        else if (evaluationResult.GaveUp)
        {
            // User gave up - schedule for earlier review
            var intervalHours = level switch
            {
                1 => 12, // 12 hours for Level 1
                2 => 24, // 1 day for Level 2
                3 => 24, // 1 day for Level 3
                _ => 12
            };

            result.NextReviewDate = now.AddHours(intervalHours).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            result.IntervalDays = 0;
            result.NewLevelStatus = AtomLevelStatus.Failed;
            result.UnlockNextLevel = false;
            result.NewMasteryStatus = AtomMasteryStatus.NotRemembered;
            result.ScheduleReason = $"User gave up on level {level}";
        }
        else
        {
            // Failed or partially completed - schedule for retry
            var intervalHours = evaluationResult.Status == "partially_completed" ?
                (level == 2 ? 24 : 12) : // Partial: 1 day for L2, 12h for others
                12; // Failed: 12 hours

            result.NextReviewDate = now.AddHours(intervalHours).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            result.IntervalDays = 0;
            result.NewLevelStatus = evaluationResult.Status == "partially_completed" ?
                AtomLevelStatus.PartiallyCompleted : AtomLevelStatus.Failed;
            result.UnlockNextLevel = false;
            result.NewMasteryStatus = AtomMasteryStatus.NeedsReview;
            result.ScheduleReason = $"Level {level} {evaluationResult.Status}";
        }

        // Use SuperMemo service for ease factor calculation if available
        try
        {
            var superMemoResult = await _superMemoService.CalculateNextReviewIntervalAsync(
                atom,
                evaluationResult.Score / 100.0,
                evaluationResult.TimeSpentMs,
                context);

            result.EaseFactor = superMemoResult.EaseFactor;
        }
        catch (Exception ex)
        {
            context.Logger.LogWarning($"Could not calculate ease factor: {ex.Message}");
            result.EaseFactor = 2.5; // Default ease factor
        }

        return result;
    }

    public NextAction DetermineNextAction(
        LevelEvaluationResult evaluationResult,
        ReviewAtom atom,
        int currentLevel,
        bool requiresSelfEvaluation = false)
    {
        if (evaluationResult.GaveUp)
        {
            return new NextAction
            {
                Action = "next_atom",
                Message = "Moving to the next atom. This atom will be scheduled for review later.",
                RequiresSelfEvaluation = false
            };
        }

        if (evaluationResult.RequiresSelfEvaluation || requiresSelfEvaluation)
        {
            return new NextAction
            {
                Action = "self_evaluate",
                Message = "Great score! Please evaluate your confidence before we continue.",
                RequiresSelfEvaluation = true
            };
        }

        if (evaluationResult.PassedLevel)
        {
            if (currentLevel < 3)
            {
                return new NextAction
                {
                    Action = "next_level",
                    Message = $"Excellent! Moving to Level {currentLevel + 1}.",
                    RequiresSelfEvaluation = false
                };
            }
            else
            {
                return new NextAction
                {
                    Action = "next_atom",
                    Message = "Congratulations! You've mastered this atom. Moving to the next one.",
                    RequiresSelfEvaluation = false
                };
            }
        }
        else if (evaluationResult.RequiresRetry)
        {
            return new NextAction
            {
                Action = "retry_level",
                Message = "Let's try this level again. Review the feedback and give it another shot.",
                RequiresSelfEvaluation = false,
                DelayBeforeNextMs = 2000 // 2 second delay
            };
        }
        else
        {
            return new NextAction
            {
                Action = "next_atom",
                Message = "Moving to the next atom. This one will be scheduled for review.",
                RequiresSelfEvaluation = false
            };
        }
    }

    public async Task<string[]> GenerateImprovementSuggestionsAsync(
        LevelEvaluationResult evaluationResult,
        int level,
        ILambdaContext context)
    {
        var suggestions = new List<string>();

        switch (level)
        {
            case 1:
                if (!evaluationResult.PassedLevel)
                {
                    suggestions.Add("Review the key concepts and definitions");
                    suggestions.Add("Pay attention to specific terminology");
                    suggestions.Add("Take your time to read the question carefully");
                }
                break;

            case 2:
                if (evaluationResult.Score < 80)
                {
                    suggestions.Add("Include more key concepts in your explanation");
                    suggestions.Add("Try to explain the concept in your own words");
                    suggestions.Add("Focus on the main ideas rather than minor details");

                    if (evaluationResult.MissingKeywords?.Length > 0)
                    {
                        suggestions.Add($"Make sure to mention: {string.Join(", ", evaluationResult.MissingKeywords)}");
                    }
                }
                break;

            case 3:
                if (!evaluationResult.PassedLevel)
                {
                    suggestions.Add("Think about real-world applications of this concept");
                    suggestions.Add("Break down the problem into smaller steps");
                    suggestions.Add("Review similar examples and practice patterns");
                    suggestions.Add("Focus on the practical implementation details");
                }
                break;
        }

        if (evaluationResult.TimeSpentMs < 5000) // Less than 5 seconds
        {
            suggestions.Add("Take more time to think through your answer");
        }

        return suggestions.ToArray();
    }

    #endregion

    #region Private Helper Methods

    private int CalculateSpacedRepetitionInterval(int correctCount, int baseDays)
    {
        // SM2-like algorithm
        if (correctCount == 0) return 1;
        if (correctCount == 1) return baseDays;

        return (int)(baseDays * Math.Pow(2, correctCount - 1));
    }

    #endregion
}
