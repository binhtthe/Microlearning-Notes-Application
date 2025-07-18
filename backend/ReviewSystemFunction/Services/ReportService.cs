using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Requests;
using Common.Responses;
using Common.Enums;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for managing reports in DynamoDB
    /// Handles CRUD operations for user reports about AI question generation and evaluation issues
    /// </summary>
    public class ReportService : IReportService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _reportsTableName;
        private readonly string _userIdTimestampIndexName;

        public ReportService(IAmazonDynamoDB dynamoDbClient)
        {
            _dynamoDbClient = dynamoDbClient;
            _reportsTableName = Environment.GetEnvironmentVariable("REPORTS_TABLE_NAME") ?? "Reports";
            _userIdTimestampIndexName = "UserIdTimestampIndex";
        }

        /// <summary>
        /// Submit a new report
        /// </summary>
        public async Task<SubmitReportResponse> SubmitReportAsync(SubmitReportRequest request, string userId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[ReportService] Submitting report for user: {userId}");

            try
            {
                var report = new Report
                {
                    ReportId = Guid.NewGuid().ToString(),
                    UserId = userId,
                    Title = request.Title,
                    Description = request.Description,
                    Reason = request.Reason,
                    EntityType = request.EntityType,
                    EntityId = request.EntityId,
                    AtomId = request.AtomId,
                    SessionId = request.SessionId,
                    Level = request.Level,
                    Timestamp = DateTime.UtcNow.ToString("O"),
                    Status = "Pending",
                    Priority = DeterminePriority(request.Reason),
                    Metadata = JsonConvert.SerializeObject(request.Metadata),
                    TTL = ((DateTimeOffset)DateTime.UtcNow.AddDays(30)).ToUnixTimeSeconds(),
                    UpdatedAt = DateTime.UtcNow.ToString("O")
                };

                var item = new Dictionary<string, AttributeValue>
                {
                    ["ReportId"] = new AttributeValue { S = report.ReportId },
                    ["UserId"] = new AttributeValue { S = report.UserId },
                    ["Title"] = new AttributeValue { S = report.Title },
                    ["Description"] = new AttributeValue { S = report.Description },
                    ["ReasonString"] = new AttributeValue { S = report.ReasonString },
                    ["EntityType"] = new AttributeValue { S = report.EntityType },
                    ["EntityId"] = new AttributeValue { S = report.EntityId },
                    ["Level"] = new AttributeValue { N = report.Level.ToString() },
                    ["Timestamp"] = new AttributeValue { S = report.Timestamp },
                    ["Status"] = new AttributeValue { S = report.Status },
                    ["Priority"] = new AttributeValue { S = report.Priority },
                    ["Metadata"] = new AttributeValue { S = report.Metadata },
                    ["TTL"] = new AttributeValue { N = report.TTL.ToString() },
                    ["UpdatedAt"] = new AttributeValue { S = report.UpdatedAt }
                };

                // Add optional fields if they exist
                if (!string.IsNullOrEmpty(report.AtomId))
                    item["AtomId"] = new AttributeValue { S = report.AtomId };
                if (!string.IsNullOrEmpty(report.SessionId))
                    item["SessionId"] = new AttributeValue { S = report.SessionId };

                var putRequest = new PutItemRequest
                {
                    TableName = _reportsTableName,
                    Item = item
                };

                await _dynamoDbClient.PutItemAsync(putRequest);

                context.Logger.LogInformation($"[ReportService] Successfully submitted report: {report.ReportId}");

                return new SubmitReportResponse
                {
                    ReportId = report.ReportId,
                    CreatedAt = DateTime.Parse(report.Timestamp),
                    Status = report.Status,
                    Message = "Report submitted successfully. Thank you for your feedback!"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[ReportService] Error submitting report: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Get reports for a user with filtering and pagination
        /// </summary>
        public async Task<GetReportsResponse> GetReportsAsync(GetReportsRequest request, string currentUserId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[ReportService] Getting reports for user: {currentUserId}");

            try
            {
                var userId = request.UserId ?? currentUserId;
                var queryRequest = new QueryRequest
                {
                    TableName = _reportsTableName,
                    IndexName = _userIdTimestampIndexName,
                    KeyConditionExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId }
                    },
                    ScanIndexForward = false, // Most recent first
                    Limit = request.Limit
                };

                // Add pagination token if provided
                if (!string.IsNullOrEmpty(request.NextToken))
                {
                    queryRequest.ExclusiveStartKey = JsonConvert.DeserializeObject<Dictionary<string, AttributeValue>>(request.NextToken);
                }

                // Add filtering conditions
                var filterExpressions = new List<string>();
                var filterValues = new Dictionary<string, AttributeValue>();

                if (!string.IsNullOrEmpty(request.Status))
                {
                    filterExpressions.Add("#status = :status");
                    queryRequest.ExpressionAttributeNames = queryRequest.ExpressionAttributeNames ?? new Dictionary<string, string>();
                    queryRequest.ExpressionAttributeNames["#status"] = "Status";
                    filterValues[":status"] = new AttributeValue { S = request.Status };
                }

                if (request.Reason.HasValue)
                {
                    filterExpressions.Add("ReasonString = :reason");
                    filterValues[":reason"] = new AttributeValue { S = request.Reason.Value.ToString() };
                }

                if (!string.IsNullOrEmpty(request.EntityType))
                {
                    filterExpressions.Add("EntityType = :entityType");
                    filterValues[":entityType"] = new AttributeValue { S = request.EntityType };
                }

                if (filterExpressions.Any())
                {
                    queryRequest.FilterExpression = string.Join(" AND ", filterExpressions);
                    foreach (var kvp in filterValues)
                    {
                        queryRequest.ExpressionAttributeValues[kvp.Key] = kvp.Value;
                    }
                }

                var response = await _dynamoDbClient.QueryAsync(queryRequest);

                var reports = response.Items.Select(ConvertDynamoItemToReportResponse).ToList();

                var result = new GetReportsResponse
                {
                    Reports = reports,
                    TotalCount = response.Count ?? 0,
                    HasMore = response.LastEvaluatedKey?.Any() == true
                };

                if (result.HasMore)
                {
                    result.NextToken = JsonConvert.SerializeObject(response.LastEvaluatedKey);
                }

                context.Logger.LogInformation($"[ReportService] Retrieved {reports.Count} reports for user: {userId}");

                return result;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[ReportService] Error getting reports: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Determine priority based on report reason
        /// </summary>
        private string DeterminePriority(ReportReason reason)
        {
            return reason switch
            {
                ReportReason.InappropriateContent => "Critical",
                ReportReason.TechnicalIssue => "High",
                ReportReason.EvaluationIncorrect => "High",
                ReportReason.QuestionIncorrect => "High",
                ReportReason.EvaluationTooStrict or ReportReason.EvaluationTooLenient => "Medium",
                ReportReason.QuestionUnclear or ReportReason.EvaluationUnhelpful => "Medium",
                _ => "Low"
            };
        }

        /// <summary>
        /// Convert DynamoDB item to ReportResponse
        /// </summary>
        private ReportResponse ConvertDynamoItemToReportResponse(Dictionary<string, AttributeValue> item)
        {
            var reason = Enum.TryParse<ReportReason>(item["ReasonString"].S, out var parsedReason) ? parsedReason : ReportReason.Other;

            return new ReportResponse
            {
                ReportId = item["ReportId"].S,
                UserId = item["UserId"].S,
                Title = item["Title"].S,
                Description = item["Description"].S,
                Reason = reason,
                ReasonDisplayName = reason.GetDisplayName(),
                ReasonCategory = reason.GetCategory(),
                EntityType = item["EntityType"].S,
                EntityId = item["EntityId"].S,
                AtomId = item.ContainsKey("AtomId") ? item["AtomId"].S : null,
                SessionId = item.ContainsKey("SessionId") ? item["SessionId"].S : null,
                Level = int.Parse(item["Level"].N),
                CreatedAt = DateTime.Parse(item["Timestamp"].S),
                Status = item["Status"].S,
                Priority = item["Priority"].S,
                Metadata = item.ContainsKey("Metadata") ? JsonConvert.DeserializeObject<Dictionary<string, object>>(item["Metadata"].S) : new Dictionary<string, object>(),
                AdminNotes = item.ContainsKey("AdminNotes") ? item["AdminNotes"].S : null,
                UpdatedAt = DateTime.Parse(item["UpdatedAt"].S)
            };
        }
    }

    /// <summary>
    /// Interface for report service
    /// </summary>
    public interface IReportService
    {
        Task<SubmitReportResponse> SubmitReportAsync(SubmitReportRequest request, string userId, ILambdaContext context);
        Task<GetReportsResponse> GetReportsAsync(GetReportsRequest request, string currentUserId, ILambdaContext context);
    }
}
