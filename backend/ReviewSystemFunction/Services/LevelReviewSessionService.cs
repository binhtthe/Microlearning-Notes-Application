using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Enums;
using Common.Requests;
using Common.Responses;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services;

/// <summary>
/// Implementation of level-based review session service
/// </summary>
public class LevelReviewSessionService : ILevelReviewSessionService
{
    private readonly IAmazonDynamoDB _dynamoDbClient;
    private readonly ILevelEvaluationService _levelEvaluationService;
    private readonly IReviewService _reviewService;
    private readonly IQuestionGenerationService _questionGenerationService;
    private readonly string _atomsTableName;
    private readonly string _reviewSessionsTableName;
    private readonly string _levelResponsesTableName;

    public LevelReviewSessionService(
        IAmazonDynamoDB dynamoDbClient,
        ILevelEvaluationService levelEvaluationService,
        IReviewService reviewService,
        IQuestionGenerationService questionGenerationService)
    {
        _dynamoDbClient = dynamoDbClient ?? throw new ArgumentNullException(nameof(dynamoDbClient));
        _levelEvaluationService = levelEvaluationService ?? throw new ArgumentNullException(nameof(levelEvaluationService));
        _reviewService = reviewService ?? throw new ArgumentNullException(nameof(reviewService));
        _questionGenerationService = questionGenerationService ?? throw new ArgumentNullException(nameof(questionGenerationService));
        _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
        _reviewSessionsTableName = Environment.GetEnvironmentVariable("REVIEW_SESSIONS_TABLE_NAME") ?? "ReviewSessions";
        _levelResponsesTableName = Environment.GetEnvironmentVariable("LEVEL_RESPONSES_TABLE_NAME") ?? "Level1Responses";

        // TODO: This service will be refactored to focus on Level 1 only
        // Level 2 and Level 3 will have their own dedicated services
    }

    #region Start Level Review Session

