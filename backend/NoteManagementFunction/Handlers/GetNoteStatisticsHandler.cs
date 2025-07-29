using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;
using System.Threading.Tasks;
using System;
using System.Collections.Generic;
using System.Linq;

namespace NoteManagementFunction.Handlers
{
    public class GetNoteStatisticsHandler
    {
        private readonly NoteStatisticsService _noteStatisticsService;

        public GetNoteStatisticsHandler(NoteStatisticsService noteStatisticsService)
        {
            _noteStatisticsService = noteStatisticsService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                var noteId = ExtractNoteIdFromPath(request.RequestContext.Http.Path);
                
                if (string.IsNullOrEmpty(noteId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { message = "Note ID is required" }),
                        Headers = GetCorsHeaders()
                    };
                }

                var statistics = await _noteStatisticsService.GetNoteStatisticsAsync(noteId);

                if (statistics == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new { message = "Note not found or no statistics available" }),
                        Headers = GetCorsHeaders()
                    };
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<NoteStatisticsResponse>
                    {
                        Success = true,
                        Data = statistics,
                        Message = "Note statistics retrieved successfully"
                    }),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetNoteStatisticsHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { message = "Internal server error" }),
                    Headers = GetCorsHeaders()
                };
            }
        }

        private string ExtractNoteIdFromPath(string path)
        {
            // Extract noteId from path like "/notes/{noteId}/statistics"
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
            var noteIndex = -1;

            for (int i = 0; i < segments.Length; i++)
            {
                if (segments[i] == "notes" && i + 1 < segments.Length)
                {
                    noteIndex = i + 1;
                    break;
                }
            }

            return noteIndex >= 0 && noteIndex < segments.Length ? segments[noteIndex] : null;
        }

        private Dictionary<string, string> GetCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                { "Access-Control-Allow-Origin", "*" },
                { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" },
                { "Content-Type", "application/json" }
            };
        }
    }

    // Response models for note statistics
    public class NoteStatisticsResponse
    {
        public string NoteId { get; set; }
        public string NoteTitle { get; set; }
        public int TotalAtoms { get; set; }
        public int ReviewedAtoms { get; set; }
        public int NotReviewedAtoms { get; set; }
        public int CompletedAtoms { get; set; }
        public int FailedAtoms { get; set; }
        public int InProgressAtoms { get; set; }
        public double AverageScore { get; set; }
        public List<AtomStatisticsResponse> Atoms { get; set; } = new List<AtomStatisticsResponse>();
    }

    public class AtomStatisticsResponse
    {
        public string AtomId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public int CurrentLevel { get; set; }
        public string ReviewStatus { get; set; } // not_started, in_progress, completed, failed
        public int TotalAttempts { get; set; }
        public int SuccessfulAttempts { get; set; }
        public string LastReviewDate { get; set; }
        public int NextReviewLevel { get; set; }
        public AtomScoresResponse Scores { get; set; } = new AtomScoresResponse();
        public AtomFailureDetailsResponse FailureDetails { get; set; }

        // Enhanced review session data
        public List<ReviewSessionSummary> RecentSessions { get; set; } = new List<ReviewSessionSummary>();
        public List<AttemptDetail> DetailedAttempts { get; set; } = new List<AttemptDetail>();
        public PerformanceMetrics Performance { get; set; } = new PerformanceMetrics();

        // Question history including both answered and unanswered (swapped) questions
        public List<SessionQuestionHistoryItem> QuestionHistory { get; set; } = new List<SessionQuestionHistoryItem>();
    }

    public class AtomScoresResponse
    {
        public List<int> Level1 { get; set; } = new List<int>();
        public List<int> Level2 { get; set; } = new List<int>();
        public List<int> Level3 { get; set; } = new List<int>();
    }

    public class AtomFailureDetailsResponse
    {
        public int Level { get; set; }
        public string Reason { get; set; }
        public string Timestamp { get; set; }
    }

    // Enhanced response models for detailed review data
    public class ReviewSessionSummary
    {
        public string SessionId { get; set; }
        public string StartTime { get; set; }
        public string EndTime { get; set; }
        public string Status { get; set; }
        public int TotalQuestions { get; set; }
        public int CorrectAnswers { get; set; }
        public double AverageScore { get; set; }
        public int TotalResponseTime { get; set; }
    }

    public class AttemptDetail
    {
        public string AttemptId { get; set; }
        public string QuestionId { get; set; } // Link to specific question in UnifiedSessionQuestions
        public string SessionId { get; set; }
        public int AttemptNumber { get; set; }
        public int Level { get; set; }
        public string Timestamp { get; set; }
        public string QuestionType { get; set; }
        public string UserAnswer { get; set; }
        public bool IsCorrect { get; set; }
        public int Score { get; set; }
        public int ResponseTimeMs { get; set; }
        public string QuestionContent { get; set; }
        public string CorrectAnswer { get; set; }
        public string QuestionData { get; set; } // JSON string with additional question data (options, hints, etc.)
    }

    /// <summary>
    /// Represents a question in the session question history, including both answered and unanswered (swapped) questions
    /// </summary>
    public class SessionQuestionHistoryItem
    {
        public string QuestionId { get; set; }
        public string SessionId { get; set; }
        public int Level { get; set; }
        public string QuestionType { get; set; }
        public string QuestionContent { get; set; }
        public string CorrectAnswer { get; set; }
        public string QuestionData { get; set; } // JSON string with additional question data
        public string GeneratedAt { get; set; }
        public bool IsAnswered { get; set; }
        public bool IsActive { get; set; } // Whether this was the active question when generated
        public int QuestionSequence { get; set; } // Order in which questions were generated

        // If answered, include attempt details
        public string AttemptId { get; set; }
        public string UserAnswer { get; set; }
        public bool? IsCorrect { get; set; }
        public int? Score { get; set; }
        public int? ResponseTimeMs { get; set; }
        public string AnsweredAt { get; set; }
    }

    public class PerformanceMetrics
    {
        public double AverageResponseTime { get; set; }
        public double AccuracyRate { get; set; }
        public int TotalReviewSessions { get; set; }
        public string FirstReviewDate { get; set; }
        public string LastReviewDate { get; set; }
        public int ConsecutiveCorrectAnswers { get; set; }
        public int LongestStreak { get; set; }
        public Dictionary<int, double> LevelPerformance { get; set; } = new Dictionary<int, double>();
    }
}
