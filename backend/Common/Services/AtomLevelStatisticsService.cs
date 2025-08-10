using Common.Models;
using Amazon.Lambda.Core;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Common.Services
{
    /// <summary>
    /// Service to enrich atoms with level statistics and next review level information
    /// Enhanced to read real statistics from UnifiedAttempts table
    /// </summary>
    public class AtomLevelStatisticsService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _unifiedAttemptsTableName;

        public AtomLevelStatisticsService(IAmazonDynamoDB? dynamoDbClient = null)
        {
            _dynamoDbClient = dynamoDbClient ?? new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            _unifiedAttemptsTableName = Environment.GetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME") ?? "UnifiedAttempts";
        }

        /// <summary>
        /// Enriches a list of atoms with real level statistics from UnifiedAttempts table
        /// </summary>
        public async Task<List<UnifiedAtomForReview>> EnrichAtomsWithLevelStatisticsAsync(
            List<Atom> atoms,
            string userId,
            ILambdaContext? context = null)
        {
            if (atoms == null || !atoms.Any())
            {
                return new List<UnifiedAtomForReview>();
            }

            var enrichedAtoms = new List<UnifiedAtomForReview>();

            foreach (var atom in atoms)
            {
                try
                {
                    // Create atom with default statistics first
                    var enrichedAtom = CreateDefaultUnifiedAtomForReview(atom);

                    // Calculate real statistics from UnifiedAttempts table
                    await CalculateAtomStatisticsFromAttemptsAsync(enrichedAtom, userId, context);

                    // Calculate level status based on attempt data
                    CalculateLevelStatuses(enrichedAtom);

                    enrichedAtoms.Add(enrichedAtom);
                }
                catch (Exception ex)
                {
                    context?.Logger?.LogError($"Error enriching atom {atom.AtomId}: {ex.Message}");

                    // Add atom with default statistics if enrichment fails
                    var defaultAtom = CreateDefaultUnifiedAtomForReview(atom);
                    enrichedAtoms.Add(defaultAtom);
                }
            }

            return enrichedAtoms;
        }



        /// <summary>
        /// Creates a default UnifiedAtomForReview for atoms without attempt data
        /// </summary>
        private UnifiedAtomForReview CreateDefaultUnifiedAtomForReview(Atom atom)
        {
            return new UnifiedAtomForReview
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                Title = atom.Title,
                Content = atom.Content,
                NoteId = atom.NoteId,
                Type = atom.Type ?? "concept",
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                DifficultyScore = (double)(atom.DifficultyScore ?? 0.5m),
                ImportanceScore = (double)(atom.ImportanceScore ?? 0.5m),
                CurrentLevel = 1, // Will be recalculated based on attempt data
                MaxLevel = 3,

                // Default level statistics (never reviewed)
                Level1Status = "not_started",
                Level2Status = "locked",
                Level3Status = "locked",
                Level1AttemptCount = 0,
                Level1CorrectCount = 0,
                LastLevel1QuestionType = "",
                LastLevel1Date = "",
                BestLevel1Score = 0,
                LastLevel2QuestionType = "",
                LastLevel2Date = "",
                BestLevel2Score = 0,
                Level3Unlocked = false,
                LastLevel3QuestionType = "",
                LastLevel3Date = "",
                LastLevel3Score = 0,
                Level3Mastered = false,
                Level1Mastery = 0.0,
                Level2Mastery = 0.0,
                Level3Mastery = 0.0,
                HasAchievedFullMastery = false,
                LastReviewDate = ""
            };
        }

        /// <summary>
        /// Calculate current statistics from UnifiedAttempts table
        /// Based on UnifiedSessionDataService.CalculateAtomStatisticsFromAttemptsAsync
        /// </summary>
        private async Task CalculateAtomStatisticsFromAttemptsAsync(UnifiedAtomForReview atom, string userId, ILambdaContext? context)
        {
            try
            {
                // Query UnifiedAttempts table for this atom's attempt history
                var request = new ScanRequest
                {
                    TableName = _unifiedAttemptsTableName,
                    FilterExpression = "AtomId = :atomId AND UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":atomId"] = new AttributeValue { S = atom.AtomId },
                        [":userId"] = new AttributeValue { S = userId }
                    }
                };

                var response = await _dynamoDbClient.ScanAsync(request);
                var attempts = new List<UnifiedAttempt>();

                foreach (var item in response.Items)
                {
                    var attempt = new UnifiedAttempt
                    {
                        AttemptId = item.ContainsKey("AttemptId") ? item["AttemptId"].S : "",
                        AtomId = item.ContainsKey("AtomId") ? item["AtomId"].S : "",
                        UserId = item.ContainsKey("UserId") ? item["UserId"].S : "",
                        Level = item.ContainsKey("Level") && int.TryParse(item["Level"].N, out var level) ? level : 1,
                        QuestionType = item.ContainsKey("QuestionType") ? item["QuestionType"].S : "",
                        IsCorrect = item.ContainsKey("IsCorrect") && bool.TryParse(item["IsCorrect"].BOOL.ToString(), out var isCorrect) && isCorrect,
                        Score = item.ContainsKey("Score") && int.TryParse(item["Score"].N, out var score) ? score : 0,
                        Timestamp = item.ContainsKey("Timestamp") && DateTime.TryParse(item["Timestamp"].S, out var timestamp) ? timestamp : DateTime.UtcNow
                    };
                    attempts.Add(attempt);
                }

                // Calculate Level 1 statistics
                var level1Attempts = attempts.Where(a => a.Level == 1).ToList();
                atom.Level1AttemptCount = level1Attempts.Count;
                atom.Level1CorrectCount = level1Attempts.Count(a => a.IsCorrect);
                atom.BestLevel1Score = level1Attempts.Any() ? level1Attempts.Max(a => a.Score) : 0;
                atom.LastLevel1Date = level1Attempts.Any() ? level1Attempts.Max(a => a.Timestamp).ToString("yyyy-MM-dd") : null;
                atom.LastLevel1QuestionType = level1Attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault()?.QuestionType;
                atom.Level1Mastery = level1Attempts.Any() ? level1Attempts.Max(a => a.Score) / 100.0 : 0.0;

                // Calculate Level 2 statistics
                var level2Attempts = attempts.Where(a => a.Level == 2).ToList();
                atom.BestLevel2Score = level2Attempts.Any() ? level2Attempts.Max(a => a.Score) : 0;
                atom.LastLevel2Date = level2Attempts.Any() ? level2Attempts.Max(a => a.Timestamp).ToString("yyyy-MM-dd") : null;
                atom.LastLevel2QuestionType = level2Attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault()?.QuestionType;
                atom.Level2Mastery = level2Attempts.Any() ? level2Attempts.Max(a => a.Score) / 100.0 : 0.0;

                // Calculate Level 3 statistics
                var level3Attempts = attempts.Where(a => a.Level == 3).ToList();
                atom.LastLevel3Score = level3Attempts.Any() ? level3Attempts.Max(a => a.Score) : 0;
                atom.LastLevel3Date = level3Attempts.Any() ? level3Attempts.Max(a => a.Timestamp).ToString("yyyy-MM-dd") : null;
                atom.LastLevel3QuestionType = level3Attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault()?.QuestionType;
                atom.Level3Mastery = level3Attempts.Any() ? level3Attempts.Max(a => a.Score) / 100.0 : 0.0;
                atom.Level3Mastered = atom.Level3Mastery >= 0.5; // 50% mastery threshold (>= 50 score)
                atom.Level3Unlocked = level2Attempts.Any(a => a.Score >= 70); // Level 3 unlocked if Level 2 score >= 70

                // Calculate overall mastery
                atom.HasAchievedFullMastery = atom.Level1Mastery >= 0.8 && atom.Level2Mastery >= 0.8 && atom.Level3Mastery >= 0.5;

                context?.Logger?.LogInformation($"[AtomLevelStatistics] Calculated statistics for atom {atom.AtomId}: L1={atom.Level1AttemptCount} attempts, L2={atom.Level2Mastery:F2} mastery, L3={atom.Level3Mastery:F2} mastery");
            }
            catch (Exception ex)
            {
                context?.Logger?.LogError($"[AtomLevelStatistics] Error calculating statistics for atom {atom.AtomId}: {ex.Message}");
                // Leave default values on error
            }
        }

        /// <summary>
        /// Calculate level statuses based on attempt data and mastery scores
        /// </summary>
        private void CalculateLevelStatuses(UnifiedAtomForReview atom)
        {
            // Level 1 status
            if (atom.Level1AttemptCount == 0)
            {
                atom.Level1Status = "not_started";
            }
            else if (atom.Level1Mastery >= 0.7) // 70% threshold for completion
            {
                atom.Level1Status = "completed";
            }
            else
            {
                atom.Level1Status = "failed";
            }

            // Level 2 status
            if (atom.Level1Status != "completed")
            {
                atom.Level2Status = "locked";
            }
            else if (atom.BestLevel2Score == 0)
            {
                atom.Level2Status = "not_started";
            }
            else if (atom.Level2Mastery >= 0.7) // 70% threshold for completion
            {
                atom.Level2Status = "completed";
            }
            else
            {
                atom.Level2Status = "failed";
            }

            // Level 3 status
            if (atom.Level2Status != "completed")
            {
                atom.Level3Status = "locked";
            }
            else if (atom.LastLevel3Score == 0)
            {
                atom.Level3Status = "not_started";
            }
            else if (atom.Level3Mastery >= 0.5) // 50% threshold for completion
            {
                atom.Level3Status = "completed";
            }
            else
            {
                atom.Level3Status = "failed";
            }

            // Update CurrentLevel using NextReviewLevelService
            atom.CurrentLevel = NextReviewLevelService.DetermineNextReviewLevel(atom);
        }
    }
}
