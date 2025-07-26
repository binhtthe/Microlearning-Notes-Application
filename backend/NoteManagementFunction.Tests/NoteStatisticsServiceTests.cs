using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.TestUtilities;
using Common.Models;
using NoteManagementFunction.Handlers;
using NoteManagementFunction.Services;
using Xunit;
using Xunit.Abstractions;

namespace NoteManagementFunction.Tests
{
    public class NoteStatisticsServiceTests
    {
        private readonly ITestOutputHelper _output;

        public NoteStatisticsServiceTests(ITestOutputHelper output)
        {
            _output = output;
        }

        [Fact]
        public async Task TestGetNoteStatistics_WithValidNoteId_ShouldReturnStatistics()
        {
            // Set up environment
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("ATOMS_TABLE_NAME", "Atoms");
            Environment.SetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME", "UnifiedAttempts");
            Environment.SetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME", "UnifiedReviewSessions");
            Environment.SetEnvironmentVariable("UNIFIED_SESSION_QUESTIONS_TABLE_NAME", "UnifiedSessionQuestions");
            Environment.SetEnvironmentVariable("NOTES_TABLE_NAME", "Notes");

            // Create DynamoDB client
            var dynamoDbClient = new AmazonDynamoDBClient();
            
            // Create service
            var noteStatisticsService = new NoteStatisticsService(dynamoDbClient);
            
            // Create handler
            var handler = new GetNoteStatisticsHandler(noteStatisticsService);

            // Test with a sample note ID - replace with actual note ID from your database
            var testNoteId = "test-note-id-123"; // Replace with actual note ID
            
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = $"/notes/{testNoteId}/statistics"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Execute the handler
            var response = await handler.HandleAsync(request);

            // Log the response
            _output.WriteLine($"Status Code: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            // Basic assertions
            Assert.NotNull(response);
            Assert.True(response.StatusCode == 200 || response.StatusCode == 404); // 404 is acceptable if note doesn't exist
        }

        [Fact]
        public async Task TestNoteStatisticsService_DirectCall()
        {
            // Set up environment
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("ATOMS_TABLE_NAME", "Atoms");
            Environment.SetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME", "UnifiedAttempts");
            Environment.SetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME", "UnifiedReviewSessions");
            Environment.SetEnvironmentVariable("UNIFIED_SESSION_QUESTIONS_TABLE_NAME", "UnifiedSessionQuestions");
            Environment.SetEnvironmentVariable("NOTES_TABLE_NAME", "Notes");

            // Create DynamoDB client
            var dynamoDbClient = new AmazonDynamoDBClient();
            
            // Create service
            var noteStatisticsService = new NoteStatisticsService(dynamoDbClient);

            try
            {
                // Test with a sample note ID - replace with actual note ID from your database
                var testNoteId = "test-note-id-123"; // Replace with actual note ID
                
                var statistics = await noteStatisticsService.GetNoteStatisticsAsync(testNoteId);

                if (statistics != null)
                {
                    _output.WriteLine($"Note ID: {statistics.NoteId}");
                    _output.WriteLine($"Note Title: {statistics.NoteTitle}");
                    _output.WriteLine($"Total Atoms: {statistics.TotalAtoms}");
                    _output.WriteLine($"Reviewed Atoms: {statistics.ReviewedAtoms}");
                    _output.WriteLine($"Not Reviewed Atoms: {statistics.NotReviewedAtoms}");
                    _output.WriteLine($"Completed Atoms: {statistics.CompletedAtoms}");
                    _output.WriteLine($"Failed Atoms: {statistics.FailedAtoms}");
                    _output.WriteLine($"Average Score: {statistics.AverageScore}");
                    _output.WriteLine($"Number of Atom Statistics: {statistics.Atoms?.Count ?? 0}");

                    if (statistics.Atoms != null)
                    {
                        foreach (var atomStat in statistics.Atoms)
                        {
                            _output.WriteLine($"  Atom: {atomStat.AtomId} - {atomStat.Title}");
                            _output.WriteLine($"    Status: {atomStat.ReviewStatus}");
                            _output.WriteLine($"    Level: {atomStat.CurrentLevel}");
                            _output.WriteLine($"    Attempts: {atomStat.TotalAttempts}");
                            _output.WriteLine($"    Successful: {atomStat.SuccessfulAttempts}");
                        }
                    }

                    Assert.NotNull(statistics);
                    Assert.NotNull(statistics.NoteId);
                }
                else
                {
                    _output.WriteLine("No statistics returned - this could mean the note doesn't exist or has no atoms");
                }
            }
            catch (Exception ex)
            {
                _output.WriteLine($"Error occurred: {ex.Message}");
                _output.WriteLine($"Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        [Fact]
        public async Task TestListAllNotes_ToFindValidNoteId()
        {
            // Set up environment
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("NOTES_TABLE_NAME", "Notes");

            // Create DynamoDB client
            var dynamoDbClient = new AmazonDynamoDBClient();

            try
            {
                // Scan the Notes table to find available notes
                var scanRequest = new ScanRequest
                {
                    TableName = "Notes",
                    Limit = 10
                };

                var response = await dynamoDbClient.ScanAsync(scanRequest);
                
                _output.WriteLine($"Found {response.Items.Count} notes in the database:");
                
                foreach (var item in response.Items)
                {
                    var noteId = item.ContainsKey("NoteId") ? item["NoteId"].S : "Unknown";
                    var title = item.ContainsKey("Title") ? item["Title"].S : "No Title";
                    var userId = item.ContainsKey("UserId") ? item["UserId"].S : "Unknown";
                    
                    _output.WriteLine($"  Note ID: {noteId}");
                    _output.WriteLine($"  Title: {title}");
                    _output.WriteLine($"  User ID: {userId}");
                    _output.WriteLine("  ---");
                }

                Assert.True(response.Items.Count >= 0); // Just ensure no exception occurred
            }
            catch (Exception ex)
            {
                _output.WriteLine($"Error occurred: {ex.Message}");
                _output.WriteLine($"Stack trace: {ex.StackTrace}");
                throw;
            }
        }
    }
}