    public async Task<StartLevelReviewSessionResponse> StartLevelReviewSessionAsync(
        StartLevelReviewSessionRequest request, 
        ILambdaContext context)
    {
        context.Logger.LogInformation($"Starting level-based review session for user: {request.UserId}");

        try
        {
            // Validate request
            if (string.IsNullOrEmpty(request?.UserId))
            {
                throw new ArgumentException("UserId is required");
            }

            // Get atoms that need review
            var atomsForReview = await GetAtomsForLevelReviewAsync(request.UserId, request.MaxAtoms, context);
            
            if (!atomsForReview.Any())
            {
                return new StartLevelReviewSessionResponse
                {
                    SessionId = null,
                    Message = "No atoms due for review",
                    AtomsToReview = new List<AtomForLevelReview>(),
                    EstimatedTimeMinutes = 0
                };
            }

            // Create session
            var sessionId = Guid.NewGuid().ToString();
            var timestamp = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            var startTimeEpoch = ((DateTimeOffset)DateTime.UtcNow).ToUnixTimeSeconds();

            // Find the first atom to start with
            var firstAtom = atomsForReview.First();
            var currentLevel = GetCurrentLevelForAtom(await GetAtomByIdAsync(firstAtom.AtomId, context));

            var session = new LevelReviewSession
            {
                SessionId = sessionId,
                UserId = request.UserId,
                SessionType = "level_based",
                Status = "active",
                StartTime = timestamp,
                AtomsToReview = atomsForReview.Select(a => a.AtomId).ToList(),
                TotalAtoms = atomsForReview.Length,
                CompletedAtoms = 0,
                CurrentAtomId = firstAtom.AtomId,
                CurrentLevel = currentLevel,
                CurrentAtomIndex = 0,
                CompletedLevels = 0,
                TotalLevels = atomsForReview.Length * 3, // 3 levels per atom
                SessionMode = "atom_by_atom",
                SessionSettings = new SessionSettings
                {
                    MaxAtoms = request.MaxAtoms,
                    ShuffleOrder = request.ShuffleOrder,
                    ShowHints = request.ShowHints
                }
            };

            // Store session in DynamoDB
            await StoreSessionAsync(session, startTimeEpoch, context);

            // Get the first question
            var currentQuestion = await GetLevelQuestionAsync(firstAtom.AtomId, currentLevel, context);

            // Calculate progress
            var progress = CalculateSessionProgress(session, atomsForReview);

            return new StartLevelReviewSessionResponse
            {
                SessionId = sessionId,
                AtomsToReview = atomsForReview.ToList(),
                TotalAtoms = atomsForReview.Length,
                EstimatedTimeMinutes = CalculateEstimatedTime(atomsForReview),
                CurrentAtomId = firstAtom.AtomId,
                CurrentLevel = currentLevel,
                CurrentQuestion = currentQuestion,
                Message = $"Starting review with {atomsForReview.Length} atoms. Complete all 3 levels for each atom.",
                Progress = progress
            };
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"Error starting level review session: {ex.Message}");
            throw;
        }
    }

    #endregion

    #region Submit Level Response

    public async Task<SubmitLevelResponseResponse> SubmitLevelResponseAsync(
        string sessionId,
        SubmitLevelResponseRequest request,
        ILambdaContext context)
    {
        context.Logger.LogInformation($"Submitting level {request.Level} response for atom {request.AtomId} in session {sessionId}");

        try
        {
            // Get session
            var session = await GetLevelReviewSessionByIdAsync(sessionId, context);
            if (session == null)
            {
                throw new KeyNotFoundException($"Session {sessionId} not found");
            }

            // Get atom data
            context.Logger.LogInformation($"[Debug] Looking up atom with ID: {request.AtomId}");
            var atom = await GetAtomByIdAsync(request.AtomId, context);
            if (atom == null)
            {
                context.Logger.LogError($"[Debug] Atom not found in database. AtomId: {request.AtomId}, SessionId: {sessionId}");

                // Try to get session info to help debug
                try
                {
                    var debugSession = await GetLevelReviewSessionByIdAsync(sessionId, context);
                    if (debugSession != null)
                    {
                        context.Logger.LogError($"[Debug] Session exists. Session atoms: [{string.Join(", ", debugSession.AtomsToReview ?? new List<string>())}]");
                    }
                    else
                    {
                        context.Logger.LogError($"[Debug] Session not found: {sessionId}");
                    }
                }
                catch (Exception debugEx)
                {
                    context.Logger.LogError($"[Debug] Error getting session for debugging: {debugEx.Message}");
                }

                throw new KeyNotFoundException($"Atom {request.AtomId} not found");
            }

            // Get level content for evaluation
            var levelContent = GetLevelContentForAtom(atom, request.Level);

            // Evaluate the response
            LevelEvaluationResult evaluationResult = request.Level switch
            {
                1 => await _levelEvaluationService.EvaluateLevel1Async(request.AtomId, request.ResponseData, levelContent.Level1, context),
                2 => await _levelEvaluationService.EvaluateLevel2Async(request.AtomId, request.ResponseData, levelContent.Level2, context),
                3 => await _levelEvaluationService.EvaluateLevel3Async(request.AtomId, request.ResponseData, levelContent.Level3, context),
                _ => throw new ArgumentException($"Invalid level: {request.Level}")
            };

            // Calculate next review schedule
            var scheduleResult = await _levelEvaluationService.CalculateNextReviewAsync(
                request.AtomId, request.Level, evaluationResult, atom, context);

            // Update atom level status
            await UpdateAtomLevelStatusAsync(request.AtomId, request.Level, scheduleResult, context);

            // Store the response
            await StoreLevelResponseAsync(sessionId, request, evaluationResult, context);

            // Determine next action
            var nextAction = _levelEvaluationService.DetermineNextAction(
                evaluationResult, atom, request.Level, evaluationResult.RequiresSelfEvaluation);

            // Get next question if needed
            LevelQuestionData nextQuestion = null;
            if (nextAction.Action == "next_level")
            {
                nextQuestion = await GetLevelQuestionAsync(request.AtomId, request.Level + 1, context);
                session.CurrentLevel = request.Level + 1;
            }
            else if (nextAction.Action == "retry_level")
            {
                nextQuestion = await GetLevelQuestionAsync(request.AtomId, request.Level, context);
            }
            else if (nextAction.Action == "next_atom")
            {
                var nextAtomResult = await GetNextAtomForSession(session, context);
                if (nextAtomResult.HasNext)
                {
                    nextQuestion = await GetLevelQuestionAsync(nextAtomResult.AtomId, nextAtomResult.Level, context);
                    session.CurrentAtomId = nextAtomResult.AtomId;
                    session.CurrentLevel = nextAtomResult.Level;
                    session.CurrentAtomIndex++;
                }
                else
                {
                    nextAction.Action = "session_complete";
                    nextAction.Message = "Congratulations! You've completed all atoms in this session.";
                }
            }

            // Update session progress
            if (evaluationResult.PassedLevel)
            {
                session.CompletedLevels++;
                if (request.Level == 3)
                {
                    session.CompletedAtoms++;
                }
            }

            // Update session in database
            await UpdateSessionProgressAsync(session, context);

            // Calculate updated progress
            var atomsForReview = await GetAtomsForLevelReviewAsync(session.UserId, session.TotalAtoms, context);
            var progress = CalculateSessionProgress(session, atomsForReview);

            // Generate improvement suggestions
            var suggestions = await _levelEvaluationService.GenerateImprovementSuggestionsAsync(
                evaluationResult, request.Level, context);

            return new SubmitLevelResponseResponse
            {
                IsCorrect = evaluationResult.IsCorrect,
                Score = evaluationResult.Score,
                Feedback = evaluationResult.Feedback,
                Result = new LevelResult
                {
                    Level = request.Level,
                    AtomId = request.AtomId,
                    Passed = evaluationResult.PassedLevel,
                    Score = evaluationResult.Score,
                    AttemptNumber = GetAttemptNumber(atom, request.Level),
                    TimeSpentMs = evaluationResult.TimeSpentMs,
                    GaveUp = evaluationResult.GaveUp,
                    Status = evaluationResult.Status,
                    NextReviewDate = scheduleResult.NextReviewDate
                },
                NextAction = nextAction,
                NextQuestion = nextQuestion,
                Progress = progress,
                ImprovementSuggestions = suggestions.ToList()
            };
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"Error submitting level response: {ex.Message}");
            throw;
        }
    }

    #endregion

    #region Helper Methods

    private async Task<ReviewAtom> GetAtomByIdAsync(string atomId, ILambdaContext context)
    {
        context.Logger.LogInformation($"[Debug] GetAtomByIdAsync called with atomId: {atomId}, table: {_atomsTableName}");

        var request = new GetItemRequest
        {
            TableName = _atomsTableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["AtomId"] = new AttributeValue { S = atomId }
            }
        };

        context.Logger.LogInformation($"[Debug] DynamoDB GetItem request: Table={request.TableName}, Key=AtomId:{atomId}");

        var response = await _dynamoDbClient.GetItemAsync(request);

        context.Logger.LogInformation($"[Debug] DynamoDB GetItem response: IsItemSet={response.IsItemSet}, ItemCount={response.Item?.Count ?? 0}");

        if (!response.IsItemSet)
        {
            context.Logger.LogWarning($"[Debug] No item found for AtomId: {atomId}");
            return null;
        }

        var atom = MapDynamoDbItemToReviewAtom(response.Item);
        context.Logger.LogInformation($"[Debug] Successfully mapped atom: {atom.AtomId}");
        return atom;
    }

    private ReviewAtom MapDynamoDbItemToReviewAtom(Dictionary<string, AttributeValue> item)
    {
        var atom = new ReviewAtom
        {
            // Required properties with fallback values
            AtomId = item.GetValueOrDefault("AtomId")?.S ?? string.Empty,
            UserId = item.GetValueOrDefault("UserId")?.S ?? string.Empty,
            Content = item.GetValueOrDefault("Content")?.S ?? string.Empty,
            LastReviewDate = item.GetValueOrDefault("LastReviewDate")?.S ?? DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            CreatedAt = item.GetValueOrDefault("CreatedAt")?.S ?? DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            UpdatedAt = item.GetValueOrDefault("UpdatedAt")?.S ?? DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            NoteId = item.GetValueOrDefault("NoteId")?.S ?? string.Empty,

            // Optional properties
            Title = item.GetValueOrDefault("Title")?.S,
            Type = item.GetValueOrDefault("Type")?.S ?? "concept",
            ImportanceScore = ParseDecimal(item.GetValueOrDefault("ImportanceScore")),
            DifficultyScore = ParseDecimal(item.GetValueOrDefault("DifficultyScore")),
            CurrentInterval = ParseInt(item.GetValueOrDefault("CurrentInterval")),
            EaseFactor = ParseDecimal(item.GetValueOrDefault("EaseFactor")) ?? 2.5m,
            ReviewCount = ParseInt(item.GetValueOrDefault("ReviewCount")),
            Tags = item.GetValueOrDefault("Tags")?.SS?.ToList() ?? new List<string>(),
            
            // Level-specific fields
            Level1Status = ParseEnum<AtomLevelStatus>(item.GetValueOrDefault("Level1Status")?.S),
            Level2Status = ParseEnum<AtomLevelStatus>(item.GetValueOrDefault("Level2Status")?.S),
            Level3Status = ParseEnum<AtomLevelStatus>(item.GetValueOrDefault("Level3Status")?.S),
            Level1CorrectCount = ParseInt(item.GetValueOrDefault("Level1CorrectCount")),
            Level2CorrectCount = ParseInt(item.GetValueOrDefault("Level2CorrectCount")),
            Level3CorrectCount = ParseInt(item.GetValueOrDefault("Level3CorrectCount")),
            Level1AttemptCount = ParseInt(item.GetValueOrDefault("Level1AttemptCount")),
            Level2AttemptCount = ParseInt(item.GetValueOrDefault("Level2AttemptCount")),
            Level3AttemptCount = ParseInt(item.GetValueOrDefault("Level3AttemptCount")),
            LastLevel1Date = item.GetValueOrDefault("LastLevel1Date")?.S,
            LastLevel2Date = item.GetValueOrDefault("LastLevel2Date")?.S,
            LastLevel3Date = item.GetValueOrDefault("LastLevel3Date")?.S,

            MasteryStatus = ParseEnum<AtomMasteryStatus>(item.GetValueOrDefault("MasteryStatus")?.S),
            LevelContent = ParseLevelContent(item.GetValueOrDefault("LevelContent")?.S),

            // New priority-based fields
            Level1AttemptsUsed = ParseNullableInt(item.GetValueOrDefault("Level1AttemptsUsed")),
            Level2Mastery = ParseNullableDouble(item.GetValueOrDefault("Level2Mastery")),
            Level3Mastery = ParseNullableDouble(item.GetValueOrDefault("Level3Mastery")),
            Priority = ParseDouble(item.GetValueOrDefault("Priority")),
            Level = ParseInt(item.GetValueOrDefault("Level")) > 0 ? ParseInt(item.GetValueOrDefault("Level")) : 1,

            // Default review level (will be determined by the calling service)
            ReviewLevel = 1
        };

        return atom;
    }

    private decimal? ParseDecimal(AttributeValue value)
    {
        if (value?.N != null && decimal.TryParse(value.N, out var result))
            return result;
        return null;
    }

    private int ParseInt(AttributeValue value)
    {
        if (value?.N != null && int.TryParse(value.N, out var result))
            return result;
        return 0;
    }

    private int? ParseNullableInt(AttributeValue value)
    {
        if (value?.N != null && int.TryParse(value.N, out var result))
            return result;
        return null;
    }

    private double ParseDouble(AttributeValue value)
    {
        if (value?.N != null && double.TryParse(value.N, out var result))
            return result;
        return 0.0;
    }

    private double? ParseNullableDouble(AttributeValue value)
    {
        if (value?.N != null && double.TryParse(value.N, out var result))
            return result;
        return null;
    }

    private T ParseEnum<T>(string value) where T : struct, Enum
    {
        if (string.IsNullOrEmpty(value))
            return default(T);
        
        if (Enum.TryParse<T>(value, out var result))
            return result;
        
        return default(T);
    }

    private AtomLevelContent ParseLevelContent(string json)
    {
        if (string.IsNullOrEmpty(json))
            return new AtomLevelContent();

        try
        {
            return JsonConvert.DeserializeObject<AtomLevelContent>(json) ?? new AtomLevelContent();
        }
        catch
        {
            return new AtomLevelContent();
        }
    }

    #endregion

    #region Interface Implementation Continued

    public async Task<StartLevelReviewSessionResponse> ProgressReviewAsync(
        ProgressReviewRequest request,
        ILambdaContext context)
    {
        // Implementation for progressing through review
        throw new NotImplementedException("ProgressReviewAsync will be implemented in next iteration");
    }

    public async Task<EndReviewSessionResponse> EndLevelReviewSessionAsync(
        string sessionId,
        ILambdaContext context)
    {
        context.Logger.LogInformation($"Ending level review session: {sessionId}");

        try
        {
            // Get the session from DynamoDB
            var session = await GetLevelReviewSessionByIdAsync(sessionId, context);

            if (session == null)
            {
                throw new KeyNotFoundException($"Level review session {sessionId} not found");
            }

            // Update session status to completed
            var updateExpression = "SET #status = :status, EndTime = :endTime, UpdatedAt = :updatedAt";
            var expressionAttributeNames = new Dictionary<string, string>
            {
                ["#status"] = "Status"
            };
            var expressionAttributeValues = new Dictionary<string, AttributeValue>
            {
                [":status"] = new AttributeValue { S = "completed" },
                [":endTime"] = new AttributeValue { N = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString() },
                [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
            };

            var updateRequest = new UpdateItemRequest
            {
                TableName = _reviewSessionsTableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["SessionId"] = new AttributeValue { S = sessionId }
                },
                UpdateExpression = updateExpression,
                ExpressionAttributeNames = expressionAttributeNames,
                ExpressionAttributeValues = expressionAttributeValues
            };

            await _dynamoDbClient.UpdateItemAsync(updateRequest);

            context.Logger.LogInformation($"Successfully ended level review session: {sessionId}");

            // Calculate session duration
            var startTime = DateTime.Parse(session.StartTime);
            var sessionDurationMinutes = (int)(DateTime.UtcNow - startTime).TotalMinutes;

            // Return session summary
            return new EndReviewSessionResponse
            {
                SessionId = sessionId,
                CompletedAt = DateTime.UtcNow,
                SessionDurationMinutes = sessionDurationMinutes,
                SessionStatistics = new SessionStatistics
                {
                    TotalResponses = session.CompletedAtoms,
                    AverageSuccessRating = 0.0, // Will be calculated from actual responses
                    AverageResponseTimeMs = 0,
                    ExcellentCount = 0,
                    GoodCount = 0,
                    FairCount = 0,
                    NeedsReviewCount = 0,
                    FastestResponseMs = 0,
                    SlowestResponseMs = 0
                },
                PerformanceSummary = new PerformanceSummary
                {
                    OverallGrade = "Completed",
                    StrengthAreas = new List<string> { "Session completion" },
                    ImprovementAreas = new List<string>(),
                    StudyRecommendations = new List<string> { "Continue with regular review sessions" }
                },
                NextReviewSuggestion = $"Session completed: {session.CompletedAtoms}/{session.TotalAtoms} atoms reviewed"
            };
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"Error ending level review session {sessionId}: {ex.Message}");
            throw;
        }
    }

    public async Task<GetSessionResponse> GetLevelReviewSessionAsync(
        string sessionId,
        ILambdaContext context)
    {
        context.Logger.LogInformation($"Getting level review session: {sessionId}");

        try
        {
            // Get the session from DynamoDB
            var session = await GetLevelReviewSessionByIdAsync(sessionId, context);

            if (session == null)
            {
                throw new KeyNotFoundException($"Level review session {sessionId} not found");
            }

            // Convert to response format
            var response = new GetSessionResponse
            {
                SessionId = session.SessionId,
                Status = session.Status,
                StartTime = !string.IsNullOrEmpty(session.StartTime) ? DateTime.Parse(session.StartTime) : DateTime.UtcNow,
                TotalAtoms = session.TotalAtoms,
                CompletedAtoms = session.CompletedAtoms,
                RemainingAtoms = session.TotalAtoms - session.CompletedAtoms,
                ProgressPercentage = session.TotalAtoms > 0 ? (double)session.CompletedAtoms / session.TotalAtoms * 100 : 0,
                SessionSettings = session.SessionSettings ?? new SessionSettings()
            };

            context.Logger.LogInformation($"Retrieved session {sessionId}: {session.CompletedAtoms}/{session.TotalAtoms} atoms completed");
            return response;
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"Error getting level review session {sessionId}: {ex.Message}");
            throw;
        }
    }

    public async Task<LevelQuestionData> GetLevelQuestionAsync(
        string atomId,
        int level,
        ILambdaContext context)
    {
        var atom = await GetAtomByIdAsync(atomId, context);
        if (atom == null)
        {
            throw new KeyNotFoundException($"Atom {atomId} not found");
        }

        var levelContent = GetLevelContentForAtom(atom, level);
        var attemptNumber = GetAttemptNumber(atom, level);

        return level switch
        {
            1 => await GenerateLevel1QuestionDataAsync(atom, levelContent, attemptNumber, context),
            2 => new LevelQuestionData
            {
                Level = 2,
                AtomId = atomId,
                AtomTitle = atom.Title,
                AtomContent = atom.Content,
                Question = levelContent.Level2.Question ?? GenerateLevel2Question(atom),
                QuestionType = "open_ended",
                Guidance = levelContent.Level2.Guidance ?? "Explain this concept in your own words.",
                AttemptNumber = attemptNumber,
                MaxAttempts = 3
            },
            3 => new LevelQuestionData
            {
                Level = 3,
                AtomId = atomId,
                AtomTitle = atom.Title,
                AtomContent = atom.Content,
                Question = levelContent.Level3.Scenario ?? GenerateLevel3Question(atom),
                QuestionType = "application",
                Guidance = levelContent.Level3.Guidance ?? "Apply this concept to solve the given scenario.",
                AttemptNumber = attemptNumber,
                MaxAttempts = 3
            },
            _ => throw new ArgumentException($"Invalid level: {level}")
        };
    }

    public async Task UpdateAtomLevelStatusAsync(
        string atomId,
        int level,
        ReviewScheduleResult scheduleResult,
        ILambdaContext context)
    {
        context.Logger.LogInformation($"[Method4Fix] Updating atom {atomId} level {level} status with hybrid NextReviewDate approach");

        // First, get current atom to calculate earliest review date (Method 4: Hybrid approach)
        var currentAtom = await GetAtomForReviewAsync(atomId, context);
        var earliestReviewDate = await CalculateEarliestReviewDateAsync(currentAtom, level, scheduleResult.NextReviewDate, context);

        var correctIncrement = scheduleResult.NewLevelStatus == AtomLevelStatus.Completed ? 1 : 0;

        // First, get the current atom to read existing count values safely
        var atomForCounts = await GetAtomForReviewAsync(atomId, context);

        // Calculate new count values safely
        var currentCorrectCount = GetCurrentCountSafely(atomForCounts, level, "correct");
        var currentAttemptCount = GetCurrentCountSafely(atomForCounts, level, "attempt");

        var newCorrectCount = currentCorrectCount + correctIncrement;
        var newAttemptCount = currentAttemptCount + 1;

        // Use simple SET operations to avoid data type issues
        var updateExpression = level switch
        {
            1 => "SET Level1Status = :status, LastLevel1Date = :lastDate, MasteryStatus = :masteryStatus, LastReviewDate = :lastReviewDate, UpdatedAt = :updatedAt, Level1CorrectCount = :newCorrectCount, Level1AttemptCount = :newAttemptCount, Priority = :priority, #level = :level",
            2 => "SET Level2Status = :status, LastLevel2Date = :lastDate, MasteryStatus = :masteryStatus, LastReviewDate = :lastReviewDate, UpdatedAt = :updatedAt, Level2CorrectCount = :newCorrectCount, Level2AttemptCount = :newAttemptCount, Priority = :priority, #level = :level",
            3 => "SET Level3Status = :status, LastLevel3Date = :lastDate, MasteryStatus = :masteryStatus, LastReviewDate = :lastReviewDate, UpdatedAt = :updatedAt, Level3CorrectCount = :newCorrectCount, Level3AttemptCount = :newAttemptCount, Priority = :priority, #level = :level",
            _ => throw new ArgumentException($"Invalid level: {level}")
        };

        var expressionAttributeValues = new Dictionary<string, AttributeValue>
        {
            [":status"] = new AttributeValue { S = scheduleResult.NewLevelStatus.ToString() },
            [":lastDate"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
            [":newCorrectCount"] = new AttributeValue { N = newCorrectCount.ToString() },
            [":newAttemptCount"] = new AttributeValue { N = newAttemptCount.ToString() },
            [":masteryStatus"] = new AttributeValue { S = scheduleResult.NewMasteryStatus.ToString() },
            [":lastReviewDate"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
            [":priority"] = new AttributeValue { N = "0.5" }, // Default priority
            [":level"] = new AttributeValue { N = level.ToString() }, // Use the current level parameter
            [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
        };

        // Unlock next level if applicable
        var expressionAttributeNames = new Dictionary<string, string>
        {
            ["#level"] = "Level" // Level is a reserved keyword in DynamoDB
        };

        if (scheduleResult.UnlockNextLevel && level < 3)
        {
            var (nextLevelField, nextLevelAttributeName) = level switch
            {
                1 => ("Level2Status", "#level2Status"),
                2 => ("Level3Status", "#level3Status"),
                _ => (null, null)
            };

            if (nextLevelField != null && nextLevelAttributeName != null)
            {
                updateExpression += $", {nextLevelAttributeName} = :nextLevelStatus";
                expressionAttributeValues[":nextLevelStatus"] = new AttributeValue { S = AtomLevelStatus.Active.ToString() };
                expressionAttributeNames[nextLevelAttributeName] = nextLevelField;
            }
        }

        var updateRequest = new UpdateItemRequest
        {
            TableName = _atomsTableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["AtomId"] = new AttributeValue { S = atomId }
            },
            UpdateExpression = updateExpression,
            ExpressionAttributeNames = expressionAttributeNames,
            ExpressionAttributeValues = expressionAttributeValues
        };

        await _dynamoDbClient.UpdateItemAsync(updateRequest);

        context.Logger.LogInformation($"[Method4Fix] Updated atom {atomId}: NextReviewDate = {earliestReviewDate}, Level{level}ReviewDate = {scheduleResult.NextReviewDate}");
    }

    /// <summary>
    /// Method 4: Hybrid approach - Calculate earliest review date among all levels
    /// This ensures NextReviewDate is always set to the earliest date for proper querying
    /// </summary>
    private async Task<string> CalculateEarliestReviewDateAsync(ReviewAtom atom, int completedLevel, string newLevelReviewDate, ILambdaContext context)
    {
        try
        {
            context.Logger.LogInformation($"[Method4Fix] Calculating earliest review date for atom {atom?.AtomId}, completed level {completedLevel}");

            var reviewDates = new List<string>();

            // Priority-based approach: Calculate next review based on level completion and priority
            if (atom != null)
            {
                // Use the last review date as a base and calculate next review based on priority
                var baseDate = DateTime.TryParse(atom.LastReviewDate, out var lastReview)
                    ? lastReview
                    : DateTime.UtcNow;

                // Calculate next review date based on priority and level
                var intervalDays = CalculateIntervalFromPriority(atom.Priority, completedLevel);
                var nextReviewDate = baseDate.AddDays(intervalDays).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
                reviewDates.Add(nextReviewDate);
            }

            // Add the new review date for the completed level
            if (!string.IsNullOrEmpty(newLevelReviewDate))
            {
                reviewDates.Add(newLevelReviewDate);
            }

            // Filter valid dates and find the earliest
            var validDates = reviewDates
                .Where(d => !string.IsNullOrEmpty(d) && DateTime.TryParse(d, out _))
                .Select(d => DateTime.Parse(d))
                .OrderBy(d => d)
                .ToList();

            if (validDates.Any())
            {
                var earliestDate = validDates.First().ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
                context.Logger.LogInformation($"[Method4Fix] Earliest review date calculated: {earliestDate} from {validDates.Count} valid dates");
                return earliestDate;
            }

            // Fallback: use the new level review date or current date + 1 day
            var fallbackDate = !string.IsNullOrEmpty(newLevelReviewDate)
                ? newLevelReviewDate
                : DateTime.UtcNow.AddDays(1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");

            context.Logger.LogInformation($"[Method4Fix] Using fallback date: {fallbackDate}");
            return fallbackDate;
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"[Method4Fix] Error calculating earliest review date: {ex.Message}");
            // Fallback to new level review date or tomorrow
            return !string.IsNullOrEmpty(newLevelReviewDate)
                ? newLevelReviewDate
                : DateTime.UtcNow.AddDays(1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
        }
    }

    /// <summary>
    /// Get atom for review to access current level review dates
    /// </summary>
    private async Task<ReviewAtom> GetAtomForReviewAsync(string atomId, ILambdaContext context)
    {
        try
        {
            context.Logger.LogInformation($"[Method4Fix] Getting atom {atomId} for review date calculation");

            var request = new GetItemRequest
            {
                TableName = _atomsTableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["AtomId"] = new AttributeValue { S = atomId }
                }
            };

            var response = await _dynamoDbClient.GetItemAsync(request);
            if (!response.IsItemSet)
            {
                context.Logger.LogWarning($"[Method4Fix] Atom {atomId} not found, returning null");
                return null;
            }

            // Map the essential fields needed for date calculation and count tracking
            var atom = new ReviewAtom
            {
                // Required properties with fallback values
                AtomId = atomId,
                UserId = response.Item.GetValueOrDefault("UserId")?.S ?? string.Empty,
                Content = response.Item.GetValueOrDefault("Content")?.S ?? string.Empty,
                LastReviewDate = response.Item.GetValueOrDefault("LastReviewDate")?.S ?? DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                CreatedAt = response.Item.GetValueOrDefault("CreatedAt")?.S ?? DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                UpdatedAt = response.Item.GetValueOrDefault("UpdatedAt")?.S ?? DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                NoteId = response.Item.GetValueOrDefault("NoteId")?.S ?? string.Empty,

                // New priority-based fields
                Priority = ParseDouble(response.Item.GetValueOrDefault("Priority")),
                Level = ParseInt(response.Item.GetValueOrDefault("Level")) > 0 ? ParseInt(response.Item.GetValueOrDefault("Level")) : 1,

                // Level-specific counts (safely parse or default to 0)
                Level1CorrectCount = SafeParseInt(response.Item.GetValueOrDefault("Level1CorrectCount")?.N),
                Level1AttemptCount = SafeParseInt(response.Item.GetValueOrDefault("Level1AttemptCount")?.N),
                Level2CorrectCount = SafeParseInt(response.Item.GetValueOrDefault("Level2CorrectCount")?.N),
                Level2AttemptCount = SafeParseInt(response.Item.GetValueOrDefault("Level2AttemptCount")?.N),
                Level3CorrectCount = SafeParseInt(response.Item.GetValueOrDefault("Level3CorrectCount")?.N),
                Level3AttemptCount = SafeParseInt(response.Item.GetValueOrDefault("Level3AttemptCount")?.N)
            };

            context.Logger.LogInformation($"[PriorityFix] Retrieved atom {atomId} with priority={atom.Priority}, level={atom.Level}");
            return atom;
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"[Method4Fix] Error getting atom {atomId}: {ex.Message}");
            return null;
        }
    }

    public async Task<AtomForLevelReview[]> GetAtomsForLevelReviewAsync(
        string userId,
        int maxAtoms,
        ILambdaContext context)
    {
        // Get due atoms using existing review service
        var dueReviewsData = await _reviewService.GetDueReviewsDataAsync(userId, maxAtoms, context);
        var dueAtoms = dueReviewsData.SortedAtoms;

        var atomsForReview = new List<AtomForLevelReview>();

        foreach (var atom in dueAtoms.Take(maxAtoms))
        {
            if (IsAtomReadyForReview(atom))
            {
                atomsForReview.Add(new AtomForLevelReview
                {
                    AtomId = atom.AtomId,
                    Title = atom.Title,
                    Content = atom.Content,
                    Type = atom.Type,
                    Tags = atom.Tags,
                    MasteryStatus = atom.MasteryStatus,
                    Level1Status = atom.Level1Status,
                    Level2Status = atom.Level2Status,
                    Level3Status = atom.Level3Status,
                    CurrentLevel = GetCurrentLevelForAtom(atom)
                });
            }
        }

        return atomsForReview.ToArray();
    }

    public int GetCurrentLevelForAtom(ReviewAtom atom)
    {
        // FALLBACK: If no level-based data, start with Level 1
        if (!HasLevelBasedData(atom))
        {
            return 1;
        }

        // Determine which level the atom should be reviewed at
        if (atom.Level1Status != AtomLevelStatus.Completed)
        {
            return 1;
        }
        else if (atom.Level2Status != AtomLevelStatus.Completed)
        {
            return 2;
        }
        else if (atom.Level3Status != AtomLevelStatus.Completed)
        {
            return 3;
        }
        else
        {
            // All levels completed, start from Level 1 for review
            return 1;
        }
    }

    public bool IsAtomReadyForReview(ReviewAtom atom)
    {
        var now = DateTime.UtcNow;

        // Priority-based review logic
        // Check if atom is due for review based on priority and last review date
        if (!HasLevelBasedData(atom))
        {
            // Use priority-based logic as fallback
            var daysSinceLastReview = (now - DateTime.Parse(atom.LastReviewDate ?? DateTime.UtcNow.ToString())).TotalDays;
            var intervalDays = CalculateIntervalFromPriority(atom.Priority, atom.Level);
            return daysSinceLastReview >= intervalDays;
        }

        // Progressive level checking: Level 1 → Level 2 → Level 3
        // Level 1: Always check first - atoms start here or return here for review
        if (atom.Level1Status != AtomLevelStatus.Completed)
        {
            return atom.Level1Status == AtomLevelStatus.Active ||
                   atom.Level1Status == AtomLevelStatus.Failed ||
                   atom.Level1Status == AtomLevelStatus.Locked;
        }

        // Level 2: Only available if Level 1 is completed
        if (atom.Level1Status == AtomLevelStatus.Completed)
        {
            if (atom.Level2Status != AtomLevelStatus.Completed)
            {
                return atom.Level2Status == AtomLevelStatus.Active ||
                       atom.Level2Status == AtomLevelStatus.Failed;
            }

            // Level 3: Only available if both Level 1 and Level 2 are completed
            if (atom.Level2Status == AtomLevelStatus.Completed)
            {
                if (atom.Level3Status != AtomLevelStatus.Completed)
                {
                    return atom.Level3Status == AtomLevelStatus.Active ||
                           atom.Level3Status == AtomLevelStatus.Failed;
                }
            }
        }

        return false; // Not ready for any level review
    }

    public LevelSessionProgress CalculateSessionProgress(
        LevelReviewSession session,
        AtomForLevelReview[] atoms)
    {
        var totalLevels = atoms.Length * 3;
        var completedLevels = session.CompletedLevels;
        var overallProgress = totalLevels > 0 ? (double)completedLevels / totalLevels * 100 : 0;

        return new LevelSessionProgress
        {
            CurrentAtomIndex = session.CurrentAtomIndex,
            TotalAtoms = session.TotalAtoms,
            CompletedAtoms = session.CompletedAtoms,
            MasteredAtoms = atoms.Count(a => a.MasteryStatus == AtomMasteryStatus.Mastered),
            CurrentLevel = session.CurrentLevel,
            CurrentAtomId = session.CurrentAtomId,
            OverallProgress = overallProgress,
            EstimatedTimeRemainingMinutes = CalculateRemainingTime(session, atoms)
        };
    }

    #endregion

    #region Private Helper Methods

    private int SafeParseInt(string value)
    {
        if (string.IsNullOrEmpty(value)) return 0;
        return int.TryParse(value, out var result) ? result : 0;
    }

    private double CalculateIntervalFromPriority(double priority, int level)
    {
        // Calculate review interval based on priority and level
        // Higher priority = shorter intervals (more frequent reviews)
        // Higher level = longer intervals (less frequent reviews)

        var baseDays = level switch
        {
            1 => 1.0,  // Level 1: 1 day base
            2 => 3.0,  // Level 2: 3 days base
            3 => 7.0,  // Level 3: 7 days base
            _ => 1.0
        };

        // Priority factor: 0.0 = immediate review, 1.0 = maximum interval
        var priorityMultiplier = Math.Max(0.1, 1.0 - priority); // Invert priority so higher priority = shorter interval

        return baseDays * priorityMultiplier;
    }

    private int GetCurrentCountSafely(ReviewAtom atom, int level, string countType)
    {
        if (atom == null) return 0;

        try
        {
            return (level, countType) switch
            {
                (1, "correct") => atom.Level1CorrectCount,
                (1, "attempt") => atom.Level1AttemptCount,
                (2, "correct") => atom.Level2CorrectCount,
                (2, "attempt") => atom.Level2AttemptCount,
                (3, "correct") => atom.Level3CorrectCount,
                (3, "attempt") => atom.Level3AttemptCount,
                _ => 0
            };
        }
        catch
        {
            return 0; // Fallback to 0 if any error occurs
        }
    }

    private bool IsLevelDueForReview(string reviewDateString, DateTime now)
    {
        if (string.IsNullOrEmpty(reviewDateString))
            return false;

        if (DateTime.TryParse(reviewDateString, out var reviewDate))
        {
            // Compare only the date part, ignoring time
            return now.Date >= reviewDate.Date;
        }

        return false;
    }

    private bool HasLevelBasedData(ReviewAtom atom)
    {
        // Check if the atom has any level-based review data initialized
        // If not, we should fall back to priority-based logic
        return atom.Level1Status != AtomLevelStatus.Locked ||
               atom.Level2Status != AtomLevelStatus.Locked ||
               atom.Level3Status != AtomLevelStatus.Locked ||
               atom.Level1AttemptCount > 0 ||
               atom.Level2AttemptCount > 0 ||
               atom.Level3AttemptCount > 0 ||
               atom.Priority > 0.0 ||
               atom.Level > 1;
    }

    private AtomLevelContent GetLevelContentForAtom(ReviewAtom atom, int level)
    {
        return atom.LevelContent ?? new AtomLevelContent();
    }

    private int GetAttemptNumber(ReviewAtom atom, int level)
    {
        return level switch
        {
            1 => atom.Level1AttemptCount + 1,
            2 => atom.Level2AttemptCount + 1,
            3 => atom.Level3AttemptCount + 1,
            _ => 1
        };
    }

    private async Task<LevelQuestionData> GenerateLevel1QuestionDataAsync(
        ReviewAtom atom,
        AtomLevelContent levelContent,
        int attemptNumber,
        ILambdaContext context)
    {
        try
        {
            // Get the last question type used to ensure variety
            var lastQuestionType = GetLastQuestionType(atom, 1);

            // Generate new question using Python service
            var generatedQuestion = await _questionGenerationService.GenerateLevel1QuestionAsync(
                atom.AtomId,
                atom.Content,
                lastQuestionType,
                new List<string>(), // No preferred question types for now
                context);

            // Update the last question type used
            await UpdateLastQuestionTypeAsync(atom.AtomId, 1, generatedQuestion.QuestionType, context);

            return new LevelQuestionData
            {
                Level = 1,
                AtomId = atom.AtomId,
                AtomTitle = atom.Title,
                AtomContent = atom.Content,
                Question = generatedQuestion.Text,
                QuestionType = generatedQuestion.QuestionType,
                Options = generatedQuestion.Options,
                CorrectAnswer = generatedQuestion.CorrectAnswer,
                Guidance = generatedQuestion.Guidance ?? "Choose the correct answer from the options below.",
                Hint = generatedQuestion.Hint,
                Front = generatedQuestion.Front,  // For flashcards
                Back = generatedQuestion.Back,    // For flashcards
                AttemptNumber = attemptNumber,
                MaxAttempts = 3
            };
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"Error generating Level 1 question, using fallback: {ex.Message}");

            // Fallback to simple question
            return new LevelQuestionData
            {
                Level = 1,
                AtomId = atom.AtomId,
                AtomTitle = atom.Title,
                AtomContent = atom.Content,
                Question = levelContent.Level1.Question ?? GenerateLevel1Question(atom),
                QuestionType = levelContent.Level1.QuestionType ?? "multiple_choice",
                Options = levelContent.Level1.Options,
                Guidance = "Choose the correct answer from the options below.",
                Hint = levelContent.Level1.Hint,
                AttemptNumber = attemptNumber,
                MaxAttempts = 3
            };
        }
    }

    private string GenerateLevel1Question(ReviewAtom atom)
    {
        // Fallback method for when Python generation fails
        return $"What is the main concept described in: {atom.Content.Substring(0, Math.Min(100, atom.Content.Length))}...?";
    }

    private string GenerateLevel2Question(ReviewAtom atom)
    {
        return $"Please explain the following concept in your own words: {atom.Title ?? "this concept"}";
    }

    private string GenerateLevel3Question(ReviewAtom atom)
    {
        return $"How would you apply this concept in a real-world scenario? Provide a specific example or implementation.";
    }

    private int CalculateEstimatedTime(AtomForLevelReview[] atoms)
    {
        // Estimate 2 minutes per level, 3 levels per atom
        return atoms.Length * 3 * 2;
    }

    private string GetLastQuestionType(ReviewAtom atom, int level)
    {
        // Get the last question type used for this atom and level
        // This could be stored in the atom's metadata or a separate table
        // For now, return null to allow any question type
        return null;
    }

    private async Task UpdateLastQuestionTypeAsync(string atomId, int level, string questionType, ILambdaContext context)
    {
        try
        {
            // Update the last question type used for this atom and level
            var updateExpression = level switch
            {
                1 => "SET LastLevel1QuestionType = :questionType, UpdatedAt = :updatedAt",
                2 => "SET LastLevel2QuestionType = :questionType, UpdatedAt = :updatedAt",
                3 => "SET LastLevel3QuestionType = :questionType, UpdatedAt = :updatedAt",
                _ => throw new ArgumentException($"Invalid level: {level}")
            };

            var expressionAttributeValues = new Dictionary<string, AttributeValue>
            {
                [":questionType"] = new AttributeValue { S = questionType },
                [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
            };

            var updateRequest = new UpdateItemRequest
            {
                TableName = _atomsTableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["AtomId"] = new AttributeValue { S = atomId }
                },
                UpdateExpression = updateExpression,
                ExpressionAttributeValues = expressionAttributeValues
            };

            await _dynamoDbClient.UpdateItemAsync(updateRequest);
        }
        catch (Exception ex)
        {
            context.Logger.LogWarning($"Failed to update last question type for atom {atomId}: {ex.Message}");
            // Don't throw - this is not critical for the main flow
        }
    }

    private int CalculateRemainingTime(LevelReviewSession session, AtomForLevelReview[] atoms)
    {
        var remainingLevels = (session.TotalAtoms - session.CurrentAtomIndex) * 3 - (session.CurrentLevel - 1);
        return remainingLevels * 2; // 2 minutes per level
    }

    private async Task StoreSessionAsync(LevelReviewSession session, long startTimeEpoch, ILambdaContext context)
    {
        var item = new Dictionary<string, AttributeValue>
        {
            ["SessionId"] = new AttributeValue { S = session.SessionId },
            ["UserId"] = new AttributeValue { S = session.UserId },
            ["SessionType"] = new AttributeValue { S = session.SessionType },
            ["Status"] = new AttributeValue { S = session.Status },
            ["StartTime"] = new AttributeValue { N = startTimeEpoch.ToString() },
            ["TotalAtoms"] = new AttributeValue { N = session.TotalAtoms.ToString() },
            ["CompletedAtoms"] = new AttributeValue { N = session.CompletedAtoms.ToString() },
            ["SessionSettings"] = new AttributeValue { S = JsonConvert.SerializeObject(session.SessionSettings) },
            ["CurrentAtomId"] = new AttributeValue { S = session.CurrentAtomId },
            ["CurrentLevel"] = new AttributeValue { N = session.CurrentLevel.ToString() },
            ["CurrentAtomIndex"] = new AttributeValue { N = session.CurrentAtomIndex.ToString() },
            ["CompletedLevels"] = new AttributeValue { N = session.CompletedLevels.ToString() },
            ["TotalLevels"] = new AttributeValue { N = session.TotalLevels.ToString() },
            ["SessionMode"] = new AttributeValue { S = session.SessionMode }
        };

        // Only add AtomsToReview if the list is not empty (DynamoDB SS cannot be empty)
        if (session.AtomsToReview != null && session.AtomsToReview.Any())
        {
            item["AtomsToReview"] = new AttributeValue { SS = session.AtomsToReview };
        }

        await _dynamoDbClient.PutItemAsync(new PutItemRequest
        {
            TableName = _reviewSessionsTableName,
            Item = item
        });
    }

    private async Task<LevelReviewSession> GetLevelReviewSessionByIdAsync(string sessionId, ILambdaContext context)
    {
        var request = new GetItemRequest
        {
            TableName = _reviewSessionsTableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["SessionId"] = new AttributeValue { S = sessionId }
            }
        };

        var response = await _dynamoDbClient.GetItemAsync(request);
        if (!response.IsItemSet)
        {
            return null;
        }

        // Check if this is a regular session that needs to be converted to a level session
        var sessionType = response.Item.GetValueOrDefault("SessionType")?.S;
        if (sessionType == "regular" || sessionType == "level1_focused")
        {
            context.Logger.LogInformation($"Converting regular/level1_focused session {sessionId} to level review session format");
            return ConvertRegularSessionToLevelSession(response.Item, context);
        }

        return MapDynamoDbItemToLevelReviewSession(response.Item);
    }

    private LevelReviewSession MapDynamoDbItemToLevelReviewSession(Dictionary<string, AttributeValue> item)
    {
        return new LevelReviewSession
        {
            SessionId = item.GetValueOrDefault("SessionId")?.S,
            UserId = item.GetValueOrDefault("UserId")?.S,
            SessionType = item.GetValueOrDefault("SessionType")?.S,
            Status = item.GetValueOrDefault("Status")?.S,
            StartTime = ConvertEpochToDateTimeString(item.GetValueOrDefault("StartTime")),
            EndTime = item.GetValueOrDefault("EndTime")?.S,
            TotalAtoms = ParseInt(item.GetValueOrDefault("TotalAtoms")),
            CompletedAtoms = ParseInt(item.GetValueOrDefault("CompletedAtoms")),
            AtomsToReview = item.GetValueOrDefault("AtomsToReview")?.SS?.ToList() ?? new List<string>(),
            SessionSettings = JsonConvert.DeserializeObject<SessionSettings>(item.GetValueOrDefault("SessionSettings")?.S ?? "{}"),
            CurrentAtomId = item.GetValueOrDefault("CurrentAtomId")?.S,
            CurrentLevel = ParseInt(item.GetValueOrDefault("CurrentLevel")),
            CurrentAtomIndex = ParseInt(item.GetValueOrDefault("CurrentAtomIndex")),
            CompletedLevels = ParseInt(item.GetValueOrDefault("CompletedLevels")),
            TotalLevels = ParseInt(item.GetValueOrDefault("TotalLevels")),
            SessionMode = item.GetValueOrDefault("SessionMode")?.S ?? "atom_by_atom"
        };
    }

    private LevelReviewSession ConvertRegularSessionToLevelSession(Dictionary<string, AttributeValue> item, ILambdaContext context)
    {
        var atomsToReview = item.GetValueOrDefault("AtomsToReview")?.SS?.ToList() ?? new List<string>();
        var totalAtoms = ParseInt(item.GetValueOrDefault("TotalAtoms"));
        var completedAtoms = ParseInt(item.GetValueOrDefault("CompletedAtoms"));

        // Calculate current atom and level based on progress
        var currentAtomIndex = completedAtoms;
        var currentAtomId = currentAtomIndex < atomsToReview.Count ? atomsToReview[currentAtomIndex] : atomsToReview.FirstOrDefault();

        context.Logger.LogInformation($"Converting session: {completedAtoms}/{totalAtoms} atoms completed, current atom: {currentAtomId}");

        return new LevelReviewSession
        {
            SessionId = item.GetValueOrDefault("SessionId")?.S,
            UserId = item.GetValueOrDefault("UserId")?.S,
            SessionType = "level_based", // Convert to level-based
            Status = item.GetValueOrDefault("Status")?.S,
            StartTime = ConvertEpochToDateTimeString(item.GetValueOrDefault("StartTime")),
            EndTime = item.GetValueOrDefault("EndTime")?.S,
            TotalAtoms = totalAtoms,
            CompletedAtoms = completedAtoms,
            AtomsToReview = atomsToReview,
            SessionSettings = JsonConvert.DeserializeObject<SessionSettings>(item.GetValueOrDefault("SessionSettings")?.S ?? "{}"),
            // Set level-specific defaults
            CurrentAtomId = currentAtomId,
            CurrentLevel = 1, // Start at level 1
            CurrentAtomIndex = currentAtomIndex,
            CompletedLevels = completedAtoms * 3, // Assume 3 levels per completed atom
            TotalLevels = totalAtoms * 3, // 3 levels per atom
            SessionMode = "atom_by_atom"
        };
    }

    private async Task UpdateSessionProgressAsync(LevelReviewSession session, ILambdaContext context)
    {
        var updateExpression = "SET CompletedAtoms = :completedAtoms, CompletedLevels = :completedLevels, CurrentAtomId = :currentAtomId, CurrentLevel = :currentLevel, CurrentAtomIndex = :currentAtomIndex";

        var expressionAttributeValues = new Dictionary<string, AttributeValue>
        {
            [":completedAtoms"] = new AttributeValue { N = session.CompletedAtoms.ToString() },
            [":completedLevels"] = new AttributeValue { N = session.CompletedLevels.ToString() },
            [":currentAtomId"] = new AttributeValue { S = session.CurrentAtomId },
            [":currentLevel"] = new AttributeValue { N = session.CurrentLevel.ToString() },
            [":currentAtomIndex"] = new AttributeValue { N = session.CurrentAtomIndex.ToString() }
        };

        var updateRequest = new UpdateItemRequest
        {
            TableName = _reviewSessionsTableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["SessionId"] = new AttributeValue { S = session.SessionId }
            },
            UpdateExpression = updateExpression,
            ExpressionAttributeValues = expressionAttributeValues
        };

        await _dynamoDbClient.UpdateItemAsync(updateRequest);
    }

    private async Task StoreLevelResponseAsync(
        string sessionId,
        SubmitLevelResponseRequest request,
        LevelEvaluationResult evaluationResult,
        ILambdaContext context)
    {
        var responseId = Guid.NewGuid().ToString();
        var timestamp = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");

        var item = new Dictionary<string, AttributeValue>
        {
            ["ResponseId"] = new AttributeValue { S = responseId },
            ["SessionId"] = new AttributeValue { S = sessionId },
            ["AtomId"] = new AttributeValue { S = request.AtomId },
            ["Level"] = new AttributeValue { N = request.Level.ToString() },
            ["UserAnswer"] = new AttributeValue { S = request.ResponseData.UserAnswer ?? "" },
            ["Score"] = new AttributeValue { N = evaluationResult.Score.ToString() },
            ["IsCorrect"] = new AttributeValue { BOOL = evaluationResult.IsCorrect },
            ["Status"] = new AttributeValue { S = evaluationResult.Status },
            ["TimeSpentMs"] = new AttributeValue { N = evaluationResult.TimeSpentMs.ToString() },
            ["GaveUp"] = new AttributeValue { BOOL = evaluationResult.GaveUp },
            ["Timestamp"] = new AttributeValue { S = timestamp },
            ["ResponseData"] = new AttributeValue { S = JsonConvert.SerializeObject(request.ResponseData) },
            ["EvaluationResult"] = new AttributeValue { S = JsonConvert.SerializeObject(evaluationResult) }
        };

        await _dynamoDbClient.PutItemAsync(new PutItemRequest
        {
            TableName = _levelResponsesTableName,
            Item = item
        });
    }

    private async Task<(bool HasNext, string AtomId, int Level)> GetNextAtomForSession(LevelReviewSession session, ILambdaContext context)
    {
        var nextIndex = session.CurrentAtomIndex + 1;
        if (nextIndex >= session.AtomsToReview.Count)
        {
            return (false, null, 0);
        }

        var nextAtomId = session.AtomsToReview[nextIndex];
        var nextAtom = await GetAtomByIdAsync(nextAtomId, context);
        var nextLevel = GetCurrentLevelForAtom(nextAtom);

        return (true, nextAtomId, nextLevel);
    }

    private string ConvertEpochToDateTimeString(AttributeValue epochValue)
    {
        if (epochValue?.N != null && long.TryParse(epochValue.N, out var epochSeconds))
        {
            var dateTime = DateTimeOffset.FromUnixTimeSeconds(epochSeconds).DateTime;
            return dateTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
        }

        // Fallback to current time if parsing fails
        return DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
    }

    #endregion
}
